// public/js/action-plan.js - Gerenciamento de plano de ação

const ActionPlan = {
    actions: [],
    currentAction: null,

    async init() {
        await this.loadActions();
        this.renderActions();
    },

    async loadActions() {
        try {
            this.actions = await API.getActionPlan();
        } catch (error) {
            console.error('Erro ao carregar plano de ação:', error);
            this.actions = []; // Dados mock para demonstração
        }
    },

    renderActions() {
        const container = document.getElementById('actionPlanContainer');
        
        if (this.actions.length === 0) {
            container.innerHTML = `
                <div class="text-center p-4">
                    <div style="font-size: 3rem; margin-bottom: 1rem;">📋</div>
                    <h3>Nenhuma ação cadastrada</h3>
                    <p class="text-secondary mb-3">Crie ações corretivas para acompanhar melhorias.</p>
                    <button class="btn btn-primary" onclick="ActionPlan.addAction()">
                        Criar Primeira Ação
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = this.actions.map(action => `
            <div class="action-item">
                <div class="action-header">
                    <div>
                        <div class="action-title">${action.title}</div>
                        <div class="action-meta">
                            <span>👤 ${action.responsible}</span>
                            <span>📅 ${Utils.formatDate(action.deadline)}</span>
                            <span class="priority-badge ${action.priority}">${action.priority.toUpperCase()}</span>
                        </div>
                    </div>
                    <div class="action-actions">
                        <button class="action-btn edit" onclick="ActionPlan.editAction(${action.id})" title="Editar">
                            ✏️
                        </button>
                        <button class="action-btn complete" onclick="ActionPlan.toggleStatus(${action.id})" title="Marcar como concluída">
                            ✅
                        </button>
                        <button class="action-btn delete" onclick="ActionPlan.deleteAction(${action.id})" title="Excluir">
                            🗑️
                        </button>
                    </div>
                </div>
                
                ${action.description ? `
                    <div class="action-description">${action.description}</div>
                ` : ''}
                
                <div class="action-footer">
                    <div class="action-status ${action.status}">${this.getStatusLabel(action.status)}</div>
                    <div class="text-secondary" style="font-size: 0.8rem;">
                        ${this.getTimeRemaining(action.deadline)}
                    </div>
                </div>
            </div>
        `).join('');
    },

    getStatusLabel(status) {
        const labels = {
            'pendente': 'Pendente',
            'em-andamento': 'Em Andamento',
            'concluida': 'Concluída',
            'atrasada': 'Atrasada'
        };
        return labels[status] || status;
    },

    getTimeRemaining(deadline) {
        const now = new Date();
        const deadlineDate = new Date(deadline);
        const diffTime = deadlineDate - now;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
            return `Atrasada há ${Math.abs(diffDays)} dias`;
        } else if (diffDays === 0) {
            return 'Vence hoje';
        } else if (diffDays === 1) {
            return 'Vence amanhã';
        } else {
            return `${diffDays} dias restantes`;
        }
    },

    addAction() {
        this.currentAction = null;
        this.clearForm();
        document.getElementById('actionModal').style.display = 'flex';
    },

    editAction(actionId) {
        this.currentAction = this.actions.find(a => a.id === actionId);
        if (this.currentAction) {
            this.populateForm(this.currentAction);
            document.getElementById('actionModal').style.display = 'flex';
        }
    },

    populateForm(action) {
        document.getElementById('actionTitle').value = action.title;
        document.getElementById('actionDescription').value = action.description || '';
        document.getElementById('actionResponsible').value = action.responsible;
        document.getElementById('actionDeadline').value = action.deadline.split('T')[0];
        document.getElementById('actionPriority').value = action.priority;
    },

    clearForm() {
        document.getElementById('actionForm').reset();
    },

    async saveAction() {
        const form = document.getElementById('actionForm');
        const errors = FormManager.validate(form);
        
        if (errors.length > 0) {
            Utils.showNotification(errors[0], 'error');
            return;
        }

        const formData = FormManager.serialize(form);
        const actionData = {
            title: formData.actionTitle,
            description: formData.actionDescription,
            responsible: formData.actionResponsible,
            deadline: formData.actionDeadline,
            priority: formData.actionPriority,
            status: 'pendente'
        };

        try {
            if (this.currentAction) {
                // Atualizar ação existente
                await API.updateAction(this.currentAction.id, actionData);
                Utils.showNotification('Ação atualizada com sucesso', 'success');
            } else {
                // Criar nova ação
                await API.createAction(actionData);
                Utils.showNotification('Ação criada com sucesso', 'success');
            }

            this.closeModal();
            await this.loadActions();
            this.renderActions();

        } catch (error) {
            console.error('Erro ao salvar ação:', error);
            Utils.showNotification('Erro ao salvar ação', 'error');
        }
    },

    async toggleStatus(actionId) {
        const action = this.actions.find(a => a.id === actionId);
        if (!action) return;

        const newStatus = action.status === 'concluida' ? 'pendente' : 'concluida';
        
        try {
            await API.updateActionStatus(actionId, newStatus);
            Utils.showNotification('Status atualizado com sucesso', 'success');
            await this.loadActions();
            this.renderActions();
        } catch (error) {
            console.error('Erro ao atualizar status:', error);
            Utils.showNotification('Erro ao atualizar status', 'error');
        }
    },

    async deleteAction(actionId) {
        if (!confirm('Tem certeza que deseja excluir esta ação?')) {
            return;
        }

        try {
            await API.deleteAction(actionId);
            Utils.showNotification('Ação excluída com sucesso', 'success');
            await this.loadActions();
            this.renderActions();
        } catch (error) {
            console.error('Erro ao excluir ação:', error);
            Utils.showNotification('Erro ao excluir ação', 'error');
        }
    },

    closeModal() {
        document.getElementById('actionModal').style.display = 'none';
        this.currentAction = null;
    }
};

// Inicializar quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('actionPlanContainer')) {
        ActionPlan.init();
    }
});

// Exportar para contexto global
window.ActionPlan = ActionPlan;