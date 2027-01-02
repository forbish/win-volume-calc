import {
  formatCapacity, integerBytes, resizeCapacity, supportsOperation,
  formatUnits, testedCeiling, defaultUnit, bytesFor, preview, previewFree,
} from "./calc.mjs?v=28bd692b0432";

const $ = (id) => document.getElementById(id);
let result;

// Keep the native options accessible and show only the compact value over the closed control.
for (const id of ["unit", "capacity-unit", "allocation"]) {
  const short = document.createElement("span");
  short.className = "short-unit";
  short.setAttribute("aria-hidden", "true");
  $(id).parentElement.append(short);
}

function read(id, parse) {
  const field = $(id);
  try {
    return parse(field.value);
  } catch (error) {
    error.field ??= id;
    throw error;
  }
}

function readTarget(amount) {
  const unit = $("unit").value;
  const goal = bytesFor(amount, unit);
  if (!goal) throw Error("Target volume capacity must be greater than zero.");
  return goal;
}

let copyTimer;
function resetCopy() {
  clearTimeout(copyTimer);
  $("copy").textContent = "Copy";
}

function updateAllocation(fileSystem, goal, existing) {
  const allocation = $("allocation");
  const selectedDefault = !existing && goal ? defaultUnit(fileSystem, goal) : null;
  const prefix = goal > testedCeiling ? "Suggested" : "Default";
  const auto = existing ? "existing" : prefix + selectedDefault;
  if (allocation.dataset.fs !== fileSystem || allocation.dataset.auto !== auto) {
    const previous = allocation.dataset.fs === fileSystem && allocation.dataset.auto !== "existing"
      ? Number(allocation.value) : 0;
    allocation.dataset.fs = fileSystem;
    allocation.dataset.auto = auto;
    const units = formatUnits[fileSystem].map(kib => {
      const [amount, name, unit] = kib < 1 ? [512, "Byte", "B"]
        : kib >= 1024 ? [kib / 1024, "Megabyte", "MB"] : [kib, "Kilobyte", "KB"];
      const short = amount + " " + unit;
      const isDefault = kib === selectedDefault;
      const label = amount + " " + name + (amount === 1 ? "" : "s") + " (" + short + ")";
      const option = new Option(label + (isDefault ? " — " + prefix : ""), isDefault ? "0" : String(kib));
      option.dataset.short = isDefault ? prefix + " (" + short + ")" : short;
      return option;
    });
    if (!existing && !selectedDefault) units.unshift(new Option("Choose size", "0"));
    allocation.replaceChildren(...units);
    allocation.value = existing ? "4" : String(previous === selectedDefault ? 0 : previous);
  }
}

const headings = {create: "Disk Management", shrink: "Amount to shrink", expand: "Amount to expand"};
const prompts = {
  amount: "Enter the target volume capacity.",
  current: "Enter the size before shrink in MB.",
  available: "Enter the available shrink space in MB.",
  "capacity-bytes": "Enter the current capacity.",
};

function configureFields(mode) {
  const create = mode === "create";
  const shrink = mode === "shrink";
  const filesystem = $("filesystem");
  for (const option of filesystem.options) {
    const disabled = !supportsOperation(option.value, mode);
    if (option.disabled !== disabled) option.hidden = option.disabled = disabled;
  }
  if (!supportsOperation(filesystem.value, mode)) filesystem.value = "ntfs";
  $("allocation-field").hidden = !create && filesystem.value !== "ntfs";
  $("allocation-label").textContent = create ? "Allocation unit size" : "Existing allocation unit size";
  $("current-field").hidden = create;
  $("shrink-fields").hidden = !shrink;
  $("capacity-field").hidden = mode !== "expand";
  $("current-label").textContent = filesystem.value === "exfat" ? "Capacity before shrink" : "Total size before shrink";
  $("capacity-bytes").inputMode = $("capacity-unit").value === "B" ? "numeric" : "decimal";
  return filesystem.value;
}

