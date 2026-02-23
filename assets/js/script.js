/**
 * =====================================================
 * TaskFlow - Gerenciador de Tarefas
 * =====================================================
 * CRUD completo com LocalStorage
 * Autor: Wagner
 * =====================================================
 */

// ============================================
// CLASSE PRINCIPAL - TaskManager
// ============================================
class TaskManager {
    constructor() {
        // Chave do LocalStorage
        this.STORAGE_KEY = 'taskflow_tasks';
        
        // Estado da aplicação
        this.tasks = [];
        this.currentFilter = 'all';
        this.searchTerm = '';
        
        // Inicialização
        this.init();
    }

    // ============================================
    // INICIALIZAÇÃO
    // ============================================
    init() {
        this.loadTasks();
        this.cacheDOMElements();
        this.bindEvents();
        this.render();
    }

    // Cache dos elementos DOM para performance
    cacheDOMElements() {
        // Formulário
        this.taskForm = document.getElementById('taskForm');
        this.taskInput = document.getElementById('taskInput');
        this.prioritySelect = document.getElementById('prioritySelect');
        
        // Lista e estado vazio
        this.taskList = document.getElementById('taskList');
        this.emptyState = document.getElementById('emptyState');
        
        // Estatísticas
        this.totalTasksEl = document.getElementById('totalTasks');
        this.completedTasksEl = document.getElementById('completedTasks');
        this.pendingTasksEl = document.getElementById('pendingTasks');
        
        // Filtros e busca
        this.filterButtons = document.querySelectorAll('.filter-btn');
        this.searchInput = document.getElementById('searchInput');
        
        // Botões de ação em massa
        this.clearCompletedBtn = document.getElementById('clearCompleted');
        this.clearAllBtn = document.getElementById('clearAll');
        
        // Modal
        this.editModal = document.getElementById('editModal');
        this.editForm = document.getElementById('editForm');
        this.editTaskId = document.getElementById('editTaskId');
        this.editTaskText = document.getElementById('editTaskText');
        this.editTaskPriority = document.getElementById('editTaskPriority');
        this.modalClose = document.getElementById('modalClose');
        this.cancelEdit = document.getElementById('cancelEdit');
        
        // Toast
        this.toast = document.getElementById('toast');
    }

