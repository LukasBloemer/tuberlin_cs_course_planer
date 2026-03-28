from __future__ import annotations

from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from db import get_conn
from module_utils import db_turnus_values, module_url, present_turnus
from module_repository import ModuleRepository

BASE_DIR = Path(__file__).parent
FRONTEND_DIR = BASE_DIR / "frontend"

app = FastAPI(title="ModulPlaner API")
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")

module_repository = ModuleRepository(get_conn)


@app.get("/api/filters")
def get_filters() -> dict:
    return module_repository.get_filters(present_turnus=present_turnus)


@app.get("/api/modules")
def get_modules(
    search: str | None = None,
    lp: Annotated[list[int] | None, Query()] = None,
    turnus: Annotated[list[str] | None, Query()] = None,
    art: Annotated[list[str] | None, Query()] = None,
    pruefungsform: Annotated[list[str] | None, Query()] = None,
    studiengangsbereich: Annotated[list[str] | None, Query()] = None,
    benotet: bool | None = None,
) -> list[dict]:
    rows = module_repository.get_modules(
        search=search,
        lp=lp,
        turnus=turnus,
        art=art,
        pruefungsform=pruefungsform,
        studiengangsbereich=studiengangsbereich,
        benotet=benotet,
        db_turnus_values=db_turnus_values,
    )

    response_rows: list[dict] = []
    for row in rows:
        modul_url = module_url(row.nummer)
        response_rows.append(
            {
                "nummer": row.nummer,
                "titel": row.titel,
                "turnus": present_turnus(row.turnus),
                "leistungspunkte": row.leistungspunkte,
                "pruefungsform": row.pruefungsform,
                "benotet": row.benotet,
                "art": row.art,
                "beschreibung": (
                    f"{row.beschreibung}\n\nModul URL: {modul_url}"
                    if modul_url
                    else row.beschreibung
                ),
                "vorraussetzungen_pflicht": row.vorraussetzungen_pflicht,
                "vorraussetzungen_wuenschenswert": row.vorraussetzungen_wuenschenswert,
                "studiengangsbereiche": row.studiengangsbereiche,
                "url": modul_url,
            }
        )

    return response_rows


@app.get("/")
def root() -> FileResponse:
    return FileResponse(FRONTEND_DIR / "index.html")
