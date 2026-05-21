/**
 * Utilidades de UI
 * Componentes reutilizables y helpers
 */

const UIUtils = {
    /**
     * Crea un control slider con typebox
     * @param {object} options - Opciones del slider
     * @returns {HTMLElement} - Contenedor del control
     */
    createSlider(options) {
        const {
            id,
            label,
            min = 0,
            max = 100,
            value = 50,
            step = 1,
            snap = null,
            onChange = null,
            icon = 'fa-sliders-h'
        } = options;
        
        const container = document.createElement('div');
        container.className = 'option-control';
        
        const labelEl = document.createElement('div');
        labelEl.className = 'option-label';
        labelEl.innerHTML = `
            <span><i class="fas ${icon}"></i> ${label}</span>
        `;
        
        const sliderContainer = document.createElement('div');
        sliderContainer.className = 'slider-container';
        
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = min;
        slider.max = max;
        slider.step = step;
        slider.value = value;
        
        const typebox = document.createElement('input');
        typebox.type = 'number';
        typebox.min = min;
        typebox.max = max;
        typebox.step = step;
        typebox.value = value;
        
        // Sincronizar slider y typebox
        slider.addEventListener('input', () => {
            let val = parseFloat(slider.value);
            
            // Aplicar snap si está definido
            if (snap !== null && snap > 0) {
                val = Math.round(val / snap) * snap;
                slider.value = val;
            }
            
            typebox.value = val;
            if (onChange) onChange(val);
        });
        
        typebox.addEventListener('input', () => {
            let val = parseFloat(typebox.value);
            
            // Validar rango
            if (isNaN(val)) return;
            val = Math.max(min, Math.min(max, val));
            
            slider.value = val;
            if (onChange) onChange(val);
        });
        
        typebox.addEventListener('blur', () => {
            let val = parseFloat(typebox.value);
            if (isNaN(val)) {
                val = parseFloat(slider.value);
            }
            typebox.value = val;
        });
        
        sliderContainer.appendChild(slider);
        sliderContainer.appendChild(typebox);
        container.appendChild(labelEl);
        container.appendChild(sliderContainer);
        
        return container;
    },
    
    /**
     * Crea un checkbox
     * @param {object} options - Opciones del checkbox
     * @returns {HTMLElement} - Contenedor del control
     */
    
    createCheckbox(options) {
        const {
            id,
            label,
            checked = false,
            onChange = null,
            icon = 'fa-check-square'
        } = options;
        
        const container = document.createElement('label');
        container.className = 'checkbox-control';
        
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.id = id;
        input.checked = checked;
        
        const checkmark = document.createElement('span');
        checkmark.className = 'checkmark';
        
        const text = document.createElement('span');
        text.textContent = label;
        
        input.addEventListener('change', () => {
            if (onChange) onChange(input.checked);
        });
        
        container.appendChild(input);
        container.appendChild(checkmark);
        container.appendChild(text);
        
        return container;
    },
    
    /**
     * Crea un select
     * @param {object} options - Opciones del select
     * @returns {HTMLElement} - Contenedor del control
     */
    createSelect(options) {
        const {
            id,
            label,
            options: selectOptions,
            value = '',
            onChange = null,
            icon = 'fa-list'
        } = options;
        
        const container = document.createElement('div');
        container.className = 'option-control';
        
        const labelEl = document.createElement('div');
        labelEl.className = 'option-label';
        labelEl.innerHTML = `<i class="fas ${icon}"></i> ${label}`;
        
        const select = document.createElement('select');
        select.className = 'option-select';
        select.id = id;
        
        selectOptions.forEach(opt => {
            const option = document.createElement('option');
            option.value = opt.value;
            option.textContent = opt.label;
            if (opt.value === value) option.selected = true;
            select.appendChild(option);
        });
        
        select.addEventListener('change', () => {
            if (onChange) onChange(select.value);
        });
        
        container.appendChild(labelEl);
        container.appendChild(select);
        
        return container;
    },
    
    /**
     * Crea un grupo de opciones
     * @param {string} title - Título del grupo
     * @param {string} icon - Icono del grupo
     * @returns {HTMLElement} - Elemento del grupo
     */
    createOptionGroup(title, icon = 'fa-cog') {
        const group = document.createElement('div');
        group.className = 'option-group';
        
        const titleEl = document.createElement('div');
        titleEl.className = 'option-group-title';
        titleEl.innerHTML = `<i class="fas ${icon}"></i> ${title}`;
        
        group.appendChild(titleEl);
        
        return group;
    },
    
    /**
     * Muestra un mensaje toast
     * @param {string} message - Mensaje a mostrar
     * @param {string} type - Tipo (success, error, warning, info)
     * @param {number} duration - Duración en ms
     */
    toast(message, type = 'info', duration = 3000) {
        // Crear contenedor si no existe
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.style.cssText = `
                position: fixed;
                bottom: 20px;
                right: 20px;
                z-index: 10000;
                display: flex;
                flex-direction: column;
                gap: 10px;
            `;
            document.body.appendChild(container);
        }
        
        // Colores según tipo
        const colors = {
            success: '#27ae60',
            error: '#e74c3c',
            warning: '#f39c12',
            info: '#3498db'
        };
        
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        
        // Crear toast
        const toast = document.createElement('div');
        toast.style.cssText = `
            background: var(--bg-secondary);
            border-left: 4px solid ${colors[type]};
            padding: 14px 20px;
            border-radius: 0 8px 8px 0;
            box-shadow: var(--shadow-lg);
            display: flex;
            align-items: center;
            gap: 12px;
            animation: slideIn 0.3s ease;
            min-width: 250px;
        `;
        toast.innerHTML = `
            <i class="fas ${icons[type]}" style="color: ${colors[type]}; font-size: 1.2rem;"></i>
            <span style="color: var(--text-primary); font-size: 0.9rem;">${message}</span>
        `;
        
        container.appendChild(toast);
        
        // Animación de entrada
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
        
        // Eliminar después de la duración
        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease forwards';
            setTimeout(() => toast.remove(), 300);
        }, duration);
    },
    
    /**
     * Crea un modal de confirmación
     * @param {object} options - Opciones del modal
     */
    confirm(options) {
        const {
            title = 'Confirmar',
            message = '¿Estás seguro?',
            confirmText = 'Sí',
            cancelText = 'No',
            onConfirm = null,
            onCancel = null
        } = options;
        
        // Crear modal
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.style.zIndex = '10001';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 400px;">
                <div class="modal-header">
                    <h2><i class="fas fa-question-circle" style="color: var(--warning);"></i> ${title}</h2>
                    <button class="close-btn">&times;</button>
                </div>
                <div class="modal-body">
                    <p style="color: var(--text-secondary); line-height: 1.5;">${message}</p>
                </div>
                <div class="modal-footer">
                    <button class="btn secondary cancel-btn">${cancelText}</button>
                    <button class="btn primary confirm-btn">${confirmText}</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Eventos
        modal.querySelector('.close-btn').addEventListener('click', () => {
            modal.remove();
            if (onCancel) onCancel();
        });
        
        modal.querySelector('.cancel-btn').addEventListener('click', () => {
            modal.remove();
            if (onCancel) onCancel();
        });
        
        modal.querySelector('.confirm-btn').addEventListener('click', () => {
            modal.remove();
            if (onConfirm) onConfirm();
        });
        
        // Cerrar al hacer clic fuera
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
                if (onCancel) onCancel();
            }
        });
    },
    
    /**
     * Formatea un número con separadores de miles
     * @param {number} num - Número a formatear
     * @returns {string} - Número formateado
     */
    formatNumber(num) {
        return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    },
    
    /**
     * Convierte bytes a formato legible
     * @param {number} bytes - Bytes
     * @returns {string} - Tamaño formateado
     */
    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },
    
    /**
     * Debounce para funciones
     * @param {Function} func - Función a ejecutar
     * @param {number} wait - Tiempo de espera
     * @returns {Function} - Función con debounce
     */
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
    
    /**
     * Throttle para funciones
     * @param {Function} func - Función a ejecutar
     * @param {number} limit - Límite de tiempo
     * @returns {Function} - Función con throttle
     */
    throttle(func, limit) {
        let inThrottle;
        return function executedFunction(...args) {
            if (!inThrottle) {
                func(...args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }
};
