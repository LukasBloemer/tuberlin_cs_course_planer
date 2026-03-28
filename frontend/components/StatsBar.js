export function renderStats(root, modules, state) {
  root.innerHTML = "";

  const activeFilterCount = [
    state.search,
    state.lp.length,
    state.turnus.length,
    state.art.length,
    state.pruefungsform.length,
    state.studiengangsbereich.length,
    state.benotet,
  ].filter(Boolean).length;

  const wrapper = document.createElement("div");
  wrapper.className = "stats-bar";
  wrapper.innerHTML = `
    <div>
      <div class="stats-number">${modules.length}</div>
      <div>matching modules</div>
    </div>
    <div>active filters: <strong>${activeFilterCount}</strong></div>
  `;

  root.appendChild(wrapper);
}
