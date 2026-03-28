from __future__ import annotations
from dataclasses import dataclass, field
from enum import Enum


class Turnus(Enum):
	SOMMER = "sommer"
	WINTER = "winter"
	BEIDES = "beides"


class StudiengangsbereichCSMaster(Enum):
	DATA_AND_SOFTWARE_ENGINEERING = "Data and Software Engineering / Data and Software Engineering"
	EMBEDDED_SYSTEMS_AND_COMPUTER_ARCHITECTURES = "Eingebettete Systeme und Rechnerarchitekturen / Embedded Systems and Computer Architectures"
	FOUNDATIONS_OF_COMPUTING = "Grundlagen der Informatik / Foundations of Computing"
	COGNITIVE_SYSTEMS = "Kognitive Systeme / Cognitive Systems"
	DIGITAL_MEDIA_AND_HCI = "Medientechnik und Mensch-Maschine-Interaktion / Digital Media and Human-Computer Interaction"
	DISTRIBUTED_SYSTEMS_AND_NETWORKS = "Verteilte Systeme und Netze / Distributed Systems and Networks"

class Prüfungsform(Enum):
	PORTFOLIO = "portfolio"
	SCHRIFTLICHE_PRÜFUNG = "schriftliche_prüfung"
	MÜNDLICHE_PRÜFUNG = "mündliche_prüfung"
	KEINE = "keine"
	SONSTIGE = "sonstige"

class ModulArt(Enum):
	SEMINAR = "seminar"
	PROJEKT = "projekt"
	VORLESUNG = "vorlesung"


@dataclass
class Modul:
	titel: str
	turnus: Turnus
	leistungspunkte: int
	prüfungsform: Prüfungsform
	benotet: bool
	art: ModulArt
	beschreibung: str
	vorraussetzungen_pflicht: str
	vorraussetzungen_wünschenswert: str
	studiengangsbereiche_cs_master: list[StudiengangsbereichCSMaster] = field(default_factory=list)

	def __str__(self) -> str:
		bereiche = ", ".join(bereich.value for bereich in self.studiengangsbereiche_cs_master)
		if not bereiche:
			bereiche = "-"
		return (
			f"Modul(titel='{self.titel}', turnus={self.turnus.value}, lp={self.leistungspunkte}, "
			f"pruefungsform={self.prüfungsform.value}, benotet={self.benotet}, art={self.art.value}, "
			f"studiengangsbereiche=[{bereiche}])"
		)

