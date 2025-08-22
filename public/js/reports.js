// public/js/reports.js - Gerenciamento de relatórios

const ReportManager = {
    charts: {},
    currentData: null,
    filters: {
        period: 30,
        sector: '',
        supplier: '',
        checklist: '',
        startDate: '',
        endDate: ''
    },

    async init() {
        await this.loadFilterOptions();
        this.setupEventListeners();
        await this.loadReportData();
        this.renderCharts();
    },

    async loadFilterOptions() {
        try {
            // Carregar opções de filtro
            const [audits, checklists] = await Promise.all([
                API.getAudits(),
                API.getChecklists()
            ]);

            // Setores únicos
            const sectors = [...new Set(audits.map(audit => audit.sector).filter(Boolean))];
            const sectorSelect = document.getElementById('sectorFilter');
            sectors.forEach(sector => {
                const option = document.createElement('option');
                option.value = sector;
                option.textContent = sector;
                sectorSelect.appendChild(option);
            });

            // Fornecedores únicos
            const suppliers = [...new Set(audits.map(audit => audit.supplier).filter(Boolean))];
            const supplierSelect = document.getElementById('supplierFilter');
            suppliers.forEach(supplier => {
                const option = document.createElement('option');
                option.value = supplier;
                option.textContent = supplier;
                supplierSelect.appendChild(option);
            });

            // Checklists
            const checklistSelect = document.getElementById('checklistFilter');
            checklists.forEach(checklist => {
                const option = document.createElement('option');
                option.value = checklist.id;
                option.textContent = checklist.title;
                checklistSelect.appendChild(option);
            });

        } catch (error) {
            console.error('Erro ao carregar opções de filtro:', error);
        }
    },

    setupEventListeners() {
        // Filtros
        ['periodFilter', 'sectorFilter', 'supplierFilter', 'checklistFilter'].forEach(id => {
            document.getElementById(id).addEventListener('change', (e) => {
                this.updateFilter(id.replace('Filter', ''), e.target.value);
            });
        });

        // Período personalizado
        document.getElementById('periodFilter').addEventListener('change', (e) => {
            const customPeriod = document.getElementById('customPeriod');
            if (e.target.value === 'custom') {
                customPeriod.style.display = 'grid';
            } else {
                customPeriod.style.display = 'none';
            }
        });

        // Datas personalizadas
        ['startDate', 'endDate'].forEach(id => {
            document.getElementById(id).addEventListener('change', (e) => {
                this.updateFilter(id, e.target.value);
            });
        });
    },

    updateFilter(key, value) {
        this.filters[key] = value;
        this.loadReportData();
    },

    async loadReportData() {
        try {
            // Mostrar loading nos KPIs
            this.showKPILoading();

            // Carregar dados baseado nos filtros
            const data = await API.getReportData(this.filters);
            this.currentData = data;

            // Atualizar KPIs
            this.updateKPIs(data);

            // Atualizar gráficos
            this.updateCharts(data);

            // Atualizar tabelas
            this.updateTables(data);

        } catch (error) {
            console.error('Erro ao carregar dados do relatório:', error);
            Utils.showNotification('Erro ao carregar dados do relatório', 'error');
        }
    },

    showKPILoading() {
        ['totalAudits', 'conformityRate', 'nonConformities', 'avgScore'].forEach(id => {
            document.getElementById(id).innerHTML = '<div class="loading"></div>';
        });
    },

    updateKPIs(data) {
        // Total de auditorias
        document.getElementById('totalAudits').textContent = data.totalAudits || 0;
        document.getElementById('auditsTrend').innerHTML = this.getTrendHTML(data.auditsTrend);

        // Taxa de conformidade
        document.getElementById('conformityRate').textContent = Utils.formatPercent(data.conformityRate || 0);
        document.getElementById('conformityTrend').innerHTML = this.getTrendHTML(data.conformityTrend);

        // Não conformidades
        document.getElementById('nonConformities').textContent = data.nonConformities || 0;
        document.getElementById('nonConformitiesTrend').innerHTML = this.getTrendHTML(data.nonConformitiesTrend);

        // Pontuação média
        document.getElementById('avgScore').textContent = (data.avgScore || 0).toFixed(1);
        document.getElementById('scoreTrend').innerHTML = this.getTrendHTML(data.scoreTrend);
    },

    getTrendHTML(trend) {
        if (!trend) return '<span class="neutral">-</span>';
        
        const icon = trend.direction === 'up' ? '↗' : trend.direction === 'down' ? '↘' : '→';
        const className = trend.direction === 'up' ? 'positive' : trend.direction === 'down' ? 'negative' : 'neutral';
        
        return `<span class="${className}">${icon} ${trend.value}%</span>`;
    },

    renderCharts() {
        // Gráfico de tendência
        this.renderTrendChart();
        
        // Gráfico por setor
        this.renderSectorChart();
        
        // Gráfico por fornecedor
        this.renderSupplierChart();
        
        // Gráfico de distribuição
        this.renderDistributionChart();
    },

    renderTrendChart() {
        const ctx = document.getElementById('trendChart').getContext('2d');
        
        if (this.charts.trend) {
            this.charts.trend.destroy();
        }

        this.charts.trend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Taxa de Conformidade',
                    data: [],
                    borderColor: 'rgb(37, 99, 235)',
                    backgroundColor: 'rgba(37, 99, 235, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        ticks: {
                            callback: function(value) {
                                return value + '%';
                            }
                        }
                    }
                }
            }
        });
    },

    renderSectorChart() {
        const ctx = document.getElementById('sectorChart').getContext('2d');
        
        if (this.charts.sector) {
            this.charts.sector.destroy();
        }

        this.charts.sector = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: 'Taxa de Conformidade',
                    data: [],
                    backgroundColor: [
                        'rgba(37, 99, 235, 0.8)',
                        'rgba(16, 185, 129, 0.8)',
                        'rgba(245, 158, 11, 0.8)',
                        'rgba(239, 68, 68, 0.8)',
                        'rgba(139, 92, 246, 0.8)'
                    ]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        ticks: {
                            callback: function(value) {
                                return value + '%';
                            }
                        }
                    }
                }
            }
        });
    },

    renderSupplierChart() {
        const ctx = document.getElementById('supplierChart').getContext('2d');
        
        if (this.charts.supplier) {
            this.charts.supplier.destroy();
        }

        this.charts.supplier = new Chart(ctx, {
            type: 'horizontalBar',
            data: {
                labels: [],
                datasets: [{
                    label: 'Taxa de Conformidade',
                    data: [],
                    backgroundColor: 'rgba(37, 99, 235, 0.8)'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        max: 100,
                        ticks: {
                            callback: function(value) {
                                return value + '%';
                            }
                        }
                    }
                }
            }
        });
    },

    renderDistributionChart() {
        const ctx = document.getElementById('distributionChart').getContext('2d');
        
        if (this.charts.distribution) {
            this.charts.distribution.destroy();
        }

        this.charts.distribution = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Conforme', 'Não Conforme', 'Não Aplicável'],
                datasets: [{
                    data: [0, 0, 0],
                    backgroundColor: [
                        'rgba(16, 185, 129, 0.8)',
                        'rgba(239, 68, 68, 0.8)',
                        'rgba(107, 114, 128, 0.8)'
                    ]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    },

    updateCharts(data) {
        // Atualizar gráfico de tendência
        if (data.trendData && this.charts.trend) {
            this.charts.trend.data.labels = data.trendData.labels;
            this.charts.trend.data.datasets[0].data = data.trendData.values;
            this.charts.trend.update();
        }

        // Atualizar gráfico por setor
        if (data.sectorData && this.charts.sector) {
            this.charts.sector.data.labels = data.sectorData.labels;
            this.charts.sector.data.datasets[0].data = data.sectorData.values;
            this.charts.sector.update();
        }

        // Atualizar gráfico por fornecedor
        if (data.supplierData && this.charts.supplier) {
            this.charts.supplier.data.labels = data.supplierData.labels;
            this.charts.supplier.data.datasets[0].data = data.supplierData.values;
            this.charts.supplier.update();
        }

        // Atualizar gráfico de distribuição
        if (data.distributionData && this.charts.distribution) {
            this.charts.distribution.data.datasets[0].data = data.distributionData.values;
            this.charts.distribution.update();
        }
    },

    updateTables(data) {
        // Atualizar tabela de não conformidades
        this.updateNonConformitiesTable(data.topNonConformities || []);
        
        // Atualizar tabela de auditores
        this.updateAuditorsTable(data.auditorsRanking || []);
    },

    updateNonConformitiesTable(data) {
        const tbody = document.querySelector('#nonConformitiesTable tbody');
        
        if (data.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="3" class="text-center text-secondary">
                        Nenhum dado disponível
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = data.map(item => `
            <tr>
                <td>${item.item}</td>
                <td class="text-center">${item.count}</td>
                <td class="text-center">${Utils.formatPercent(item.percentage)}</td>
            </tr>
        `).join('');
    },

    updateAuditorsTable(data) {
        const tbody = document.querySelector('#auditorsTable tbody');
        
        if (data.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="3" class="text-center text-secondary">
                        Nenhum dado disponível
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = data.map((auditor, index) => `
            <tr>
                <td>
                    <div class="d-flex align-center gap-2">
                        <span class="badge badge-primary">#${index + 1}</span>
                        <strong>${auditor.name}</strong>
                    </div>
                </td>
                <td class="text-center">${auditor.totalAudits}</td>
                <td class="text-center">${Utils.formatPercent(auditor.avgScore)}</td>
            </tr>
        `).join('');
    },

    exportReport(format) {
        if (!this.currentData) {
            Utils.showNotification('Nenhum dado para exportar', 'warning');
            return;
        }

        if (format === 'pdf') {
            this.exportToPDF();
        } else if (format === 'excel') {
            this.exportToExcel();
        }
    },

    exportToPDF() {
        if (!this.currentData) {
            Utils.showNotification('Nenhum dado para exportar', 'warning');
            return;
        }

        try {
            // Criar conteúdo HTML para PDF
            const printContent = this.generatePrintContent();
            
            // Abrir nova janela para impressão/PDF
            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Relatório Smart Audit - ${new Date().toLocaleDateString('pt-BR')}</title>
                    <style>
                        body { font-family: Arial, sans-serif; margin: 20px; }
                        .header { text-align: center; margin-bottom: 30px; }
                        .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 30px; }
                        .kpi-card { border: 1px solid #ddd; padding: 15px; text-align: center; }
                        .kpi-value { font-size: 2rem; font-weight: bold; color: #2563eb; }
                        .table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
                        .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                        .table th { background-color: #f5f5f5; }
                        @media print { body { margin: 0; } }
                    </style>
                </head>
                <body>
                    ${printContent}
                </body>
                </html>
            `);
            
            printWindow.document.close();
            printWindow.focus();
            
            // Aguardar carregamento e imprimir
            setTimeout(() => {
                printWindow.print();
            }, 500);
            
            Utils.showNotification('Relatório PDF gerado com sucesso', 'success');
            
        } catch (error) {
            console.error('Erro ao gerar PDF:', error);
            Utils.showNotification('Erro ao gerar PDF', 'error');
        }
    },

    exportToExcel() {
        if (!this.currentData) {
            Utils.showNotification('Nenhum dado para exportar', 'warning');
            return;
        }

        try {
            // Criar dados CSV
            const csvData = this.generateCSVData();
            
            // Criar blob e download
            const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            
            if (link.download !== undefined) {
                const url = URL.createObjectURL(blob);
                link.setAttribute('href', url);
                link.setAttribute('download', `relatorio-smart-audit-${new Date().toISOString().split('T')[0]}.csv`);
                link.style.visibility = 'hidden';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
            
            Utils.showNotification('Relatório Excel/CSV exportado com sucesso', 'success');
            
        } catch (error) {
            console.error('Erro ao exportar Excel:', error);
            Utils.showNotification('Erro ao exportar Excel', 'error');
        }
    },

    generatePrintContent() {
        const data = this.currentData;
        const now = new Date().toLocaleDateString('pt-BR');
        
        return `
            <div class="header">
                <h1>📊 Smart Audit - Relatório de Auditoria</h1>
                <p>Gerado em: ${now}</p>
            </div>
            
            <div class="kpi-grid">
                <div class="kpi-card">
                    <div class="kpi-value">${data.totalAudits || 0}</div>
                    <div>Total de Auditorias</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-value">${Utils.formatPercent(data.conformityRate || 0)}</div>
                    <div>Taxa de Conformidade</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-value">${data.nonConformities || 0}</div>
                    <div>Não Conformidades</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-value">${(data.avgScore || 0).toFixed(1)}</div>
                    <div>Pontuação Média</div>
                </div>
            </div>
            
            <h2>📊 Performance por Setor</h2>
            <table class="table">
                <thead>
                    <tr>
                        <th>Setor</th>
                        <th>Taxa de Conformidade</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.sectorData ? data.sectorData.labels.map((label, index) => `
                        <tr>
                            <td>${label}</td>
                            <td>${Utils.formatPercent(data.sectorData.values[index] || 0)}</td>
                        </tr>
                    `).join('') : '<tr><td colspan="2">Nenhum dado disponível</td></tr>'}
                </tbody>
            </table>
            
            <h2>🚚 Performance por Fornecedor</h2>
            <table class="table">
                <thead>
                    <tr>
                        <th>Fornecedor</th>
                        <th>Taxa de Conformidade</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.supplierData ? data.supplierData.labels.map((label, index) => `
                        <tr>
                            <td>${label}</td>
                            <td>${Utils.formatPercent(data.supplierData.values[index] || 0)}</td>
                        </tr>
                    `).join('') : '<tr><td colspan="2">Nenhum dado disponível</td></tr>'}
                </tbody>
            </table>
        `;
    },

    generateCSVData() {
        const data = this.currentData;
        let csv = 'Smart Audit - Relatório de Auditoria\n';
        csv += `Gerado em: ${new Date().toLocaleDateString('pt-BR')}\n\n`;
        
        // KPIs
        csv += 'INDICADORES PRINCIPAIS\n';
        csv += 'Métrica,Valor\n';
        csv += `Total de Auditorias,${data.totalAudits || 0}\n`;
        csv += `Taxa de Conformidade,${Utils.formatPercent(data.conformityRate || 0)}\n`;
        csv += `Não Conformidades,${data.nonConformities || 0}\n`;
        csv += `Pontuação Média,${(data.avgScore || 0).toFixed(1)}\n\n`;
        
        // Performance por setor
        csv += 'PERFORMANCE POR SETOR\n';
        csv += 'Setor,Taxa de Conformidade\n';
        if (data.sectorData) {
            data.sectorData.labels.forEach((label, index) => {
                csv += `${label},${Utils.formatPercent(data.sectorData.values[index] || 0)}\n`;
            });
        }
        csv += '\n';
        
        // Performance por fornecedor
        csv += 'PERFORMANCE POR FORNECEDOR\n';
        csv += 'Fornecedor,Taxa de Conformidade\n';
        if (data.supplierData) {
            data.supplierData.labels.forEach((label, index) => {
                csv += `${label},${Utils.formatPercent(data.supplierData.values[index] || 0)}\n`;
            });
        }
        
        return csv;
    }
};

// Inicializar quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    ReportManager.init();
});

// Exportar para contexto global
window.ReportManager = ReportManager;