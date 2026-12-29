const STORAGE_KEYS = {
  entries: "daybook.entries",
  todos: "daybook.todos",
  draft: "daybook.journalDraft",
  theme: "daybook.theme",
};

const dateOptions = { weekday: "long", month: "long", day: "numeric" };
const fullDate = new Intl.DateTimeFormat("en", dateOptions).format(new Date());
const shortDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date());
const todayISO = toLocalDateInput(new Date());
const prompts = [
  "What is one small thing you want to remember about today?",
  "When did you feel most like yourself today?",
  "What is something you handled better than you expected?",
  "What are you ready to let go of for tonight?",
  "What made you pause, smile, or take a deeper breath?",
  "What would feel kind to give yourself tomorrow?",
];
const entryForm = document.querySelector("#entry-form");
const entryText = document.querySelector("#entry-text");
const entryTitle = document.querySelector("#entry-title");
const entryDate = document.querySelector("#entry-date");
const entryGratitude = document.querySelector("#entry-gratitude");
const entriesList = document.querySelector("#entries-list");
const todoForm = document.querySelector("#todo-form");
const todoInput = document.querySelector("#todo-input");
const todoList = document.querySelector("#todo-list");
const toast = document.querySelector("#toast");

let entries = readStored(STORAGE_KEYS.entries);
let todos = readStored(STORAGE_KEYS.todos);
let activeFilter = "all";
let editingEntryId = null;
let draftBeforeEditing = null;
let selectedMood = "";
let selectedEnergy = "";
let currentPrompt = prompts[0];
let draftTimeout;
let toastTimeout;

function readStored(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch (error) {
    console.error(`Could not read ${key} from local storage.`, error);
    return [];
  }
}

function toLocalDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getEntryDate(entry) {
  if (entry.entryDate) return new Date(`${entry.entryDate}T12:00:00`);
  return new Date(entry.createdAt || String(entry.date || "").split("·")[0]);
}

function formatEntryDate(entry) {
  const date = getEntryDate(entry);
  return Number.isNaN(date.getTime())
    ? entry.date || "Saved reflection"
    : new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(date);
}

function getEntryDateInput(entry) {
  if (entry.entryDate) return entry.entryDate;
  const date = getEntryDate(entry);
  return Number.isNaN(date.getTime()) ? todayISO : toLocalDateInput(date);
}

function saveStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save ${key} to local storage.`, error);
    showToast("Couldn't save your changes. Check your browser storage.");
    return false;
  }
}

function removeStored(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error(`Could not remove ${key} from local storage.`, error);
    return false;
  }
}

function readDraft() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEYS.draft) || "null");
    return value && typeof value === "object" ? value : null;
  } catch (error) {
    console.error("Could not read the journal draft from local storage.", error);
    return null;
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 2800);
}

function applyTheme(theme, persist) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  const themeToggle = document.querySelector("#theme-toggle");
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
  document.querySelector("#theme-toggle-label").textContent = isDark ? "Light mode" : "Dark mode";
  document.querySelector('meta[name="theme-color"]').content = isDark ? "#171c19" : "#f5f7f5";
  if (!persist) return;
  try {
    localStorage.setItem(STORAGE_KEYS.theme, isDark ? "dark" : "light");
  } catch (error) {
    console.error("Could not save the theme preference.", error);
    showToast("Theme changed, but the preference couldn't be saved.");
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function renderEntries() {
  document.querySelector("#journal-count").textContent = String(entries.length);
  document.querySelector("#entry-total").textContent = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;
  document.querySelector("#total-reflections").textContent = String(entries.length);

  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  const thisWeek = entries.filter((entry) => {
    const date = getEntryDate(entry);
    return !Number.isNaN(date.getTime()) && date >= weekStart && date <= endOfToday;
  }).length;
  document.querySelector("#week-reflections").textContent = String(thisWeek);

  const query = document.querySelector("#entry-search").value.trim().toLocaleLowerCase();
  const moodFilter = document.querySelector("#mood-filter").value;
  const visibleEntries = entries.filter((entry) => {
    const searchable = `${entry.title || ""} ${entry.text || ""} ${entry.prompt || ""} ${entry.mood || ""} ${entry.energy || ""} ${entry.gratitude || ""}`;
    const matchesText = !query || searchable.toLocaleLowerCase().includes(query);
    const matchesMood = moodFilter === "all" || entry.mood === moodFilter;
    return matchesText && matchesMood;
  });
  document.querySelector("#results-summary").textContent = query || moodFilter !== "all"
    ? `Showing ${visibleEntries.length} of ${entries.length} ${entries.length === 1 ? "reflection" : "reflections"}`
    : "";

  if (!visibleEntries.length) {
    const hasFilters = Boolean(query) || moodFilter !== "all";
    entriesList.innerHTML = hasFilters
      ? '<div class="journal-empty"><span class="empty-illustration">⌕</span><strong>No reflections found</strong><p>Try a different search or mood.</p></div>'
      : '<div class="journal-empty"><span class="empty-illustration">✎</span><strong>Your story starts here.</strong><p>Save a reflection and it will be waiting for you here.</p></div>';
    return;
  }

  entriesList.innerHTML = visibleEntries.map((entry) => {
    const mood = entry.mood ? `<span class="entry-mood">${escapeHTML(entry.mood)}</span>` : "";
    const energy = entry.energy ? `<span class="entry-energy">${escapeHTML(entry.energy)} energy</span>` : "";
    const title = entry.title ? `<h3>${escapeHTML(entry.title)}</h3>` : "";
    const prompt = entry.prompt ? `<div class="entry-prompt">${escapeHTML(entry.prompt)}</div>` : "";
    const gratitude = entry.gratitude ? `<div class="entry-gratitude"><span>✦</span> ${escapeHTML(entry.gratitude)}</div>` : "";
    return `
      <article class="entry-card">
        <div class="entry-card-head"><span class="entry-dot"></span><time>${escapeHTML(formatEntryDate(entry))}</time><span class="entry-card-tags">${mood}${energy}</span></div>
        ${title}
        ${prompt}
        <p>${escapeHTML(entry.text || "")}</p>
        ${gratitude}
        <div class="entry-actions">
          <button class="entry-action" type="button" data-edit-entry="${escapeHTML(entry.id)}">Edit</button>
          <button class="entry-action delete-entry" type="button" data-delete-entry="${escapeHTML(entry.id)}">Delete</button>
        </div>
      </article>
    `;
  }).join("");
}

function updateWordCount() {
  const words = entryText.value.trim().split(/\s+/).filter(Boolean).length;
  document.querySelector("#word-count").textContent = `${words} ${words === 1 ? "word" : "words"}`;
}

function updateMoodButtons() {
  document.querySelectorAll(".mood-option").forEach((button) => {
    const selected = button.dataset.mood === selectedMood;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function updateEnergyButtons() {
  document.querySelectorAll(".energy-option").forEach((button) => {
    const selected = button.dataset.energy === selectedEnergy;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function restoreDraft(draft) {
  entryText.value = typeof draft.text === "string" ? draft.text : "";
  entryTitle.value = typeof draft.title === "string" ? draft.title : "";
  entryDate.value = typeof draft.entryDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(draft.entryDate) ? draft.entryDate : todayISO;
  entryGratitude.value = typeof draft.gratitude === "string" ? draft.gratitude : "";
  selectedMood = typeof draft.mood === "string" ? draft.mood : "";
  selectedEnergy = typeof draft.energy === "string" ? draft.energy : "";
  currentPrompt = prompts.includes(draft.prompt) ? draft.prompt : prompts[0];
  document.querySelector("#prompt-text").textContent = currentPrompt;
  document.querySelector("#draft-status").textContent = "Draft restored";
  updateWordCount();
  updateMoodButtons();
  updateEnergyButtons();
}

function finishEditing() {
  const previousDraft = draftBeforeEditing;
  draftBeforeEditing = null;
  resetComposer();
  if (!previousDraft) return;
  restoreDraft(previousDraft);
  saveStored(STORAGE_KEYS.draft, previousDraft);
}

function scheduleDraftSave() {
  if (editingEntryId) return;
  window.clearTimeout(draftTimeout);
  document.querySelector("#draft-status").textContent = "Saving draft…";
  draftTimeout = window.setTimeout(() => {
    const draft = {
      text: entryText.value,
      title: entryTitle.value,
      entryDate: entryDate.value,
      gratitude: entryGratitude.value,
      mood: selectedMood,
      energy: selectedEnergy,
      prompt: currentPrompt,
    };
    if (draft.text || draft.title || draft.gratitude || draft.mood || draft.energy || draft.prompt !== prompts[0] || draft.entryDate !== todayISO) {
      if (saveStored(STORAGE_KEYS.draft, draft)) {
        document.querySelector("#draft-status").textContent = "Draft saved on this device";
      }
    } else {
      removeStored(STORAGE_KEYS.draft);
      document.querySelector("#draft-status").textContent = "Saved on this device";
    }
  }, 350);
}

function setMood(mood) {
  selectedMood = selectedMood === mood ? "" : mood;
  updateMoodButtons();
  scheduleDraftSave();
}

function resetComposer() {
  editingEntryId = null;
  selectedMood = "";
  selectedEnergy = "";
  currentPrompt = prompts[0];
  entryText.value = "";
  entryTitle.value = "";
  entryDate.value = todayISO;
  entryGratitude.value = "";
  document.querySelector("#prompt-text").textContent = currentPrompt;
  document.querySelector("#composer-title").textContent = "A moment to reflect";
  document.querySelector("#save-entry-button").innerHTML = '<span>Save reflection</span><span aria-hidden="true">↗</span>';
  document.querySelector("#cancel-edit").hidden = true;
  document.querySelector("#draft-status").textContent = "Saved on this device";
  updateWordCount();
  updateMoodButtons();
  updateEnergyButtons();
  removeStored(STORAGE_KEYS.draft);
}

function beginEditing(entry) {
  draftBeforeEditing = readDraft();
  editingEntryId = entry.id;
  entryText.value = entry.text || "";
  entryTitle.value = entry.title || "";
  entryDate.value = getEntryDateInput(entry);
  entryGratitude.value = entry.gratitude || "";
  selectedMood = entry.mood || "";
  selectedEnergy = entry.energy || "";
  currentPrompt = entry.prompt || prompts[0];
  document.querySelector("#prompt-text").textContent = currentPrompt;
  document.querySelector("#composer-title").textContent = "Editing a reflection";
  document.querySelector("#save-entry-button").innerHTML = '<span>Update reflection</span><span aria-hidden="true">↗</span>';
  document.querySelector("#cancel-edit").hidden = false;
  document.querySelector("#draft-status").textContent = "Editing saved reflection";
  updateWordCount();
  updateMoodButtons();
  updateEnergyButtons();
  entryText.focus();
  document.querySelector("#entry-form").scrollIntoView({ behavior: "smooth", block: "center" });
}

function renderTodos() {
  const completed = todos.filter((todo) => todo.completed).length;
  const active = todos.length - completed;
  const progress = todos.length ? Math.round((completed / todos.length) * 100) : 0;
  const search = document.querySelector("#todo-search").value.trim().toLocaleLowerCase();
  const categoryFilter = document.querySelector("#todo-category-filter").value;
  const priorityFilter = document.querySelector("#todo-priority-filter").value;
  const dateFilter = document.querySelector("#todo-date-filter").value;
  const hasFilters = activeFilter !== "all" || Boolean(search) || categoryFilter !== "all" || priorityFilter !== "all" || dateFilter !== "all";
  const visibleTodos = todos.filter((todo) => {
    if (activeFilter === "active" && todo.completed) return false;
    if (activeFilter === "completed" && !todo.completed) return false;
    if (search && !String(todo.text || "").toLocaleLowerCase().includes(search)) return false;
    if (categoryFilter !== "all" && (todo.category || "Personal") !== categoryFilter) return false;
    if (priorityFilter !== "all" && (todo.priority || "Normal") !== priorityFilter) return false;
    const dueDate = todo.dueDate || "";
    if (dateFilter === "today" && dueDate !== todayISO) return false;
    if (dateFilter === "overdue" && (todo.completed || !dueDate || dueDate >= todayISO)) return false;
    if (dateFilter === "upcoming" && (!dueDate || dueDate <= todayISO)) return false;
    if (dateFilter === "no-date" && dueDate) return false;
    return true;
  });
  const priorityOrder = { High: 0, Normal: 1, Low: 2 };
  visibleTodos.sort((left, right) => {
    if (activeFilter === "all" && left.completed !== right.completed) return left.completed ? 1 : -1;
    if (activeFilter === "completed") return String(right.completedAt || "").localeCompare(String(left.completedAt || ""));
    if (left.dueDate && right.dueDate && left.dueDate !== right.dueDate) return left.dueDate.localeCompare(right.dueDate);
    if (left.dueDate && !right.dueDate) return -1;
    if (!left.dueDate && right.dueDate) return 1;
    return (priorityOrder[left.priority] ?? 1) - (priorityOrder[right.priority] ?? 1);
  });

  document.querySelector("#todo-count").textContent = String(active);
  document.querySelector("#all-count").textContent = String(todos.length);
  document.querySelector("#active-count").textContent = String(active);
  document.querySelector("#completed-count").textContent = String(completed);
  document.querySelector("#progress-value").textContent = `${progress}%`;
  document.querySelector("#progress-bar").style.width = `${progress}%`;
  document.querySelector("#progress-caption").textContent = todos.length && completed === todos.length
    ? "Look at all you've made room for."
    : "Every small step counts.";
  document.querySelector("#clear-completed").hidden = completed === 0;
  document.querySelector("#todo-results-summary").textContent = hasFilters
    ? `Showing ${visibleTodos.length} of ${todos.length} ${todos.length === 1 ? "task" : "tasks"}`
    : "";

  todoList.innerHTML = visibleTodos.map((todo) => {
    const category = todo.category || "Personal";
    const priority = ["High", "Normal", "Low"].includes(todo.priority) ? todo.priority : "Normal";
    const priorityClass = priority.toLowerCase();
    const dueDate = todo.dueDate || "";
    const dueLabel = dueDate
      ? dueDate === todayISO
        ? "Due today"
        : new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${dueDate}T12:00:00`))
      : "";
    const overdue = dueDate && dueDate < todayISO && !todo.completed;
    const statusLabel = todo.completed ? "Completed" : overdue ? "Overdue" : dueLabel;
    const statusClass = todo.completed ? "task-status-done" : overdue ? "task-status-overdue" : "task-status-due";
    return `
      <li class="todo-item${todo.completed ? " is-complete" : ""}${overdue ? " is-overdue" : ""}" data-id="${escapeHTML(todo.id)}">
        <button class="todo-checkbox" type="button" aria-label="${todo.completed ? "Mark as active" : "Mark as completed"}" aria-pressed="${todo.completed}">${todo.completed ? "✓" : ""}</button>
        <div class="todo-item-content">
          <span class="todo-text">${escapeHTML(todo.text)}</span>
          <div class="todo-meta">
            <span class="todo-category">${escapeHTML(category)}</span>
            <span class="todo-priority priority-${priorityClass}">${escapeHTML(priority)}</span>
            ${dueLabel && !todo.completed ? `<span class="todo-due ${overdue ? "due-overdue" : ""}">${escapeHTML(dueLabel)}</span>` : ""}
          </div>
        </div>
        <span class="todo-status ${statusClass}">${escapeHTML(statusLabel || "In progress")}</span>
        <button class="delete-todo" type="button" aria-label="Delete task">×</button>
      </li>
    `;
  }).join("");

  const empty = document.querySelector("#todo-empty");
  empty.hidden = visibleTodos.length !== 0;
  document.querySelector("#todo-empty-title").textContent = hasFilters
    ? "No tasks found."
    : "A clear page.";
  document.querySelector("#todo-empty-copy").textContent = hasFilters
    ? "Try changing or clearing your filters."
    : "Add a task whenever you're ready.";
}

