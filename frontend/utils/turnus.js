export function expectedTurnusForSemester(semester) {
  return semester % 2 === 1 ? "winter" : "sommer";
}

export function canModuleBePlacedInSemester(moduleItem, semester) {
  const normalized = String(moduleItem.turnus || "").toLowerCase();
  if (normalized === "beides" || normalized === "winter/sommer") return true;
  return normalized === expectedTurnusForSemester(semester);
}

export function presentTurnus(moduleItem) {
  const normalized = String(moduleItem.turnus || "").trim().toLowerCase();
  if (normalized === "beides" || normalized === "winter/sommer") return "winter/sommer";
  if (normalized === "winter") return "winter";
  if (normalized === "sommer") return "sommer";
  return normalized || "unknown";
}

export function compareByTurnusThenTitle(a, b) {
  const rank = {
    winter: 1,
    sommer: 2,
    "winter/sommer": 3,
    unknown: 4,
  };

  const turnusA = presentTurnus(a);
  const turnusB = presentTurnus(b);
  const rankA = rank[turnusA] ?? 4;
  const rankB = rank[turnusB] ?? 4;

  if (rankA !== rankB) {
    return rankA - rankB;
  }

  return String(a.titel || "").localeCompare(String(b.titel || ""));
}
