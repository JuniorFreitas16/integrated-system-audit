// public/js/dashboard.js - JavaScript específico do dashboard

const Dashboard = {
    async init() {
        try {
            await this.loadStats();
            await this.loadWorstSectors();
            await this.loadWorstSuppliers();
        } catch (error) {
            console.error('Erro ao carregar dashboard:', error);
            Utils.showNotification('Erro ao carregar dados do dashboard', 'error');
        }
    },

    async loadStats() {
        try {
            const stats = await API.getDashboardStats();
            this.renderStats(stats);
        } catch (error) {
            console.error('Erro ao carregar estatísticas:', error);
            this.renderStatsError();
        }
    },

    renderStats(stats) {
        const statsGrid = document.getElementById('statsGrid');
        
        statsGrid.innerHTML = `
            <div class="stat-card">
                <div class="stat-icon">📊</div>
                <div class="stat-value">${stats.totalAudits || 0}</div>
                <div class="stat-label">Total de Auditorias</div>
                <div class="stat-change positive">
                    <span>↗</span> Crescimento contínuo
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon">📋</div>
                <div class="stat-value">${stats.totalChecklists || 0}</div>
                <div class="stat-label">Checklists Criados</div>
                <div class="stat-change positive">
                    <span>↗</span> Base expandindo
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon">⚠️</div>
                <div class="stat-value">${stats.nonConformities || 0}</div>
                <div class="stat-label">Não Conformidades</div>
                <div class="stat-change ${stats.nonConformities > 0 ? 'negative' : 'positive'}">
                    <span>${stats.nonConformities > 0 ? '↗' : '→'}</span> 
                    ${stats.nonConformities > 0 ? 'Requer atenção' : 'Sob controle'}
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon">✅</div>
                <div class="stat-value">${Utils.formatPercent(stats.conformityRate || 0)}</div>
                <div class="stat-label">Taxa de Conformidade</div>
                <div class="stat-change ${stats.conformityRate >= 80 ? 'positive' : 'negative'}">
                    <span>${stats.conformityRate >= 80 ? '↗' : '↘'}</span> 
                    ${stats.conformityRate >= 80 ? 'Excelente' : 'Melhorar'}
                </div>
            </div>
        `;
    },

    renderStatsError() {
        const statsGrid = document.getElementById('statsGrid');
        
        statsGrid.innerHTML = `
            <div class="stat-card">
                <div class="stat-icon">❌</div>
                <div class="stat-value">-</div>
                <div class="stat-label">Erro ao carregar</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">❌</div>
                <div class="stat-value">-</div>
                <div class="stat-label">Erro ao carregar</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">❌</div>
                <div class="stat-value">-</div>
                <div class="stat-label">Erro ao carregar</div>
            </div>
            <div class="stat-card">
                <div class="stat-icon">❌</div>
                <div class="stat-value">-</div>
                <div class="stat-label">Erro ao carregar</div>
            </div>
        `;
    },

    async loadWorstSectors() {
        try {
            const sectors = await API.getWorstSectors();
            this.renderWorstSectors(sectors);
        } catch (error) {
            console.error('Erro ao carregar setores:', error);
            this.renderTableError('sectorsTable');
        }
    },

    renderWorstSectors(sectors) {
        const tbody = document.querySelector('#sectorsTable tbody');
        
        if (!sectors || sectors.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-secondary">
                        Nenhum dado disponível ainda
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = sectors.map(sector => `
            <tr>
                <td>
                    <strong>${sector.sector}</strong>
                </td>
                <td class="text-center">${sector.total_items}</td>
                <td class="text-center text-error">
                    <strong>${sector.non_conformities}</strong>
                </td>
                <td class="text-center">
                    ${Utils.formatPercent(sector.non_conformity_rate)}
                    <div class="progress-bar">
                        <div class="progress-fill ${this.getProgressClass(sector.non_conformity_rate)}" 
                             style="width: ${sector.non_conformity_rate}%"></div>
                    </div>
                </td>
                <td class="text-center">
                    ${this.getStatusBadge(sector.non_conformity_rate)}
                </td>
            </tr>
        `).join('');
    },

    async loadWorstSuppliers() {
        try {
            const suppliers = await API.getWorstSuppliers();
            this.renderWorstSuppliers(suppliers);
        } catch (error) {
            console.error('Erro ao carregar fornecedores:', error);
            this.renderTableError('suppliersTable');
        }
    },

    renderWorstSuppliers(suppliers) {
        const tbody = document.querySelector('#suppliersTable tbody');
        
        if (!suppliers || suppliers.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-secondary">
                        Nenhum dado disponível ainda
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = suppliers.map(supplier => `
            <tr>
                <td>
                    <strong>${supplier.supplier}</strong>
                </td>
                <td class="text-center">${supplier.total_items}</td>
                <td class="text-center text-error">
                    <strong>${supplier.non_conformities}</strong>
                </td>
                <td class="text-center">
                    ${Utils.formatPercent(supplier.non_conformity_rate)}
                    <div class="progress-bar">
                        <div class="progress-fill ${this.getProgressClass(supplier.non_conformity_rate)}" 
                             style="width: ${supplier.non_conformity_rate}%"></div>
                    </div>
                </td>
                <td class="text-center">
                    ${this.getStatusBadge(supplier.non_conformity_rate)}
                </td>
            </tr>
        `).join('');
    },

    renderTableError(tableId) {
        const tbody = document.querySelector(`#${tableId} tbody`);
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center text-error">
                    ❌ Erro ao carregar dados
                </td>
            </tr>
        `;
    },

    getProgressClass(rate) {
        if (rate <= 10) return 'progress-success';
        if (rate <= 25) return 'progress-warning';
        return 'progress-error';
    },

    getStatusBadge(rate) {
        if (rate <= 10) {
            return '<span class="badge badge-success">Excelente</span>';
        } else if (rate <= 25) {
            return '<span class="badge badge-warning">Atenção</span>';
        } else {
            return '<span class="badge badge-error">Crítico</span>';
        }
    },

    // Atualizar dashboard periodicamente
    startAutoRefresh(interval = 30000) { // 30 segundos
        setInterval(() => {
            this.loadStats();
        }, interval);
    }
};

// Inicializar dashboard quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    Dashboard.init();
    
    // Opcional: atualização automática
    // Dashboard.startAutoRefresh();
});

// Exportar para contexto global
window.Dashboard = Dashboard;