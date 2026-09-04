import type {
  ColumnInfo,
  Task,
  TaskFormData,
  TaskPriority,
  TaskStatus,
} from "./types.js";

let tasks: Task[] = [];
let editingTaskId: string | null = null;

const STORAGE_KEY = "kanban-tasks";

const COLUMNS: ColumnInfo[] = [
  { id: "todo", title: "To Do", icon: "fa-solid fa-clipboard-list" },
  { id: "in-progress", title: "In Progress", icon: "fa-solid fa-spinner" },
  { id: "completed", title: "Completed", icon: "fa-solid fa-circle-check" },
];

const TITLE_MIN = 3;
const TITLE_MAX = 100;
const DESCRIPTION_MAX = 500;

// --- DOM elements ---
const formElement = getElement<HTMLFormElement>("task-form");
const titleInput = getElement<HTMLInputElement>("task-title");
const descriptionInput = getElement<HTMLTextAreaElement>("task-description");
const dueDateInput = getElement<HTMLInputElement>("task-due-date");
const prioritySelect = getElement<HTMLSelectElement>("task-priority");
const columnsContainer = getElement<HTMLDivElement>("columns-container");
const modalOverlay = getElement<HTMLDivElement>("modal-overlay");
const addTaskBtn = getElement<HTMLButtonElement>("add-task-btn");
const closeModalBtn = getElement<HTMLButtonElement>("close-modal-btn");
const cancelBtn = getElement<HTMLButtonElement>("cancel-btn");
const charCount = getElement<HTMLParagraphElement>("char-count");
const modalTitle = getElement<HTMLHeadingElement>("modal-title");
const modalIcon = getElement<HTMLElement>("modal-icon");
const submitBtn = getElement<HTMLButtonElement>("submit-btn");
const submitBtnText = getElement<HTMLSpanElement>("submit-btn-text");
const titleError = getElement<HTMLParagraphElement>("title-error");
const dateError = getElement<HTMLParagraphElement>("date-error");
const descriptionError = getElement<HTMLParagraphElement>("description-error");

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Element with id '${id}' not found`);
  }
  return element as T;
}

// --- LocalStorage ---
function saveTasks(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function loadTasks(): void {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      tasks = JSON.parse(saved) as Task[];
    } catch {
      tasks = [];
    }
  }
}

// --- CRUD ---
function generateId(): string {
  return `task-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

function addTask(data: TaskFormData): void {
  const newTask: Task = {
    id: generateId(),
    title: data.title.trim(),
    description: data.description.trim(),
    status: "todo",
    priority: data.priority,
    dueDate: data.dueDate,
    createdAt: new Date().toISOString(),
  };

  tasks.push(newTask);
  saveTasks();
  renderBoard();
}

function updateTask(taskId: string, data: TaskFormData): void {
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return;

  task.title = data.title.trim();
  task.description = data.description.trim();
  task.priority = data.priority;
  task.dueDate = data.dueDate;

  saveTasks();
  renderBoard();
}

function deleteTask(taskId: string): void {
  tasks = tasks.filter((t) => t.id !== taskId);
  saveTasks();
  renderBoard();
}

function updateTaskStatus(taskId: string, status: TaskStatus): void {
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return;

  task.status = status;
  saveTasks();
  renderBoard();
}

function getTaskById(taskId: string): Task | undefined {
  return tasks.find((t) => t.id === taskId);
}

function getTasksByStatus(status: TaskStatus): Task[] {
  return tasks.filter((t) => t.status === status);
}

// --- Modal ---
function openModal(): void {
  editingTaskId = null;
  setModalMode("add");
  modalOverlay.classList.remove("hidden");
  modalOverlay.classList.add("flex");
  document.body.style.overflow = "hidden";
  titleInput.focus();
}

