import { STUDY_PLAN_STORAGE_KEY } from "../constants.js";
import { loadObjectFromStorage, saveToStorage } from "../utils/storage.js";
import {
  canModuleBePlacedInSemester,
  compareByTurnusThenTitle,
  expectedTurnusForSemester,
  presentTurnus,
} from "../utils/turnus.js";

const FREE_CHOICE_STUDIENGEBIET = "Freie Wahl";
const MASTER_THESIS_STUDIENGEBIET = "Master Thesis";
const SPECIAL_STUDIENGEBIETE = new Set([FREE_CHOICE_STUDIENGEBIET, MASTER_THESIS_STUDIENGEBIET]);

const STUDIENGEBIETE = [
  "Data and Software Engineering / Data and Software Engineering",
  "Eingebettete Systeme und Rechnerarchitekturen / Embedded Systems and Computer Architectures",
  "Grundlagen der Informatik / Foundations of Computing",
  "Kognitive Systeme / Cognitive Systems",
  "Medientechnik und Mensch-Maschine-Interaktion / Digital Media and Human-Computer Interaction",
  "Verteilte Systeme und Netze / Distributed Systems and Networks",
  "Erasmus anrechenbar",
];

const COMPETENCE_TABLE_ROWS = [
  {
    id: "da",
    credits: 24,
    competence: "Data Analytics (DA)",
    slots: [
      { id: "da-core", label: "Machine Learning 1 or Machine Intelligence 1" },
      { id: "da-el-1", label: "DA Elective 1" },
      { id: "da-el-2", label: "DA Elective 2" },
      { id: "da-el-3", label: "DA Elective 3" },
    ],
  },
  {
    id: "sdm",
    credits: 18,
    competence: "Scalable Data Management (SDM)",
    slots: [
      { id: "sdm-core", label: "Database Technology" },
      { id: "sdm-el-1", label: "SDM Elective 1" },
      { id: "sdm-el-2", label: "SDM Elective 2" },
    ],
  },
  {
    id: "dsa",
    credits: 6,
    competence: "Domain Specific Application (DSA)",
    slots: [{ id: "dsa-el", label: "DSA Elective" }],
  },
  {
    id: "project",
    credits: 9,
    competence: "Project",
    slots: [{ id: "project-el", label: "Project Elective" }],
  },
  {
    id: "seminar",
    credits: 3,
    competence: "Seminar",
    slots: [{ id: "seminar-el", label: "Seminar Elective" }],
  },
  {
    id: "thesis",
    credits: 30,
    competence: "Thesis",
    slots: [{ id: "thesis", label: "Master's Thesis" }],
  },
];

const TOTAL_COMPETENCE_SLOTS = COMPETENCE_TABLE_ROWS.reduce((sum, row) => sum + row.slots.length, 0);

const CUSTOM_STUDIENGEBIET_LABELS = new Set(["custom", "freie wahl", "free choice"]);

let focusedRegularStudiengebiet = null;

function loadPlanState() {
  const parsed = loadObjectFromStorage(STUDY_PLAN_STORAGE_KEY, {});
  return {
    semesterCount: Math.max(1, Number(parsed.semesterCount) || 2),
    assignments: parsed.assignments || {},
    slotAssignments: parsed.slotAssignments || {},
  };
}

let planState = loadPlanState();

function getModuleStudiengebieteForCounting(moduleItem) {
  const values = Array.isArray(moduleItem.studiengangsbereiche) ? moduleItem.studiengangsbereiche : [];
  const normalized = values
    .map((item) => String(item || "").trim())
    .filter((item) => item.length > 0)
    .filter((item) => !CUSTOM_STUDIENGEBIET_LABELS.has(item.toLowerCase()));

  if (!normalized.length) {
    return [FREE_CHOICE_STUDIENGEBIET];
  }

  return normalized;
}

