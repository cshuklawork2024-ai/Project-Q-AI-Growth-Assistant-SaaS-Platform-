from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, Form
from sqlalchemy.orm import Session
from pathlib import Path
import json

from .deps import get_db, get_current_user
from . import models
from .analysis import analyze_dataset

router = APIRouter(prefix="/datasets", tags=["datasets"])

DATA_DIR = Path("data")


@router.post("/upload")
async def upload_dataset(
    workspace_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    ws = db.query(models.Workspace).filter(models.Workspace.id == workspace_id).first()
    if not ws or ws.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Workspace not accessible")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    ws_dir = DATA_DIR / f"ws_{workspace_id}"
    ws_dir.mkdir(parents=True, exist_ok=True)

    dest = ws_dir / file.filename
    content = await file.read()
    with dest.open("wb") as f:
        f.write(content)

    try:
        summary = analyze_dataset(str(dest))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read dataset: {e}")

    ds = models.Dataset(
        name=file.filename,
        filename=str(dest),
        workspace_id=workspace_id,
        summary=json.dumps(summary),
        department=summary.get("department"),
    )
    db.add(ds)
    db.commit()
    db.refresh(ds)

    return {
        "id": ds.id,
        "name": ds.name,
        "workspace_id": ds.workspace_id,
        "summary": summary,
    }


@router.get("/latest/{workspace_id}")
def get_latest_dataset(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    ws = db.query(models.Workspace).filter(models.Workspace.id == workspace_id).first()
    if not ws or ws.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Workspace not accessible")

    ds = (
        db.query(models.Dataset)
        .filter(models.Dataset.workspace_id == workspace_id)
        .order_by(models.Dataset.created_at.desc())
        .first()
    )
    if not ds:
        raise HTTPException(status_code=404, detail="No dataset for this workspace")

    summary = json.loads(ds.summary) if ds.summary else None

    return {
        "id": ds.id,
        "name": ds.name,
        "workspace_id": ds.workspace_id,
        "summary": summary,
        "department": ds.department,
    }