    // ============================================
    // EVENT LISTENERS
    // ============================================
    bindEvents() {
        // Adicionar tarefa
        this.taskForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.addTask();
        });

        // Filtros
        this.filterButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                this.setFilter(btn.dataset.filter);
            });
        });

        // Busca com debounce
        this.searchInput.addEventListener('input', 
            this.debounce(() => {
                this.searchTerm = this.searchInput.value.toLowerCase().trim();
                this.render();
            }, 300)
        );

        // Ações na lista (delegação de eventos)
        this.taskList.addEventListener('click', (e) => {
            const taskItem = e.target.closest('.task-item');
            if (!taskItem) return;
            
            const taskId = taskItem.dataset.id;

            if (e.target.classList.contains('task-checkbox')) {
                this.toggleTask(taskId);
            } else if (e.target.closest('.btn-edit')) {
                this.openEditModal(taskId);
            } else if (e.target.closest('.btn-delete')) {
                this.deleteTask(taskId);
            }
        });

        // Ações em massa
        this.clearCompletedBtn.addEventListener('click', () => {
            this.clearCompleted();
        });

        this.clearAllBtn.addEventListener('click', () => {
            this.clearAll();
        });

        // Modal
        this.editForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.updateTask();
        });

        this.modalClose.addEventListener('click', () => this.closeEditModal());
        this.cancelEdit.addEventListener('click', () => this.closeEditModal());
        
        this.editModal.addEventListener('click', (e) => {
            if (e.target === this.editModal) {
                this.closeEditModal();
            }
        });

        // Fechar modal com ESC
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.editModal.classList.contains('active')) {
                this.closeEditModal();
            }
        });
    }

    // ============================================
    // CRUD - CREATE
    // ============================================
    addTask() {
        const text = this.taskInput.value.trim();
        const priority = this.prioritySelect.value;

        if (!text) {
            this.showToast('Digite uma tarefa válida!', 'error');
            return;
        }

        const task = {
            id: this.generateId(),
            text: text,
            priority: priority,
            completed: false,
            createdAt: new Date().toISOString()
        };

        this.tasks.unshift(task); // Adiciona no início
        this.saveTasks();
        this.render();
        
        // Limpa o formulário
        this.taskInput.value = '';
        this.taskInput.focus();
        
        this.showToast('Tarefa adicionada com sucesso!', 'success');
    }

    // ============================================
    // CRUD - READ (já feito no render)
    // ============================================

    // ============================================
    // CRUD - UPDATE
    // ============================================
    toggleTask(id) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            this.saveTasks();
            this.render();
        }
    }

    openEditModal(id) {
        const task = this.tasks.find(t => t.id === id);
        if (!task) return;

        this.editTaskId.value = task.id;
        this.editTaskText.value = task.text;
        this.editTaskPriority.value = task.priority;
        
        this.editModal.classList.add('active');
        this.editTaskText.focus();
    }

    closeEditModal() {
        this.editModal.classList.remove('active');
        this.editForm.reset();
    }

    updateTask() {
        const id = this.editTaskId.value;
        const newText = this.editTaskText.value.trim();
        const newPriority = this.editTaskPriority.value;

        if (!newText) {
            this.showToast('Digite uma descrição válida!', 'error');
            return;
        }

        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.text = newText;
            task.priority = newPriority;
            this.saveTasks();
            this.render();
            this.closeEditModal();
            this.showToast('Tarefa atualizada!', 'success');
        }
    }

    // ============================================
    // CRUD - DELETE
    // ============================================
    deleteTask(id) {
        if (!confirm('Tem certeza que deseja excluir esta tarefa?')) return;

        this.tasks = this.tasks.filter(t => t.id !== id);
        this.saveTasks();
        this.render();
        this.showToast('Tarefa removida!', 'success');
    }

    clearCompleted() {
        const completedCount = this.tasks.filter(t => t.completed).length;
        
        if (completedCount === 0) {
            this.showToast('Nenhuma tarefa concluída para limpar!', 'error');
            return;
        }

        if (!confirm(`Remover ${completedCount} tarefa(s) concluída(s)?`)) return;

        this.tasks = this.tasks.filter(t => !t.completed);
        this.saveTasks();
        this.render();
        this.showToast(`${completedCount} tarefa(s) removida(s)!`, 'success');
    }

    clearAll() {
        if (this.tasks.length === 0) {
            this.showToast('Não há tarefas para limpar!', 'error');
            return;
        }

        if (!confirm('Tem certeza que deseja remover TODAS as tarefas?')) return;

        this.tasks = [];
        this.saveTasks();
        this.render();
        this.showToast('Todas as tarefas foram removidas!', 'success');
    }

    // ============================================
    // FILTROS
    // ============================================
    setFilter(filter) {
        this.currentFilter = filter;
        
        // Atualiza visual dos botões
        this.filterButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });

        this.render();
    }

    getFilteredTasks() {
        let filtered = [...this.tasks];

        // Aplica filtro de status
        if (this.currentFilter === 'pending') {
            filtered = filtered.filter(t => !t.completed);
        } else if (this.currentFilter === 'completed') {
            filtered = filtered.filter(t => t.completed);
        }

        // Aplica busca
        if (this.searchTerm) {
            filtered = filtered.filter(t => 
                t.text.toLowerCase().includes(this.searchTerm)
            );
        }

        // Ordena por prioridade (alta > média > baixa) e depois por data
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        filtered.sort((a, b) => {
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1;
            }
            if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
                return priorityOrder[a.priority] - priorityOrder[b.priority];
            }
            return new Date(b.createdAt) - new Date(a.createdAt);
        });

        return filtered;
    }

    // ============================================
    // RENDERIZAÇÃO
    // ============================================
    render() {
        const filteredTasks = this.getFilteredTasks();

        // Renderiza lista
        if (filteredTasks.length === 0) {
            this.taskList.innerHTML = '';
            this.emptyState.classList.add('visible');
        } else {
            this.emptyState.classList.remove('visible');
            this.taskList.innerHTML = filteredTasks.map(task => this.createTaskHTML(task)).join('');
        }

        // Atualiza estatísticas
        this.updateStats();
    }

    createTaskHTML(task) {
        const priorityLabels = {
            low: '🟢 Baixa',
            medium: '🟡 Média',
            high: '🔴 Alta'
        };

        const createdDate = new Date(task.createdAt).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });

        return `
            <li class="task-item priority-${task.priority} ${task.completed ? 'completed' : ''}" 
                data-id="${task.id}">
                <input 
                    type="checkbox" 
                    class="task-checkbox" 
                    ${task.completed ? 'checked' : ''}
                    aria-label="Marcar como ${task.completed ? 'pendente' : 'concluída'}"
                >
                <div class="task-content">
                    <span class="task-text">${this.escapeHTML(task.text)}</span>
                    <div class="task-meta">
                        <span>${priorityLabels[task.priority]}</span>
                        <span>📅 ${createdDate}</span>
                    </div>
                </div>
                <div class="task-actions">
                    <button class="btn-icon btn-edit" title="Editar">
                        ✏️
                    </button>
                    <button class="btn-icon btn-delete" title="Excluir">
                        🗑️
                    </button>
                </div>
            </li>
        `;
    }

    updateStats() {
        const total = this.tasks.length;
        const completed = this.tasks.filter(t => t.completed).length;
        const pending = total - completed;

        this.totalTasksEl.textContent = total;
        this.completedTasksEl.textContent = completed;
        this.pendingTasksEl.textContent = pending;
    }

    // ============================================
    // LOCAL STORAGE
    // ============================================
    saveTasks() {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.tasks));
        } catch (error) {
            console.error('Erro ao salvar tarefas:', error);
            this.showToast('Erro ao salvar dados!', 'error');
        }
    }

    loadTasks() {
        try {
            const stored = localStorage.getItem(this.STORAGE_KEY);
            this.tasks = stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('Erro ao carregar tarefas:', error);
            this.tasks = [];
        }
    }

    // ============================================
    // UTILITÁRIOS
    // ============================================
    generateId() {
        return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    escapeHTML(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    showToast(message, type = 'success') {
        this.toast.textContent = message;
        this.toast.className = `toast ${type} show`;
        
        setTimeout(() => {
            this.toast.classList.remove('show');
        }, 3000);
    }
}

// ============================================
// INICIALIZAÇÃO DA APLICAÇÃO
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    window.taskManager = new TaskManager();
});
