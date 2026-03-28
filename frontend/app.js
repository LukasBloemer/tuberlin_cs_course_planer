import { renderFilterPanel } from "./components/FilterPanel.js";
import { renderModuleList } from "./components/ModuleList.js";
import { renderSelectedModulesPanel } from "./components/SelectedModulesPanel.js";
import { renderStats } from "./components/StatsBar.js";
import {
  CUSTOM_MODULES_STORAGE_KEY,
  PLAN_MODULE_IDS_STORAGE_KEY,
} from "./constants.js";
import { loadArrayFromStorage, saveToStorage } from "./utils/storage.js";
import {
  getStudyPlanStateSnapshot,
  loadStudyPlanStateSnapshot,
  renderStudyPlan,
} from "./components/StudyPlan.js";

const filterPanelRoot = document.querySelector("#filters-panel");
const moduleListRoot = document.querySelector("#module-list");
const selectedModulesRoot = document.querySelector("#selected-modules-root");
const statsRoot = document.querySelector("#stats-bar");
const studyPlanRoot = document.querySelector("#study-plan-root");
const studyPlanModal = document.querySelector("#study-plan-modal");
const studyPlanBackdrop = document.querySelector("#study-plan-modal-backdrop");
const openStudyPlanButton = document.querySelector("#open-study-plan-button");
const closeStudyPlanButton = document.querySelector("#close-study-plan-button");
const savePlanButton = document.querySelector("#save-plan-button");
const loadPlanButton = document.querySelector("#load-plan-button");
const loadPlanInput = document.querySelector("#load-plan-input");

const defaultState = {
  search: "",
  lp: [],
  turnus: [],
  art: [],
  pruefungsform: [],
  studiengangsbereich: [],
  benotet: "",
};

let state = { ...defaultState };
let filterOptions = {
  leistungspunkte: [],
  turnus: [],
  art: [],
  pruefungsform: [],
  studiengangsbereiche: [],
};
let allModules = [];
let currentModules = [];
let plannedModuleIds = loadArrayFromStorage(PLAN_MODULE_IDS_STORAGE_KEY);
let customModules = loadArrayFromStorage(CUSTOM_MODULES_STORAGE_KEY);

function savePlannedModuleIds() {
  saveToStorage(PLAN_MODULE_IDS_STORAGE_KEY, plannedModuleIds);
}

function saveCustomModules() {
  saveToStorage(CUSTOM_MODULES_STORAGE_KEY, customModules);
}

function getCombinedModules() {
  return [...allModules, ...customModules];
}

function setStudyPlanModalOpen(open) {
  if (!studyPlanModal) return;

  studyPlanModal.classList.toggle("hidden", !open);
  studyPlanModal.setAttribute("aria-hidden", open ? "false" : "true");

  if (open) {
    renderStudyPlan(studyPlanRoot, getCombinedModules(), plannedModuleIds, (nextPlannedIds) => {
      plannedModuleIds = nextPlannedIds;
      savePlannedModuleIds();
      renderViews();
    });
  }
}

function savePlanToFile() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    plannedModuleIds,
    customModules,
    studyPlanState: getStudyPlanStateSnapshot(),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "modulplaner-study-plan.json";
  link.click();
  URL.revokeObjectURL(url);
}

async function loadPlanFromFile(file) {
  if (!file) return;

  const content = await file.text();
  const parsed = JSON.parse(content);

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid file format.");
  }

  const nextCustomModules = Array.isArray(parsed.customModules) ? parsed.customModules : [];
  const nextPlannedIds = Array.isArray(parsed.plannedModuleIds) ? parsed.plannedModuleIds : [];

  customModules = nextCustomModules;
  saveCustomModules();

  plannedModuleIds = nextPlannedIds;
  savePlannedModuleIds();

  loadStudyPlanStateSnapshot(parsed.studyPlanState || {});
  renderViews();
}

async function fetchFilterOptions() {
  const response = await fetch("/api/filters");
  if (!response.ok) {
    throw new Error(`Failed to load filters: ${response.status}`);
  }
  return response.json();
}

function toQueryString(filters) {
  const params = new URLSearchParams();

  if (filters.search) params.set("search", filters.search);
  filters.lp.forEach((value) => params.append("lp", String(value)));
  filters.turnus.forEach((value) => params.append("turnus", value));
  filters.art.forEach((value) => params.append("art", value));
  filters.pruefungsform.forEach((value) => params.append("pruefungsform", value));
  filters.studiengangsbereich.forEach((value) => params.append("studiengangsbereich", value));
  if (filters.benotet) params.set("benotet", filters.benotet);

  return params.toString();
}