function updateLabels() {
  const allocation = $("allocation");
  for (const select of [allocation, $("unit"), $("capacity-unit")]) {
    const option = select.selectedOptions[0];
    if (!option) continue;
    const label = select.parentElement.querySelector(".short-unit");
    const value =
      select === allocation ? option.dataset.short ?? option.text : select.value;
    if (label.textContent !== value) label.textContent = value;
  }
}

function calculateFields(mode, fileSystem, goal) {
  const allocationKiB = Number($("allocation").value);
  if (mode === "create") return formatCapacity(goal, fileSystem, allocationKiB);
  if (mode === "shrink") {
    const currentMiB = read("current", integerBytes);
    const availableMiB = read("available", integerBytes);
    return resizeCapacity({goal, fileSystem, currentMiB, availableMiB, allocationKiB});
  }
  const unit = $("capacity-unit").value;
  const capacity = read("capacity-bytes", value => bytesFor(value, unit));
  return resizeCapacity({goal, fileSystem, capacity, allocationKiB});
}

function renderResult(next, message = "") {
  result = next;
  $("status").textContent = message;
  $("result-panel").hidden = $("drive-preview").hidden = !next;
  $("copy").disabled = !next?.inputMiB;
  $("result").textContent = !next ? "" : next.inputMiB ? next.inputMiB.toLocaleString("en-US") + " MB" : "No change";
  if (!next) return;

  const {total: capacity, free} = next;
  const mode = $("mode").value;
  const estimate = next.goal > testedCeiling && !next.measured;
  $("result-heading").textContent = estimate
    ? {create: "Estimated partition size", shrink: "Estimated shrink amount", expand: "Estimated expansion amount"}[mode]
    : headings[mode];
  const shrink = next.availableMiB != null;
  $("preview").textContent = preview(free) + " free of " + preview(capacity);
  const percent = 100 * Number(capacity - free) / Number(capacity);
  $("space-used").setAttribute("aria-valuenow", percent.toFixed(2));
  $("space-used-fill").style.width = percent + "%";
  $("drive-preview").title = shrink
    ? "Example based on shrinkable space. Unmovable files can leave more free space than shown."
    : estimate ? "Estimated capacity. Free space is illustrative for this untested configuration."
    : "Example of a freshly formatted volume.";
}

function update(event) {
  resetCopy();
  for (const field of document.querySelectorAll("[aria-invalid]")) {
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-errormessage");
  }
  const mode = $("mode").value;
  const fileSystem = !event || ["mode", "filesystem", "capacity-unit"].includes(event.target.id)
    ? configureFields(mode) : $("filesystem").value;
  const missing = Object.keys(prompts).find(id => {
    const field = $(id);
    return !field.closest("[hidden]") && (!field.value || field.value.endsWith("."));
  });
  try {
    let goal = null;
    try {
      if (missing !== "amount") goal = read("amount", readTarget);
    } finally {
      if (!$("allocation-field").hidden) updateAllocation(fileSystem, goal, mode !== "create");
      updateLabels();
    }
    if (missing) return renderResult(null, prompts[missing]);
    const next = calculateFields(mode, fileSystem, goal);
    renderResult({...next, free: previewFree(next, fileSystem)});
  } catch (error) {
    if (error.field) {
      $(error.field).setAttribute("aria-invalid", "true");
      $(error.field).setAttribute("aria-errormessage", "status");
    }
    renderResult(null, error.message);
  }
}

for (const field of document.querySelectorAll("input")) {
  const valid = () => field.inputMode === "decimal" ? /^\d*(?:\.\d*)?$/ : /^\d*$/;
  field.addEventListener("beforeinput", event => {
    if (event.inputType !== "insertText" || event.data?.length !== 1) return;
    const next = field.value.slice(0, field.selectionStart) + event.data + field.value.slice(field.selectionEnd);
    if (!valid().test(next)) event.preventDefault();
  });
  field.addEventListener("input", event => {
    if (/^\d{1,3}([, \u00a0\u202f])\d{3}(?:\1\d{3})*$/.test(field.value))
      field.value = field.value.replace(/\D/g, "");
    if (!valid().test(field.value)) field.value = "";
    update(event);
  });
}
for (const id of ["mode", "filesystem", "allocation", "unit", "capacity-unit"]) $(id).addEventListener("input", update);

