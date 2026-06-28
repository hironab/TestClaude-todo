'use strict';

// ==================== State ====================
let state = {
  todos: [],
  filter: 'all',         // 'all' | 'active' | 'completed'
  priorityFilter: 'all', // 'all' | 'high' | 'medium' | 'low'
  searchQuery: '',
  sortBy: 'created',     // 'created' | 'priority' | 'dueDate' | 'alpha'
  theme: 'light',
  editingId: null,
};

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
const PRIORITY_LABEL = { high: '高', medium: '普通', low: '低' };
const STORAGE_KEY = 'todo-app-state';

// ==================== Persistence ====================
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      todos: state.todos,
      theme: state.theme,
      sortBy: state.sortBy,
    }));
  } catch (e) {}
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved.todos)) state.todos = saved.todos;
    if (saved.theme) state.theme = saved.theme;
    if (saved.sortBy) state.sortBy = saved.sortBy;
  } catch (e) {}
}

// ==================== Computed ====================
function getFilteredTodos() {
  let list = state.todos.slice();

  // テキスト検索
  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    list = list.filter(t => t.text.toLowerCase().includes(q));
  }

  // 完了フィルター
  if (state.filter === 'active')    list = list.filter(t => !t.completed);
  if (state.filter === 'completed') list = list.filter(t =>  t.completed);

  // 優先度フィルター
  if (state.priorityFilter !== 'all') {
    list = list.filter(t => t.priority === state.priorityFilter);
  }

  // 並び替え
  list.sort((a, b) => {
    switch (state.sortBy) {
      case 'priority':
        if (PRIORITY_ORDER[a.priority] !== PRIORITY_ORDER[b.priority])
          return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
        return b.createdAt - a.createdAt;
      case 'dueDate': {
        if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      }
      case 'alpha':
        return a.text.localeCompare(b.text, 'ja');
      default: // 'created'
        return b.createdAt - a.createdAt;
    }
  });

  return list;
}

// ==================== Actions ====================
function addTodo(text, priority, dueDate) {
  const todo = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    text: text.trim(),
    completed: false,
    priority: priority || 'medium',
    dueDate: dueDate || null,
    createdAt: Date.now(),
  };
  state.todos.unshift(todo);
  saveState();
  render();
}

function toggleTodo(id) {
  const todo = state.todos.find(t => t.id === id);
  if (todo) {
    todo.completed = !todo.completed;
    saveState();
    render();
  }
}

function deleteTodo(id) {
  const el = document.querySelector(`[data-id="${id}"]`);
  if (el) {
    el.classList.add('removing');
    el.addEventListener('animationend', () => {
      state.todos = state.todos.filter(t => t.id !== id);
      saveState();
      render();
    }, { once: true });
  } else {
    state.todos = state.todos.filter(t => t.id !== id);
    saveState();
    render();
  }
}

function saveEdit(id, text, priority, dueDate) {
  const todo = state.todos.find(t => t.id === id);
  if (todo && text.trim()) {
    todo.text = text.trim();
    todo.priority = priority;
    todo.dueDate = dueDate || null;
  }
  state.editingId = null;
  saveState();
  render();
}

function cancelEdit() {
  state.editingId = null;
  render();
}

function clearCompleted() {
  state.todos = state.todos.filter(t => !t.completed);
  saveState();
  render();
}

function markAllComplete() {
  const allDone = state.todos.every(t => t.completed);
  state.todos.forEach(t => { t.completed = !allDone; });
  saveState();
  render();
}

