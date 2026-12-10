import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    get_current_user,
    hash_password,
    record_audit_log,
    require_roles,
    sanitize_text,
)
from app.models.models import User
from app.routers.auth import serialize_user
from app.schemas.schemas import UserCreateByAdmin, UserOut, UserUpdate

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("", response_model=List[UserOut])
def list_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.full_name.asc()).all()
    return [serialize_user(u) for u in users]


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreateByAdmin,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=409, detail="Email already registered.")
    user = User(
        email=payload.email,
        full_name=sanitize_text(payload.full_name, 255) or payload.full_name,
        password_hash=hash_password(payload.password),
        role=payload.role,
        department=sanitize_text(payload.department, 128),
        phone=sanitize_text(payload.phone, 64),
        is_active=True,
    )
    db.add(user)
    db.flush()
    record_audit_log(
        db,
        user=current_user,
        action="USER_CREATED",
        resource_type="user",
        resource_id=str(user.id),
        details=f"Admin created user {user.email} ({user.role}).",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(user)
    return serialize_user(user)


@router.patch("/me/profile", response_model=UserOut)
def update_my_profile(
    payload: UserUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = sanitize_text(payload.full_name, 255) or current_user.full_name
    if payload.department is not None:
        current_user.department = sanitize_text(payload.department, 128)
    if payload.phone is not None:
        current_user.phone = sanitize_text(payload.phone, 64)
    if payload.notification_prefs is not None:
        current_user.notification_prefs_json = json.dumps(payload.notification_prefs)

    record_audit_log(
        db,
        user=current_user,
        action="PROFILE_UPDATED",
        resource_type="user",
        resource_id=str(current_user.id),
        details="User updated personal profile or notification preferences.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)


@router.patch("/{user_id}", response_model=UserOut)
def update_user_by_admin(
    user_id: int,
    payload: UserUpdate,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    if user.id == current_user.id and payload.is_active is False:
        raise HTTPException(status_code=400, detail="Administrators cannot deactivate themselves.")

    if payload.full_name is not None:
        user.full_name = sanitize_text(payload.full_name, 255) or user.full_name
    if payload.role is not None:
        user.role = payload.role
    if payload.department is not None:
        user.department = sanitize_text(payload.department, 128)
    if payload.phone is not None:
        user.phone = sanitize_text(payload.phone, 64)
    if payload.is_active is not None:
        user.is_active = payload.is_active

    record_audit_log(
        db,
        user=current_user,
        action="USER_UPDATED",
        resource_type="user",
        resource_id=str(user.id),
        details=f"Admin updated user {user.email} (role={user.role}, active={user.is_active}).",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(user)
    return serialize_user(user)
