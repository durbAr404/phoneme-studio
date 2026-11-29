"""Showcase features: sign-in, the admin dashboard, teacher accounts and the read-only demos.

This package is optional. The public site runs without it (see app.main.showcase_available).
"""

from fastapi import FastAPI


def include_routers(app: FastAPI) -> None:
    from .routers import admin, auth, demo, teacher

    for router in (auth.router, teacher.router, admin.router, demo.router):
        app.include_router(router)
