// public/js/audit.js - JavaScript para execução de auditorias

const AuditManager = {
    checklistId: null,
    checklist: null,
    currentFieldIndex: 0,
    responses: {},
    autoSaveInterval: null,
    isDirty: false,

    async init() {
        // Extrair ID do checklist da URL
        const pathParts = window.location.pathname.split('/');
        this.checklistId = pathParts[pathParts.length - 1];

        if (!this.checklistId || isNaN(this.checklistId)) {
            Utils.showNotification('ID do checklist inválido', 'error');
            setTimeout(() => window.location.href = '/checklists', 2000);
            return;
        }

        await this.loadChecklist();
        this.setupEventListeners();
        this.loadSavedProgress();
        this.startAutoSave();
        this.updateProgress();
    },

    async loadChecklist() {
        try {
            const auditContainer = document.querySelector('.audit-container');
            if (auditContainer) {
                Utils.showLoading(auditContainer);
            }
            
            this.checklist = await API.getChecklist(this.checklistId);
            this.renderAuditForm();
        } catch (error) {
            console.error('Erro ao carregar checklist:', error);
            Utils.showNotification('Erro ao carregar checklist', 'error');
            setTimeout(() => window.location.href = '/checklists', 2000);
        } finally {
            const auditContainer = document.querySelector('.audit-container');
            if (auditContainer) {
                Utils.hideLoading(auditContainer);
            }
        }
    },

    renderAuditForm() {
        // Renderizar header
        document.getElementById('auditTitle').textContent = this.checklist.title;
        document.getElementById('auditDescription').textContent = this.checklist.description || '';

        // Renderizar campos do formulário
        const formContainer = document.getElementById('auditForm');
        formContainer.innerHTML = this.checklist.items.map((item, index) => 
            this.renderFormField(item, index)
        ).join('');

        // Configurar eventos dos campos
        this.setupFieldEvents();
    },

    renderFormField(item, index) {
        const fieldId = `field_${item.id}`;
        const isRequired = item.required;
        
        return `
            <div class="form-field" data-field-index="${index}" data-field-id="${item.id}">
                <div class="field-header">
                    <div class="field-number">${index + 1}</div>
                    <div class="field-title">${item.title}</div>
                    ${isRequired ? '<div class="field-required">Obrigatório</div>' : ''}
                </div>
                
                <div class="field-content">
                    ${this.renderFieldInput(item, fieldId)}
                    
                    <div class="observations-field">
                        <label class="observations-label" for="${fieldId}_obs">
                            Observações (opcional)
                        </label>
                        <textarea 
                            id="${fieldId}_obs"
                            class="observations-input"
                            placeholder="Adicione observações sobre este item..."
                            data-field-id="${item.id}"
                            data-type="observation"
                        ></textarea>
                    </div>
                    
                    <div class="validation-message" id="${fieldId}_validation" style="display: none;"></div>
                </div>
            </div>
        `;
    },

    renderFieldInput(item, fieldId) {
        const options = item.options ? JSON.parse(item.options) : [];
        
        switch (item.type) {
            case 'text':
                return `
                    <input 
                        type="text" 
                        id="${fieldId}"
                        class="field-input"
                        placeholder="Digite sua resposta..."
                        data-field-id="${item.id}"
                        data-type="response"
                        ${item.required ? 'required' : ''}
                    >
                `;
                
            case 'textarea':
                return `
                    <textarea 
                        id="${fieldId}"
                        class="field-input field-textarea"
                        placeholder="Digite sua resposta..."
                        data-field-id="${item.id}"
                        data-type="response"
                        ${item.required ? 'required' : ''}
                    ></textarea>
                `;
                
            case 'select':
                return `
                    <select 
                        id="${fieldId}"
                        class="field-input field-select"
                        data-field-id="${item.id}"
                        data-type="response"
                        ${item.required ? 'required' : ''}
                    >
                        <option value="">Selecione uma opção</option>
                        ${options.map(option => `<option value="${option}">${option}</option>`).join('')}
                    </select>
                `;
                
            case 'radio':
                return `
                    <div class="field-options">
                        ${options.map((option, index) => `
                            <label class="option-item">
                                <input 
                                    type="radio" 
                                    name="${fieldId}"
                                    value="${option}"
                                    class="option-input"
                                    data-field-id="${item.id}"
                                    data-type="response"
                                    ${item.required ? 'required' : ''}
                                >
                                <span class="option-label">${option}</span>
                            </label>
                        `).join('')}
                    </div>
                `;
                
            case 'checkbox':
                return `
                    <div class="field-options">
                        ${options.map((option, index) => `
                            <label class="option-item">
                                <input 
                                    type="checkbox" 
                                    name="${fieldId}[]"
                                    value="${option}"
                                    class="option-input"
                                    data-field-id="${item.id}"
                                    data-type="response"
                                >
                                <span class="option-label">${option}</span>
                            </label>
                        `).join('')}
                    </div>
                `;
                
            case 'date':
                return `
                    <input 
                        type="date" 
                        id="${fieldId}"
                        class="field-input"
                        data-field-id="${item.id}"
                        data-type="response"
                        ${item.required ? 'required' : ''}
                    >
                `;
                
            case 'number':
                return `
                    <input 
                        type="number" 
                        id="${fieldId}"
                        class="field-input"
                        placeholder="Digite um número..."
                        data-field-id="${item.id}"
                        data-type="response"
                        ${item.required ? 'required' : ''}
                    >
                `;
                
            case 'file':
                return `
                    <div class="file-upload-container">
                        <input 
                            type="file" 
                            id="${fieldId}"
                            class="field-input file-input"
                            data-field-id="${item.id}"
                            data-type="response"
                            ${item.required ? 'required' : ''}
                            multiple
                            accept="*/*"
                            onchange="AuditManager.handleFileUpload(this)"
                        >
                        <div class="file-upload-info">
                            <small class="text-secondary">
                                Máximo 50MB por arquivo. Múltiplos arquivos permitidos.
                            </small>
                        </div>
                        <div class="file-upload-preview" id="${fieldId}_preview"></div>
                    </div>
                `;
                
            default:
                return `
                    <input 
                        type="file" 
                        id="${fieldId}"
                        class="field-input"
                        placeholder="Digite sua resposta..."
                        data-field-id="${item.id}"
                        data-type="response"
                        ${item.required ? 'required' : ''}
                    >
                `;
        }
    },

    setupEventListeners() {
        // Formulário de informações da auditoria
        document.getElementById('auditInfoForm').addEventListener('input', () => {
            this.isDirty = true;
        });

        // Botões de ação
        document.getElementById('saveBtn').addEventListener('click', () => {
            this.saveProgress();
        });

        document.getElementById('submitBtn').addEventListener('click', () => {
            this.submitAudit();
        });

        // Navegação
        document.getElementById('prevBtn').addEventListener('click', () => {
            this.navigateToField(this.currentFieldIndex - 1);
        });

        document.getElementById('nextBtn').addEventListener('click', () => {
            this.navigateToField(this.currentFieldIndex + 1);
        });
    },

    setupFieldEvents() {
        // Eventos para todos os campos de resposta
        const responseFields = document.querySelectorAll('[data-type="response"]');
        responseFields.forEach(field => {
            field.addEventListener('change', (e) => {
                this.handleFieldChange(e);
            });

            field.addEventListener('input', (e) => {
                this.isDirty = true;
                this.updateFieldValidation(e.target);
            });
        });

        // Eventos para campos de observação
        const observationFields = document.querySelectorAll('[data-type="observation"]');
        observationFields.forEach(field => {
            field.addEventListener('input', (e) => {
                this.handleObservationChange(e);
            });
        });

        // Eventos para opções (radio/checkbox)
        const optionItems = document.querySelectorAll('.option-item');
        optionItems.forEach(item => {
            item.addEventListener('click', (e) => {
                if (e.target.classList.contains('option-item')) {
                    const input = item.querySelector('input');
                    if (input.type === 'radio') {
                        input.checked = true;
                        input.dispatchEvent(new Event('change'));
                    }
                }
            });
        });
        
        // Eventos específicos para campos de arquivo
        const fileInputs = document.querySelectorAll('input[type="file"]');
        fileInputs.forEach(input => {
            input.addEventListener('change', (e) => {
                this.handleFileUpload(e.target);
            });
        });
    },

    handleFieldChange(e) {
        const fieldId = e.target.dataset.fieldId;
        const value = this.getFieldValue(e.target);
        
        if (!this.responses[fieldId]) {
            this.responses[fieldId] = {};
        }
        
        this.responses[fieldId].value = value;
        this.isDirty = true;
        
        this.updateFieldValidation(e.target);
        this.updateFieldStatus(fieldId);
        this.updateProgress();
        
        // Destacar opção selecionada
        if (e.target.type === 'radio') {
            const optionItems = e.target.closest('.field-options').querySelectorAll('.option-item');
            optionItems.forEach(item => item.classList.remove('selected'));
            e.target.closest('.option-item').classList.add('selected');
        }
    },

    handleObservationChange(e) {
        const fieldId = e.target.dataset.fieldId;
        
        if (!this.responses[fieldId]) {
            this.responses[fieldId] = {};
        }
        
        this.responses[fieldId].observations = e.target.value;
        this.isDirty = true;
    },

    getFieldValue(field) {
        if (field.type === 'checkbox') {
            const checkboxes = document.querySelectorAll(`[data-field-id="${field.dataset.fieldId}"][type="checkbox"]:checked`);
            return Array.from(checkboxes).map(cb => cb.value);
        }
        
        return field.value;
    },

    updateFieldValidation(field) {
        const fieldContainer = field.closest('.form-field');
        const validationDiv = fieldContainer.querySelector('.validation-message');
        const isRequired = field.hasAttribute('required');
        const value = this.getFieldValue(field);
        
        let isValid = true;
        let message = '';
        
        if (isRequired && (!value || (Array.isArray(value) && value.length === 0) || value.toString().trim() === '')) {
            isValid = false;
            message = '⚠️ Este campo é obrigatório';
        }
        
        if (isValid) {
            fieldContainer.classList.remove('error');
            fieldContainer.classList.add('completed');
            validationDiv.style.display = 'none';
        } else {
            fieldContainer.classList.add('error');
            fieldContainer.classList.remove('completed');
            validationDiv.className = 'validation-message error';
            validationDiv.textContent = message;
            validationDiv.style.display = 'flex';
        }
        
        return isValid;
    },

    updateFieldStatus(fieldId) {
        const fieldContainer = document.querySelector(`[data-field-id="${fieldId}"]`).closest('.form-field');
        const fieldNumber = fieldContainer.querySelector('.field-number');
        
        if (this.responses[fieldId] && this.responses[fieldId].value) {
            fieldNumber.classList.add('completed');
        } else {
            fieldNumber.classList.remove('completed');
        }
    },

    updateProgress() {
        const totalFields = this.checklist.items.length;
        const completedFields = Object.keys(this.responses).filter(fieldId => {
            const response = this.responses[fieldId];
            return response && response.value && response.value.toString().trim() !== '';
        }).length;
        
        const percentage = totalFields > 0 ? Math.round((completedFields / totalFields) * 100) : 0;
        
        document.getElementById('progressPercentage').textContent = `${percentage}%`;
        document.getElementById('progressFill').style.width = `${percentage}%`;
        document.getElementById('progressText').textContent = `${completedFields} de ${totalFields} campos preenchidos`;
    },

    navigateToField(index) {
        if (index < 0 || index >= this.checklist.items.length) return;
        
        this.currentFieldIndex = index;
        const fieldElement = document.querySelector(`[data-field-index="${index}"]`);
        
        if (fieldElement) {
            // Remover classe current de todos os campos
            document.querySelectorAll('.form-field').forEach(field => {
                field.classList.remove('current');
            });
            
            // Adicionar classe current ao campo atual
            fieldElement.classList.add('current');
            
            // Scroll suave para o campo
            fieldElement.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center' 
            });
        }
        
        // Atualizar botões de navegação
        document.getElementById('prevBtn').disabled = index === 0;
        document.getElementById('nextBtn').disabled = index === this.checklist.items.length - 1;
    },

    async saveProgress() {
        if (!this.isDirty) {
            Utils.showNotification('Nenhuma alteração para salvar', 'info');
            return;
        }

        try {
            this.updateSaveStatus('saving');
            
            // Salvar no localStorage
            const progressData = {
                checklistId: this.checklistId,
                responses: this.responses,
                auditInfo: this.getAuditInfo(),
                timestamp: new Date().toISOString()
            };
            
            localStorage.setItem(`audit_progress_${this.checklistId}`, JSON.stringify(progressData));
            
            this.isDirty = false;
            this.updateSaveStatus('saved');
            Utils.showNotification('Progresso salvo com sucesso', 'success');
            
        } catch (error) {
            console.error('Erro ao salvar progresso:', error);
            this.updateSaveStatus('error');
            Utils.showNotification('Erro ao salvar progresso', 'error');
        }
    },

    loadSavedProgress() {
        try {
            const savedData = localStorage.getItem(`audit_progress_${this.checklistId}`);
            if (!savedData) return;
            
            const progressData = JSON.parse(savedData);
            
            // Verificar se o progresso não é muito antigo (mais de 24 horas)
            const savedTime = new Date(progressData.timestamp);
            const now = new Date();
            const hoursDiff = (now - savedTime) / (1000 * 60 * 60);
            
            if (hoursDiff > 24) {
                // Remover progresso antigo
                localStorage.removeItem(`audit_progress_${this.checklistId}`);
                return;
            }
            
            this.responses = progressData.responses || {};
            
            // Restaurar informações da auditoria
            if (progressData.auditInfo) {
                Object.keys(progressData.auditInfo).forEach(key => {
                    const field = document.getElementById(key);
                    if (field) field.value = progressData.auditInfo[key];
                });
            }
            
            // Restaurar respostas dos campos
            Object.keys(this.responses).forEach(fieldId => {
                const response = this.responses[fieldId];
                this.restoreFieldValue(fieldId, response);
            });
            
            this.updateProgress();
            Utils.showNotification('Progresso restaurado', 'info');
            
        } catch (error) {
            console.error('Erro ao carregar progresso salvo:', error);
            // Remover dados corrompidos
            localStorage.removeItem(`audit_progress_${this.checklistId}`);
        }
    },

    restoreFieldValue(fieldId, response) {
        const fields = document.querySelectorAll(`[data-field-id="${fieldId}"][data-type="response"]`);
        
        fields.forEach(field => {
            if (field.type === 'checkbox') {
                if (Array.isArray(response.value) && response.value.includes(field.value)) {
                    field.checked = true;
                    field.closest('.option-item').classList.add('selected');
                }
            } else if (field.type === 'radio') {
                if (field.value === response.value) {
                    field.checked = true;
                    field.closest('.option-item').classList.add('selected');
                }
            } else if (field.type === 'file') {
                // Para campos de arquivo, apenas mostrar os nomes dos arquivos salvos
                if (response.value) {
                    const previewContainer = document.getElementById(`${field.id}_preview`);
                    if (previewContainer) {
                        const fileNames = response.value.split(', ');
                        previewContainer.innerHTML = fileNames.map(fileName => `
                            <div class="file-preview-item">
                                <div class="file-preview-icon">📎</div>
                                <div class="file-preview-info">
                                    <div class="file-preview-name">${fileName}</div>
                                    <div class="file-preview-size">Arquivo salvo</div>
                                </div>
                            </div>
                        `).join('');
                    }
                }
            } else {
                field.value = response.value || '';
            }
        });
        
        // Restaurar observações
        const obsField = document.querySelector(`[data-field-id="${fieldId}"][data-type="observation"]`);
        if (obsField && response.observations) {
            obsField.value = response.observations;
        }
        
        this.updateFieldStatus(fieldId);
    },

    handleFileUpload(fileInput) {
        const fieldId = fileInput.dataset.fieldId;
        const previewContainer = document.getElementById(`${fileInput.id}_preview`);
        
        if (!previewContainer) return;
        
        previewContainer.innerHTML = '';
        
        // Armazenar arquivos selecionados
        const files = Array.from(fileInput.files);
        
        if (files.length === 0) {
            // Limpar resposta se nenhum arquivo selecionado
            if (this.responses[fieldId]) {
                delete this.responses[fieldId].value;
            }
            this.updateProgress();
            return;
        }
        
        // Validar e processar arquivos
        const validFiles = [];
        
        Array.from(fileInput.files).forEach(file => {
            // Verificar tamanho do arquivo (50MB = 52428800 bytes)
            if (file.size > 52428800) {
                Utils.showNotification(`Arquivo "${file.name}" excede o limite de 50MB`, 'error');
                return;
            }
            
            validFiles.push(file.name);
            
            const previewItem = document.createElement('div');
            previewItem.className = 'file-preview-item';
            previewItem.innerHTML = `
                <div class="file-preview-icon">📎</div>
                <div class="file-preview-info">
                    <div class="file-preview-name">${file.name}</div>
                    <div class="file-preview-size">${this.formatFileSize(file.size)}</div>
                </div>
                <button type="button" class="file-remove-btn" onclick="AuditManager.removeFile('${fileInput.id}', '${file.name}')">
                    ×
                </button>
            `;
            previewContainer.appendChild(previewItem);
        });
        
        // Salvar lista de arquivos na resposta
        if (!this.responses[fieldId]) {
            this.responses[fieldId] = {};
        }
        
        this.responses[fieldId].value = validFiles.join(', ');
        this.isDirty = true;
        this.updateFieldStatus(fieldId);
        this.updateProgress();
    },

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },
    
    removeFile(inputId, fileName) {
        const fileInput = document.getElementById(inputId);
        const previewContainer = document.getElementById(`${inputId}_preview`);
        
        if (!fileInput || !previewContainer) return;
        
        // Remover preview do arquivo
        const previewItems = previewContainer.querySelectorAll('.file-preview-item');
        previewItems.forEach(item => {
            const nameElement = item.querySelector('.file-preview-name');
            if (nameElement && nameElement.textContent === fileName) {
                item.remove();
            }
        });
        
        // Atualizar resposta
        const fieldId = fileInput.dataset.fieldId;
        if (this.responses[fieldId]) {
            const currentFiles = this.responses[fieldId].value ? this.responses[fieldId].value.split(', ') : [];
            const updatedFiles = currentFiles.filter(file => file !== fileName);
            
            if (updatedFiles.length > 0) {
                this.responses[fieldId].value = updatedFiles.join(', ');
            } else {
                delete this.responses[fieldId].value;
            }
            
            this.isDirty = true;
            this.updateFieldStatus(fieldId);
            this.updateProgress();
        }
        
        Utils.showNotification(`Arquivo "${fileName}" removido`, 'info');
    },

    getAuditInfo() {
        const form = document.getElementById('auditInfoForm');
        const formData = new FormData(form);
        const auditInfo = {};
        
        for (let [key, value] of formData.entries()) {
            auditInfo[key] = value;
        }
        
        return auditInfo;
    },

    async submitAudit() {
        // Validar campos obrigatórios
        const requiredFields = this.checklist.items.filter(item => item.required);
        const missingFields = [];
        
        requiredFields.forEach(item => {
            const response = this.responses[item.id];
            if (!response || !response.value || response.value.toString().trim() === '') {
                missingFields.push(item.title);
            }
        });
        
        if (missingFields.length > 0) {
            Utils.showNotification(`Campos obrigatórios não preenchidos: ${missingFields.join(', ')}`, 'error');
            return;
        }
        
        // Validar informações da auditoria
        const auditInfo = this.getAuditInfo();
        if (!auditInfo.auditorName || !auditInfo.sector) {
            Utils.showNotification('Preencha as informações básicas da auditoria', 'error');
            return;
        }
        
        // Confirmar submissão
        if (!confirm('Tem certeza que deseja finalizar esta auditoria? Esta ação não pode ser desfeita.')) {
            return;
        }
        
        try {
            Utils.showLoading(document.querySelector('.form-actions'));
            
            // Preparar dados para envio
            const auditData = {
                checklistId: this.checklistId,
                auditorName: auditInfo.auditorName,
                sector: auditInfo.sector,
                supplier: auditInfo.supplier || '',
                productionLine: auditInfo.productionLine || '',
                procedures: auditInfo.procedures || '',
                responses: Object.keys(this.responses).map(fieldId => ({
                    itemId: fieldId,
                    value: Array.isArray(this.responses[fieldId].value) 
                        ? this.responses[fieldId].value.join(', ')
                        : this.responses[fieldId].value,
                    observations: this.responses[fieldId].observations || ''
                }))
            };
            
            const result = await API.createAudit(auditData);
            
            // Limpar progresso salvo após submissão bem-sucedida
            localStorage.removeItem(`audit_progress_${this.checklistId}`);
            
            // Limpar dados da sessão atual
            this.responses = {};
            this.isDirty = false;
            
            // Parar auto-save
            if (this.autoSaveInterval) {
                clearInterval(this.autoSaveInterval);
                this.autoSaveInterval = null;
            }
            
            Utils.showNotification('Auditoria finalizada com sucesso!', 'success');
            
            // Redirecionar para dashboard
            setTimeout(() => {
                window.location.href = '/';
            }, 2000);
            
        } catch (error) {
            console.error('Erro ao finalizar auditoria:', error);
            Utils.showNotification('Erro ao finalizar auditoria. Tente novamente.', 'error');
        } finally {
            Utils.hideLoading(document.querySelector('.form-actions'));
        }
    },

    startAutoSave() {
        this.autoSaveInterval = setInterval(() => {
            if (this.isDirty) {
                this.saveProgress();
            }
        }, 30000); // Auto-save a cada 30 segundos
    },

    updateSaveStatus(status) {
        const indicator = document.querySelector('.save-indicator');
        const statusText = document.querySelector('.auto-save-status span:last-child');
        
        indicator.className = `save-indicator ${status}`;
        
        switch (status) {
            case 'saving':
                statusText.textContent = 'Salvando...';
                break;
            case 'saved':
                statusText.textContent = 'Salvo automaticamente';
                break;
            case 'error':
                statusText.textContent = 'Erro ao salvar';
                break;
        }
    },

    // Cleanup ao sair da página
    cleanup() {
        if (this.autoSaveInterval) {
            clearInterval(this.autoSaveInterval);
        }
        
        if (this.isDirty) {
            this.saveProgress();
        }
    }
};

// Event listeners globais
window.addEventListener('beforeunload', (e) => {
    if (AuditManager.isDirty) {
        e.preventDefault();
        e.returnValue = 'Você tem alterações não salvas. Deseja realmente sair?';
    }
});

window.addEventListener('unload', () => {
    AuditManager.cleanup();
});

// Inicializar quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    AuditManager.init();
});

// Exportar para contexto global
window.AuditManager = AuditManager;