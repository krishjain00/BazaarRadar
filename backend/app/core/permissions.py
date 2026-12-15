from fastapi import Depends, HTTPException, status

from app.core.security import get_current_user
from database.models.users import User


def require_admin_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.account_status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not active",
        )

    if current_user.platform_role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )

    return current_user