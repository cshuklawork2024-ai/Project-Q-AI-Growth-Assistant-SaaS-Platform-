from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import json

from . import models, schemas
from .deps import get_db, get_current_user

router = APIRouter(prefix="/chat", tags=["chat"])

DEMO_OPPS = [
    {
        "id": "a1",
        "title": "Increase search ads budget by 15%",
        "expected_revenue_uplift": 5000,
        "cost": 1200,
        "confidence": 0.85,
    },
    {
        "id": "a2",
        "title": "Retarget cart abandoners via email",
        "expected_revenue_uplift": 4200,
        "cost": 800,
        "confidence": 0.80,
    },
    {
        "id": "a3",
        "title": "Launch win-back campaign for lapsed users",
        "expected_revenue_uplift": 3800,
        "cost": 600,
        "confidence": 0.78,
    },
]

@router.post("/", response_model=schemas.ChatResponse)
def chat(
    req: schemas.ChatRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    ws = db.query(models.Workspace).filter(models.Workspace.id == req.workspace_id).first()
    if not ws or ws.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Workspace not accessible")

    # latest dataset for this workspace (if any)
    latest_ds = (
        db.query(models.Dataset)
        .filter(models.Dataset.workspace_id == ws.id)
        .order_by(models.Dataset.created_at.desc())
        .first()
    )
    ds_summary = None
    if latest_ds and latest_ds.summary:
        try:
            ds_summary = json.loads(latest_ds.summary)
        except Exception:
            ds_summary = None

    msg = req.message.lower()
    summary_parts: List[str] = []

    # High-level intent
    if any(k in msg for k in ["forecast", "future", "revenue", "next month", "next quarter"]):
        summary_parts.append("Looking at your recent performance, Q would treat this as a revenue-forecast question.")
    if any(k in msg for k in ["churn", "retention", "loyalty", "repeat"]):
        summary_parts.append("This sounds like a churn / retention question. Q would prioritise keeping high-value users engaged.")
    if any(k in msg for k in ["marketing", "ads", "campaign", "cpc", "ctr"]):
        summary_parts.append("This is a marketing optimisation question, so Q focuses on channels, ROAS and creative testing.")
    if any(k in msg for k in ["sales", "pipeline", "conversion"]):
        summary_parts.append("This is a sales growth query; Q would look at conversion rates and average order value.")

    if ds_summary:
        summary_parts.append(
            f"Your latest dataset '{latest_ds.name}' has {ds_summary.get('rows')} rows and {ds_summary.get('columns')} columns."
        )
        dept = ds_summary.get("department")
        if dept == "sales":
            summary_parts.append(
                "The data looks like a sales or revenue table, so Q would first identify the highest-converting segments and low-conversion leaks in the funnel."
            )
        elif dept == "marketing":
            summary_parts.append(
                "The data looks like marketing performance, so Q would compare channels by ROAS, scale winners and cut waste."
            )
        elif dept == "operations":
            summary_parts.append(
                "The data looks like operations / logistics; Q would focus on reducing delays, stockouts and unit cost."
            )

    if not summary_parts:
        summary_parts.append(
            "Q can act as your growth partner. Upload a dataset for this workspace and ask about forecast, churn, marketing or operations."
        )

    top_actions = DEMO_OPPS[: req.top_k]
    if top_actions:
        top = top_actions[0]
        summary_parts.append(
            f"Top suggested action: {top['title']} (expected uplift ~₹{top['expected_revenue_uplift']:,}, confidence {int(top['confidence']*100)}%)."
        )

    summary = " ".join(summary_parts)

    db.add(models.ChatMessage(workspace_id=ws.id, user_id=current_user.id, role="user", content=req.message))
    db.add(models.ChatMessage(workspace_id=ws.id, user_id=None, role="bot", content=summary))
    db.commit()

    return schemas.ChatResponse(summary=summary, actions=top_actions)
