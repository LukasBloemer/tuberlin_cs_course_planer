import html
import re
import time
from urllib.parse import parse_qs, parse_qsl, urlencode, urlparse, urlunparse

import requests
from tqdm import tqdm

from db import get_conn
from modul import Modul, StudiengangsbereichCSMaster
from modul_factory import create_modul_from_beschreibung_html


BASE_REQUEST = "https://moseskonto.tu-berlin.de/moses/modultransfersystem/bolognamodule/suchen.html?text=&modulversionGueltigkeitSemester=76&studiengangSemester=76&studiengangBolognamodulliste=6327&studiengangsbereichWithChildren=true &modulbeschreibungLp=  &studiengangsbereichBolognamodulliste=  "
LP_OF_INTEREST = [3, 6, 9, 12]
STUDIENGANGSBEREICHE_BY_ID: dict[int, StudiengangsbereichCSMaster] = {
	86638: StudiengangsbereichCSMaster.DATA_AND_SOFTWARE_ENGINEERING,
	86635: StudiengangsbereichCSMaster.EMBEDDED_SYSTEMS_AND_COMPUTER_ARCHITECTURES,
	86636: StudiengangsbereichCSMaster.FOUNDATIONS_OF_COMPUTING,
	86639: StudiengangsbereichCSMaster.COGNITIVE_SYSTEMS,
	86637: StudiengangsbereichCSMaster.DIGITAL_MEDIA_AND_HCI,
	86640: StudiengangsbereichCSMaster.DISTRIBUTED_SYSTEMS_AND_NETWORKS,
}

PATTERN = r"https://moseskonto\.tu-berlin\.de/moses/modultransfersystem/bolognamodule/beschreibung/anzeigen\.html\?nummer=\d+&amp;version=\d+"


def _get_with_retries(url: str, *, timeout: int = 30, retries: int = 3) -> str:
	last_exception: Exception | None = None

	for attempt in range(1, retries + 1):
		try:
			response = requests.get(url, timeout=timeout)
			response.raise_for_status()
			return response.text
		except requests.RequestException as exc:
			last_exception = exc
			if attempt == retries:
				break
			time.sleep(1.5 * attempt)

	if last_exception is not None:
		raise last_exception
	raise RuntimeError("Request failed without an exception.")


def _build_search_url(*, lp: int, studiengangsbereich_id: int) -> str:
	parsed = urlparse(BASE_REQUEST.strip())
	params = {key.strip(): value.strip() for key, value in parse_qsl(parsed.query, keep_blank_values=True)}
	params["modulbeschreibungLp"] = str(lp)
	params["studiengangsbereichBolognamodulliste"] = str(studiengangsbereich_id)
	query = urlencode(params)
	return urlunparse(parsed._replace(query=query))


def _extract_modul_nummer(url: str) -> str:
	parsed = urlparse(url)
	query = parse_qs(parsed.query)
	return query.get("nummer", ["unknown"])[0]


def discover_module_references() -> list[tuple[str, StudiengangsbereichCSMaster]]:
	references: list[tuple[str, StudiengangsbereichCSMaster]] = []

	for lp in LP_OF_INTEREST:
		for studiengangsbereich_id, studiengangsbereich in STUDIENGANGSBEREICHE_BY_ID.items():
			search_url = _build_search_url(lp=lp, studiengangsbereich_id=studiengangsbereich_id)
			search_result_html = _get_with_retries(search_url)

			for match in re.findall(PATTERN, search_result_html):
				decoded_url = html.unescape(match)
				references.append((decoded_url, studiengangsbereich))

	return references


def unique_urls_from_references(references: list[tuple[str, StudiengangsbereichCSMaster]]) -> list[str]:
	urls: list[str] = []
	seen: set[str] = set()

	for url, _ in references:
		if url in seen:
			continue
		seen.add(url)
		urls.append(url)

	return urls


def fetch_module_html(urls: list[str]) -> dict[str, str]:
	html_by_url: dict[str, str] = {}

	for url in tqdm(urls, desc="Fetching module HTML"):
		html_by_url[url] = _get_with_retries(url)

	return html_by_url


