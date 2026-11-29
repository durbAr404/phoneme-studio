"""Sample data for the read-only admin and teacher demos. Only rows marked is_demo are created."""

import random
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Activity, AuditLog, Play, WordSuggestion


def seed_demo(db: Session) -> None:
    """Plays, audit entries and suggestions that only the read-only demo can see."""
    if db.scalar(select(Play).where(Play.is_demo.is_(True)).limit(1)):
        return
    rng = random.Random(42)
    acts = db.scalars(select(Activity).where(Activity.is_demo.is_(True), Activity.is_published.is_(True))).all()
    names = ["Mia", "Jay", "Ana", "Leo", "Zara", "", "", "Noah", "Ivy", ""]
    now = datetime.now(UTC)
    weights = [1.0, 1.6, 1.3, 2.2, 1.8, 0.4, 0.3]
    for day in range(7):
        for _ in range(int(14 * weights[day])):
            act = rng.choice(acts)
            total = len(act.words)
            solved = max(0, total - rng.choice([0, 0, 0, 1, 1, 2, 3]))
            per_word = [{"english": w["english"], "solved": i < solved, "guesses": rng.randint(1, 5)} for i, w in enumerate(act.words)]
            rng.shuffle(per_word)
            db.add(
                Play(
                    activity_id=act.id,
                    player_id=f"demo{rng.randint(1000, 9999)}",
                    nickname=rng.choice(names),
                    solved=solved,
                    total=total,
                    duration_ms=rng.randint(90, 600) * 1000,
                    per_word=per_word,
                    is_demo=True,
                    created_at=now - timedelta(days=6 - day, hours=rng.randint(0, 8)),
                )
            )
    entries = [
        ("activity.update", "activity", "Changed is_featured on Vowel mix"),
        ("word.create", "word", "Added kangaroo"),
        ("activity.update", "activity", "Changed words on The th sounds"),
        ("suggestion.approve", "suggestion", "Approved umbrella"),
        ("settings.update", "settings", "Changed site settings"),
    ]
    for i, (action, ttype, summary) in enumerate(entries):
        db.add(
            AuditLog(
                actor_email="admin@example.com",
                action=action,
                target_type=ttype,
                target_id=str(i + 1),
                summary=summary,
                is_demo=True,
                created_at=now - timedelta(hours=6 + i * 9),
            )
        )
    for english, sounds, conf in [("platypus", "p l æ t ə p ə s", "medium"), ("thimble", "θ ɪ m b ə l", "high")]:
        db.add(WordSuggestion(english=english, phonemes=sounds.split(), source="teacher", confidence=conf, is_demo=True))
    db.commit()
