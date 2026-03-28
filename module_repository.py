from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable


@dataclass(frozen=True)
class ModuleRecord:
    nummer: str
    titel: str
    turnus: str
    leistungspunkte: int
    pruefungsform: str
    benotet: bool
    art: str
    beschreibung: str
    vorraussetzungen_pflicht: str
    vorraussetzungen_wuenschenswert: str
    studiengangsbereiche: list[str]


class ModuleRepository:
    def __init__(self, conn_factory: Callable[..., Any]) -> None:
        self._conn_factory = conn_factory

    def get_filters(self, *, present_turnus: Callable[[str], str]) -> dict[str, list[Any]]:
        with self._conn_factory() as conn:
            with conn.cursor() as cursor:
                cursor.execute("SELECT DISTINCT leistungspunkte FROM moduls ORDER BY leistungspunkte")
                lp_values = [row[0] for row in cursor.fetchall()]

                cursor.execute("SELECT DISTINCT turnus FROM moduls ORDER BY turnus")
                turnus_values = [present_turnus(row[0]) for row in cursor.fetchall()]
                turnus_values = list(dict.fromkeys(turnus_values))

                cursor.execute("SELECT DISTINCT art FROM moduls ORDER BY art")
                art_values = [row[0] for row in cursor.fetchall()]

                cursor.execute("SELECT DISTINCT pruefungsform FROM moduls ORDER BY pruefungsform")
                pruefungsformen = [row[0] for row in cursor.fetchall()]

                cursor.execute(
                    """
                    SELECT DISTINCT unnest(studiengangsbereiche) AS bereich
                    FROM moduls
                    ORDER BY bereich
                    """
                )
                bereiche = [row[0] for row in cursor.fetchall()]

        return {
            "leistungspunkte": lp_values,
            "turnus": turnus_values,
            "art": art_values,
            "pruefungsform": pruefungsformen,
            "studiengangsbereiche": bereiche,
        }

    def get_modules(
        self,
        *,
        search: str | None,
        lp: list[int] | None,
        turnus: list[str] | None,
        art: list[str] | None,
        pruefungsform: list[str] | None,
        studiengangsbereich: list[str] | None,
        benotet: bool | None,
        db_turnus_values: Callable[[list[str]], list[str]],
    ) -> list[ModuleRecord]:
        where_parts: list[str] = []
        params: list[Any] = []

        if search:
            where_parts.append("(titel ILIKE %s OR beschreibung ILIKE %s)")
            like = f"%{search}%"
            params.extend([like, like])

        if lp:
            where_parts.append("leistungspunkte = ANY(%s)")
            params.append(lp)

        if turnus:
            where_parts.append("turnus = ANY(%s)")
            params.append(db_turnus_values(turnus))

        if art:
            where_parts.append("art = ANY(%s)")
            params.append(art)

        if pruefungsform:
            where_parts.append("pruefungsform = ANY(%s)")
            params.append(pruefungsform)

        if studiengangsbereich:
            where_parts.append("studiengangsbereiche && %s")
            params.append(studiengangsbereich)

        if benotet is not None:
            where_parts.append("benotet = %s")
            params.append(benotet)

        where_clause = ""
        if where_parts:
            where_clause = "WHERE " + " AND ".join(where_parts)

        query = f"""
            SELECT
                nummer,
                titel,
                turnus,
                leistungspunkte,
                pruefungsform,
                benotet,
                art,
                beschreibung,
                vorraussetzungen_pflicht,
                vorraussetzungen_wuenschenswert,
                studiengangsbereiche
            FROM moduls
            {where_clause}
            ORDER BY leistungspunkte, titel
        """

        with self._conn_factory() as conn:
            with conn.cursor() as cursor:
                cursor.execute(query, params)  # pyright: ignore[reportArgumentType]
                rows = cursor.fetchall()

        return [
            ModuleRecord(
                nummer=row[0],
                titel=row[1],
                turnus=row[2],
                leistungspunkte=row[3],
                pruefungsform=row[4],
                benotet=row[5],
                art=row[6],
                beschreibung=row[7],
                vorraussetzungen_pflicht=row[8],
                vorraussetzungen_wuenschenswert=row[9],
                studiengangsbereiche=row[10],
            )
            for row in rows
        ]
