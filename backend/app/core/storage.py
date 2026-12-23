from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile, status

UPLOAD_ROOT = Path("uploads")
ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


async def save_product_image(file: UploadFile, subdir: str = "products") -> str:
    content_type = (file.content_type or "").lower()
    ext = ALLOWED_IMAGE_TYPES.get(content_type)
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sirf JPG, PNG, ya WebP images allowed hain.",
        )

    data = await file.read(MAX_IMAGE_SIZE_BYTES + 1)
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty image file uploaded.",
        )
    if len(data) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image size 5 MB se kam honi chahiye.",
        )

    upload_root_resolved = UPLOAD_ROOT.resolve()
    target_dir = (UPLOAD_ROOT / subdir).resolve()
    if upload_root_resolved not in target_dir.parents and target_dir != upload_root_resolved:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid upload directory.",
        )

    target_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    (target_dir / filename).write_bytes(data)

    return f"/uploads/{subdir}/{filename}"


def delete_uploaded_image(image_url: str | None) -> None:
    if not image_url or not image_url.startswith("/uploads/"):
        return

    relative_part = image_url.removeprefix("/uploads/")
    upload_root_resolved = UPLOAD_ROOT.resolve()
    file_path = (UPLOAD_ROOT / relative_part).resolve()

    if upload_root_resolved in file_path.parents and file_path.is_file():
        file_path.unlink(missing_ok=True)