// ==================== Helpers ====================
function formatDate(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${m}/${d}`;
}

function getDueDateClass(dateStr) {
  if (!dateStr) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dateStr + 'T00:00:00');
  const diff = due - today;
  if (diff < 0)   return 'overdue';
  if (diff === 0) return 'today';
  return '';
}

function getDueDateLabel(dateStr) {
  if (!dateStr) return null;
  const cls = getDueDateClass(dateStr);
  const formatted = formatDate(dateStr);
  if (cls === 'overdue') return `⚠ ${formatted} 期限超過`;
  if (cls === 'today')   return `⏰ 今日期限 (${formatted})`;
  return `📅 ${formatted}`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ==================== Render ====================
function renderTodoItem(todo, isEditing) {
  const dateLabel = getDueDateLabel(todo.dueDate);
  const dateCls   = getDueDateClass(todo.dueDate);
  const completedCls = todo.completed ? ' completed' : '';
  const created = new Date(todo.createdAt).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' });

  if (isEditing) {
    return `
      <li class="todo-item${completedCls}" data-id="${todo.id}" data-priority="${todo.priority}">
        <button class="todo-checkbox" data-action="toggle" data-id="${todo.id}" aria-label="完了切替" type="button">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </button>
        <div class="edit-form">
          <input class="edit-input" id="editInput" type="text" value="${escapeHtml(todo.text)}" maxlength="200" aria-label="タスク名編集">
          <div class="edit-meta">
            <select class="select select-sm" id="editPriority" aria-label="優先度">
              <option value="high"   ${todo.priority === 'high'   ? 'selected' : ''}>高</option>
              <option value="medium" ${todo.priority === 'medium' ? 'selected' : ''}>普通</option>
              <option value="low"    ${todo.priority === 'low'    ? 'selected' : ''}>低</option>
            </select>
            <input type="date" class="input-date" id="editDueDate" value="${todo.dueDate || ''}" aria-label="期日">
          </div>
          <div class="edit-actions">
            <button class="btn btn-primary btn-sm" data-action="save-edit" data-id="${todo.id}" type="button">保存</button>
            <button class="btn btn-ghost btn-sm" data-action="cancel-edit" type="button">キャンセル</button>
          </div>
        </div>
      </li>
    `;
  }

  return `
    <li class="todo-item${completedCls}" data-id="${todo.id}" data-priority="${todo.priority}">
      <button class="todo-checkbox" data-action="toggle" data-id="${todo.id}" aria-label="${todo.completed ? '未完了に戻す' : '完了にする'}" type="button">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
      </button>
      <div class="todo-content">
        <p class="todo-text">${escapeHtml(todo.text)}</p>
        <div class="todo-meta">
          <span class="priority-badge ${todo.priority}">${PRIORITY_LABEL[todo.priority]}</span>
          ${dateLabel ? `<span class="due-date ${dateCls}">${dateLabel}</span>` : ''}
          <span class="created-at">${created}</span>
        </div>
      </div>
      <div class="todo-actions" role="group" aria-label="タスク操作">
        <button class="action-btn" data-action="edit" data-id="${todo.id}" aria-label="編集" type="button">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button class="action-btn delete" data-action="delete" data-id="${todo.id}" aria-label="削除" type="button">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
            <path d="M10 11v6"/><path d="M14 11v6"/>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
          </svg>
        </button>
      </div>
    </li>
  `;
}

function render() {
  const filtered   = getFilteredTodos();
  const activeCount = state.todos.filter(t => !t.completed).length;
  const completedCount = state.todos.filter(t => t.completed).length;

  // Theme
  document.documentElement.setAttribute('data-theme', state.theme);

  // Sort select sync
  document.getElementById('sortSelect').value = state.sortBy;

  // Filter tabs
  document.querySelectorAll('.filter-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === state.filter);
  });

  // Priority buttons
  document.querySelectorAll('.priority-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.priority === state.priorityFilter);
  });

  // Item count
  const countEl = document.getElementById('itemCount');
  if (state.filter === 'completed') {
    countEl.textContent = `${completedCount} 件完了`;
  } else if (state.filter === 'active') {
    countEl.textContent = `${activeCount} 件未完了`;
  } else {
    countEl.textContent = `${activeCount} 件未完了 / 全${state.todos.length}件`;
  }

  // Todo list
  const listEl = document.getElementById('todoList');
  if (filtered.length === 0) {
    listEl.innerHTML = '';
  } else {
    listEl.innerHTML = filtered
      .map(todo => renderTodoItem(todo, todo.id === state.editingId))
      .join('');
  }

  // Empty state
  const emptyEl = document.getElementById('emptyState');
  const emptyTitle = document.getElementById('emptyTitle');
  const emptySub   = document.getElementById('emptySub');

  if (filtered.length === 0) {
    emptyEl.hidden = false;
    if (state.todos.length === 0) {
      emptyTitle.textContent = 'タスクがありません';
      emptySub.textContent   = '上のフォームからタスクを追加してください';
    } else if (state.searchQuery) {
      emptyTitle.textContent = '検索結果がありません';
      emptySub.textContent   = `"${state.searchQuery}" に一致するタスクがありません`;
    } else {
      emptyTitle.textContent = 'タスクがありません';
      emptySub.textContent   = 'フィルターを変更してみてください';
    }
  } else {
    emptyEl.hidden = true;
  }

  // Footer
  const footerEl = document.getElementById('footer');
  footerEl.hidden = state.todos.length === 0;

  // Focus edit input after render
  if (state.editingId) {
    const input = document.getElementById('editInput');
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }
}

// ==================== Event Delegation ====================
document.getElementById('todoList').addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;

  const { action, id } = btn.dataset;

  if (action === 'toggle') { toggleTodo(id); return; }
  if (action === 'delete') { deleteTodo(id); return; }
  if (action === 'edit')   { state.editingId = id; render(); return; }

  if (action === 'save-edit') {
    const text     = document.getElementById('editInput').value;
    const priority = document.getElementById('editPriority').value;
    const dueDate  = document.getElementById('editDueDate').value;
    saveEdit(id, text, priority, dueDate);
    return;
  }

  if (action === 'cancel-edit') { cancelEdit(); return; }
});

// Edit input Enter/Escape
document.getElementById('todoList').addEventListener('keydown', e => {
  if (!state.editingId) return;
  if (e.key === 'Enter' && e.target.id === 'editInput') {
    const text     = document.getElementById('editInput').value;
    const priority = document.getElementById('editPriority').value;
    const dueDate  = document.getElementById('editDueDate').value;
    saveEdit(state.editingId, text, priority, dueDate);
  }
  if (e.key === 'Escape') { cancelEdit(); }
});

// Add form
document.getElementById('addForm').addEventListener('submit', e => {
  e.preventDefault();
  const input    = document.getElementById('taskInput');
  const priority = document.getElementById('prioritySelect').value;
  const dueDate  = document.getElementById('dueDateInput').value;
  const text = input.value.trim();
  if (!text) { input.focus(); return; }
  addTodo(text, priority, dueDate);
  input.value = '';
  document.getElementById('dueDateInput').value = '';
  document.getElementById('prioritySelect').value = 'medium';
  input.focus();
});

// Filter tabs
document.getElementById('filterTabs').addEventListener('click', e => {
  const btn = e.target.closest('.filter-tab');
  if (btn) { state.filter = btn.dataset.filter; render(); }
});

// Priority filter
document.getElementById('priorityFilters').addEventListener('click', e => {
  const btn = e.target.closest('.priority-btn');
  if (btn) { state.priorityFilter = btn.dataset.priority; render(); }
});

// Search
document.getElementById('searchInput').addEventListener('input', e => {
  state.searchQuery = e.target.value;
  render();
});

// Sort
document.getElementById('sortSelect').addEventListener('change', e => {
  state.sortBy = e.target.value;
  saveState();
  render();
});

// Clear completed
document.getElementById('clearCompleted').addEventListener('click', () => {
  const count = state.todos.filter(t => t.completed).length;
  if (count === 0) return;
  if (count === 1 || confirm(`${count} 件の完了済みタスクを削除しますか？`)) {
    clearCompleted();
  }
});

// Mark all complete
document.getElementById('markAllComplete').addEventListener('click', markAllComplete);

// Theme toggle
document.getElementById('themeToggle').addEventListener('click', () => {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  saveState();
  render();
});

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  // Ctrl+/ でフォーカスを追加フォームへ
  if ((e.ctrlKey || e.metaKey) && e.key === '/') {
    e.preventDefault();
    document.getElementById('taskInput').focus();
  }
});

// ==================== Init ====================
loadState();
render();