async function fetchModules() {
  const query = toQueryString(state);
  const response = await fetch(`/api/modules?${query}`);
  if (!response.ok) {
    throw new Error(`Failed to load modules: ${response.status}`);
  }
  return response.json();
}

async function fetchAllModules() {
  const response = await fetch("/api/modules");
  if (!response.ok) {
    throw new Error(`Failed to load all modules: ${response.status}`);
  }
  return response.json();
}

async function refresh() {
  moduleListRoot.innerHTML = '<div class="loading">Loading modules...</div>';
  currentModules = await fetchModules();
  renderViews();
}

function renderViews() {
  const plannedSet = new Set(plannedModuleIds);
  const combinedModules = getCombinedModules();
  const allById = new Map(combinedModules.map((item) => [item.nummer, item]));

  plannedModuleIds = plannedModuleIds.filter((moduleId) => allById.has(moduleId));
  savePlannedModuleIds();

  const selectedModules = plannedModuleIds.map((moduleId) => allById.get(moduleId)).filter(Boolean);

  renderStats(statsRoot, currentModules, state);
  renderModuleList(moduleListRoot, currentModules, {
    plannedModuleIds: plannedSet,
    onAddToPlan: (moduleId) => {
      if (plannedSet.has(moduleId)) return;
      plannedModuleIds.push(moduleId);
      savePlannedModuleIds();
      renderViews();
    },
  });

  renderSelectedModulesPanel(selectedModulesRoot, selectedModules, (moduleId) => {
    plannedModuleIds = plannedModuleIds.filter((item) => item !== moduleId);
    savePlannedModuleIds();
    renderViews();
  }, (payload) => {
    const newId = `custom-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const isMasterThesis = payload.art === "master thesis";
    const isErasmus = payload.studiengebiet === "erasmus-anrechenbar";
    let studiengangsbereiche = [];

    if (isMasterThesis) {
      studiengangsbereiche = ["Master Thesis"];
    } else if (isErasmus) {
      studiengangsbereiche = ["Erasmus anrechenbar"];
    }

    const customModule = {
      nummer: newId,
      titel: payload.titel,
      leistungspunkte: payload.leistungspunkte,
      turnus: payload.turnus,
      art: payload.art,
      pruefungsform: "sonstige",
      benotet: true,
      beschreibung: "",
      studiengangsbereiche,
    };

    customModules.push(customModule);
    saveCustomModules();

    if (!plannedModuleIds.includes(newId)) {
      plannedModuleIds.push(newId);
      savePlannedModuleIds();
    }

    renderViews();
  });

  if (openStudyPlanButton) {
    openStudyPlanButton.textContent = `Open Study Plan (${selectedModules.length})`;
  }

  if (studyPlanModal && !studyPlanModal.classList.contains("hidden")) {
    renderStudyPlan(studyPlanRoot, combinedModules, plannedModuleIds, (nextPlannedIds) => {
      plannedModuleIds = nextPlannedIds;
      savePlannedModuleIds();
      renderViews();
    });
  }
}

function rerenderFilters() {
  renderFilterPanel(
    filterPanelRoot,
    filterOptions,
    state,
    async (nextState) => {
      state = nextState;
      await refresh();
    },
    async () => {
      state = { ...defaultState };
      rerenderFilters();
      await refresh();
    }
  );
}

async function init() {
  try {
    if (openStudyPlanButton) {
      openStudyPlanButton.addEventListener("click", () => setStudyPlanModalOpen(true));
    }
    if (closeStudyPlanButton) {
      closeStudyPlanButton.addEventListener("click", () => setStudyPlanModalOpen(false));
    }
    if (studyPlanBackdrop) {
      studyPlanBackdrop.addEventListener("click", () => setStudyPlanModalOpen(false));
    }
    if (savePlanButton) {
      savePlanButton.addEventListener("click", () => savePlanToFile());
    }
    if (loadPlanButton && loadPlanInput) {
      loadPlanButton.addEventListener("click", () => loadPlanInput.click());
      loadPlanInput.addEventListener("change", async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
          await loadPlanFromFile(file);
        } catch (error) {
          console.error(error);
          window.alert("Could not load plan file. Please check the file format.");
        }

        loadPlanInput.value = "";
      });
    }
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        setStudyPlanModalOpen(false);
      }
    });

    filterOptions = await fetchFilterOptions();
    allModules = await fetchAllModules();
    rerenderFilters();
    await refresh();
  } catch (error) {
    moduleListRoot.innerHTML = `<div class="loading">Error: ${error.message}</div>`;
  }
}

init();
