// public/js/audit.js - Sistema completo de auditoria com upload de arquivos

const AuditSystem = {
    checklistId: null,
    checklist: null,
    currentFieldIndex: 0,
    responses: {},
    uploadedFiles: {},
    autoSaveInterval: null,
    progressData: {
        total: 0,
        completed: 0,
        percentage: 0
    },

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
    },

    async loadChecklist() {
        try {
            const container = document.querySelector('.audit-container');
            if (container) {
                Utils.showLoading(container);
            }
            
            this.checklist = await API.getChecklist(this.checklistId);
            this.renderAuditForm();
            this.updateProgress();
            
        } catch (error) {
            console.error('Erro ao carregar checklist:', error);
            Utils.showNotification('Erro ao carregar checklist', 'error');
            setTimeout(() => window.location.href = '/checklists', 2000);
        } finally {
            const container = document.querySelector('.audit-container');
            if (container) {
                Utils.hideLoading(container);
            }
        }
    },

    renderAuditForm() {
        // Atualizar header
        document.getElementById('auditTitle').textContent = this.checklist.title;
        document.getElementById('auditDescription').textContent = this.checklist.description || 'Sem descrição';

        // Renderizar campos
        const formContainer = document.getElementById('auditForm');
        if (!this.checklist.items || this.checklist.items.length === 0) {
            formContainer.innerHTML = `
                <div class="text-center p-4">
                    <h3>Nenhum campo encontrado</h3>
                    <p class="text-secondary">Este checklist não possui campos configurados.</p>
                    <a href="/checklists" class="btn btn-primary">Voltar aos Checklists</a>
                </div>
            `;
            return;
        }

        this.progressData.total = this.checklist.items.length;

        formContainer.innerHTML = this.checklist.items.map((item, index) => 
            this.renderField(item, index)
        ).join('');

        this.setupFieldEventListeners();
    },

    renderField(item, index) {
        const fieldId = `field_${item.id}`;
        const isCompleted = this.responses[item.id] !== undefined;
        const isCurrent = index === this.currentFieldIndex;

        return `
            <div class="form-field ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}" data-field-index="${index}">
                <div class="field-header">
                    <div class="field-number ${isCompleted ? 'completed' : ''}">${index + 1}</div>
                    <h3 class="field-title">${item.title}</h3>
                    ${item.required ? '<span class="field-required">Obrigatório</span>' : ''}
                </div>
                
                <div class="field-content">
                    ${this.renderFieldInput(item, fieldId)}
                    
                    <div class="observations-field">
                        <label class="observations-label">Observações (opcional)</label>
                        <textarea 
                            class="observations-input" 
                            id="${fieldId}_obs"
                            data-field-id="${item.id}"
                            data-type="observation"
                            placeholder="Adicione observações sobre este item..."
                        >${this.responses[item.id]?.observations || ''}</textarea>
                    </div>
                </div>
            </div>
        `;
    },

    renderFieldInput(item, fieldId) {
        const savedValue = this.responses[item.id]?.value;

        switch (item.type) {
            case 'text':
                return `
                    <input 
                        type="text" 
                        id="${fieldId}"
                        class="field-input"
                        data-field-id="${item.id}"
                        data-type="response"
                        value="${savedValue || ''}"
                        ${item.required ? 'required' : ''}
                        placeholder="Digite sua resposta..."
                    >
                `;

            case 'textarea':
                return `
                    <textarea 
                        id="${fieldId}"
                        class="field-input field-textarea"
                        data-field-id="${item.id}"
                        data-type="response"
                        ${item.required ? 'required' : ''}
                        placeholder="Digite sua resposta..."
                    >${savedValue || ''}</textarea>
                `;

            case 'select':
                const options = item.options ? JSON.parse(item.options) : [];
                return `
                    <select 
                        id="${fieldId}"
                        class="field-input field-select"
                        data-field-id="${item.id}"
                        data-type="response"
                        ${item.required ? 'required' : ''}
                    >
                        <option value="">Selecione uma opção</option>
                        ${options.map(option => `
                            <option value="${option}" ${savedValue === option ? 'selected' : ''}>${option}</option>
                        `).join('')}
                    </select>
                `;

            case 'radio':
                const radioOptions = item.options ? JSON.parse(item.options) : [];
                return `
                    <div class="field-options">
                        ${radioOptions.map((option, index) => `
                            <div class="option-item ${savedValue === option ? 'selected' : ''}">
                                <input 
                                    type="radio" 
                                    id="${fieldId}_${index}"
                                    name="${fieldId}"
                                    class="option-input"
                                    data-field-id="${item.id}"
                                    data-type="response"
                                    value="${option}"
                                    ${savedValue === option ? 'checked' : ''}
                                    ${item.required ? 'required' : ''}
                                >
                                <label class="option-label" for="${fieldId}_${index}">${option}</label>
                            </div>
                        `).join('')}
                    </div>
                `;

            case 'checkbox':
                const checkboxOptions = item.options ? JSON.parse(item.options) : [];
                const savedValues = savedValue ? (Array.isArray(savedValue) ? savedValue : [savedValue]) : [];
                return `
                    <div class="field-options">
                        ${checkboxOptions.map((option, index) => `
                            <div class="option-item ${savedValues.includes(option) ? 'selected' : ''}">
                                <input 
                                    type="checkbox" 
                                    id="${fieldId}_${index}"
                                    name="${fieldId}"
                                    class="option-input"
                                    data-field-id="${item.id}"
                                    data-type="response"
                                    value="${option}"
                                    ${savedValues.includes(option) ? 'checked' : ''}
                                >
                                <label class="option-label" for="${fieldId}_${index}">${option}</label>
                            </div>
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
                        value="${savedValue || ''}"
                        ${item.required ? 'required' : ''}
                    >
                `;

            case 'number':
                return `
                    <input 
                        type="number" 
                        id="${fieldId}"
                        class="field-input"
                        data-field-id="${item.id}"
                        data-type="response"
                        value="${savedValue || ''}"
                        ${item.required ? 'required' : ''}
                        placeholder="Digite um número..."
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
                        >
                        <div class="file-upload-info">
                            <small class="text-secondary">
                                Máximo 50MB por arquivo. Múltiplos arquivos permitidos.
                            </small>
                        </div>
                        <div class="file-upload-preview" id="${fieldId}_preview">
                            ${this.renderFilePreview(item.id)}
                        </div>
                    </div>
                `;

            default:
                return `
                    <input 
                        type="file" 
                        id="${fieldId}"
                        class="field-input"
                        data-field-id="${item.id}"
                        data-type="response"
                        value="${savedValue || ''}"
                        ${item.required ? 'required' : ''}
                    >
                `;
        }
    },

    renderFilePreview(fieldId) {
        const files = this.uploadedFiles[fieldId] || [];
        if (files.length === 0) return '';

        return files.map((file, index) => `
            <div class="file-preview-item">
                <div class="file-preview-icon">📎</div>
                <div class="file-preview-info">
                    <div class="file-preview-name">${file.originalName}</div>
                    <div class="file-preview-size">${this.formatFileSize(file.size)}</div>
                </div>
                <button 
                    type="button" 
                    class="file-remove-btn" 
                    onclick="AuditSystem.removeFile(${fieldId}, ${index})"
                    title="Remover arquivo"
                >
                    ×
                </button>
            </div>
        `).join('');
    },

    setupEventListeners() {
        // Formulário de informações da auditoria
        const auditInfoForm = document.getElementById('auditInfoForm');
        if (auditInfoForm) {
            auditInfoForm.addEventListener('input', () => {
                this.saveProgress();
            });
        }

        // Botões de navegação
        const prevBtn = document.getElementById('prevBtn');
        const nextBtn = document.getElementById('nextBtn');
        const saveBtn = document.getElementById('saveBtn');
        const submitBtn = document.getElementById('submitBtn');

        if (prevBtn) prevBtn.addEventListener('click', () => this.previousField());
        if (nextBtn) nextBtn.addEventListener('click', () => this.nextField());
        if (saveBtn) saveBtn.addEventListener('click', () => this.saveProgress());
        if (submitBtn) submitBtn.addEventListener('click', () => this.submitAudit());
    },

    setupFieldEventListeners() {
        // Listeners para todos os campos de resposta
        document.querySelectorAll('[data-type="response"], [data-type="observation"]').forEach(element => {
            element.addEventListener('change', (e) => {
                this.handleFieldChange(e);
            });

            element.addEventListener('input', (e) => {
                if (e.target.type !== 'file') {
                    this.handleFieldChange(e);
                }
            });
        });

        // Listeners específicos para upload de arquivos
        document.querySelectorAll('input[type="file"]').forEach(fileInput => {
            fileInput.addEventListener('change', (e) => {
                this.handleFileUpload(e);
            });
        });

        // Listeners para opções (radio/checkbox)
        document.querySelectorAll('.option-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (e.target.classList.contains('option-input')) return;
                
                const input = item.querySelector('.option-input');
                if (input) {
                    if (input.type === 'radio') {
                        input.checked = true;
                    } else if (input.type === 'checkbox') {
                        input.checked = !input.checked;
                    }
                    input.dispatchEvent(new Event('change'));
                }
            });
        });
    },

    handleFieldChange(e) {
        const fieldId = parseInt(e.target.dataset.fieldId);
        const type = e.target.dataset.type;
        
        if (!this.responses[fieldId]) {
            this.responses[fieldId] = {};
        }

        if (type === 'response') {
            let value = e.target.value;

            // Tratamento especial para checkboxes
            if (e.target.type === 'checkbox') {
                const checkboxes = document.querySelectorAll(`[data-field-id="${fieldId}"][type="checkbox"]`);
                value = Array.from(checkboxes)
                    .filter(cb => cb.checked)
                    .map(cb => cb.value);
            }

            this.responses[fieldId].value = value;
        } else if (type === 'observation') {
            this.responses[fieldId].observations = e.target.value;
        }

        this.updateFieldStatus(fieldId);
        this.updateProgress();
        this.saveProgress();
    },

    async handleFileUpload(e) {
        const fieldId = parseInt(e.target.dataset.fieldId);
        const files = Array.from(e.target.files);

        if (files.length === 0) return;

        // Validar tamanho dos arquivos
        const maxSize = 50 * 1024 * 1024; // 50MB
        const invalidFiles = files.filter(file => file.size > maxSize);
        
        if (invalidFiles.length > 0) {
            Utils.showNotification(`Arquivos muito grandes: ${invalidFiles.map(f => f.name).join(', ')}. Máximo 50MB por arquivo.`, 'error');
            e.target.value = '';
            return;
        }

        try {
            // Mostrar loading
            const previewContainer = document.getElementById(`field_${fieldId}_preview`);
            if (previewContainer) {
                previewContainer.innerHTML = `
                    <div class="upload-loading">
                        <div class="loading"></div>
                        <span>Enviando arquivos...</span>
                    </div>
                `;
            }

            // Fazer upload dos arquivos
            const uploadedFiles = await this.uploadFiles(files);
            
            // Salvar referências dos arquivos
            this.uploadedFiles[fieldId] = (this.uploadedFiles[fieldId] || []).concat(uploadedFiles);
            this.responses[fieldId] = this.responses[fieldId] || {};
            this.responses[fieldId].value = this.uploadedFiles[fieldId];

            // Atualizar preview
            this.updateFilePreview(fieldId);
            this.updateFieldStatus(fieldId);
            this.updateProgress();
            this.saveProgress();

            Utils.showNotification(`${uploadedFiles.length} arquivo(s) enviado(s) com sucesso`, 'success');

        } catch (error) {
            console.error('Erro no upload:', error);
            Utils.showNotification('Erro ao enviar arquivos', 'error');
            e.target.value = '';
        }
    },

    async uploadFiles(files) {
        const formData = new FormData();
        files.forEach(file => {
            formData.append('files', file);
        });

        const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error('Erro no upload');
        }

        return await response.json();
    },

    updateFilePreview(fieldId) {
        const previewContainer = document.getElementById(`field_${fieldId}_preview`);
        if (previewContainer) {
            previewContainer.innerHTML = this.renderFilePreview(fieldId);
        }
    },

    removeFile(fieldId, fileIndex) {
        if (this.uploadedFiles[fieldId]) {
            this.uploadedFiles[fieldId].splice(fileIndex, 1);
            
            if (this.uploadedFiles[fieldId].length === 0) {
                delete this.uploadedFiles[fieldId];
                if (this.responses[fieldId]) {
                    delete this.responses[fieldId].value;
                }
            } else {
                this.responses[fieldId].value = this.uploadedFiles[fieldId];
            }

            this.updateFilePreview(fieldId);
            this.updateFieldStatus(fieldId);
            this.updateProgress();
            this.saveProgress();
        }
    },

    updateFieldStatus(fieldId) {
        const fieldElement = document.querySelector(`[data-field-id="${fieldId}"]`).closest('.form-field');
        const hasValue = this.responses[fieldId] && (
            this.responses[fieldId].value !== undefined && 
            this.responses[fieldId].value !== '' &&
            this.responses[fieldId].value !== null
        );

        if (hasValue) {
            fieldElement.classList.add('completed');
            fieldElement.classList.remove('error');
        } else {
            fieldElement.classList.remove('completed');
        }
    },

    updateProgress() {
        const completed = Object.keys(this.responses).filter(fieldId => {
            const response = this.responses[fieldId];
            return response && response.value !== undefined && response.value !== '' && response.value !== null;
        }).length;

        this.progressData.completed = completed;
        this.progressData.percentage = this.progressData.total > 0 ? 
            Math.round((completed / this.progressData.total) * 100) : 0;

        // Atualizar UI
        const progressFill = document.getElementById('progressFill');
        const progressPercentage = document.getElementById('progressPercentage');
        const progressText = document.getElementById('progressText');

        if (progressFill) progressFill.style.width = `${this.progressData.percentage}%`;
        if (progressPercentage) progressPercentage.textContent = `${this.progressData.percentage}%`;
        if (progressText) progressText.textContent = `${completed} de ${this.progressData.total} campos preenchidos`;
    },

    previousField() {
        if (this.currentFieldIndex > 0) {
            this.currentFieldIndex--;
            this.scrollToCurrentField();
        }
    },

    nextField() {
        if (this.currentFieldIndex < this.progressData.total - 1) {
            this.currentFieldIndex++;
            this.scrollToCurrentField();
        }
    },

    scrollToCurrentField() {
        const currentField = document.querySelector(`[data-field-index="${this.currentFieldIndex}"]`);
        if (currentField) {
            currentField.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            // Atualizar classes visuais
            document.querySelectorAll('.form-field').forEach(field => {
                field.classList.remove('current');
            });
            currentField.classList.add('current');
        }
    },

    saveProgress() {
        const auditData = this.collectAuditData();
        const progressKey = `audit_progress_${this.checklistId}`;
        
        try {
            localStorage.setItem(progressKey, JSON.stringify({
                ...auditData,
                uploadedFiles: this.uploadedFiles,
                timestamp: Date.now()
            }));
            
            this.updateSaveIndicator('saved');
        } catch (error) {
            console.error('Erro ao salvar progresso:', error);
            this.updateSaveIndicator('error');
        }
    },

    loadSavedProgress() {
        const progressKey = `audit_progress_${this.checklistId}`;
        
        try {
            const saved = localStorage.getItem(progressKey);
            if (!saved) return;

            const data = JSON.parse(saved);
            
            // Verificar se os dados não são muito antigos (24 horas)
            const maxAge = 24 * 60 * 60 * 1000;
            if (Date.now() - data.timestamp > maxAge) {
                localStorage.removeItem(progressKey);
                return;
            }

            // Restaurar dados básicos
            if (data.auditorName) document.getElementById('auditorName').value = data.auditorName;
            if (data.sector) document.getElementById('sector').value = data.sector;
            if (data.supplier) document.getElementById('supplier').value = data.supplier;
            if (data.productionLine) document.getElementById('productionLine').value = data.productionLine;

            // Restaurar respostas
            if (data.responses) {
                this.responses = data.responses;
            }

            // Restaurar arquivos
            if (data.uploadedFiles) {
                this.uploadedFiles = data.uploadedFiles;
            }

            // Atualizar UI após carregar dados
            setTimeout(() => {
                this.restoreFieldValues();
                this.updateProgress();
            }, 100);

        } catch (error) {
            console.error('Erro ao carregar progresso salvo:', error);
            localStorage.removeItem(progressKey);
        }
    },

    restoreFieldValues() {
        Object.keys(this.responses).forEach(fieldId => {
            const response = this.responses[fieldId];
            
            // Restaurar valor principal
            if (response.value !== undefined) {
                const field = document.querySelector(`[data-field-id="${fieldId}"][data-type="response"]`);
                if (field) {
                    if (field.type === 'checkbox') {
                        const checkboxes = document.querySelectorAll(`[data-field-id="${fieldId}"][type="checkbox"]`);
                        const values = Array.isArray(response.value) ? response.value : [response.value];
                        checkboxes.forEach(cb => {
                            cb.checked = values.includes(cb.value);
                        });
                    } else if (field.type === 'radio') {
                        const radio = document.querySelector(`[data-field-id="${fieldId}"][value="${response.value}"]`);
                        if (radio) radio.checked = true;
                    } else if (field.type !== 'file') {
                        field.value = response.value;
                    }
                }
            }

            // Restaurar observações
            if (response.observations) {
                const obsField = document.getElementById(`field_${fieldId}_obs`);
                if (obsField) obsField.value = response.observations;
            }

            // Atualizar status visual
            this.updateFieldStatus(parseInt(fieldId));
        });

        // Restaurar previews de arquivos
        Object.keys(this.uploadedFiles).forEach(fieldId => {
            this.updateFilePreview(parseInt(fieldId));
        });
    },

    startAutoSave() {
        // Salvar a cada 30 segundos
        this.autoSaveInterval = setInterval(() => {
            this.saveProgress();
        }, 30000);
    },

    stopAutoSave() {
        if (this.autoSaveInterval) {
            clearInterval(this.autoSaveInterval);
            this.autoSaveInterval = null;
        }
    },

    updateSaveIndicator(status) {
        const indicator = document.querySelector('.save-indicator');
        const statusText = document.querySelector('.auto-save-status span:last-child');
        
        if (indicator && statusText) {
            indicator.className = `save-indicator ${status}`;
            
            const messages = {
                saving: 'Salvando...',
                saved: 'Salvo automaticamente',
                error: 'Erro ao salvar'
            };
            
            statusText.textContent = messages[status] || 'Aguardando...';
        }
    },

    collectAuditData() {
        return {
            checklistId: this.checklistId,
            auditorName: document.getElementById('auditorName')?.value || '',
            sector: document.getElementById('sector')?.value || '',
            supplier: document.getElementById('supplier')?.value || '',
            productionLine: document.getElementById('productionLine')?.value || '',
            procedures: document.getElementById('procedures') || '',
            responses: Object.keys(this.responses).map(fieldId => ({
                itemId: parseInt(fieldId),
                value: this.responses[fieldId].value,
                observations: this.responses[fieldId].observations || ''
            }))
        };
    },

    async submitAudit() {
        try {
            // Validar campos obrigatórios
            const errors = this.validateRequiredFields();
            if (errors.length > 0) {
                Utils.showNotification(`Campos obrigatórios não preenchidos: ${errors.join(', ')}`, 'error');
                return;
            }

            // Confirmar submissão
            if (!confirm('Tem certeza que deseja finalizar esta auditoria? Esta ação não pode ser desfeita.')) {
                return;
            }

            this.updateSaveIndicator('saving');
            
            const auditData = this.collectAuditData();
            const result = await API.createAudit(auditData);
            
            Utils.showNotification('Auditoria finalizada com sucesso!', 'success');
            
            // Limpar dados salvos
            this.clearSavedProgress();
            this.stopAutoSave();
            
            // Redirecionar
            setTimeout(() => {
                window.location.href = '/audits';
            }, 2000);
            
        } catch (error) {
            console.error('Erro ao submeter auditoria:', error);
            Utils.showNotification('Erro ao finalizar auditoria. Tente novamente.', 'error');
            this.updateSaveIndicator('error');
        }
    },

    validateRequiredFields() {
        const errors = [];
        
        // Validar campos básicos
        if (!document.getElementById('auditorName')?.value.trim()) {
            errors.push('Auditor');
        }
        if (!document.getElementById('sector')?.value.trim()) {
            errors.push('Setor');
        }

        // Validar campos do checklist
        if (this.checklist && this.checklist.items) {
            this.checklist.items.forEach(item => {
                if (item.required) {
                    const response = this.responses[item.id];
                    if (!response || response.value === undefined || response.value === '' || response.value === null) {
                        errors.push(item.title);
                    }
                }
            });
        }

        return errors;
    },

    clearSavedProgress() {
        const progressKey = `audit_progress_${this.checklistId}`;
        localStorage.removeItem(progressKey);
    },

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
};

// Inicializar quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    AuditSystem.init();
});

// Exportar para contexto global
window.AuditSystem = AuditSystem;