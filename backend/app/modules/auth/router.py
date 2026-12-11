#Email ko lowercase/normalize karke check karna ki is email se pehle se koi user exist toh nahi karta (uq_users_email_lower ke hisaab se).

# hash_password(...) se password hash karke naya User (platform_role="CUSTOMER", account_status="ACTIVE") DB mein save karna.

# Response mein UserResponse return karna (password_hash kabhi response mein nahi jaata).

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import hash_password
from app.modules.auth.schemas import RegisterRequest, UserResponse
from app.modules.users.models import User

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_user(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> User:
    normalized_email = payload.email.strip().lower()

    existing_user = db.scalar(
        select(User).where(func.lower(User.email) == normalized_email)
    )
    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists.",
        )

    user = User(
        name=payload.name.strip(),
        email=normalized_email,
        phone=payload.phone.strip() if payload.phone else None,
        password_hash=hash_password(payload.password),
        platform_role="CUSTOMER",
        account_status="ACTIVE",
    )

    db.add(user)
    db.commit()
    db.refresh(user)
    return user

from app.core.security import create_access_token, hash_password, verify_password
from app.modules.auth.schemas import LoginRequest, RegisterRequest, TokenResponse, UserResponse

@router.post("/login", response_model=TokenResponse)
def login_user(
    payload: LoginRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    normalized_email = payload.email.strip().lower()

    user = db.scalar(
        select(User).where(func.lower(User.email) == normalized_email)
    )
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.account_status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is suspended.",
        )

    access_token = create_access_token(
        data={
            "sub": str(user.id),
            "role": user.platform_role,
        }
    )
    return TokenResponse(access_token=access_token)