function openEditModal(taskId: string): void {
  const task = getTaskById(taskId);
  if (!task) return;

  editingTaskId = taskId;
  setModalMode("edit");
  titleInput.value = task.title;
  descriptionInput.value = task.description;
  dueDateInput.value = task.dueDate;
  prioritySelect.value = task.priority;
  charCount.textContent = `${task.description.length}/${DESCRIPTION_MAX}`;

  modalOverlay.classList.remove("hidden");
  modalOverlay.classList.add("flex");
  document.body.style.overflow = "hidden";
  titleInput.focus();
}

function setModalMode(mode: "add" | "edit"): void {
  const submitIcon = submitBtn.querySelector("i");

  if (mode === "add") {
    modalTitle.textContent = "Create New Task";
    modalIcon.className = "fa-solid fa-plus-circle text-indigo-500";
    submitBtnText.textContent = "Add Task";
    if (submitIcon) {
      submitIcon.className = "fa-solid fa-plus";
    }
  } else {
    modalTitle.textContent = "Edit Task";
    modalIcon.className = "fa-solid fa-pen-to-square text-indigo-500";
    submitBtnText.textContent = "Save Changes";
    if (submitIcon) {
      submitIcon.className = "fa-solid fa-save";
    }
  }
}

function closeModal(): void {
  editingTaskId = null;
  modalOverlay.classList.add("hidden");
  modalOverlay.classList.remove("flex");
  document.body.style.overflow = "";
  formElement.reset();
  charCount.textContent = `0/${DESCRIPTION_MAX}`;
  clearAllErrors();
}

