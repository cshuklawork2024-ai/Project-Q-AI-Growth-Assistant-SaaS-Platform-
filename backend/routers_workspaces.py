from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List

from . import models, schemas
from .deps import get_db, get_current_user

router = APIRouter(prefix="/workspaces", tags=["workspaces"])

@router.get("/", response_model=List[schemas.WorkspaceOut])
def list_workspaces(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    owned = db.query(models.Workspace).filter(models.Workspace.owner_id == current_user.id).all()
    return owned

@router.post("/", response_model=schemas.WorkspaceOut)
def create_workspace(
    ws_in: schemas.WorkspaceBase,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    ws = models.Workspace(name=ws_in.name, owner_id=current_user.id)
    db.add(ws)
    db.commit()
    db.refresh(ws)
    return ws
