export function renderFilterPanel(root, filters, state, onApply, onReset) {
  root.innerHTML = "";

  const container = document.createElement("div");
  container.innerHTML = `
    <div class="filter-group">
      <label for="search">Search Title/Description</label>
      <input id="search" type="text" value="${state.search}" placeholder="e.g. machine learning" />
    </div>

    <div class="filter-group">
      <label for="lp">Leistungspunkte</label>
      <select id="lp" multiple></select>
      <small>Tip: click entries to toggle selection.</small>
    </div>

    <div class="filter-group">
      <label for="turnus">Turnus</label>
      <select id="turnus" multiple></select>
    </div>

    <div class="filter-group">
      <label for="art">Modulart</label>
      <select id="art" multiple></select>
    </div>

    <div class="filter-group">
      <label for="pruefungsform">Pruefungsform</label>
      <select id="pruefungsform" multiple></select>
    </div>

    <div class="filter-group">
      <label for="studiengangsbereich">Studiengangsbereich</label>
      <select id="studiengangsbereich" multiple></select>
    </div>

    <div class="filter-group">
      <label for="benotet">Benotet</label>
      <select id="benotet">
        <option value="">All</option>
        <option value="true">True</option>
        <option value="false">False</option>
      </select>
    </div>

    <div class="action-row">
      <button class="btn-primary" id="apply-filters">Apply</button>
      <button class="btn-muted" id="reset-filters">Reset</button>
    </div>
  `;

  root.appendChild(container);

  const setOptions = (selectEl, options, selectedValues) => {
    selectEl.innerHTML = "";
    options.forEach((value) => {
      const option = document.createElement("option");
      option.value = String(value);
      option.textContent = value === "beides" ? "winter/sommer" : String(value);
      option.selected = selectedValues.includes(String(value));
      selectEl.appendChild(option);
    });
  };

  setOptions(container.querySelector("#lp"), filters.leistungspunkte ?? [], state.lp.map(String));
  setOptions(container.querySelector("#turnus"), filters.turnus ?? [], state.turnus);
  setOptions(container.querySelector("#art"), filters.art ?? [], state.art);
  setOptions(container.querySelector("#pruefungsform"), filters.pruefungsform ?? [], state.pruefungsform);
  setOptions(
    container.querySelector("#studiengangsbereich"),
    filters.studiengangsbereiche ?? [],
    state.studiengangsbereich
  );

  const benotetSelect = container.querySelector("#benotet");
  benotetSelect.value = state.benotet ?? "";

  const getMultiValues = (id) => {
    const select = container.querySelector(id);
    return Array.from(select.selectedOptions).map((opt) => opt.value);
  };

  const collectState = () => ({
    search: container.querySelector("#search").value.trim(),
    lp: getMultiValues("#lp").map(Number),
    turnus: getMultiValues("#turnus"),
    art: getMultiValues("#art"),
    pruefungsform: getMultiValues("#pruefungsform"),
    studiengangsbereich: getMultiValues("#studiengangsbereich"),
    benotet: container.querySelector("#benotet").value,
  });

  const wireToggleSelect = (selectEl) => {
    selectEl.addEventListener("mousedown", (event) => {
      const option = event.target.closest("option");
      if (!option) return;

      event.preventDefault();
      option.selected = !option.selected;
      onApply(collectState());
    });
  };

  ["#lp", "#turnus", "#art", "#pruefungsform", "#studiengangsbereich"].forEach((id) => {
    wireToggleSelect(container.querySelector(id));
  });

  container.querySelector("#search").addEventListener("input", () => {
    onApply(collectState());
  });

  container.querySelector("#benotet").addEventListener("change", () => {
    onApply(collectState());
  });

  container.querySelector("#apply-filters").addEventListener("click", () => {
    onApply(collectState());
  });

  container.querySelector("#reset-filters").addEventListener("click", () => onReset());
}