// --- Form validation ---
function validateForm(): boolean {
  let isValid = true;
  clearAllErrors();

  const title = titleInput.value.trim();

  if (!title) {
    showFieldError(titleInput, titleError, "Task title is required");
    isValid = false;
  } else if (title.length < TITLE_MIN) {
    showFieldError(
      titleInput,
      titleError,
      `Title must be at least ${TITLE_MIN} characters`
    );
    isValid = false;
  } else if (title.length > TITLE_MAX) {
    showFieldError(
      titleInput,
      titleError,
      `Title must be less than ${TITLE_MAX} characters`
    );
    isValid = false;
  }

  const dueDate = dueDateInput.value;
  if (dueDate) {
    const selectedDate = new Date(dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (selectedDate < today) {
      showFieldError(dueDateInput, dateError, "Due date cannot be in the past");
      isValid = false;
    }
  }

  if (descriptionInput.value.length > DESCRIPTION_MAX) {
    showFieldError(
      descriptionInput,
      descriptionError,
      `Description must be less than ${DESCRIPTION_MAX} characters`
    );
    isValid = false;
  }

  return isValid;
}

function showFieldError(
  input: HTMLInputElement | HTMLTextAreaElement,
  errorEl: HTMLParagraphElement,
  message: string
): void {
  input.classList.add("border-red-500", "focus:ring-red-500", "focus:border-red-500");
  input.classList.remove(
    "border-slate-300",
    "focus:ring-indigo-500",
    "focus:border-indigo-500"
  );
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

function clearFieldError(
  input: HTMLInputElement | HTMLTextAreaElement,
  errorEl: HTMLParagraphElement
): void {
  input.classList.remove("border-red-500", "focus:ring-red-500", "focus:border-red-500");
  input.classList.add(
    "border-slate-300",
    "focus:ring-indigo-500",
    "focus:border-indigo-500"
  );
  errorEl.classList.add("hidden");
}

function clearAllErrors(): void {
  clearFieldError(titleInput, titleError);
  clearFieldError(dueDateInput, dateError);
  clearFieldError(descriptionInput, descriptionError);
}

function handleFormSubmit(): void {
  if (!validateForm()) return;

  const formData: TaskFormData = {
    title: titleInput.value,
    description: descriptionInput.value,
    dueDate: dueDateInput.value,
    priority: prioritySelect.value as TaskPriority,
  };

  if (editingTaskId) {
    updateTask(editingTaskId, formData);
    closeModal();
    showNotification("Task updated successfully!", "success");
  } else {
    addTask(formData);
    closeModal();
    showNotification("Task added successfully!", "success");
  }
}

// --- Rendering Functions ---
function renderBoard(): void {
  columnsContainer.innerHTML = "";

  for (const column of COLUMNS) {
    const columnEl = createColumnElement(column);
    columnsContainer.appendChild(columnEl);
  }
}

function createColumnElement(column: ColumnInfo): HTMLDivElement {
  const columnTasks = getTasksByStatus(column.id);

  const columnStyles: Record<
    TaskStatus,
    { icon: string; bg: string; border: string }
  > = {
    todo: {
      icon: "text-slate-500",
      bg: "bg-slate-100",
      border: "border-slate-200",
    },
    "in-progress": {
      icon: "text-amber-500",
      bg: "bg-amber-50",
      border: "border-amber-200",
    },
    completed: {
      icon: "text-emerald-500",
      bg: "bg-emerald-50",
      border: "border-emerald-200",
    },
  };

  const style = columnStyles[column.id];
  const taskWord = columnTasks.length === 1 ? "task" : "tasks";

  const columnEl = document.createElement("div");
  columnEl.className =
    "bg-white/60 backdrop-blur-sm rounded-2xl p-5 flex flex-col min-h-[500px] border border-slate-200/50 shadow-sm";
  columnEl.dataset.status = column.id;

  let tasksHTML = "";

  if (columnTasks.length === 0) {
    tasksHTML = `
      <div class="flex flex-col items-center justify-center py-12 text-slate-400">
        <i class="fa-regular fa-folder-open text-4xl mb-3 opacity-50"></i>
        <p class="text-sm">No tasks yet</p>
        <p class="text-xs mt-1">Click + to add one</p>
      </div>
    `;
  } else {
    for (const task of columnTasks) {
      tasksHTML += createTaskCardHTML(task);
    }
  }

  columnEl.innerHTML = `
    <div class="flex items-center gap-3 mb-5">
      <div class="w-10 h-10 ${style.bg} rounded-xl flex items-center justify-center">
        <i class="${column.icon} ${style.icon} text-lg"></i>
      </div>
      <div class="flex-1">
        <h2 class="font-semibold text-slate-800">${column.title}</h2>
        <p class="text-xs text-slate-400">${columnTasks.length} ${taskWord}</p>
      </div>
    </div>
    <div class="flex-1 flex flex-col gap-4 overflow-y-auto pr-1 -mr-1" id="tasks-${column.id}">
      ${tasksHTML}
    </div>
  `;

  return columnEl;
}

function createTaskCardHTML(task: Task): string {
  const dueDateFormatted = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : "";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < today &&
    task.status !== "completed";

  const isDueSoon =
    task.dueDate &&
    !isOverdue &&
    isTaskDueSoon(task.dueDate) &&
    task.status !== "completed";

  const isCompleted = task.status === "completed";

  const priorityStyles: Record<
    TaskPriority,
    { bg: string; text: string; dot: string; label: string }
  > = {
    high: {
      bg: "bg-red-50",
      text: "text-red-600",
      dot: "bg-red-500",
      label: "High Priority",
    },
    medium: {
      bg: "bg-amber-50",
      text: "text-amber-600",
      dot: "bg-amber-500",
      label: "Medium",
    },
    low: {
      bg: "bg-blue-50",
      text: "text-blue-600",
      dot: "bg-blue-500",
      label: "Low",
    },
  };

  const priority = task.priority || "medium";
  const priorityStyle = priorityStyles[priority];
  const timeAgo = getTimeAgo(task.createdAt);
  const taskNumber = getTaskNumber(task.id);

  const statusDotColors: Record<TaskStatus, string> = {
    todo: "bg-slate-300",
    "in-progress": "bg-amber-400",
    completed: "bg-emerald-500",
  };

  let overdueBadge = "";
  if (isOverdue) {
    overdueBadge = `
      <span class="bg-red-100 text-red-600 text-[10px] font-semibold px-2 py-1 rounded-full uppercase tracking-wide flex items-center gap-1">
        <i class="fa-solid fa-triangle-exclamation"></i>
        Overdue
      </span>
    `;
  }

  let dueSoonBadge = "";
  if (isDueSoon) {
    dueSoonBadge = `
      <span class="bg-orange-100 text-orange-600 text-[10px] font-semibold px-2 py-1 rounded-full uppercase tracking-wide">
        Due Soon
      </span>
    `;
  }

  let doneBadge = "";
  if (isCompleted) {
    doneBadge = `
      <span class="bg-emerald-100 text-emerald-600 text-[10px] font-semibold px-2 py-1 rounded-full uppercase tracking-wide flex items-center gap-1">
        <i class="fa-solid fa-check"></i>
        Done
      </span>
    `;
  }

  let descriptionHTML = "";
  if (task.description) {
    descriptionHTML = `
      <p class="text-slate-500 text-sm mb-4 leading-relaxed line-clamp-2">
        ${escapeHtml(task.description)}
      </p>
    `;
  }

  let dueDateHTML = "";
  if (dueDateFormatted) {
    let dateColorClass = "";
    if (isOverdue) dateColorClass = "text-red-500";
    else if (isDueSoon) dateColorClass = "text-orange-500";

    dueDateHTML = `
      <div class="flex items-center gap-1.5 ${dateColorClass}">
        <i class="fa-regular fa-calendar"></i>
        <span>${dueDateFormatted}</span>
      </div>
    `;
  }

  const ringClass = isOverdue ? "ring-2 ring-red-100 border-red-200" : "";
  const opacityClass = isCompleted ? "opacity-75" : "";
  const titleClass = isCompleted
    ? "line-through text-slate-500"
    : "text-slate-800";

  return `
    <div class="group bg-white rounded-xl p-4 shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition-all duration-200 ${ringClass} ${opacityClass}" data-task-id="${task.id}">
      <div class="flex items-center justify-between mb-3">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full ${statusDotColors[task.status]}"></span>
          <span class="text-[10px] font-medium text-slate-400 uppercase tracking-wider">#${taskNumber}</span>
        </div>
        <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button class="edit-btn text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 w-7 h-7 rounded-lg flex items-center justify-center transition-colors" data-task-id="${task.id}" title="Edit task">
            <i class="fa-solid fa-pen text-xs pointer-events-none"></i>
          </button>
          <button class="delete-btn text-slate-400 hover:text-red-500 hover:bg-red-50 w-7 h-7 rounded-lg flex items-center justify-center transition-colors" data-task-id="${task.id}" title="Delete task">
            <i class="fa-solid fa-trash-can text-xs pointer-events-none"></i>
          </button>
        </div>
      </div>

      <h3 class="font-semibold mb-2 leading-snug ${titleClass}">
        ${escapeHtml(task.title)}
      </h3>

      ${descriptionHTML}

      <div class="flex flex-wrap items-center gap-2 mb-4">
        <span class="${priorityStyle.bg} ${priorityStyle.text} text-[10px] font-semibold px-2 py-1 rounded-full flex items-center gap-1.5 uppercase tracking-wide">
          <span class="w-1.5 h-1.5 rounded-full ${priorityStyle.dot}"></span>
          ${priorityStyle.label}
        </span>
        ${overdueBadge}
        ${dueSoonBadge}
        ${doneBadge}
      </div>

      <div class="flex items-center gap-3 text-xs text-slate-400 pb-3 mb-3 border-b border-slate-100">
        ${dueDateHTML}
        <div class="flex items-center gap-1.5" title="Created ${new Date(task.createdAt).toLocaleString()}">
          <i class="fa-regular fa-clock"></i>
          <span>${timeAgo}</span>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        ${getStatusButtonsHTML(task)}
      </div>
    </div>
  `;
}

function getStatusButtonsHTML(task: Task): string {
  const btnClass =
    "status-btn text-[11px] px-3 py-2 rounded-lg font-semibold transition-all duration-200 flex items-center gap-1.5 hover:scale-105 active:scale-95";
  let buttons = "";

  if (task.status !== "todo") {
    buttons += `
      <button class="${btnClass} bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-700" data-task-id="${task.id}" data-status="todo">
        <i class="fa-solid fa-arrow-rotate-left pointer-events-none"></i>
        <span class="pointer-events-none">To Do</span>
      </button>
    `;
  }

  if (task.status !== "in-progress") {
    buttons += `
      <button class="${btnClass} bg-amber-100 text-amber-700 hover:bg-amber-200" data-task-id="${task.id}" data-status="in-progress">
        <i class="fa-solid fa-play pointer-events-none"></i>
        <span class="pointer-events-none">Start</span>
      </button>
    `;
  }

  if (task.status !== "completed") {
    buttons += `
      <button class="${btnClass} bg-emerald-100 text-emerald-700 hover:bg-emerald-200" data-task-id="${task.id}" data-status="completed">
        <i class="fa-solid fa-check pointer-events-none"></i>
        <span class="pointer-events-none">Complete</span>
      </button>
    `;
  }

  return buttons;
}

function isTaskDueSoon(dueDate: string): boolean {
  const due = new Date(dueDate);
  const now = new Date();
  const diffDays = Math.ceil(
    (due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  return diffDays >= 0 && diffDays <= 2;
}

function getTaskNumber(taskId: string): string {
  const index = tasks.findIndex((t) => t.id === taskId);
  return String(index + 1).padStart(3, "0");
}

function getTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function escapeHtml(text: string): string {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function showNotification(message: string, type: "success" | "error"): void {
  const oldNotification = document.querySelector(".notification");
  if (oldNotification) {
    oldNotification.remove();
  }

  const notification = document.createElement("div");
  notification.className = `notification ${type}`;
  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.classList.add("fade-out");
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// --- Event listeners ---
function bindEvents(): void {
  addTaskBtn.addEventListener("click", openModal);
  closeModalBtn.addEventListener("click", closeModal);
  cancelBtn.addEventListener("click", closeModal);

  modalOverlay.addEventListener("click", (event) => {
    if (event.target === modalOverlay) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      !modalOverlay.classList.contains("hidden")
    ) {
      closeModal();
    }
  });

  descriptionInput.addEventListener("input", () => {
    const length = descriptionInput.value.length;
    charCount.textContent = `${length}/${DESCRIPTION_MAX}`;

    if (length > DESCRIPTION_MAX) {
      charCount.classList.add("text-red-500");
      charCount.classList.remove("text-slate-400");
    } else {
      charCount.classList.remove("text-red-500");
      charCount.classList.add("text-slate-400");
    }
  });

  titleInput.addEventListener("input", () => {
    clearFieldError(titleInput, titleError);
  });

  dueDateInput.addEventListener("input", () => {
    clearFieldError(dueDateInput, dateError);
  });

  formElement.addEventListener("submit", (event) => {
    event.preventDefault();
    handleFormSubmit();
  });

  columnsContainer.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;

    if (target.classList.contains("status-btn")) {
      const taskId = target.dataset.taskId;
      const status = target.dataset.status as TaskStatus;
      if (taskId && status) {
        updateTaskStatus(taskId, status);
      }
    }

    if (target.classList.contains("delete-btn")) {
      const taskId = target.dataset.taskId;
      if (taskId) {
        deleteTask(taskId);
      }
    }

    if (target.classList.contains("edit-btn")) {
      const taskId = target.dataset.taskId;
      if (taskId) {
        openEditModal(taskId);
      }
    }
  });
}

// --- Start app ---
function init(): void {
  loadTasks();
  bindEvents();
  renderBoard();
}

document.addEventListener("DOMContentLoaded", init);
