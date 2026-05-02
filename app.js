const STORAGE_KEY = "ketobuddy:v1";

const KETO_RATIOS = { fat: 0.70, protein: 0.25, carbs: 0.05 };
const CAL_PER_GRAM = { fat: 9, protein: 4, carbs: 4 };

const state = load() || { calorieGoal: 2000, foods: [] };

const els = {
  calorieGoal: document.getElementById("calorieGoal"),
  foodForm: document.getElementById("foodForm"),
  foodName: document.getElementById("foodName"),
  foodFat: document.getElementById("foodFat"),
  foodProtein: document.getElementById("foodProtein"),
  foodCarbs: document.getElementById("foodCarbs"),
  foodList: document.getElementById("foodList"),
  emptyMsg: document.getElementById("emptyMsg"),
  clearLog: document.getElementById("clearLog"),
};

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function targetGrams(goal) {
  return {
    fat: (goal * KETO_RATIOS.fat) / CAL_PER_GRAM.fat,
    protein: (goal * KETO_RATIOS.protein) / CAL_PER_GRAM.protein,
    carbs: (goal * KETO_RATIOS.carbs) / CAL_PER_GRAM.carbs,
  };
}

function totals() {
  return state.foods.reduce(
    (acc, f) => ({
      fat: acc.fat + f.fat,
      protein: acc.protein + f.protein,
      carbs: acc.carbs + f.carbs,
    }),
    { fat: 0, protein: 0, carbs: 0 }
  );
}

// Each macro has its own traffic light logic, tuned for keto:
// - Carbs: green when low, yellow as you approach the cap, red when over.
// - Fat:   green when in keto range, yellow when low or moderately over, red when far below target.
// - Protein: green within range, yellow slightly off, red if too low or excessively high (gluconeogenesis risk).
function statusFor(macro, current, target) {
  const ratio = target > 0 ? current / target : 0;
  if (macro === "carbs") {
    if (ratio < 0.7) return { color: "green", text: "Low carbs — great for ketosis." };
    if (ratio <= 1.0) return { color: "yellow", text: "Approaching daily carb limit." };
    return { color: "red", text: "Over carb limit — may break ketosis." };
  }
  if (macro === "fat") {
    if (ratio < 0.5) return { color: "red", text: "Fat too low for keto fuel." };
    if (ratio < 0.85) return { color: "yellow", text: "Below target — add healthy fats." };
    if (ratio <= 1.15) return { color: "green", text: "Fat intake on target." };
    if (ratio <= 1.35) return { color: "yellow", text: "Slightly over fat target." };
    return { color: "red", text: "Excess fat for the day." };
  }
  // protein
  if (ratio < 0.6) return { color: "red", text: "Protein too low — risk of muscle loss." };
  if (ratio < 0.85) return { color: "yellow", text: "Below target — eat more protein." };
  if (ratio <= 1.15) return { color: "green", text: "Protein intake on target." };
  if (ratio <= 1.4) return { color: "yellow", text: "Slightly over protein target." };
  return { color: "red", text: "Excess protein — may impact ketosis." };
}

function setIndicator(id, color) {
  const el = document.getElementById(id);
  el.classList.remove("green", "yellow", "red");
  el.classList.add(color);
}

function setFill(id, color, ratio) {
  const el = document.getElementById(id);
  el.classList.remove("green", "yellow", "red");
  el.classList.add(color);
  el.style.width = Math.min(100, Math.max(0, ratio * 100)) + "%";
}

function render() {
  const goal = state.calorieGoal;
  const targets = targetGrams(goal);
  const t = totals();

  for (const macro of ["fat", "protein", "carbs"]) {
    const target = targets[macro];
    const current = t[macro];
    const ratio = target > 0 ? current / target : 0;
    const status = statusFor(macro, current, target);

    document.getElementById(`${macro}Current`).textContent = current.toFixed(1);
    document.getElementById(`${macro}Target`).textContent = target.toFixed(0);
    document.getElementById(`${macro}Status`).textContent = status.text;
    setIndicator(`${macro}Indicator`, status.color);
    setFill(`${macro}Fill`, status.color, ratio);
  }

  els.foodList.innerHTML = "";
  for (const food of state.foods) {
    const li = document.createElement("li");

    const name = document.createElement("span");
    name.className = "name";
    name.textContent = food.name;

    const summary = document.createElement("span");
    summary.className = "macros-summary";
    summary.textContent = `F ${food.fat}g · P ${food.protein}g · C ${food.carbs}g`;

    const remove = document.createElement("button");
    remove.className = "remove";
    remove.setAttribute("aria-label", `Remove ${food.name}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      state.foods = state.foods.filter((f) => f.id !== food.id);
      save();
      render();
    });

    li.append(name, summary, remove);
    els.foodList.appendChild(li);
  }

  els.emptyMsg.classList.toggle("hidden", state.foods.length > 0);
}

els.calorieGoal.value = state.calorieGoal;
els.calorieGoal.addEventListener("input", (e) => {
  const val = parseInt(e.target.value, 10);
  if (!isNaN(val) && val >= 800) {
    state.calorieGoal = val;
    save();
    render();
  }
});

els.foodForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const food = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
    name: els.foodName.value.trim(),
    fat: parseFloat(els.foodFat.value) || 0,
    protein: parseFloat(els.foodProtein.value) || 0,
    carbs: parseFloat(els.foodCarbs.value) || 0,
  };
  if (!food.name) return;
  state.foods.push(food);
  save();
  els.foodForm.reset();
  els.foodFat.value = 0;
  els.foodProtein.value = 0;
  els.foodCarbs.value = 0;
  render();
  els.foodName.focus();
});

els.clearLog.addEventListener("click", () => {
  if (state.foods.length === 0) return;
  if (confirm("Clear all logged foods for today?")) {
    state.foods = [];
    save();
    render();
  }
});

render();
