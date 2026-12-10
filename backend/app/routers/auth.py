import json
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    record_audit_log,
    sanitize_text,
    verify_password,
)
from app.models.models import User
from app.schemas.schemas import (
    LoginRequest,
    PasswordChange,
    TokenResponse,
    UserOut,
    UserRegister,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def serialize_user(user: User) -> UserOut:
    prefs = {}
    if user.notification_prefs_json:
        try:
            prefs = json.loads(user.notification_prefs_json)
        except Exception:
            prefs = {}
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        department=user.department,
        phone=user.phone,
        is_active=user.is_active,
        notification_prefs=prefs,
        created_at=user.created_at,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Contact an administrator.",
        )

    token = create_access_token(subject=str(user.id), role=user.role)
    record_audit_log(
        db,
        user=user,
        action="USER_LOGIN",
        resource_type="auth",
        resource_id=str(user.id),
        details="User authenticated successfully.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return TokenResponse(access_token=token, user=serialize_user(user))


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, request: Request, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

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
        user=user,
        action="USER_REGISTERED",
        resource_type="user",
        resource_id=str(user.id),
        details=f"Self-registered with role '{user.role}'.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    db.refresh(user)
    token = create_access_token(subject=str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=serialize_user(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


@router.post("/logout")
def logout(request: Request, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    record_audit_log(
        db,
        user=current_user,
        action="USER_LOGOUT",
        resource_type="auth",
        resource_id=str(current_user.id),
        details="User signed out.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"message": "Signed out successfully."}


@router.post("/change-password")
def change_password(
    payload: PasswordChange,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.password_hash = hash_password(payload.new_password)
    record_audit_log(
        db,
        user=current_user,
        action="PASSWORD_CHANGED",
        resource_type="user",
        resource_id=str(current_user.id),
        details="User updated their password.",
        ip_address=request.client.host if request.client else None,
    )
    db.commit()
    return {"message": "Password updated successfully."}