$("copy").addEventListener("click", async () => {
  if (!result?.inputMiB || $("copy").disabled) return;
  const copied = result;
  try {
    await navigator.clipboard.writeText(String(copied.inputMiB));
    if (result !== copied) return;
    clearTimeout(copyTimer);
    $("status").textContent = "";
    $("copy").textContent = "Copied";
    copyTimer = setTimeout(resetCopy, 2000);
  } catch {
    if (result !== copied) return;
    resetCopy();
    $("status").textContent = "Copy manually: " + copied.inputMiB;
  }
});

const systemTheme = matchMedia("(prefers-color-scheme: dark)");
let appearance;
try { appearance = localStorage.getItem("partition-theme"); } catch {}

function renderTheme() {
  const dark = appearance === "dark" || (appearance !== "light" && systemTheme.matches);
  const theme = $("theme");
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const logo = document.querySelector("header img");
  const icon = logo.src.split("#")[0] + "#" + document.documentElement.dataset.theme;
  logo.src = icon;
  const label = dark ? "Switch to light appearance" : "Switch to dark appearance";
  theme.setAttribute("aria-label", label);
  theme.title = label;
}

$("theme").addEventListener("click", () => {
  appearance = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("partition-theme", appearance); } catch {}
  renderTheme();
});
systemTheme.addEventListener("change", renderTheme);
renderTheme();
update();

if (window === window.top && navigator.maxTouchPoints > 0 &&
    !navigator.standalone && !matchMedia("(display-mode: standalone)").matches &&
    CSS.supports("-webkit-touch-callout", "none") && CSS.supports("height", "100lvh")) {
  const root = document.documentElement;
  const main = document.querySelector("main");
  const viewport = window.visualViewport;
  let active = true;
  let frame;
  const canPosition = () => active && (!viewport || viewport.scale === 1);

  function revealFocus(control) {
    if (control !== document.activeElement || !main.contains(control)) return;
    const bounds = main.getBoundingClientRect();
    const field = control.getBoundingClientRect();
    const top = viewport?.offsetTop ?? 0;
    // Include the 2px focus outline and its 3px offset.
    const above = field.top - 5 - Math.max(bounds.top, top);
    const below = field.bottom + 5 - Math.min(bounds.bottom, top + (viewport?.height ?? innerHeight));
    if (above < 0 || below > 0) main.scrollTop += above < 0 ? Math.floor(above) : Math.ceil(below);
  }

  function restoreOffset() {
    if (window.scrollY !== 96) window.scrollTo(0, 96);
    if (window.scrollY !== 96) root.classList.remove("ios-wall");
  }

  function positionWall() {
    if (!canPosition()) return;
    if (!root.classList.contains("ios-wall")) root.classList.add("ios-wall");
    const pane = getComputedStyle(main);
    if (pane.position !== "fixed" || pane.overflowY !== "auto") {
      root.classList.remove("ios-wall");
      return;
    }
    // A software keyboard can cover the fixed pane without resizing the layout.
    const covered = viewport ? Math.max(0, innerHeight - viewport.offsetTop - viewport.height) : 0;
    main.style.setProperty("--covered-bottom", covered + "px");
    restoreOffset();
    const control = document.activeElement;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!canPosition() || !root.classList.contains("ios-wall")) return;
        revealFocus(control);
        restoreOffset();
      });
    });
  }

  positionWall();
  window.addEventListener("pagehide", () => { active = false; });
  window.addEventListener("pageshow", () => { active = true; positionWall(); });
  window.addEventListener("resize", positionWall);
  viewport?.addEventListener("resize", positionWall);
}
