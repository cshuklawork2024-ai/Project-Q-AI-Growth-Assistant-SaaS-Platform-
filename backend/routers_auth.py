from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from . import models, schemas
from .database import Base, engine
from .deps import get_db
from .auth import hash_password, verify_password, create_access_token

Base.metadata.create_all(bind=engine)

router = APIRouter(prefix="/auth", tags=["auth"])

MAX_PASSWORD_BYTES = 72  # bcrypt limit


def _ensure_valid_password_length(password: str):
    if len(password.encode("utf-8")) > MAX_PASSWORD_BYTES:
        raise HTTPException(
            status_code=400,
            detail=f"Password too long. Maximum {MAX_PASSWORD_BYTES} characters/bytes.",
        )


@router.post("/signup", response_model=schemas.UserOut)
def signup(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == user_in.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    _ensure_valid_password_length(user_in.password)

    user = models.User(
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # create default workspace
    ws = models.Workspace(name="Default Workspace", owner_id=user.id)
    db.add(ws)
    db.commit()

    return user


@router.post("/login", response_model=schemas.Token)
def login(
    form: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    _ensure_valid_password_length(form.password)

    user = db.query(models.User).filter(models.User.email == form.username).first()
    if not user or not verify_password(form.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")

    token = create_access_token({"sub": user.email})
    return {"access_token": token, "token_type": "bearer"}
