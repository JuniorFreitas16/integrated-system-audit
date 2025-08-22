// public/js/checklist.js - JavaScript para gerenciamento de checklists

const ChecklistManager = {
    checklists: [],
    filteredChecklists: [],

    async init() {
        await this.loadChecklists();
        this.setupEventListeners();
    },

    async loadChecklists() {
        try {
            Utils.showLoading(document.getElementById('checklistsGrid'));
            this.checklists = await API.getChecklists();
            this.filteredChecklists = [...this.checklists];
            this.renderChecklists();
        } catch (error) {
            console.error('Erro ao carregar checklists:', error);
            Utils.showNotification('Erro ao carregar checklists', 'error');
            this.renderError();
        } finally {
            Utils.hideLoading(document.getElementById('checklistsGrid'));
        }
    },

    setupEventListeners() {
        // Busca
        const searchInput = document.getElementById('searchInput');
        const debouncedSearch = Utils.debounce((value) => {
            this.filterChecklists();
        }, 300);

        searchInput.addEventListener('input', (e) => {
            debouncedSearch(e.target.value);
        });

        // Filtro de categoria
        document.getElementById('categoryFilter').addEventListener('change', () => {
            this.filterChecklists();
        });

        // Ordenação
        document.getElementById('sortSelect').addEventListener('change', () => {
            this.sortChecklists();
            this.renderChecklists();
        });
    },

    filterChecklists() {
        const searchTerm = document.getElementById('searchInput').value.toLowerCase();
        const selectedCategory = document.getElementById('categoryFilter').value;

        this.filteredChecklists = this.checklists.filter(checklist => {
            const matchesSearch = checklist.title.toLowerCase().includes(searchTerm) ||
                                (checklist.description && checklist.description.toLowerCase().includes(searchTerm));
            
            const matchesCategory = !selectedCategory || checklist.category === selectedCategory;

            return matchesSearch && matchesCategory;
        });

        this.sortChecklists();
        this.renderChecklists();
    },

    sortChecklists() {
        const sortBy = document.getElementById('sortSelect').value;

        this.filteredChecklists.sort((a, b) => {
            switch (sortBy) {
                case 'created_at_desc':
                    return new Date(b.created_at) - new Date(a.created_at);
                case 'created_at_asc':
                    return new Date(a.created_at) - new Date(b.created_at);
                case 'title_asc':
                    return a.title.localeCompare(b.title);
                case 'title_desc':
                    return b.title.localeCompare(a.title);
                default:
                    return 0;
            }
        });
    },

    renderChecklists() {
        const grid = document.getElementById('checklistsGrid');
        const emptyState = document.getElementById('emptyState');

        if (this.filteredChecklists.length === 0) {
            grid.style.display = 'none';
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';
        grid.style.display = 'grid';

        grid.innerHTML = this.filteredChecklists.map(checklist => `
            <div class="card checklist-card" data-id="${checklist.id}">
                <div class="card-header">
                    <h3 class="card-title">${checklist.title}</h3>
                    <div class="card-actions">
                        <button class="btn btn-sm btn-outline" onclick="ChecklistManager.startAudit(${checklist.id})" title="Iniciar Auditoria">
                            🚀
                        </button>
                        <button class="btn btn-sm btn-secondary" onclick="ChecklistManager.editChecklist(${checklist.id})" title="Editar">
                            ✏️
                        </button>
                        <button class="btn btn-sm btn-error" onclick="ChecklistManager.confirmDelete(${checklist.id})" title="Excluir">
                            🗑️
                        </button>
                    </div>
                </div>
                
                <div class="card-content">
                    <p class="text-secondary mb-2">${checklist.description || 'Sem descrição'}</p>
                    
                    <div class="checklist-meta">
                        <div class="meta-item">
                            <span class="meta-label">Categoria:</span>
                            <span class="badge badge-primary">${checklist.category || 'Geral'}</span>
                        </div>
                        
                        <div class="meta-item">
                            <span class="meta-label">Itens:</span>
                            <strong>${checklist.total_items || 0}</strong>
                        </div>
                        
                        <div class="meta-item">
                            <span class="meta-label">Criado em:</span>
                            <span class="text-secondary">${Utils.formatDate(checklist.created_at)}</span>
                        </div>
                    </div>
                </div>
                
                <div class="card-footer">
                    <button class="btn btn-primary" onclick="ChecklistManager.startAudit(${checklist.id})">
                        🚀 Iniciar Auditoria
                    </button>
                </div>
            </div>
        `).join('');

        // Adicionar estilos específicos se não existirem
        if (!document.querySelector('#checklist-styles')) {
            const styles = document.createElement('style');
            styles.id = 'checklist-styles';
            styles.textContent = `
                .checklist-card {
                    transition: var(--transition);
                }
                
                .checklist-card:hover {
                    transform: translateY(-4px);
                    box-shadow: var(--shadow-lg);
                }
                
                .card-actions {
                    display: flex;
                    gap: 0.5rem;
                }
                
                .checklist-meta {
                    display: flex;
                    flex-direction: column;
                    gap: 0.5rem;
                    margin-bottom: 1rem;
                }
                
                .meta-item {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    font-size: 0.875rem;
                }
                
                .meta-label {
                    color: var(--text-secondary);
                    font-weight: 500;
                }
                
                .card-footer {
                    padding: 1rem 1.5rem;
                    border-top: 1px solid var(--border-color);
                    background-color: var(--background-color);
                }
                
                @media (max-width: 768px) {
                    .card-actions {
                        flex-direction: column;
                    }
                    
                    .meta-item {
                        flex-direction: column;
                        align-items: flex-start;
                        gap: 0.25rem;
                    }
                }
            `;
            document.head.appendChild(styles);
        }
    },

    renderError() {
        const grid = document.getElementById('checklistsGrid');
        grid.innerHTML = `
            <div class="card">
                <div class="card-content text-center">
                    <div style="font-size: 3rem; margin-bottom: 1rem;">❌</div>
                    <h3>Erro ao carregar checklists</h3>
                    <p class="text-secondary mb-3">Verifique sua conexão e tente novamente.</p>
                    <button class="btn btn-primary" onclick="ChecklistManager.loadChecklists()">
                        Tentar Novamente
                    </button>
                </div>
            </div>
        `;
    },

    startAudit(checklistId) {
        window.location.href = `/audit/${checklistId}`;
    },

    editChecklist(checklistId) {
        window.location.href = `/edit-checklist/${checklistId}`;
    },

    confirmDelete(checklistId) {
        const modal = document.getElementById('deleteModal');
        const confirmBtn = document.getElementById('confirmDeleteBtn');
        
        // Remover listeners anteriores
        const newConfirmBtn = confirmBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
        
        // Adicionar novo listener
        newConfirmBtn.addEventListener('click', () => {
            this.deleteChecklist(checklistId);
        });
        
        modal.style.display = 'flex';
        
        // Fechar ao clicar no overlay
        modal.querySelector('.modal-overlay').onclick = () => {
            this.closeDeleteModal();
        };
    },

    closeDeleteModal() {
        document.getElementById('deleteModal').style.display = 'none';
    },

    async deleteChecklist(checklistId) {
        try {
            await API.deleteChecklist(checklistId);
            Utils.showNotification('Checklist excluído com sucesso', 'success');
            this.closeDeleteModal();
            await this.loadChecklists();
        } catch (error) {
            console.error('Erro ao excluir checklist:', error);
            Utils.showNotification('Erro ao excluir checklist', 'error');
        }
    }
};

// Função global para fechar modal (usada no HTML)
function closeDeleteModal() {
    ChecklistManager.closeDeleteModal();
}

// Inicializar quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    ChecklistManager.init();
});

// Exportar para contexto global
window.ChecklistManager = ChecklistManager;