function getStudiengebietLpSummary(modules) {
  const totals = new Map();

  modules.forEach((moduleItem) => {
    const lp = Number(moduleItem.leistungspunkte) || 0;
    if (lp <= 0) return;

    const bereiche = getModuleStudiengebieteForCounting(moduleItem);
    bereiche.forEach((bereich) => {
      totals.set(bereich, (totals.get(bereich) || 0) + lp);
    });
  });

  return totals;
}

function sanitizeAssignments(plannedSet, allById) {
  Object.keys(planState.assignments).forEach((moduleId) => {
    if (!plannedSet.has(moduleId)) {
      delete planState.assignments[moduleId];
      return;
    }

    const moduleItem = allById.get(moduleId);
    const assignedSemester = planState.assignments[moduleId];
    if (!moduleItem || !canModuleBePlacedInSemester(moduleItem, assignedSemester)) {
      delete planState.assignments[moduleId];
    }
  });

  Object.keys(planState.slotAssignments).forEach((slotId) => {
    const moduleId = planState.slotAssignments[slotId];
    if (!plannedSet.has(moduleId) || !allById.has(moduleId)) {
      delete planState.slotAssignments[slotId];
    }
  });

}

function savePlanState() {
  saveToStorage(STUDY_PLAN_STORAGE_KEY, planState);
}

export function getStudyPlanStateSnapshot() {
  return JSON.parse(JSON.stringify(planState));
}

export function loadStudyPlanStateSnapshot(snapshot) {
  const safe = snapshot && typeof snapshot === "object" ? snapshot : {};

  planState = {
    semesterCount: Math.max(1, Number(safe.semesterCount) || 2),
    assignments: safe.assignments && typeof safe.assignments === "object" ? safe.assignments : {},
    slotAssignments:
      safe.slotAssignments && typeof safe.slotAssignments === "object" ? safe.slotAssignments : {},
  };

  savePlanState();
}

function draggableModuleCard(moduleItem, compact = false, onRemoveFromPlan = null, inCompetenceSlot = false) {
  const card = document.createElement("div");
  card.className = compact ? "plan-card compact" : "plan-card";
  if (inCompetenceSlot) {
    card.classList.add("plan-card-in-slot");
  }
  card.draggable = true;
  card.dataset.moduleId = moduleItem.nummer;
  const turnusLabel = presentTurnus(moduleItem);
  card.innerHTML = `
    <div class="plan-card-head">
      <strong>${moduleItem.titel}</strong>
      <div class="plan-card-actions">
        ${inCompetenceSlot ? '<span class="plan-slot-indicator" title="Assigned in competence slot table">slot</span>' : ""}
        ${onRemoveFromPlan ? '<button type="button" class="plan-remove">x</button>' : ""}
      </div>
    </div>
    <span>${moduleItem.leistungspunkte} LP</span>
    <span class="turnus-badge turnus-${turnusLabel.replace("/", "-")}">${turnusLabel}</span>
  `;

  card.addEventListener("dragstart", (event) => {
    event.dataTransfer.setData("text/plain", moduleItem.nummer);
    event.dataTransfer.effectAllowed = "move";
  });

  if (onRemoveFromPlan) {
    card.querySelector(".plan-remove")?.addEventListener("click", (event) => {
      event.stopPropagation();
      onRemoveFromPlan(moduleItem.nummer);
    });
  }

  return card;
}

function setDropHandlers(targetEl, onDropModuleId) {
  targetEl.addEventListener("dragover", (event) => {
    event.preventDefault();
    targetEl.classList.add("drop-active");
  });

  targetEl.addEventListener("dragleave", () => {
    targetEl.classList.remove("drop-active");
  });

  targetEl.addEventListener("drop", (event) => {
    event.preventDefault();
    targetEl.classList.remove("drop-active");
    const moduleId = event.dataTransfer.getData("text/plain");
    if (moduleId) {
      onDropModuleId(moduleId);
    }
  });
}

