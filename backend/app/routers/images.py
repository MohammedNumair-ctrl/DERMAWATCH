from datetime import date
import io
import json
from pathlib import Path
from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, record_audit_log, require_roles, sanitize_text
from app.models.models import ClinicalImage, GraftProcedure, Patient, User
from app.schemas.schemas import ImageOut, ImageUpdate

router = APIRouter(prefix="/api/images", tags=["Clinical Images"])

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
ALLOWED_MIME_TYPES = {"image/png", "image/jpeg", "image/webp"}
PIL_FORMAT_TO_MIME = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}


def serialize_image(im: ClinicalImage) -> ImageOut:
    anns = []
    if im.annotations_json:
        try:
            anns = json.loads(im.annotations_json)
        except Exception:
            anns = []
    return ImageOut(
        id=im.id,
        patient_id=im.patient_id,
        graft_id=im.graft_id,
        uploaded_by_id=im.uploaded_by_id,
        uploaded_by_name=im.uploaded_by.full_name if im.uploaded_by else None,
        filename=im.filename,
        original_filename=im.original_filename,
        mime_type=im.mime_type,
        file_size_bytes=im.file_size_bytes,
        width=im.width,
        height=im.height,
        capture_date=im.capture_date,
        visit_label=im.visit_label,
        description=im.description,
        annotations=anns,
        is_demo_sample=im.is_demo_sample,
        file_url=f"/api/images/{im.id}/file",
        created_at=im.created_at,
    )


@router.get("", response_model=List[ImageOut])
def list_images(
    patient_id: Optional[int] = Query(None),
    graft_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(ClinicalImage)
    if patient_id is not None:
        query = query.filter(ClinicalImage.patient_id == patient_id)
    if graft_id is not None:
        query = query.filter(ClinicalImage.graft_id == graft_id)
    images = query.order_by(ClinicalImage.capture_date.desc(), ClinicalImage.id.desc()).all()
    return [serialize_image(im) for im in images]


@router.post("/upload", response_model=ImageOut, status_code=status.HTTP_201_CREATED)
async def upload_clinical_image(
    request: Request,
    patient_id: int = Form(...),
    graft_id: int = Form(...),
    capture_date: date = Form(...),
    visit_label: str = Form(...),
    description: Optional[str] = Form(None),
    is_demo_sample: bool = Form(False),
    file: UploadFile = File(...),
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")
    graft = db.query(GraftProcedure).filter(
        GraftProcedure.id == graft_id, GraftProcedure.patient_id == patient_id
    ).first()
    if not graft:
        raise HTTPException(status_code=404, detail="Graft procedure not found for this patient.")

    original_name = Path(file.filename or "upload.png").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Allowed formats: PNG, JPG, JPEG, WEBP.",
        )

    if file.content_type and file.content_type.lower() not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported MIME type. Allowed image types: image/png, image/jpeg, image/webp.",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    # Verify actual image signature & dimensions via Pillow
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img2:
            pil_format = img2.format
            width, height = img2.size
    except (UnidentifiedImageError, Exception):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is not a valid or readable PNG/JPEG/WEBP image.",
        )

    if pil_format not in PIL_FORMAT_TO_MIME:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image content format is not permitted.",
        )

    safe_ext = ".jpg" if pil_format == "JPEG" else f".{pil_format.lower()}"
    stored_filename = f"{patient.patient_uid.lower()}_{uuid.uuid4().hex[:12]}{safe_ext}"
    stored_path = Path(settings.UPLOAD_DIR) / stored_filename
    stored_path.parent.mkdir(parents=True, exist_ok=True)
    stored_path.write_bytes(raw_bytes)

    record = ClinicalImage(
        patient_id=patient.id,
        graft_id=graft.id,
        uploaded_by_id=current_user.id,
        filename=stored_filename,
        stored_path=str(stored_path),
        original_filename=sanitize_text(original_name, 255) or stored_filename,
        mime_type=PIL_FORMAT_TO_MIME[pil_format],
        file_size_bytes=len(raw_bytes),
        width=width,
        height=height,
        capture_date=capture_date,
        visit_label=sanitize_text(visit_label, 128) or "Clinical Visit",
        description=sanitize_text(description, 1500),
        annotations_json="[]",
        is_demo_sample=is_demo_sample,
    )
    db.add(record)
    db.flush()

    record_audit_log(
        db,
        user=current_user,
        action="IMAGE_UPLOADED",
        resource_type="image",
        resource_id=str(record.id),
        details=f"Uploaded clinical image '{record.visit_label}' for {patient.patient_uid}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(record)
    return serialize_image(record)


@router.get("/{image_id}/file")
def get_clinical_image_file(
    image_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    im = db.query(ClinicalImage).filter(ClinicalImage.id == image_id).first()
    if not im:
        raise HTTPException(status_code=404, detail="Image not found.")
    path = Path(im.stored_path).resolve()
    upload_root = Path(settings.UPLOAD_DIR).resolve()
    if upload_root not in path.parents or not path.exists():
        raise HTTPException(status_code=404, detail="Image file missing on server.")
    return FileResponse(path, media_type=im.mime_type, filename=im.original_filename)


@router.patch("/{image_id}", response_model=ImageOut)
def update_image_metadata(
    image_id: int,
    payload: ImageUpdate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician", "staff")),
    db: Session = Depends(get_db),
):
    im = db.query(ClinicalImage).filter(ClinicalImage.id == image_id).first()
    if not im:
        raise HTTPException(status_code=404, detail="Image not found.")

    if payload.visit_label is not None:
        im.visit_label = sanitize_text(payload.visit_label, 128) or im.visit_label
    if payload.capture_date is not None:
        im.capture_date = payload.capture_date
    if payload.description is not None:
        im.description = sanitize_text(payload.description, 1500)
    if payload.annotations is not None:
        im.annotations_json = json.dumps(payload.annotations)

    record_audit_log(
        db,
        user=current_user,
        action="IMAGE_UPDATED",
        resource_type="image",
        resource_id=str(im.id),
        details=f"Updated metadata/annotations for image #{im.id}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(im)
    return serialize_image(im)


@router.delete("/{image_id}")
def delete_image(
    image_id: int,
    request: Request,
    current_user: User = Depends(require_roles("admin", "clinician")),
    db: Session = Depends(get_db),
):
    im = db.query(ClinicalImage).filter(ClinicalImage.id == image_id).first()
    if not im:
        raise HTTPException(status_code=404, detail="Image not found.")
    path = Path(im.stored_path)
    if path.exists():
        path.unlink(missing_ok=True)
    db.delete(im)
    record_audit_log(
        db,
        user=current_user,
        action="IMAGE_DELETED",
        resource_type="image",
        resource_id=str(image_id),
        details=f"Deleted clinical image #{image_id}.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"message": "Clinical image removed."}
