from __future__ import annotations

MODULE_URL_BASE = (
    "https://moseskonto.tu-berlin.de/moses/modultransfersystem/"
    "bolognamodule/beschreibung/anzeigen.html?nummer="
)


def present_turnus(value: str) -> str:
    return "winter/sommer" if value == "beides" else value


def db_turnus_values(values: list[str]) -> list[str]:
    return ["beides" if value == "winter/sommer" else value for value in values]


def module_url(nummer: str) -> str | None:
    normalized = (nummer or "").strip()
    if not normalized.isdigit():
        return None
    return f"{MODULE_URL_BASE}{normalized}"
