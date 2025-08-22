// public/js/edit-form-builder.js - Form builder para edição de checklists

const EditFormBuilder = {
    checklistId: null,
    checklist: null,
    fields: [],
    fieldCounter: 0,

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
    },

    async loadChecklist() {
        try {
            Utils.showLoading(document.querySelector('.form-container'));
            
            this.checklist = await API.getChecklist(this.checklistId);
            this.populateBasicInfo();
            this.loadFields();
            this.updatePreview();
            
        } catch (error) {
            console.error('Erro ao carregar checklist:', error);
            Utils.showNotification('Erro ao carregar checklist', 'error');
            setTimeout(() => window.location.href = '/checklists', 2000);
        } finally {
            Utils.hideLoading(document.querySelector('.form-container'));
        }
    },

    populateBasicInfo() {
        document.getElementById('title').value = this.checklist.title || '';
        document.getElementById('description').value = this.checklist.description || '';
        document.getElementById('category').value = this.checklist.category || '';
    },

    loadFields() {
        this.fields = [];
        this.fieldCounter = 0;

        if (this.checklist.items && this.checklist.items.length > 0) {
            this.checklist.items.forEach((item, index) => {
                const field = {
                    id: ++this.fieldCounter,
                    originalId: item.id,
                    type: item.type,
                    title: item.title,
                    required: Boolean(item.required),
                    options: item.options ? JSON.parse(item.options) : []
                };
                
                this.fields.push(field);
                this.renderField(field);
            });
            
            this.hideEmptyState();
        } else {
            this.showEmptyState();
        }
    },

    setupEventListeners() {
        // Formulário principal
        document.getElementById('checklistForm').addEventListener('submit', (e) => {
            this.handleSubmit(e);
        });

        // Botão de prévia
        const previewBtn = document.getElementById('previewBtn');
        if (previewBtn) {
            previewBtn.addEventListener('click', () => {
                this.togglePreview();
            });
        }

        // Atualizar prévia quando campos básicos mudarem
        ['title', 'description'].forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('input', () => {
                    this.updatePreview();
                });
            }
        });
    },

    addField(type) {
        const fieldId = ++this.fieldCounter;
        const field = {
            id: fieldId,
            type: type,
            title: `Campo ${fieldId}`,
            required: false,
            options: type === 'select' || type === 'radio' || type === 'checkbox' ? ['Opção 1'] : []
        };

        this.fields.push(field);
        this.renderField(field);
        this.updatePreview();
        this.hideEmptyState();
    },

    renderField(field) {
        const container = document.getElementById('fieldsContainer');
        const fieldElement = document.createElement('div');
        fieldElement.className = 'field-item';
        fieldElement.dataset.fieldId = field.id;

        fieldElement.innerHTML = `
            <div class="field-header">
                <div class="d-flex align-center gap-2">
                    <span class="drag-handle" title="Arrastar para reordenar">⋮⋮</span>
                    <strong>${this.getFieldTypeLabel(field.type)}</strong>
                </div>
                <div class="field-actions">
                    <button type="button" class="btn btn-sm btn-outline" onclick="EditFormBuilder.duplicateField(${field.id})" title="Duplicar">
                        📋
                    </button>
                    <button type="button" class="btn btn-sm btn-error" onclick="EditFormBuilder.removeField(${field.id})" title="Remover">
                        🗑️
                    </button>
                </div>
            </div>

            <div class="field-content">
                <div class="form-group">
                    <label class="form-label">Título do Campo *</label>
                    <input 
                        type="text" 
                        class="form-input" 
                        value="${field.title}"
                        onchange="EditFormBuilder.updateField(${field.id}, 'title', this.value)"
                        placeholder="Digite o título do campo"
                    >
                </div>

                <div class="form-group">
                    <label class="form-label">
                        <input 
                            type="checkbox" 
                            ${field.required ? 'checked' : ''}
                            onchange="EditFormBuilder.updateField(${field.id}, 'required', this.checked)"
                        >
                        Campo obrigatório
                    </label>
                </div>

                ${this.renderFieldOptions(field)}
            </div>
        `;

        container.appendChild(fieldElement);
    },

    renderFieldOptions(field) {
        if (!['select', 'radio', 'checkbox'].includes(field.type)) {
            return '';
        }

        return `
            <div class="form-group" style="grid-column: 1 / -1;">
                <label class="form-label">Opções</label>
                <div class="options-container">
                    ${field.options.map((option, index) => `
                        <div class="option-item">
                            <input 
                                type="text" 
                                class="form-input" 
                                value="${option}"
                                onchange="EditFormBuilder.updateFieldOption(${field.id}, ${index}, this.value)"
                                placeholder="Digite a opção"
                            >
                            <button 
                                type="button" 
                                class="remove-option" 
                                onclick="EditFormBuilder.removeFieldOption(${field.id}, ${index})"
                                title="Remover opção"
                            >
                                ×
                            </button>
                        </div>
                    `).join('')}
                    
                    <button 
                        type="button" 
                        class="btn btn-sm btn-outline" 
                        onclick="EditFormBuilder.addFieldOption(${field.id})"
                    >
                        ➕ Adicionar Opção
                    </button>
                </div>
            </div>
        `;
    },

    updateField(fieldId, property, value) {
        const field = this.fields.find(f => f.id === fieldId);
        if (field) {
            field[property] = value;
            this.updatePreview();
        }
    },

    updateFieldOption(fieldId, optionIndex, value) {
        const field = this.fields.find(f => f.id === fieldId);
        if (field && field.options[optionIndex] !== undefined) {
            field.options[optionIndex] = value;
            this.updatePreview();
        }
    },

    addFieldOption(fieldId) {
        const field = this.fields.find(f => f.id === fieldId);
        if (field) {
            field.options.push(`Opção ${field.options.length + 1}`);
            this.renderFieldById(fieldId);
            this.updatePreview();
        }
    },

    removeFieldOption(fieldId, optionIndex) {
        const field = this.fields.find(f => f.id === fieldId);
        if (field && field.options.length > 1) {
            field.options.splice(optionIndex, 1);
            this.renderFieldById(fieldId);
            this.updatePreview();
        }
    },

    duplicateField(fieldId) {
        const field = this.fields.find(f => f.id === fieldId);
        if (field) {
            const newField = {
                ...field,
                id: ++this.fieldCounter,
                title: `${field.title} (Cópia)`,
                originalId: null // Novo campo, não tem ID original
            };
            this.fields.push(newField);
            this.renderField(newField);
            this.updatePreview();
        }
    },

    removeField(fieldId) {
        this.fields = this.fields.filter(f => f.id !== fieldId);
        const fieldElement = document.querySelector(`[data-field-id="${fieldId}"]`);
        if (fieldElement) {
            fieldElement.remove();
        }
        this.updatePreview();
        
        if (this.fields.length === 0) {
            this.showEmptyState();
        }
    },

    renderFieldById(fieldId) {
        const field = this.fields.find(f => f.id === fieldId);
        const fieldElement = document.querySelector(`[data-field-id="${fieldId}"]`);
        
        if (field && fieldElement) {
            const nextSibling = fieldElement.nextSibling;
            const parent = fieldElement.parentNode;
            fieldElement.remove();
            
            const newElement = document.createElement('div');
            newElement.className = 'field-item';
            newElement.dataset.fieldId = field.id;
            
            if (nextSibling) {
                parent.insertBefore(newElement, nextSibling);
            } else {
                parent.appendChild(newElement);
            }
            
            this.renderField(field);
            newElement.remove();
        }
    },

    hideEmptyState() {
        const emptyState = document.querySelector('.empty-fields-state');
        if (emptyState) {
            emptyState.style.display = 'none';
        }
    },

    showEmptyState() {
        const container = document.getElementById('fieldsContainer');
        container.innerHTML = `
            <div class="empty-fields-state">
                <div style="font-size: 3rem; margin-bottom: 1rem;">📋</div>
                <h3>Nenhum campo adicionado ainda</h3>
                <p class="text-secondary">Use os botões acima para adicionar campos ao seu checklist</p>
            </div>
        `;
    },

    updatePreview() {
        const previewContainer = document.getElementById('previewContainer');
        if (!previewContainer) return;

        const title = document.getElementById('title').value || 'Título do Checklist';
        const description = document.getElementById('description').value;

        let previewHTML = `
            <div class="preview-header">
                <h3>${title}</h3>
                ${description ? `<p class="text-secondary">${description}</p>` : ''}
            </div>
        `;

        if (this.fields.length === 0) {
            previewHTML += `
                <p class="text-secondary text-center" style="margin-top: 2rem;">
                    Adicione campos para ver a prévia do formulário
                </p>
            `;
        } else {
            previewHTML += `<form class="preview-form">`;
            
            this.fields.forEach((field, index) => {
                previewHTML += `
                    <div class="form-group">
                        <label class="form-label">
                            ${field.title} ${field.required ? '*' : ''}
                        </label>
                        ${this.renderPreviewField(field)}
                    </div>
                `;
            });
            
            previewHTML += `</form>`;
        }

        previewContainer.innerHTML = previewHTML;
    },

    renderPreviewField(field) {
        switch (field.type) {
            case 'text':
                return `<input type="text" class="form-input" placeholder="Digite aqui..." disabled>`;
            
            case 'textarea':
                return `<textarea class="form-textarea" placeholder="Digite aqui..." disabled></textarea>`;
            
            case 'select':
                return `
                    <select class="form-select" disabled>
                        <option>Selecione uma opção</option>
                        ${field.options.map(option => `<option>${option}</option>`).join('')}
                    </select>
                `;
            
            case 'radio':
                return field.options.map((option, index) => `
                    <label class="form-label" style="font-weight: normal; display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
                        <input type="radio" name="preview_${field.id}" disabled>
                        ${option}
                    </label>
                `).join('');
            
            case 'checkbox':
                return field.options.map((option, index) => `
                    <label class="form-label" style="font-weight: normal; display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
                        <input type="checkbox" disabled>
                        ${option}
                    </label>
                `).join('');
            
            case 'date':
                return `<input type="date" class="form-input" disabled>`;
            
            case 'number':
                return `<input type="number" class="form-input" placeholder="0" disabled>`;
            
            case 'file':
                return `
                    <div class="file-upload-container">
                        <input type="file" class="form-input file-input" disabled multiple>
                        <div class="file-upload-info">
                            <small class="text-secondary">
                                Máximo 50MB por arquivo. Múltiplos arquivos permitidos.
                            </small>
                        </div>
                    </div>
                `;
            
            default:
                return `<input type="text" class="form-input" disabled>`;
        }
    },

    togglePreview() {
        const previewSection = document.querySelector('.preview-section');
        const btn = document.getElementById('previewBtn');
        
        if (!previewSection) {
            console.warn('Preview section not found');
            return;
        }
        
        if (previewSection.style.display === 'none' || !previewSection.style.display) {
            previewSection.style.display = 'block';
            if (btn) btn.textContent = '🙈 Ocultar Prévia';
        } else {
            previewSection.style.display = 'none';
            if (btn) btn.textContent = '👁️ Visualizar Prévia';
        }
    },

    async handleSubmit(e) {
        e.preventDefault();
        
        // Validar formulário
        const errors = FormManager.validate(e.target);
        if (errors.length > 0) {
            Utils.showNotification(errors[0], 'error');
            return;
        }

        // Validar se há pelo menos um campo
        if (this.fields.length === 0) {
            Utils.showNotification('Adicione pelo menos um campo ao checklist', 'warning');
            return;
        }

        // Preparar dados
        const formData = FormManager.serialize(e.target);
        const checklistData = {
            title: formData.title,
            description: formData.description,
            category: formData.category,
            items: this.fields.map(field => ({
                title: field.title,
                type: field.type,
                options: field.options,
                required: field.required
            }))
        };

        try {
            Utils.showLoading(document.querySelector('.form-actions'));
            
            await API.updateChecklist(this.checklistId, checklistData);
            
            Utils.showNotification('Checklist atualizado com sucesso!', 'success');
            
            // Redirecionar após 1 segundo
            setTimeout(() => {
                window.location.href = '/checklists';
            }, 1000);
            
        } catch (error) {
            console.error('Erro ao atualizar checklist:', error);
            Utils.showNotification('Erro ao atualizar checklist. Tente novamente.', 'error');
        } finally {
            Utils.hideLoading(document.querySelector('.form-actions'));
        }
    },

    getFieldTypeLabel(type) {
        const labels = {
            text: '📝 Texto',
            textarea: '📄 Texto Longo',
            select: '📋 Lista Suspensa',
            radio: '⚪ Múltipla Escolha',
            checkbox: '☑️ Caixa de Seleção',
            date: '📅 Data',
            number: '🔢 Número',
            file: '📎 Upload de Arquivo'
        };
        return labels[type] || type;
    }
};

// Inicializar quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    EditFormBuilder.init();
});

// Exportar para contexto global
window.EditFormBuilder = EditFormBuilder;