function setView(view) {
  const isJournal = view === "journal";
  document.querySelector("#journal-view").hidden = !isJournal;
  document.querySelector("#todos-view").hidden = isJournal;
  document.querySelector("#breadcrumb-current").textContent = isJournal ? "Journal" : "To-do list";
  document.querySelectorAll(".nav-link").forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

document.querySelector("#topbar-date").textContent = fullDate;
document.querySelector("#today-label").textContent = fullDate;
document.querySelector("#todo-today-label").textContent = fullDate;
document.querySelector("#composer-date").textContent = shortDate;
document.querySelector("#prompt-text").textContent = currentPrompt;
entryDate.value = todayISO;
applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light", false);

document.querySelector("#theme-toggle").addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme, true);
});

document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

entryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = entryText.value.trim();
  if (!text) {
    entryText.focus();
    return;
  }
  const now = new Date();
  const updatedEntry = {
    id: editingEntryId || crypto.randomUUID(),
    text,
    title: entryTitle.value.trim(),
    gratitude: entryGratitude.value.trim(),
    energy: selectedEnergy,
    entryDate: entryDate.value || todayISO,
    date: `${new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date(`${entryDate.value || todayISO}T12:00:00`))} · ${new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(now)}`,
    createdAt: editingEntryId ? entries.find((entry) => entry.id === editingEntryId)?.createdAt || now.toISOString() : now.toISOString(),
    updatedAt: editingEntryId ? now.toISOString() : undefined,
    mood: selectedMood,
    prompt: currentPrompt,
  };
  const updatedEntries = editingEntryId
    ? entries.map((entry) => entry.id === editingEntryId ? updatedEntry : entry)
    : [updatedEntry, ...entries];
  if (!saveStored(STORAGE_KEYS.entries, updatedEntries)) return;
  entries = updatedEntries;
  renderEntries();
  const wasEditing = Boolean(editingEntryId);
  if (wasEditing) finishEditing();
  else resetComposer();
  showToast(wasEditing ? "Your reflection has been updated." : "Your reflection has been saved.");
});

