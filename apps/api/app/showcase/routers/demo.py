"""Sample data for the teacher-account demo. Public and read-only: no session, no writes."""

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import Activity, Play
from ...serializers import activity_out
from .teacher import summarise_plays

router = APIRouter(prefix="/demo", tags=["demo"])


@router.get("/teacher")
def teacher_demo(db: Session = Depends(get_db)) -> dict[str, Any]:
    """What a signed-in teacher would see: games synced to their account and their class's results."""
    acts = db.scalars(select(Activity).where(Activity.is_demo.is_(True), Activity.is_published.is_(True)).order_by(Activity.title)).all()
    plays = db.scalars(select(Play).where(Play.is_demo.is_(True)).order_by(Play.created_at.desc()).limit(300)).all()
    return {
        "teacher": {"name": "Sam Teacher", "email": "sam.teacher@example.com"},
        "activities": [activity_out(a, detail=False) for a in acts],
        "results": summarise_plays(plays),
    }
