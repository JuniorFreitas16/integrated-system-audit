// public/js/main.js - JavaScript principal do Smart Audit

// Configuração global
const API_BASE_URL = '/api';

// Utilitários
const Utils = {
    // Fazer requisições HTTP
    async request(url, options = {}) {
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        if (config.body && typeof config.body === 'object') {
            config.body = JSON.stringify(config.body);
        }

        try {
            const response = await fetch(url, config);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
            
            return await response.text();
        } catch (error) {
            console.error('Erro na requisição:', error);
            throw error;
        }
    },

    // Mostrar toast/notificação
    showNotification(message, type = 'info') {
        // Remove notificação existente
        const existing = document.querySelector('.notification');
        if (existing) {
            existing.remove();
        }

        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <span class="notification-icon">${this.getNotificationIcon(type)}</span>
                <span class="notification-message">${message}</span>
                <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
            </div>
        `;

        // Adicionar estilos se não existirem
        if (!document.querySelector('#notification-styles')) {
            const styles = document.createElement('style');
            styles.id = 'notification-styles';
            styles.textContent = `
                .notification {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    z-index: 1000;
                    background: var(--surface-color);
                    border-radius: var(--border-radius);
                    box-shadow: var(--shadow-lg);
                    border-left: 4px solid var(--primary-color);
                    min-width: 300px;
                    animation: slideIn 0.3s ease-out;
                }
                .notification-success { border-left-color: var(--success-color); }
                .notification-warning { border-left-color: var(--warning-color); }
                .notification-error { border-left-color: var(--error-color); }
                .notification-content {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    padding: 1rem;
                }
                .notification-message {
                    flex: 1;
                    color: var(--text-primary);
                }
                .notification-close {
                    background: none;
                    border: none;
                    font-size: 1.25rem;
                    cursor: pointer;
                    color: var(--text-secondary);
                    padding: 0;
                    width: 24px;
                    height: 24px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
            `;
            document.head.appendChild(styles);
        }

        document.body.appendChild(notification);

        // Auto remover após 5 segundos
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 5000);
    },

    getNotificationIcon(type) {
        const icons = {
            success: '✅',
            warning: '⚠️',
            error: '❌',
            info: 'ℹ️'
        };
        return icons[type] || icons.info;
    },

    // Formatar data
    formatDate(date) {
        return new Date(date).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    },

    // Formatar porcentagem
    formatPercent(value) {
        return `${parseFloat(value).toFixed(1)}%`;
    },

    // Debounce para otimizar pesquisas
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
    },

    // Loading state
    showLoading(element) {
        if (!element) {
            console.warn('Element not found for loading state');
            return;
        }
        
        const loader = document.createElement('div');
        loader.className = 'loading-overlay';
        loader.innerHTML = '<div class="loading"></div>';
        
        if (!document.querySelector('#loading-styles')) {
            const styles = document.createElement('style');
            styles.id = 'loading-styles';
            styles.textContent = `
                .loading-overlay {
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(255, 255, 255, 0.8);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 10;
                }
            `;
            document.head.appendChild(styles);
        }

        element.style.position = 'relative';
        element.appendChild(loader);
    },

    hideLoading(element) {
        if (!element) {
            console.warn('Element not found for hiding loading state');
            return;
        }
        
        const loader = element.querySelector('.loading-overlay');
        if (loader) {
            loader.remove();
        }
    }
};

// Gerenciador de navegação
const Navigation = {
    init() {
        this.setupMobileMenu();
        this.highlightActiveLink();
    },

    setupMobileMenu() {
        const menuToggle = document.querySelector('.menu-toggle');
        const navLinks = document.querySelector('.nav-links');

        if (menuToggle && navLinks) {
            menuToggle.addEventListener('click', () => {
                navLinks.classList.toggle('active');
            });

            // Fechar menu ao clicar em um link
            navLinks.addEventListener('click', (e) => {
                if (e.target.tagName === 'A') {
                    navLinks.classList.remove('active');
                }
            });

            // Fechar menu ao clicar fora
            document.addEventListener('click', (e) => {
                if (!menuToggle.contains(e.target) && !navLinks.contains(e.target)) {
                    navLinks.classList.remove('active');
                }
            });
        }
    },

    highlightActiveLink() {
        const currentPath = window.location.pathname;
        const navLinks = document.querySelectorAll('.nav-links a');

        navLinks.forEach(link => {
            link.classList.remove('active');
            
            const linkPath = new URL(link.href).pathname;
            if (linkPath === currentPath || (currentPath === '/' && linkPath === '/')) {
                link.classList.add('active');
            }
        });
    }
};

// Gerenciador de formulários
const FormManager = {
    // Validar formulário
    validate(form) {
        const errors = [];
        const requiredFields = form.querySelectorAll('[required]');

        requiredFields.forEach(field => {
            const value = field.value.trim();
            if (!value) {
                errors.push(`${this.getFieldLabel(field)} é obrigatório`);
                this.addFieldError(field, 'Campo obrigatório');
            } else {
                this.removeFieldError(field);
            }
        });

        // Validações específicas por tipo
        const emailFields = form.querySelectorAll('input[type="email"]');
        emailFields.forEach(field => {
            if (field.value && !this.isValidEmail(field.value)) {
                errors.push(`${this.getFieldLabel(field)} deve ser um email válido`);
                this.addFieldError(field, 'Email inválido');
            }
        });

        const urlFields = form.querySelectorAll('input[type="url"]');
        urlFields.forEach(field => {
            if (field.value && !this.isValidUrl(field.value)) {
                errors.push(`${this.getFieldLabel(field)} deve ser uma URL válida`);
                this.addFieldError(field, 'URL inválida');
            }
        });

        return errors;
    },

    getFieldLabel(field) {
        const label = form.querySelector(`label[for="${field.id}"]`);
        return label ? label.textContent.replace('*', '').trim() : field.name || 'Campo';
    },

    addFieldError(field, message) {
        this.removeFieldError(field);
        
        const error = document.createElement('div');
        error.className = 'form-error';
        error.textContent = message;
        
        field.classList.add('error');
        field.parentNode.appendChild(error);
    },

    removeFieldError(field) {
        const error = field.parentNode.querySelector('.form-error');
        if (error) {
            error.remove();
        }
        field.classList.remove('error');
    },

    isValidEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },

    isValidUrl(url) {
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    },

    // Serializar dados do formulário
    serialize(form) {
        const formData = new FormData(form);
        const data = {};

        for (let [key, value] of formData.entries()) {
            if (data[key]) {
                // Se já existe, transformar em array
                if (Array.isArray(data[key])) {
                    data[key].push(value);
                } else {
                    data[key] = [data[key], value];
                }
            } else {
                data[key] = value;
            }
        }

        return data;
    }
};

// API do sistema
const API = {
    // Dashboard
    async getDashboardStats() {
        return await Utils.request(`${API_BASE_URL}/dashboard/stats`);
    },

    async getWorstSectors() {
        return await Utils.request(`${API_BASE_URL}/dashboard/worst-sectors`);
    },

    async getWorstSuppliers() {
        return await Utils.request(`${API_BASE_URL}/dashboard/worst-suppliers`);
    },

    // Checklists
    async getChecklists() {
        return await Utils.request(`${API_BASE_URL}/checklists`);
    },

    async getChecklist(id) {
        return await Utils.request(`${API_BASE_URL}/checklists/${id}`);
    },

    async createChecklist(data) {
        return await Utils.request(`${API_BASE_URL}/checklists`, {
            method: 'POST',
            body: data
        });
    },

    async updateChecklist(id, data) {
        return await Utils.request(`${API_BASE_URL}/checklists/${id}`, {
            method: 'PUT',
            body: data
        });
    },

    async deleteChecklist(id) {
        return await Utils.request(`${API_BASE_URL}/checklists/${id}`, {
            method: 'DELETE'
        });
    },

    // Auditorias
    async createAudit(data) {
        return await Utils.request(`${API_BASE_URL}/audits`, {
            method: 'POST',
            body: data
        });
    },

    async getAudits() {
        return await Utils.request(`${API_BASE_URL}/audits`);
    },

    async getAudit(id) {
        return await Utils.request(`${API_BASE_URL}/audits/${id}`);
    },

    async updateAudit(id, data) {
        return await Utils.request(`${API_BASE_URL}/audits/${id}`, {
            method: 'PUT',
            body: data
        });
    },

    async deleteAudit(id) {
        return await Utils.request(`${API_BASE_URL}/audits/${id}`, {
            method: 'DELETE'
        });
    },

    // Relatórios
    async getReportData(filters) {
        const params = new URLSearchParams(filters);
        return await Utils.request(`${API_BASE_URL}/reports?${params}`);
    },

    // Plano de Ação
    async getActionPlan() {
        return await Utils.request(`${API_BASE_URL}/action-plan`);
    },

    async createAction(data) {
        return await Utils.request(`${API_BASE_URL}/action-plan`, {
            method: 'POST',
            body: data
        });
    },

    async updateAction(id, data) {
        return await Utils.request(`${API_BASE_URL}/action-plan/${id}`, {
            method: 'PUT',
            body: data
        });
    },

    async updateActionStatus(id, status) {
        return await Utils.request(`${API_BASE_URL}/action-plan/${id}/status`, {
            method: 'PATCH',
            body: { status }
        });
    },

    async deleteAction(id) {
        return await Utils.request(`${API_BASE_URL}/action-plan/${id}`, {
            method: 'DELETE'
        });
    }
};

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    Navigation.init();
    
    // Adicionar classe para indicar que JS está carregado
    document.body.classList.add('js-loaded');
});

// Exportar para uso global
window.SmartAudit = {
    Utils,
    Navigation,
    FormManager,
    API
};