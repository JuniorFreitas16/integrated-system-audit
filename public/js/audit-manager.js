// public/js/audit-manager.js - Gerenciamento de auditorias

const AuditManager = {
    audits: [],
    filteredAudits: [],
    currentAudit: null,

    async init() {
        await this.loadAudits();
        await this.loadFilterOptions();
        this.setupEventListeners();
    },

    async loadAudits() {
        try {
            Utils.showLoading(document.querySelector('#auditsTable tbody'));
            this.audits = await API.getAudits();
            this.filteredAudits = [...this.audits];
            this.renderAudits();
        } catch (error) {
            console.error('Erro ao carregar auditorias:', error);
            Utils.showNotification('Erro ao carregar auditorias', 'error');
            this.renderError();
        } finally {
            Utils.hideLoading(document.querySelector('#auditsTable tbody'));
        }
    },

    async loadFilterOptions() {
        try {
            // Carregar setores únicos
            const sectors = [...new Set(this.audits.map(audit => audit.sector).filter(Boolean))];
            const sectorSelect = document.getElementById('sectorFilter');
            sectors.forEach(sector => {
                const option = document.createElement('option');
                option.value = sector;
                option.textContent = sector;
                sectorSelect.appendChild(option);
            });

            // Carregar fornecedores únicos
            const suppliers = [...new Set(this.audits.map(audit => audit.supplier).filter(Boolean))];
            const supplierSelect = document.getElementById('supplierFilter');
            suppliers.forEach(supplier => {
                const option = document.createElement('option');
                option.value = supplier;
                option.textContent = supplier;
                supplierSelect.appendChild(option);
            });
        } catch (error) {
            console.error('Erro ao carregar opções de filtro:', error);
        }
    },

    setupEventListeners() {
        // Busca
        const searchInput = document.getElementById('searchInput');
        const debouncedSearch = Utils.debounce(() => {
            this.filterAudits();
        }, 300);

        searchInput.addEventListener('input', debouncedSearch);

        // Filtros
        ['sectorFilter', 'supplierFilter', 'dateFilter'].forEach(id => {
            document.getElementById(id).addEventListener('change', () => {
                this.filterAudits();
            });
        });
    },

    filterAudits() {
        const searchTerm = document.getElementById('searchInput').value.toLowerCase();
        const selectedSector = document.getElementById('sectorFilter').value;
        const selectedSupplier = document.getElementById('supplierFilter').value;
        const selectedDate = document.getElementById('dateFilter').value;

        this.filteredAudits = this.audits.filter(audit => {
            const matchesSearch = 
                audit.auditor_name.toLowerCase().includes(searchTerm) ||
                (audit.sector && audit.sector.toLowerCase().includes(searchTerm)) ||
                (audit.supplier && audit.supplier.toLowerCase().includes(searchTerm)) ||
                (audit.checklist_title && audit.checklist_title.toLowerCase().includes(searchTerm));
            
            const matchesSector = !selectedSector || audit.sector === selectedSector;
            const matchesSupplier = !selectedSupplier || audit.supplier === selectedSupplier;
            const matchesDate = this.matchesDateFilter(audit.audit_date, selectedDate);

            return matchesSearch && matchesSector && matchesSupplier && matchesDate;
        });

        this.renderAudits();
    },

    matchesDateFilter(auditDate, filter) {
        if (!filter) return true;

        const date = new Date(auditDate);
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        switch (filter) {
            case 'today':
                return date >= today;
            case 'week':
                const weekAgo = new Date(today);
                weekAgo.setDate(weekAgo.getDate() - 7);
                return date >= weekAgo;
            case 'month':
                const monthAgo = new Date(today);
                monthAgo.setMonth(monthAgo.getMonth() - 1);
                return date >= monthAgo;
            case 'quarter':
                const quarterAgo = new Date(today);
                quarterAgo.setMonth(quarterAgo.getMonth() - 3);
                return date >= quarterAgo;
            default:
                return true;
        }
    },

    renderAudits() {
        const tbody = document.querySelector('#auditsTable tbody');
        const emptyState = document.getElementById('emptyState');

        if (this.filteredAudits.length === 0) {
            tbody.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';

        tbody.innerHTML = this.filteredAudits.map(audit => `
            <tr>
                <td><strong>#${audit.id}</strong></td>
                <td>
                    <div>
                        <strong>${audit.checklist_title || 'N/A'}</strong>
                        <div class="text-secondary" style="font-size: 0.8rem;">
                            ${audit.checklist_category || ''}
                        </div>
                    </div>
                </td>
                <td>${audit.auditor_name}</td>
                <td>${audit.sector || '-'}</td>
                <td>${audit.supplier || '-'}</td>
                <td>${audit.procedures || '-'}</td>
                <td>
                    <div>
                        ${Utils.formatDate(audit.audit_date)}
                    </div>
                </td>
                <td>
                    ${this.getStatusBadge(audit)}
                </td>
                <td>
                    <div class="table-actions">
                        <button class="action-btn view" onclick="AuditManager.viewAudit(${audit.id})" title="Visualizar">
                            👁️
                        </button>
                        <button class="action-btn edit" onclick="AuditManager.editAudit(${audit.id})" title="Editar">
                            ✏️
                        </button>
                        <button class="action-btn delete" onclick="AuditManager.confirmDelete(${audit.id})" title="Excluir">
                            🗑️
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    },

    getStatusBadge(audit) {
        // Lógica para determinar status baseado nas respostas
        const conformityRate = this.calculateConformityRate(audit);
        
        if (conformityRate >= 90) {
            return '<span class="status-badge completed">Excelente</span>';
        } else if (conformityRate >= 70) {
            return '<span class="status-badge in-progress">Bom</span>';
        } else {
            return '<span class="status-badge pending">Crítico</span>';
        }
    },

    calculateConformityRate(audit) {
        if (!audit.responses || audit.responses.length === 0) return 0;
        
        const conformeCount = audit.responses.filter(r => 
            r.response_value === 'Conforme' || r.response_value === 'Sim'
        ).length;
        
        return (conformeCount / audit.responses.length) * 100;
    },

    async viewAudit(auditId) {
        try {
            this.currentAudit = await API.getAudit(auditId);
            this.renderAuditDetails();
            document.getElementById('auditDetailsModal').style.display = 'flex';
        } catch (error) {
            console.error('Erro ao carregar detalhes da auditoria:', error);
            Utils.showNotification('Erro ao carregar detalhes da auditoria', 'error');
        }
    },

    renderAuditDetails() {
        const content = document.getElementById('auditDetailsContent');
        const audit = this.currentAudit;

        content.innerHTML = `
            <div class="audit-details">
                <!-- Informações Básicas -->
                <div class="detail-section">
                    <h4>📋 Informações da Auditoria</h4>
                    <div class="detail-grid">
                        <div class="detail-item">
                            <span class="detail-label">ID</span>
                            <span class="detail-value">#${audit.id}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Checklist</span>
                            <span class="detail-value">${audit.checklist_title}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Auditor</span>
                            <span class="detail-value">${audit.auditor_name}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Data</span>
                            <span class="detail-value">${Utils.formatDate(audit.audit_date)}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Setor</span>
                            <span class="detail-value">${audit.sector || '-'}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Fornecedor</span>
                            <span class="detail-value">${audit.supplier || '-'}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Linha de Produção</span>
                            <span class="detail-value">${audit.production_line || '-'}</span>
                        </div>
                        <div class="detail-item">
                            <span class="detail-label">Taxa de Conformidade</span>
                            <span class="detail-value">${Utils.formatPercent(this.calculateConformityRate(audit))}</span>
                        </div>
                    </div>
                </div>

                <!-- Respostas -->
                <div class="detail-section">
                    <h4>📝 Respostas da Auditoria</h4>
                    <div class="responses-list">
                        ${audit.responses ? audit.responses.map(response => `
                            <div class="response-item">
                                <div class="response-question">${response.question_title}</div>
                                <div class="response-answer ${response.response_value === 'Conforme' ? 'conforme' : response.response_value === 'Não Conforme' ? 'nao-conforme' : ''}">
                                    <strong>${response.response_value}</strong>
                                </div>
                                ${response.observations ? `
                                    <div class="response-observations">
                                        Observações: ${response.observations}
                                    </div>
                                ` : ''}
                            </div>
                        `).join('') : '<p class="text-secondary">Nenhuma resposta encontrada.</p>'}
                    </div>
                </div>
            </div>
        `;

        // Configurar botão de edição
        document.getElementById('editAuditBtn').onclick = () => {
            this.editAudit(audit.id);
        };
    },

    editAudit(auditId) {
        // Implementar edição de auditoria
        Utils.showNotification('Funcionalidade de edição em desenvolvimento', 'info');
        this.closeDetailsModal();
    },

    confirmDelete(auditId) {
        const modal = document.getElementById('deleteModal');
        const confirmBtn = document.getElementById('confirmDeleteBtn');
        
        // Remover listeners anteriores
        const newConfirmBtn = confirmBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
        
        // Adicionar novo listener
        newConfirmBtn.addEventListener('click', () => {
            this.deleteAudit(auditId);
        });
        
        modal.style.display = 'flex';
        
        // Fechar ao clicar no overlay
        modal.querySelector('.modal-overlay').onclick = () => {
            this.closeDeleteModal();
        };
    },

    async deleteAudit(auditId) {
        try {
            await API.deleteAudit(auditId);
            Utils.showNotification('Auditoria excluída com sucesso', 'success');
            this.closeDeleteModal();
            await this.loadAudits();
        } catch (error) {
            console.error('Erro ao excluir auditoria:', error);
            Utils.showNotification('Erro ao excluir auditoria', 'error');
        }
    },

    closeDetailsModal() {
        document.getElementById('auditDetailsModal').style.display = 'none';
        this.currentAudit = null;
    },

    closeDeleteModal() {
        document.getElementById('deleteModal').style.display = 'none';
    },

    renderError() {
        const tbody = document.querySelector('#auditsTable tbody');
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center text-error">
                    <div style="padding: 2rem;">
                        <div style="font-size: 3rem; margin-bottom: 1rem;">❌</div>
                        <h3>Erro ao carregar auditorias</h3>
                        <p class="text-secondary mb-3">Verifique sua conexão e tente novamente.</p>
                        <button class="btn btn-primary" onclick="AuditManager.loadAudits()">
                            Tentar Novamente
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }
};

// Inicializar quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    AuditManager.init();
});

// Exportar para contexto global
window.AuditManager = AuditManager;