from __future__ import annotations

import html
import re
from typing import Iterable

import requests

from modul import (
    Modul,
    ModulArt,
    Prüfungsform,
    StudiengangsbereichCSMaster,
    Turnus,
)


def _strip_tags(value: str) -> str:
    text = re.sub(r"<[^>]+>", " ", value)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def _extract_first(pattern: str, text: str) -> str | None:
    match = re.search(pattern, text, flags=re.IGNORECASE | re.DOTALL)
    if not match:
        return None
    return _strip_tags(match.group(1))


def _extract_label_value(page_html: str, label: str) -> str | None:
    pattern = rf"<label>\s*{re.escape(label)}\s*</label>\s*<br\s*/?>\s*(.*?)(?:</div>|</span>)"
    return _extract_first(pattern, page_html)


def _extract_section_text(page_html: str, heading: str) -> str | None:
    pattern = (
        rf"<h3>\s*{re.escape(heading)}\s*</h3>"
        r".*?<span\s+class=\"preformatedTextarea\">(.*?)</span>"
    )
    return _extract_first(pattern, page_html)


def _extract_desired_prerequisites(page_html: str) -> str:
    pattern = (
        r"Wünschenswerte Voraussetzungen"
        r".*?<span\s+class=\"preformatedTextarea\">(.*?)</span>"
    )
    return _extract_first(pattern, page_html) or ""


def _extract_required_prerequisites(page_html: str) -> str:
    pattern = (
        r"Verpflichtende Voraussetzungen"
        r".*?<tbody[^>]*>(.*?)</tbody>"
    )
    match = re.search(pattern, page_html, flags=re.IGNORECASE | re.DOTALL)
    if not match:
        return ""
    raw_table = match.group(1)

    items = re.findall(r"<td[^>]*>(.*?)</td>", raw_table, flags=re.IGNORECASE | re.DOTALL)
    values = [_strip_tags(item) for item in items]
    values = [value for value in values if value]
    return "\n".join(values)


def _parse_leistungspunkte(value: str | None) -> int:
    if not value:
        return 0
    match = re.search(r"\d+", value)
    return int(match.group()) if match else 0


def _parse_benotet(value: str | None) -> bool:
    normalized = (value or "").lower()
    return "benotet" in normalized


def _parse_turnus(page_html: str) -> Turnus:
    text = _extract_first(
        r"Dieses Modul kann in folgenden Semestern begonnen werden:.*?<strong>(.*?)</strong>",
        page_html,
    ) or ""
    normalized = text.lower()

    if "winter" in normalized and "sommer" in normalized:
        return Turnus.BEIDES
    if "winter" in normalized or "wise" in normalized:
        return Turnus.WINTER
    if "sommer" in normalized or "sose" in normalized:
        return Turnus.SOMMER
    return Turnus.BEIDES


def _parse_pruefungsform(value: str | None) -> Prüfungsform:
    normalized = (value or "").lower()

    if "portfolio" in normalized:
        return Prüfungsform.PORTFOLIO
    if "schriftlich" in normalized or "written" in normalized:
        return Prüfungsform.SCHRIFTLICHE_PRÜFUNG
    if "mündlich" in normalized or "oral" in normalized:
        return Prüfungsform.MÜNDLICHE_PRÜFUNG
    if "keine" in normalized or "none" in normalized:
        return Prüfungsform.KEINE
    return Prüfungsform.SONSTIGE


def _parse_modulart(page_html: str) -> ModulArt:
    art_values = re.findall(
        r"aria-label=\"Art\".*?<tbody[^>]*>(.*?)</tbody>",
        page_html,
        flags=re.IGNORECASE | re.DOTALL,
    )
    content = " ".join(art_values).lower()

    if "title=\"seminar\"" in content or ">se<" in content:
        return ModulArt.SEMINAR
    if "title=\"projekt\"" in content or ">pj<" in content or ">pr<" in content:
        return ModulArt.PROJEKT
    return ModulArt.VORLESUNG


def create_modul_from_beschreibung_html(
    page_html: str,
    *,
    studiengangsbereiche: Iterable[StudiengangsbereichCSMaster] | None = None,
) -> Modul:
    titel = _extract_label_value(page_html, "Titel des Moduls") or ""
    leistungspunkte = _parse_leistungspunkte(_extract_label_value(page_html, "Leistungspunkte"))
    benotet = _parse_benotet(_extract_label_value(page_html, "Benotung"))
    pruefungsform = _parse_pruefungsform(_extract_label_value(page_html, "Prüfungsform"))

    lehrinhalte = _extract_section_text(page_html, "Lehrinhalte") or ""
    lernformen = _extract_section_text(page_html, "Beschreibung der Lehr- und Lernformen") or ""
    beschreibung = "\n\n".join([part for part in [lehrinhalte, lernformen] if part])

    return Modul(
        titel=titel,
        turnus=_parse_turnus(page_html),
        leistungspunkte=leistungspunkte,
        prüfungsform=pruefungsform,
        benotet=benotet,
        art=_parse_modulart(page_html),
        beschreibung=beschreibung,
        vorraussetzungen_pflicht=_extract_required_prerequisites(page_html),
        vorraussetzungen_wünschenswert=_extract_desired_prerequisites(page_html),
        studiengangsbereiche_cs_master=list(studiengangsbereiche or []),
    )


def iter_combined_results(combined_text: str) -> list[tuple[str, str]]:
    chunks = [chunk.strip() for chunk in combined_text.split("=" * 120)]
    entries: list[tuple[str, str]] = []

    for chunk in chunks:
        if not chunk.startswith("URL:"):
            continue
        first_line, _, remainder = chunk.partition("\n")
        url = first_line.replace("URL:", "", 1).strip()
        html_part = remainder.strip()
        if url and html_part:
            entries.append((url, html_part))

    return entries


def create_modul_from_beschreibung_url(
    beschreibung_url: str,
    *,
    studiengangsbereiche: Iterable[StudiengangsbereichCSMaster] | None = None,
    timeout: int = 30,
) -> Modul:
    response = requests.get(beschreibung_url, timeout=timeout)
    response.raise_for_status()
    return create_modul_from_beschreibung_html(
        response.text,
        studiengangsbereiche=studiengangsbereiche,
    )