entryText.addEventListener("input", () => {
  updateWordCount();
  scheduleDraftSave();
});

entryTitle.addEventListener("input", scheduleDraftSave);
entryDate.addEventListener("change", scheduleDraftSave);
entryGratitude.addEventListener("input", scheduleDraftSave);

document.querySelectorAll(".mood-option").forEach((button) => {
  button.addEventListener("click", () => setMood(button.dataset.mood));
});

document.querySelectorAll(".energy-option").forEach((button) => {
  button.addEventListener("click", () => {
    selectedEnergy = selectedEnergy === button.dataset.energy ? "" : button.dataset.energy;
    updateEnergyButtons();
    scheduleDraftSave();
  });
});

document.querySelector("#new-prompt").addEventListener("click", () => {
  const options = prompts.filter((prompt) => prompt !== currentPrompt);
  currentPrompt = options[Math.floor(Math.random() * options.length)];
  document.querySelector("#prompt-text").textContent = currentPrompt;
  scheduleDraftSave();
});

document.querySelector("#cancel-edit").addEventListener("click", () => {
  finishEditing();
});

entriesList.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-entry]");
  if (editButton) {
    const entry = entries.find((item) => item.id === editButton.dataset.editEntry);
    if (entry) beginEditing(entry);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-entry]");
  if (!deleteButton) return;
  const entry = entries.find((item) => item.id === deleteButton.dataset.deleteEntry);
  if (!entry || !window.confirm("Delete this reflection? This can't be undone.")) return;
  const updatedEntries = entries.filter((item) => item.id !== entry.id);
  if (!saveStored(STORAGE_KEYS.entries, updatedEntries)) return;
  entries = updatedEntries;
  if (editingEntryId === entry.id) finishEditing();
  renderEntries();
  showToast("Reflection deleted.");
});

