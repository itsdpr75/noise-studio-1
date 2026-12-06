/* Componentes de UI reutilizables y renderizador declarativo de opciones. */
(function (root) {
    'use strict';

    const UIUtils = {
        createSlider(options) {
            const {
                id, label, min = 0, max = 100, value = 50, step = 1,
                snap = null, integer = false, onChange = null, icon = 'fa-sliders-h'
            } = options;
            const container = document.createElement('div');
            container.className = 'option-control';
            const labelElement = document.createElement('label');
            labelElement.className = 'option-label';
            if (id) labelElement.htmlFor = id;
            const caption = document.createElement('span');
            const iconElement = document.createElement('i');
            iconElement.className = `fas ${icon}`;
            caption.appendChild(iconElement);
            caption.appendChild(document.createTextNode(` ${label}`));
            labelElement.appendChild(caption);

            const sliderContainer = document.createElement('div');
            sliderContainer.className = 'slider-container';
            const slider = document.createElement('input');
            slider.type = 'range';
            slider.min = min;
            slider.max = max;
            slider.step = step;
            if (id) slider.id = id;
            const typebox = document.createElement('input');
            typebox.type = 'number';
            typebox.min = min;
            typebox.max = max;
            typebox.step = step;
            typebox.setAttribute('aria-label', label);

            const normalize = input => {
                let normalized = Number(input);
                if (!Number.isFinite(normalized)) normalized = Number(slider.value) || min;
                normalized = Math.max(min, Math.min(max, normalized));
                if (snap !== null && snap > 0) normalized = Math.round(normalized / snap) * snap;
                if (integer) normalized = Math.round(normalized);
                return Math.max(min, Math.min(max, normalized));
            };
            const setValue = (input, emit = false) => {
                const normalized = normalize(input);
                slider.value = normalized;
                typebox.value = normalized;
                if (emit && onChange) onChange(normalized);
                return normalized;
            };
            slider.addEventListener('input', () => setValue(slider.value, true));
            typebox.addEventListener('input', () => {
                if (typebox.value.trim() !== '' && Number.isFinite(Number(typebox.value))) {
                    setValue(typebox.value, true);
                }
            });
            typebox.addEventListener('blur', () => setValue(typebox.value));
            setValue(value);

            sliderContainer.appendChild(slider);
            sliderContainer.appendChild(typebox);
            container.appendChild(labelElement);
            container.appendChild(sliderContainer);
            container.setValue = setValue;
            return container;
        },

        createCheckbox(options) {
            const { id, label, checked = false, onChange = null } = options;
            const container = document.createElement('label');
            container.className = 'checkbox-control';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.id = id || `check-${Math.random().toString(36).slice(2)}`;
            input.checked = checked;
            const checkmark = document.createElement('span');
            checkmark.className = 'checkmark';
            const text = document.createElement('span');
            text.textContent = label;
            input.addEventListener('change', () => onChange?.(input.checked));
            container.appendChild(input);
            container.appendChild(checkmark);
            container.appendChild(text);
            return container;
        },

        createSelect(options) {
            const { id, label, options: choices, value = '', onChange = null, icon = 'fa-list' } = options;
            const container = document.createElement('div');
            container.className = 'option-control';
            const labelElement = document.createElement('label');
            labelElement.className = 'option-label';
            if (id) labelElement.htmlFor = id;
            const iconElement = document.createElement('i');
            iconElement.className = `fas ${icon}`;
            labelElement.appendChild(iconElement);
            labelElement.appendChild(document.createTextNode(` ${label}`));
            const select = document.createElement('select');
            select.className = 'option-select';
            if (id) select.id = id;
            for (const choice of choices) {
                const option = document.createElement('option');
                option.value = choice.value;
                option.textContent = choice.label;
                option.selected = choice.value === value;
                select.appendChild(option);
            }
            select.addEventListener('change', () => onChange?.(select.value));
            container.appendChild(labelElement);
            container.appendChild(select);
            return container;
        },

        createOptionGroup(title, icon = 'fa-cog') {
            const group = document.createElement('div');
            group.className = 'option-group';
            const titleElement = document.createElement('div');
            titleElement.className = 'option-group-title';
            const iconElement = document.createElement('i');
            iconElement.className = `fas ${icon}`;
            titleElement.appendChild(iconElement);
            titleElement.appendChild(document.createTextNode(` ${title}`));
            group.appendChild(titleElement);
            return group;
        },

        buildOptionsPanel(generator) {
            const container = document.createElement('div');
            const groupsByTab = new Map();
            for (const groupDefinition of generator.getParameterGroups()) {
                const tab = groupDefinition.tab || 'noise';
                if (!groupsByTab.has(tab)) groupsByTab.set(tab, []);
                groupsByTab.get(tab).push(groupDefinition);
            }
            const tabLabels = { noise: ['Ruido', 'fa-wave-square'], color: ['Color', 'fa-palette'], presets: ['Presets', 'fa-bookmark'] };
            if (groupsByTab.size > 1) {
                const tabBar = document.createElement('div');
                tabBar.className = 'options-tabs';
                tabBar.setAttribute('role', 'tablist');
                for (const tab of groupsByTab.keys()) {
                    const [label, icon] = tabLabels[tab] || [tab, 'fa-cog'];
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'options-tab';
                    button.dataset.tab = tab;
                    button.setAttribute('role', 'tab');
                    button.innerHTML = `<i class="fas ${icon}"></i> ${label}`;
                    button.addEventListener('click', () => this.selectOptionsTab(tab));
                    tabBar.appendChild(button);
                }
                container.appendChild(tabBar);
            }
            for (const [tab, groupDefinitions] of groupsByTab) {
                const tabContent = document.createElement('div');
                tabContent.className = 'options-tab-content';
                tabContent.dataset.tab = tab;
                for (const groupDefinition of groupDefinitions) {
                    tabContent.appendChild(this.buildOptionGroup(generator, groupDefinition));
                }
                container.appendChild(tabContent);
            }
            const activeTab = groupsByTab.has(this.optionsTab) ? this.optionsTab : groupsByTab.keys().next().value;
            this.applyOptionsTab(container, activeTab);
            return container;
        },

        buildOptionGroup(generator, groupDefinition) {
            const group = this.createOptionGroup(groupDefinition.title, groupDefinition.icon);
            for (const parameter of groupDefinition.parameters) {
                const id = `opt-${generator.info.id}-${parameter.key}`;
                const onChange = value => {
                    generator.options[parameter.key] = value;
                    if (parameter.structural) this.updateOptionsVisibility(generator);
                    root.NoiseAPI.requestUpdate();
                };
                let control;
                if (parameter.type === 'checkbox') {
                    control = this.createCheckbox({ ...parameter, id, checked: generator.options[parameter.key], onChange });
                } else if (parameter.type === 'select') {
                    control = this.createSelect({
                        ...parameter, id, options: parameter.choices,
                        value: generator.options[parameter.key], onChange
                    });
                } else if (parameter.type === 'seed') {
                    control = document.createElement('div');
                    const slider = this.createSlider({
                        ...parameter, id, value: generator.options[parameter.key], onChange
                    });
                    const randomButton = document.createElement('button');
                    randomButton.type = 'button';
                    randomButton.className = 'btn secondary seed-button';
                    randomButton.innerHTML = '<i class="fas fa-dice"></i> Semilla aleatoria';
                    randomButton.addEventListener('click', () => {
                        const value = Math.floor(Math.random() * (parameter.max - parameter.min + 1)) + parameter.min;
                        slider.setValue(value);
                        onChange(value);
                    });
                    control.appendChild(slider);
                    control.appendChild(randomButton);
                } else if (parameter.type === 'ramp') {
                    control = this.createRamp({
                        ...parameter, id, value: generator.options[parameter.key], onChange
                    });
                } else {
                    control = this.createSlider({
                        ...parameter, id, value: generator.options[parameter.key], onChange
                    });
                }
                control.dataset.optionKey = parameter.key;
                control.hidden = Boolean(parameter.visible && !parameter.visible(generator.options));
                group.appendChild(control);
            }
            return group;
        },

        selectOptionsTab(tab) {
            this.optionsTab = tab;
            const container = document.getElementById('options-content');
            if (container) this.applyOptionsTab(container, tab);
        },

        applyOptionsTab(container, tab) {
            container.querySelectorAll('.options-tab').forEach(button => {
                const active = button.dataset.tab === tab;
                button.classList.toggle('active', active);
                button.setAttribute('aria-selected', String(active));
            });
            container.querySelectorAll('.options-tab-content').forEach(content => {
                content.hidden = content.dataset.tab !== tab;
            });
        },

        rampGradient(stops) {
            const ramp = NoiseCore.sanitizeRamp(stops);
            return `linear-gradient(90deg, ${ramp.map(stop =>
                `${stop.color} ${(stop.position * 100).toFixed(1)}%`).join(', ')})`;
        },

        createRamp(options) {
            const { id, label, value, onChange } = options;
            const container = document.createElement('div');
            container.className = 'option-control';
            const labelElement = document.createElement('div');
            labelElement.className = 'option-label';
            const caption = document.createElement('span');
            const icon = document.createElement('i');
            icon.className = 'fas fa-palette';
            caption.appendChild(icon);
            caption.appendChild(document.createTextNode(` ${label}`));
            labelElement.appendChild(caption);

            const bar = document.createElement('button');
            bar.type = 'button';
            bar.className = 'ramp-bar';
            if (id) bar.id = id;
            bar.title = 'Clic para editar las paradas';
            let stops = NoiseCore.sanitizeRamp(value);
            bar.style.background = this.rampGradient(stops);

            const row = document.createElement('div');
            row.className = 'ramp-row';
            const preset = document.createElement('select');
            preset.className = 'option-select ramp-preset';
            preset.setAttribute('aria-label', 'Paleta predefinida');
            const emptyOption = document.createElement('option');
            emptyOption.value = '';
            emptyOption.textContent = 'Paleta…';
            preset.appendChild(emptyOption);
            const names = {
                gray: 'Gris', viridis: 'Viridis', magma: 'Magma', terrain: 'Terreno',
                fire: 'Fuego', ice: 'Hielo', copper: 'Cobre', pastel: 'Pastel'
            };
            for (const key of Object.keys(NoiseCore.PALETTES)) {
                const option = document.createElement('option');
                option.value = key;
                option.textContent = names[key] || key;
                preset.appendChild(option);
            }
            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'btn secondary ramp-edit-btn';
            editButton.innerHTML = '<i class="fas fa-sliders-h"></i> Editar';

            const apply = (next, emit = true) => {
                stops = NoiseCore.sanitizeRamp(next);
                bar.style.background = this.rampGradient(stops);
                if (emit) onChange(stops.map(stop => ({ ...stop })));
            };
            preset.addEventListener('change', () => {
                if (!preset.value) return;
                apply(NoiseCore.PALETTES[preset.value].map(stop => ({ ...stop })));
            });
            const openEditor = () => this.openRampEditor(stops, next => {
                preset.value = '';
                apply(next);
            });
            bar.addEventListener('click', openEditor);
            editButton.addEventListener('click', openEditor);

            row.appendChild(preset);
            row.appendChild(editButton);
            container.appendChild(labelElement);
            container.appendChild(bar);
            container.appendChild(row);
            return container;
        },

        openRampEditor(stops, onApply) {
            const modal = document.createElement('div');
            modal.className = 'modal active';
            modal.style.zIndex = '10002';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            modal.innerHTML = `
                <div class="modal-content ramp-editor">
                    <div class="modal-header"><h2><i class="fas fa-palette"></i> Editar rampa</h2><button class="close-btn" aria-label="Cerrar">&times;</button></div>
                    <div class="modal-body">
                        <div class="ramp-preview"></div>
                        <div class="ramp-stops"></div>
                        <button type="button" class="btn secondary ramp-add"><i class="fas fa-plus"></i> Añadir parada</button>
                    </div>
                    <div class="modal-footer"><button class="btn primary ramp-done">Listo</button></div>
                </div>`;
            document.body.appendChild(modal);
            let current = stops.map(stop => ({ ...stop }));
            const preview = modal.querySelector('.ramp-preview');
            const list = modal.querySelector('.ramp-stops');
            const render = () => {
                preview.style.background = this.rampGradient(current);
                list.replaceChildren();
                current.forEach((stop, index) => {
                    const row = document.createElement('div');
                    row.className = 'ramp-stop-row';
                    const color = document.createElement('input');
                    color.type = 'color';
                    color.value = stop.color;
                    color.setAttribute('aria-label', `Color de la parada ${index + 1}`);
                    const position = document.createElement('input');
                    position.type = 'number';
                    position.min = 0;
                    position.max = 1;
                    position.step = 0.01;
                    position.value = stop.position;
                    position.setAttribute('aria-label', `Posición de la parada ${index + 1}`);
                    const remove = document.createElement('button');
                    remove.type = 'button';
                    remove.className = 'icon-btn small';
                    remove.innerHTML = '<i class="fas fa-trash"></i>';
                    remove.setAttribute('aria-label', 'Eliminar parada');
                    remove.disabled = current.length <= 2;
                    color.addEventListener('input', () => {
                        current[index].color = color.value;
                        update();
                    });
                    position.addEventListener('input', () => {
                        const parsed = Number(position.value);
                        if (Number.isFinite(parsed)) {
                            current[index].position = Math.max(0, Math.min(1, parsed));
                            update();
                        }
                    });
                    remove.addEventListener('click', () => {
                        current.splice(index, 1);
                        update();
                    });
                    row.appendChild(color);
                    row.appendChild(position);
                    row.appendChild(remove);
                    list.appendChild(row);
                });
            };
            const update = () => {
                current = NoiseCore.sanitizeRamp(current);
                onApply(current.map(stop => ({ ...stop })));
                render();
            };
            const close = () => {
                modal.remove();
                document.removeEventListener('keydown', onKeyDown);
            };
            const onKeyDown = event => {
                if (event.key === 'Escape') close();
            };
            document.addEventListener('keydown', onKeyDown);
            modal.querySelector('.ramp-add').addEventListener('click', () => {
                current.push({ position: 0.5, color: '#ffffff' });
                update();
            });
            modal.querySelector('.close-btn').addEventListener('click', close);
            modal.querySelector('.ramp-done').addEventListener('click', close);
            modal.addEventListener('click', event => {
                if (event.target === modal) close();
            });
            render();
        },

        /* Mantiene los controles montados y solo alterna su visibilidad:
           así no se pierde el foco ni salta el scroll al activar dependencias. */
        updateOptionsVisibility(generator) {
            const container = document.getElementById('options-content');
            if (!container) return;
            const parameters = new Map();
            for (const group of generator.getParameterGroups()) {
                for (const parameter of group.parameters) parameters.set(parameter.key, parameter);
            }
            container.querySelectorAll('[data-option-key]').forEach(control => {
                const parameter = parameters.get(control.dataset.optionKey);
                control.hidden = Boolean(parameter?.visible && !parameter.visible(generator.options));
            });
        },

        toast(message, type = 'info', duration = 3000) {
            let container = document.getElementById('toast-container');
            if (!container) {
                container = document.createElement('div');
                container.id = 'toast-container';
                container.setAttribute('aria-live', 'polite');
                document.body.appendChild(container);
            }
            const icons = {
                success: 'fa-check-circle', error: 'fa-exclamation-circle',
                warning: 'fa-exclamation-triangle', info: 'fa-info-circle'
            };
            const toast = document.createElement('div');
            toast.className = `toast toast-${type}`;
            toast.setAttribute('role', 'status');
            const icon = document.createElement('i');
            icon.className = `fas ${icons[type] || icons.info}`;
            const text = document.createElement('span');
            text.textContent = String(message);
            toast.appendChild(icon);
            toast.appendChild(text);
            container.appendChild(toast);
            setTimeout(() => {
                toast.classList.add('toast-leaving');
                setTimeout(() => toast.remove(), 300);
            }, duration);
        },

        confirm(options) {
            const {
                title = 'Confirmar', message = '¿Estás seguro?', confirmText = 'Sí',
                cancelText = 'No', onConfirm = null, onCancel = null
            } = options;
            const modal = document.createElement('div');
            modal.className = 'modal active';
            modal.style.zIndex = '10001';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            modal.innerHTML = `
                <div class="modal-content confirm-content">
                    <div class="modal-header"><h2 class="confirm-title"></h2><button class="close-btn" aria-label="Cerrar">&times;</button></div>
                    <div class="modal-body"><p class="confirm-message"></p></div>
                    <div class="modal-footer"><button class="btn secondary cancel-btn"></button><button class="btn primary confirm-btn"></button></div>
                </div>`;
            modal.querySelector('.confirm-title').textContent = title;
            modal.querySelector('.confirm-message').textContent = message;
            modal.querySelector('.cancel-btn').textContent = cancelText;
            modal.querySelector('.confirm-btn').textContent = confirmText;
            document.body.appendChild(modal);
            const close = confirmed => {
                modal.remove();
                document.removeEventListener('keydown', onKeyDown);
                (confirmed ? onConfirm : onCancel)?.();
            };
            const onKeyDown = event => {
                if (event.key === 'Escape') close(false);
            };
            document.addEventListener('keydown', onKeyDown);
            modal.querySelector('.close-btn').addEventListener('click', () => close(false));
            modal.querySelector('.cancel-btn').addEventListener('click', () => close(false));
            modal.querySelector('.confirm-btn').addEventListener('click', () => close(true));
            modal.addEventListener('click', event => {
                if (event.target === modal) close(false);
            });
            modal.querySelector('.confirm-btn').focus();
        },

        formatNumber(number) {
            return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        },

        formatBytes(bytes) {
            if (bytes === 0) return '0 B';
            const sizes = ['B', 'KB', 'MB', 'GB'];
            const index = Math.floor(Math.log(bytes) / Math.log(1024));
            return `${parseFloat((bytes / Math.pow(1024, index)).toFixed(2))} ${sizes[index]}`;
        },

        debounce(func, wait) {
            let timeout;
            return function (...args) {
                clearTimeout(timeout);
                timeout = setTimeout(() => func.apply(this, args), wait);
            };
        },

        throttle(func, limit) {
            let waiting = false;
            return function (...args) {
                if (waiting) return;
                func.apply(this, args);
                waiting = true;
                setTimeout(() => { waiting = false; }, limit);
            };
        }
    };

    root.UIUtils = UIUtils;
})(globalThis);
