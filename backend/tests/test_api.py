import io
import os
from pathlib import Path
import tempfile
import pytest
from fastapi.testclient import TestClient
from PIL import Image

# Configure isolated test environment BEFORE importing app
_tmp_dir = tempfile.mkdtemp(prefix="dermawatch_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_dir}/test_dermawatch.db"
os.environ["UPLOAD_DIR"] = f"{_tmp_dir}/uploads"
os.environ["REPORT_DIR"] = f"{_tmp_dir}/reports"
os.environ["SECRET_KEY"] = "test-secret-key-for-dermawatch-pytest-suite"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def login_as(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def make_png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (120, 90), color=(8, 127, 140))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_and_unauthenticated_protection(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"
    assert res.json()["ai_mode"] == "demo_simulation"

    res_protected = client.get("/api/patients")
    assert res_protected.status_code == 401


def test_auth_login_register_and_rbac(client: TestClient):
    # Invalid login
    bad = client.post("/api/auth/login", json={"email": "dr.patel@dermawatch.org", "password": "wrong"})
    assert bad.status_code == 401

    admin_token = login_as(client, "admin@dermawatch.org", "DermaAdmin!2026")
    clinician_token = login_as(client, "dr.patel@dermawatch.org", "Clinician!2026")
    staff_token = login_as(client, "nurse.adams@dermawatch.org", "StaffMonitor!2026")

    # Staff cannot view audit logs or update clinic settings
    assert client.get("/api/audit", headers=auth_headers(staff_token)).status_code == 403
    assert (
        client.put(
            "/api/settings",
            json={"default_followup_days": 7},
            headers=auth_headers(staff_token),
        ).status_code
        == 403
    )

    # Clinician can read audit logs, cannot update clinic settings
    assert client.get("/api/audit", headers=auth_headers(clinician_token)).status_code == 200
    assert (
        client.put(
            "/api/settings",
            json={"default_followup_days": 7},
            headers=auth_headers(clinician_token),
        ).status_code
        == 403
    )

    # Admin can update clinic settings
    set_res = client.put(
        "/api/settings",
        json={"default_followup_days": 6},
        headers=auth_headers(admin_token),
    )
    assert set_res.status_code == 200
    assert set_res.json()["default_followup_days"] == 6

    # Register new clinician
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "new.clinician@dermawatch.org",
            "full_name": "Dr. Liam Brooks, MD",
            "password": "SecurePass!2026",
            "role": "clinician",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["role"] == "clinician"


def test_end_to_end_clinical_workflow(client: TestClient):
    clinician_token = login_as(client, "dr.patel@dermawatch.org", "Clinician!2026")
    headers = auth_headers(clinician_token)

    # 1. Dashboard before creation
    dash_before = client.get("/api/dashboard", headers=headers)
    assert dash_before.status_code == 200
    before_count = dash_before.json()["kpis"]["total_patients"]
    assert before_count >= 6

    # 2. Create patient
    p_res = client.post(
        "/api/patients",
        json={
            "full_name": "Elena Martinez (Test)",
            "date_of_birth": "1985-07-14",
            "sex": "Female",
            "phone": "+1 555 889 1020",
            "email": "e.martinez@example.com",
            "allergies": "None",
            "comorbidities": "None",
            "medical_notes": "Synthetic test patient record.",
        },
        headers=headers,
    )
    assert p_res.status_code == 201, p_res.text
    patient = p_res.json()
    pid = patient["id"]

    # Search patient
    search_res = client.get("/api/patients?search=Martinez", headers=headers)
    assert search_res.status_code == 200
    assert any(p["id"] == pid for p in search_res.json())

    # 3. Record graft procedure
    g_res = client.post(
        "/api/grafts",
        json={
            "patient_id": pid,
            "graft_type": "Split-Thickness Skin Graft (STSG)",
            "graft_location": "Right Forearm",
            "donor_site": "Right Thigh",
            "surgery_date": "2026-11-28",
            "monitoring_status": "Initial Assessment",
            "clinical_summary": "Baseline graft placement.",
        },
        headers=headers,
    )
    assert g_res.status_code == 201, g_res.text
    graft = g_res.json()
    gid = graft["id"]

    # 4. Upload invalid file (spoofed PNG / wrong extension)
    bad_ext = client.post(
        "/api/images/upload",
        data={
            "patient_id": str(pid),
            "graft_id": str(gid),
            "capture_date": "2026-12-01",
            "visit_label": "Day 3 Visit",
        },
        files={"file": ("notes.txt", b"not an image", "text/plain")},
        headers=headers,
    )
    assert bad_ext.status_code == 400

    bad_magic = client.post(
        "/api/images/upload",
        data={
            "patient_id": str(pid),
            "graft_id": str(gid),
            "capture_date": "2026-12-01",
            "visit_label": "Day 3 Visit",
        },
        files={"file": ("spoof.png", b"not-a-real-png", "image/png")},
        headers=headers,
    )
    assert bad_magic.status_code == 400

    # 5. Upload valid PNG clinical image
    img_res = client.post(
        "/api/images/upload",
        data={
            "patient_id": str(pid),
            "graft_id": str(gid),
            "capture_date": "2026-12-01",
            "visit_label": "Day 3 Post-Op",
            "description": "Baseline schematic test upload",
            "is_demo_sample": "true",
        },
        files={"file": ("baseline.png", make_png_bytes(), "image/png")},
        headers=headers,
    )
    assert img_res.status_code == 201, img_res.text
    image = img_res.json()
    img_id = image["id"]
    assert image["width"] == 120 and image["height"] == 90

    # Protected file access
    assert client.get(f"/api/images/{img_id}/file").status_code == 401
    file_res = client.get(f"/api/images/{img_id}/file", headers=headers)
    assert file_res.status_code == 200
    assert file_res.headers["content-type"] == "image/png"

    # Update image annotations
    ann_res = client.patch(
        f"/api/images/{img_id}",
        json={"annotations": [{"id": "a1", "label": "Margin", "note": "Intact border"}]},
        headers=headers,
    )
    assert ann_res.status_code == 200
    assert len(ann_res.json()["annotations"]) == 1

    # 6. Record monitoring observation (flagged for review)
    obs_res = client.post(
        "/api/observations",
        json={
            "patient_id": pid,
            "graft_id": gid,
            "image_id": img_id,
            "visit_number": 1,
            "graft_appearance": "Intact & Adherent",
            "color_changes": "Uniform Pink",
            "swelling": "Mild",
            "wound_exudate": "Minimal Serous",
            "surrounding_skin": "Normal",
            "pain_level": 3,
            "demo_progress_index": 72,
            "clinical_notes": "Healing as expected on Day 3.",
            "flagged_for_review": True,
            "monitoring_status_at_visit": "Monitoring",
        },
        headers=headers,
    )
    assert obs_res.status_code == 201, obs_res.text

    # 7. Request AI-assisted review (transparent demo mode) & clinician approve
    ai_res = client.post(
        "/api/ai-review/analyze",
        json={"image_id": img_id, "context_notes": "Inspect lateral adherence."},
        headers=headers,
    )
    assert ai_res.status_code == 201, ai_res.text
    ai_rev = ai_res.json()
    assert ai_rev["mode"] == "demo_simulation"
    assert ai_rev["confidence_score"] is None
    assert "must not replace clinical assessment" in ai_rev["disclaimer"]

    dec_res = client.patch(
        f"/api/ai-review/{ai_rev['id']}/decision",
        json={"clinician_decision": "approved", "clinician_notes": "Checklist verified at bedside."},
        headers=headers,
    )
    assert dec_res.status_code == 200
    assert dec_res.json()["clinician_decision"] == "approved"

    # 8. Schedule follow-up & mark completed
    fu_res = client.post(
        "/api/followups",
        json={
            "patient_id": pid,
            "graft_id": gid,
            "scheduled_at": "2026-12-10T10:30:00Z",
            "visit_type": "Day 10 Graft Check",
            "notes": "Compare against baseline image.",
        },
        headers=headers,
    )
    assert fu_res.status_code == 201, fu_res.text
    fu_id = fu_res.json()["id"]

    fu_done = client.patch(
        f"/api/followups/{fu_id}",
        json={"status": "completed"},
        headers=headers,
    )
    assert fu_done.status_code == 200
    assert fu_done.json()["status"] == "completed"

    # 9. Generate & download PDF report
    rpt_res = client.post(
        "/api/reports/generate",
        json={
            "patient_id": pid,
            "graft_id": gid,
            "summary_notes": "End-to-end clinical progress report.",
        },
        headers=headers,
    )
    assert rpt_res.status_code == 201, rpt_res.text
    rpt_id = rpt_res.json()["id"]

    pdf_res = client.get(f"/api/reports/{rpt_id}/download", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content[:4] == b"%PDF"

    # 10. Verify patient full profile & dashboard updated
    prof_res = client.get(f"/api/patients/{pid}/profile", headers=headers)
    assert prof_res.status_code == 200
    prof = prof_res.json()
    assert len(prof["grafts"]) == 1
    assert len(prof["images"]) == 1
    assert len(prof["observations"]) == 1
    assert len(prof["followups"]) == 1
    assert len(prof["reports"]) == 1

    dash_after = client.get("/api/dashboard", headers=headers)
    assert dash_after.status_code == 200
    assert dash_after.json()["kpis"]["total_patients"] == before_count + 1