document.querySelector("#entry-search").addEventListener("input", renderEntries);
document.querySelector("#mood-filter").addEventListener("change", renderEntries);

todoForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = todoInput.value.trim();
  if (!text) {
    todoInput.focus();
    return;
  }
  const updatedTodos = [{
    id: crypto.randomUUID(),
    text,
    completed: false,
    date: shortDate,
    category: document.querySelector("#todo-category").value,
    priority: document.querySelector("#todo-priority").value,
    dueDate: document.querySelector("#todo-due-date").value,
  }, ...todos];
  if (!saveStored(STORAGE_KEYS.todos, updatedTodos)) return;
  todos = updatedTodos;
  renderTodos();
  todoInput.value = "";
  document.querySelector("#todo-due-date").value = "";
  todoInput.focus();
});

todoList.addEventListener("click", (event) => {
  const item = event.target.closest(".todo-item");
  if (!item) return;
  const todo = todos.find((task) => task.id === item.dataset.id);
  if (!todo) return;

  let updatedTodos;
  if (event.target.closest(".delete-todo")) {
    updatedTodos = todos.filter((task) => task.id !== todo.id);
  } else if (event.target.closest(".todo-checkbox")) {
    updatedTodos = todos.map((task) => task.id === todo.id
      ? { ...task, completed: !task.completed, completedAt: task.completed ? null : new Date().toISOString() }
      : task);
  } else return;
  if (!saveStored(STORAGE_KEYS.todos, updatedTodos)) return;
  todos = updatedTodos;
  renderTodos();
});

document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-button").forEach((filter) => {
      filter.classList.toggle("selected", filter === button);
      filter.setAttribute("aria-pressed", String(filter === button));
    });
    renderTodos();
  });
});

document.querySelector("#todo-search").addEventListener("input", renderTodos);
document.querySelector("#todo-category-filter").addEventListener("change", renderTodos);
document.querySelector("#todo-priority-filter").addEventListener("change", renderTodos);
document.querySelector("#todo-date-filter").addEventListener("change", renderTodos);

document.querySelector("#clear-completed").addEventListener("click", () => {
  const updatedTodos = todos.filter((todo) => !todo.completed);
  if (!saveStored(STORAGE_KEYS.todos, updatedTodos)) return;
  todos = updatedTodos;
  renderTodos();
});

const savedDraft = readDraft();
if (savedDraft) restoreDraft(savedDraft);

renderEntries();
renderTodos();
