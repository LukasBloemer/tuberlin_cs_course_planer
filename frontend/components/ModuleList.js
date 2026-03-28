import { renderModuleCard } from "./ModuleCard.js";

export function renderModuleList(root, modules, options = {}) {
  root.innerHTML = "";

  if (!modules.length) {
    const empty = document.createElement("div");
    empty.className = "loading";
    empty.textContent = "No modules found for the selected filters.";
    root.appendChild(empty);
    return;
  }

  modules.forEach((moduleItem) => {
    root.appendChild(renderModuleCard(moduleItem, options));
  });
}