export function renderStudyPlan(root, allModules, plannedModuleIds, onPlannedModuleIdsChange) {
  root.innerHTML = "";

  const allById = new Map(allModules.map((item) => [item.nummer, item]));
  const assignments = planState.assignments;
  const slotAssignments = planState.slotAssignments;
  const plannedSet = new Set(plannedModuleIds);

  sanitizeAssignments(plannedSet, allById);

  const plannedModules = plannedModuleIds.map((moduleId) => allById.get(moduleId)).filter(Boolean);
  const semesterAssignedModules = plannedModules.filter((moduleItem) => Boolean(assignments[moduleItem.nummer]));
  const assignedToTable = new Set(Object.values(slotAssignments));
  const semesterTotalLp = Object.keys(assignments).reduce((sum, moduleId) => {
    const moduleItem = allById.get(moduleId);
    return sum + (moduleItem ? moduleItem.leistungspunkte : 0);
  }, 0);

  const wrapper = document.createElement("div");
  wrapper.className = "study-plan-wrap";

  const toolbar = document.createElement("div");
  toolbar.className = "study-plan-toolbar";
  toolbar.innerHTML = `
    <div>
      <strong>Plan semesters</strong>
      <p class="study-plan-hint">Semester 1 is winter. Only winter or winter/sommer modules in winter semesters and sommer or winter/sommer modules in sommer semesters.</p>
    </div>
    <button class="btn-primary" type="button" id="add-semester">+ Add Semester</button>
  `;
  wrapper.appendChild(toolbar);

  const restrictionMessage = document.createElement("p");
  restrictionMessage.className = "study-plan-restriction-message";
  wrapper.appendChild(restrictionMessage);

  const poolSection = document.createElement("section");
  poolSection.className = "plan-pool";
  poolSection.innerHTML = `<h3>Semester Pool</h3>`;

  const poolDrop = document.createElement("div");
  poolDrop.className = "plan-pool-drop";
  poolDrop.innerHTML = "<p class='study-plan-hint'>Drop here to unassign from semester. Use x to remove from plan.</p>";

  const unassigned = plannedModules
    .filter((moduleItem) => !assignments[moduleItem.nummer])
    .sort(compareByTurnusThenTitle);
  unassigned.forEach((moduleItem) => {
    poolDrop.appendChild(
      draggableModuleCard(moduleItem, false, (moduleId) => {
        const next = plannedModuleIds.filter((item) => item !== moduleId);
        delete planState.assignments[moduleId];
        savePlanState();
        onPlannedModuleIdsChange(next);
      }, assignedToTable.has(moduleItem.nummer))
    );
  });

  setDropHandlers(poolDrop, (moduleId) => {
    if (!allById.has(moduleId) || !plannedSet.has(moduleId)) return;
    delete planState.assignments[moduleId];
    savePlanState();
    renderStudyPlan(root, allModules, plannedModuleIds, onPlannedModuleIdsChange);
  });

  poolSection.appendChild(poolDrop);
  wrapper.appendChild(poolSection);

  const table = document.createElement("table");
  table.className = "plan-table";
  table.innerHTML = `
    <thead>
      <tr>
        <th>Semester</th>
        <th>LP</th>
        <th>Modules</th>
      </tr>
    </thead>
  `;

  const body = document.createElement("tbody");
  for (let semester = 1; semester <= planState.semesterCount; semester += 1) {
    const expectedTurnus = expectedTurnusForSemester(semester);
    const semesterModuleIds = Object.keys(assignments).filter(
      (moduleId) => assignments[moduleId] === semester
    );

    const semesterModules = semesterModuleIds.map((moduleId) => allById.get(moduleId)).filter(Boolean);

    const lpSum = semesterModules.reduce((sum, moduleItem) => sum + moduleItem.leistungspunkte, 0);

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>Semester ${semester} <span class="semester-kind">(${expectedTurnus})</span></td>
      <td><span class="lp-pill">${lpSum} LP</span></td>
      <td></td>
    `;

    const dropCell = row.children[2];
    const zone = document.createElement("div");
    zone.className = "semester-drop-zone";

    semesterModules.forEach((moduleItem) => {
      zone.appendChild(
        draggableModuleCard(moduleItem, true, (moduleId) => {
          const next = plannedModuleIds.filter((item) => item !== moduleId);
          delete planState.assignments[moduleId];
          savePlanState();
          onPlannedModuleIdsChange(next);
        }, assignedToTable.has(moduleItem.nummer))
      );
    });

    setDropHandlers(zone, (moduleId) => {
      if (!allById.has(moduleId) || !plannedSet.has(moduleId)) return;
      const moduleItem = allById.get(moduleId);
      if (!moduleItem) return;

      if (!canModuleBePlacedInSemester(moduleItem, semester)) {
        restrictionMessage.textContent = `Cannot place '${moduleItem.titel}' in Semester ${semester}. Allowed: ${expectedTurnus} or winter/sommer.`;
        return;
      }

      restrictionMessage.textContent = "";
      planState.assignments[moduleId] = semester;
      savePlanState();
      renderStudyPlan(root, allModules, plannedModuleIds, onPlannedModuleIdsChange);
    });

    dropCell.appendChild(zone);
    body.appendChild(row);
  }

  table.appendChild(body);
  wrapper.appendChild(table);

  const semesterTotal = document.createElement("p");
  semesterTotal.className = "study-plan-hint";
  semesterTotal.innerHTML = `Total semester LP: <strong>${semesterTotalLp} LP</strong>`;
  wrapper.appendChild(semesterTotal);

  const competenceWrap = document.createElement("section");
  competenceWrap.className = "competence-wrap";
  const filledSlotCount = Object.keys(slotAssignments).length;
  competenceWrap.innerHTML = `
    <h3>Competence Slot Table</h3>
    <p class="study-plan-hint">Assign selected modules to your degree slots. Filled ${filledSlotCount}/${TOTAL_COMPETENCE_SLOTS} slots.</p>
  `;

  const tablePool = document.createElement("div");
  tablePool.className = "plan-pool-drop";
  tablePool.innerHTML = "<p class='study-plan-hint'>Table Pool: drop here to unassign from the slot table.</p>";

  plannedModules
    .filter((moduleItem) => !assignedToTable.has(moduleItem.nummer))
    .sort(compareByTurnusThenTitle)
    .forEach((moduleItem) => {
      tablePool.appendChild(draggableModuleCard(moduleItem, true));
    });

  setDropHandlers(tablePool, (moduleId) => {
    Object.keys(slotAssignments).forEach((slotId) => {
      if (slotAssignments[slotId] === moduleId) {
        delete slotAssignments[slotId];
      }
    });
    savePlanState();
    renderStudyPlan(root, allModules, plannedModuleIds, onPlannedModuleIdsChange);
  });

  competenceWrap.appendChild(tablePool);

  const competenceTable = document.createElement("table");
  competenceTable.className = "competence-table";
  competenceTable.innerHTML = `
    <thead>
      <tr>
        <th>Credit Points</th>
        <th>Competence</th>
        <th>Course Slot</th>
      </tr>
    </thead>
  `;

  const competenceBody = document.createElement("tbody");
  COMPETENCE_TABLE_ROWS.forEach((rowConfig) => {
    const row = document.createElement("tr");

    const creditsCell = document.createElement("td");
    creditsCell.textContent = `${rowConfig.credits} ECTS`;

    const competenceCell = document.createElement("td");
    competenceCell.textContent = rowConfig.competence;

    const slotsCell = document.createElement("td");
    const slotList = document.createElement("div");
    slotList.className = "slot-list";

    rowConfig.slots.forEach((slotConfig) => {
      const slotItem = document.createElement("div");
      slotItem.className = "slot-item";

      const slotLabel = document.createElement("div");
      slotLabel.className = "slot-label";
      slotLabel.textContent = slotConfig.label;
      slotItem.appendChild(slotLabel);

      const slotZone = document.createElement("div");
      slotZone.className = "slot-drop-zone";

      const assignedModuleId = slotAssignments[slotConfig.id];
      if (assignedModuleId) {
        const assignedModule = allById.get(assignedModuleId);
        if (assignedModule) {
          slotZone.appendChild(
            draggableModuleCard(assignedModule, true, () => {
              delete slotAssignments[slotConfig.id];
              savePlanState();
              renderStudyPlan(root, allModules, plannedModuleIds, onPlannedModuleIdsChange);
            })
          );
        }
      }

      setDropHandlers(slotZone, (moduleId) => {
        if (!plannedSet.has(moduleId) || !allById.has(moduleId)) return;

        Object.keys(slotAssignments).forEach((existingSlotId) => {
          if (slotAssignments[existingSlotId] === moduleId) {
            delete slotAssignments[existingSlotId];
          }
        });

        slotAssignments[slotConfig.id] = moduleId;
        savePlanState();
        renderStudyPlan(root, allModules, plannedModuleIds, onPlannedModuleIdsChange);
      });

      slotItem.appendChild(slotZone);
      slotList.appendChild(slotItem);
    });

    slotsCell.appendChild(slotList);
    row.appendChild(creditsCell);
    row.appendChild(competenceCell);
    row.appendChild(slotsCell);
    competenceBody.appendChild(row);
  });

  competenceTable.appendChild(competenceBody);
  competenceWrap.appendChild(competenceTable);
  wrapper.appendChild(competenceWrap);

  const studiengebietWrap = document.createElement("section");
  studiengebietWrap.className = "competence-wrap";
  studiengebietWrap.innerHTML = `
    <h3>Studiengebiet LP Summary</h3>
    <p class="study-plan-hint">Counts only modules assigned to a semester. Click a normal Studiengebiet to focus it into a view with just that area and Others.</p>
  `;

  const studiengebietTotals = getStudiengebietLpSummary(semesterAssignedModules);
  const knownGebiete = [...STUDIENGEBIETE, FREE_CHOICE_STUDIENGEBIET, MASTER_THESIS_STUDIENGEBIET];
  const additionalGebiete = [...studiengebietTotals.keys()]
    .filter((gebiet) => !knownGebiete.includes(gebiet))
    .sort((a, b) => a.localeCompare(b));

  const gebieteToRender = [
    ...STUDIENGEBIETE,
    ...additionalGebiete,
    MASTER_THESIS_STUDIENGEBIET,
    FREE_CHOICE_STUDIENGEBIET,
  ]
    .sort((a, b) => {
      const lpA = studiengebietTotals.get(a) || 0;
      const lpB = studiengebietTotals.get(b) || 0;
      if (lpA !== lpB) {
        return lpB - lpA;
      }
      return a.localeCompare(b);
    })
    .filter((gebiet) => (studiengebietTotals.get(gebiet) || 0) > 0);

  if (!gebieteToRender.length) {
    const emptyHint = document.createElement("p");
    emptyHint.className = "study-plan-hint";
    emptyHint.textContent = "No Studiengebiete with LP yet. Assign modules to semesters to populate this summary.";
    studiengebietWrap.appendChild(emptyHint);
  }

  const regularGebiete = gebieteToRender.filter((gebiet) => !SPECIAL_STUDIENGEBIETE.has(gebiet));
  const specialGebiete = gebieteToRender.filter((gebiet) => SPECIAL_STUDIENGEBIETE.has(gebiet));

  if (focusedRegularStudiengebiet && !regularGebiete.includes(focusedRegularStudiengebiet)) {
    focusedRegularStudiengebiet = null;
  }

  const appendGebietCards = (container, gebiete) => {
    gebiete.forEach((gebiet) => {
      const lpSum = studiengebietTotals.get(gebiet) || 0;
      const card = document.createElement("div");
      card.className = "gebiet-card";
      card.innerHTML = `
        <div class="gebiet-card-header">
          <strong>${gebiet}</strong>
          <span class="lp-pill">${lpSum} LP</span>
        </div>
      `;
      container.appendChild(card);
    });
  };

  if (regularGebiete.length) {
    if (focusedRegularStudiengebiet) {
      const focusGrid = document.createElement("div");
      focusGrid.className = "gebiet-grid";

      let focusedLp = 0;
      let othersLp = 0;

      semesterAssignedModules.forEach((moduleItem) => {
        const lp = Number(moduleItem.leistungspunkte) || 0;
        if (lp <= 0) return;

        const bereiche = getModuleStudiengebieteForCounting(moduleItem);
        const regularBereiche = bereiche.filter((bereich) => !SPECIAL_STUDIENGEBIETE.has(bereich));

        if (regularBereiche.includes(focusedRegularStudiengebiet)) {
          focusedLp += lp;
          return;
        }

        if (regularBereiche.length > 0) {
          othersLp += lp;
        }
      });

      const focusedCard = document.createElement("div");
      focusedCard.className = "gebiet-card gebiet-card-focusable gebiet-card-focused";
      focusedCard.title = "Click to clear focus";
      focusedCard.innerHTML = `
        <div class="gebiet-card-header">
          <strong>${focusedRegularStudiengebiet}</strong>
          <span class="lp-pill">${focusedLp} LP</span>
        </div>
      `;
      focusedCard.addEventListener("click", () => {
        focusedRegularStudiengebiet = null;
        renderStudyPlan(root, allModules, plannedModuleIds, onPlannedModuleIdsChange);
      });

      const othersCard = document.createElement("div");
      othersCard.className = "gebiet-card";
      othersCard.innerHTML = `
        <div class="gebiet-card-header">
          <strong>Others</strong>
          <span class="lp-pill">${othersLp} LP</span>
        </div>
      `;

      focusGrid.appendChild(focusedCard);
      if (othersLp > 0) {
        focusGrid.appendChild(othersCard);
      }

      studiengebietWrap.appendChild(focusGrid);
    } else {
      const regularGrid = document.createElement("div");
      regularGrid.className = "gebiet-grid";

      regularGebiete.forEach((gebiet) => {
        const lpSum = studiengebietTotals.get(gebiet) || 0;
        const card = document.createElement("div");
        card.className = "gebiet-card gebiet-card-focusable";
        card.title = "Click to focus this Studiengebiet";
        card.innerHTML = `
          <div class="gebiet-card-header">
            <strong>${gebiet}</strong>
            <span class="lp-pill">${lpSum} LP</span>
          </div>
        `;
        card.addEventListener("click", () => {
          focusedRegularStudiengebiet = gebiet;
          renderStudyPlan(root, allModules, plannedModuleIds, onPlannedModuleIdsChange);
        });
        regularGrid.appendChild(card);
      });

      studiengebietWrap.appendChild(regularGrid);
    }
  }

  if (specialGebiete.length) {
    const specialLabel = document.createElement("p");
    specialLabel.className = "gebiet-separator";
    specialLabel.textContent = "Special categories";
    studiengebietWrap.appendChild(specialLabel);

    const specialGrid = document.createElement("div");
    specialGrid.className = "gebiet-grid gebiet-grid-special";
    appendGebietCards(specialGrid, specialGebiete);
    studiengebietWrap.appendChild(specialGrid);
  }

  wrapper.appendChild(studiengebietWrap);

  wrapper.insertBefore(competenceWrap, poolSection);

  root.appendChild(wrapper);

  wrapper.querySelector("#add-semester").addEventListener("click", () => {
    planState.semesterCount += 1;
    savePlanState();
    renderStudyPlan(root, allModules, plannedModuleIds, onPlannedModuleIdsChange);
  });
}
