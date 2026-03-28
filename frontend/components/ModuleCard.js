import { presentTurnus } from "../utils/turnus.js";

function appendLinkedText(target, text) {
  const value = String(text || "");
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  let lastIndex = 0;

  value.replace(urlRegex, (url, _group, index) => {
    if (index > lastIndex) {
      target.append(document.createTextNode(value.slice(lastIndex, index)));
    }

    const link = document.createElement("a");
    link.href = url;
    link.textContent = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "module-link-inline";
    target.append(link);

    lastIndex = index + url.length;
    return url;
  });

  if (lastIndex < value.length) {
    target.append(document.createTextNode(value.slice(lastIndex)));
  }
}

export function renderModuleCard(moduleItem, options = {}) {
  const card = document.createElement("article");
  card.className = "module-card";
  const description = moduleItem.beschreibung || "No description available.";
  const needsClamp = description.length > 320;
  const moduleUrl = typeof moduleItem.url === "string" ? moduleItem.url : "";
  const plannedSet = options.plannedModuleIds || new Set();
  const isPlanned = plannedSet.has(moduleItem.nummer);
  const turnusLabel = presentTurnus(moduleItem);

  const bereiche = (moduleItem.studiengangsbereiche || [])
    .map((entry) => `<span class="tag secondary">${entry}</span>`)
    .join("");

  card.innerHTML = `
    <div class="module-head">
      <h3 class="module-title">${moduleItem.titel}</h3>
      <strong>${moduleItem.leistungspunkte} LP</strong>
    </div>
    <div class="meta">
      <span class="tag">${turnusLabel}</span>
      <span class="tag">${moduleItem.art}</span>
      <span class="tag">${moduleItem.pruefungsform}</span>
      <span class="tag">${moduleItem.benotet ? "benotet" : "unbenotet"}</span>
      <span class="tag">#${moduleItem.nummer}</span>
    </div>
    <div class="meta">${bereiche}</div>
    <p class="module-text${needsClamp ? " is-clamped" : ""}"></p>
    <div class="module-actions">
      <button class="btn-primary add-plan-button" type="button" ${isPlanned ? "disabled" : ""}>
        ${isPlanned ? "Added to Plan" : "Add to Plan"}
      </button>
      ${
        moduleUrl
          ? `<a class="module-link" href="${moduleUrl}" target="_blank" rel="noopener noreferrer">Open Module Page</a>`
          : ""
      }
    </div>
    ${
      needsClamp
        ? '<button class="description-toggle" type="button" aria-expanded="false">Show more</button>'
        : ""
    }
  `;

  const descriptionElement = card.querySelector(".module-text");
  appendLinkedText(descriptionElement, description);

  const addButton = card.querySelector(".add-plan-button");
  if (addButton) {
    addButton.addEventListener("click", () => {
      if (isPlanned || !options.onAddToPlan) return;
      options.onAddToPlan(moduleItem.nummer);
    });
  }

  const toggleButton = card.querySelector(".description-toggle");
  if (toggleButton) {
    const text = card.querySelector(".module-text");
    toggleButton.addEventListener("click", () => {
      const expanded = toggleButton.getAttribute("aria-expanded") === "true";
      toggleButton.setAttribute("aria-expanded", expanded ? "false" : "true");
      toggleButton.textContent = expanded ? "Show more" : "Show less";
      text.classList.toggle("is-clamped", expanded);
    });
  }

  return card;
}