def create_module_objects(
	references: list[tuple[str, StudiengangsbereichCSMaster]],
	html_by_url: dict[str, str],
) -> dict[str, Modul]:
	modules_by_nummer: dict[str, Modul] = {}

	for url, studiengangsbereich in references:
		page_html = html_by_url.get(url)
		if page_html is None:
			continue

		nummer = _extract_modul_nummer(url)
		existing = modules_by_nummer.get(nummer)
		if existing is None:
			modules_by_nummer[nummer] = create_modul_from_beschreibung_html(
				page_html,
				studiengangsbereiche=[studiengangsbereich],
			)
			continue

		if studiengangsbereich not in existing.studiengangsbereiche_cs_master:
			existing.studiengangsbereiche_cs_master.append(studiengangsbereich)

	return modules_by_nummer


def save_modules_to_postgres(modules_by_nummer: dict[str, Modul]) -> None:
	with get_conn() as conn:
		with conn.cursor() as cursor:
			cursor.execute(
				"""
				CREATE TABLE IF NOT EXISTS moduls (
					nummer TEXT PRIMARY KEY,
					titel TEXT NOT NULL,
					turnus TEXT NOT NULL,
					leistungspunkte INTEGER NOT NULL,
					pruefungsform TEXT NOT NULL,
					benotet BOOLEAN NOT NULL,
					art TEXT NOT NULL,
					beschreibung TEXT NOT NULL,
					vorraussetzungen_pflicht TEXT NOT NULL,
					vorraussetzungen_wuenschenswert TEXT NOT NULL,
					studiengangsbereiche TEXT[] NOT NULL,
					updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
				)
				"""
			)

			rows = []
			for nummer, modul in modules_by_nummer.items():
				rows.append(
					(
						nummer,
						modul.titel,
						modul.turnus.value,
						modul.leistungspunkte,
						modul.prüfungsform.value,
						modul.benotet,
						modul.art.value,
						modul.beschreibung,
						modul.vorraussetzungen_pflicht,
						modul.vorraussetzungen_wünschenswert,
						[bereich.value for bereich in modul.studiengangsbereiche_cs_master],
					)
				)

			cursor.executemany(
				"""
				INSERT INTO moduls (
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
				) VALUES (
					%s, %s, %s, %s, %s,
					%s, %s, %s, %s, %s,
					%s
				)
				ON CONFLICT (nummer)
				DO UPDATE SET
					titel = EXCLUDED.titel,
					turnus = EXCLUDED.turnus,
					leistungspunkte = EXCLUDED.leistungspunkte,
					pruefungsform = EXCLUDED.pruefungsform,
					benotet = EXCLUDED.benotet,
					art = EXCLUDED.art,
					beschreibung = EXCLUDED.beschreibung,
					vorraussetzungen_pflicht = EXCLUDED.vorraussetzungen_pflicht,
					vorraussetzungen_wuenschenswert = EXCLUDED.vorraussetzungen_wuenschenswert,
					studiengangsbereiche = EXCLUDED.studiengangsbereiche,
					updated_at = NOW()
				""",
				rows,
			)


def main() -> None:
	references = discover_module_references()
	print(f"Found {len(references)} URL references across LP x Studiengangsbereich combinations.")

	unique_urls = unique_urls_from_references(references)
	print(f"Resolved to {len(unique_urls)} unique module description URLs.")

	html_by_url = fetch_module_html(unique_urls)
	print(f"Fetched {len(html_by_url)} module description pages.")

	modules_by_nummer = create_module_objects(references, html_by_url)
	print(f"Loaded and merged {len(modules_by_nummer)} unique modules by nummer.")

	save_modules_to_postgres(modules_by_nummer)
	print(f"Saved {len(modules_by_nummer)} modules to PostgreSQL table 'moduls'.")

	for modul in modules_by_nummer.values():
		print(modul)


if __name__ == "__main__":
	main()




