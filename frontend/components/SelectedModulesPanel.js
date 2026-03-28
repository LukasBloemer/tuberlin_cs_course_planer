import { TURNUS_OPTIONS } from "../constants.js";

export function renderSelectedModulesPanel(root, selectedModules, onRemove, onCreateCustom) {
  root.innerHTML = "";

  const turnusOptionsMarkup = TURNUS_OPTIONS
    .map((value) => {
      const label = value === "beides" ? "winter/sommer" : value;
      return `<option value="${value}">${label}</option>`;
    })
    .join("");

  const formWrap = document.createElement("section");
  formWrap.className = "custom-module-form";
  formWrap.innerHTML = `
    <h3>Create Custom Module</h3>
    <div class="custom-grid">
      <input id="custom-title" type="text" placeholder="Title" />
      <input id="custom-lp" type="number" min="1" step="1" placeholder="LP" />
      <select id="custom-turnus">
        ${turnusOptionsMarkup}
      </select>
      <select id="custom-art">
        <option value="vorlesung">vorlesung</option>
        <option value="seminar">seminar</option>
        <option value="projekt">projekt</option>
        <option value="master thesis">master thesis</option>
      </select>
      <select id="custom-studiengebiet">
        <option value="freie-wahl">freie wahl</option>
        <option value="erasmus-anrechenbar">erasmus anrechenbar</option>
      </select>
    </div>
    <button class="btn-primary" id="create-custom-module" type="button">Create + Add to Plan</button>
  `;

  formWrap.querySelector("#create-custom-module")?.addEventListener("click", () => {
    const titel = formWrap.querySelector("#custom-title")?.value.trim();
    const lpRaw = formWrap.querySelector("#custom-lp")?.value;
    const turnus = formWrap.querySelector("#custom-turnus")?.value;
    const art = formWrap.querySelector("#custom-art")?.value;
    const studiengebiet = formWrap.querySelector("#custom-studiengebiet")?.value;
    const leistungspunkte = Number(lpRaw);

    if (!titel || !Number.isFinite(leistungspunkte) || leistungspunkte <= 0) {
      return;
    }

    onCreateCustom({
      titel,
      leistungspunkte,
      turnus,
      art,
      studiengebiet,
    });

    formWrap.querySelector("#custom-title").value = "";
    formWrap.querySelector("#custom-lp").value = "";
    formWrap.querySelector("#custom-turnus").value = "beides";
    formWrap.querySelector("#custom-art").value = "vorlesung";
    formWrap.querySelector("#custom-studiengebiet").value = "freie-wahl";
  });

  root.appendChild(formWrap);

  if (!selectedModules.length) {
    const empty = document.createElement("div");
    empty.className = "selected-empty";
    empty.textContent = "No modules selected yet. Use Add to Plan in the browser list.";
    root.appendChild(empty);
    return;
  }

  selectedModules.forEach((moduleItem) => {
    const row = document.createElement("article");
    row.className = "selected-item";
    row.innerHTML = `
      <div>
        <strong>${moduleItem.titel}</strong>
        <div class="selected-item-meta">${moduleItem.leistungspunkte} LP • #${moduleItem.nummer}</div>
      </div>
      <button class="btn-muted selected-remove" type="button">Remove</button>
    `;

    row.querySelector(".selected-remove")?.addEventListener("click", () => {
      onRemove(moduleItem.nummer);
    });

    root.appendChild(row);
  });
}
