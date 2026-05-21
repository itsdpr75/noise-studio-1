/**
 * Noise Studio - Aplicación Principal
 * Coordina todos los módulos y generadores de ruido
 */

// ============================================
// EXTENSIÓN DE LA API INTERNA DE GENERADORES
// ============================================
// NoiseAPI ya está definido en noise-api.js
// Aquí agregamos los métodos que dependen de la UI

Object.assign(NoiseAPI, {
    /**
     * Inicializa la API y configura eventos
     */
    init() {
        this.previewCanvas = document.getElementById('preview-canvas');
        this.previewCtx = this.previewCanvas?.getContext('2d');
        
        this.setupPreviewInteractions();
        this.setupExportPanel();
        this.setupSettingsModal();
    },
    
    /**
     * Configura las interacciones del panel de previsualización
     */
    
    setupPreviewInteractions() {
        const container = document.getElementById('preview-container');
        if (!container) return;
        
        // Zoom con rueda del ratón
        container.addEventListener('wheel', (e) => {
            e.preventDefault();
            
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            const newZoom = Math.max(0.1, Math.min(10, this.viewState.zoom * delta));
            
            this.viewState.zoom = newZoom;
            this.updatePreviewTransform();
        });
        
        // Pan con click y arrastre
        container.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            
            this.viewState.isDragging = true;
            this.viewState.lastMouseX = e.clientX;
            this.viewState.lastMouseY = e.clientY;
            container.style.cursor = 'grabbing';
        });
        
        document.addEventListener('mousemove', (e) => {
            if (!this.viewState.isDragging) return;
            
            const dx = e.clientX - this.viewState.lastMouseX;
            const dy = e.clientY - this.viewState.lastMouseY;
            
            this.viewState.panX += dx;
            this.viewState.panY += dy;
            
            this.viewState.lastMouseX = e.clientX;
            this.viewState.lastMouseY = e.clientY;
            
            this.updatePreviewTransform();
        });
        
        document.addEventListener('mouseup', () => {
            this.viewState.isDragging = false;
            container.style.cursor = 'grab';
        });
        
        // Botón reset view
        document.getElementById('reset-view')?.addEventListener('click', () => {
            this.resetView();
        });
        
        // Botón toggle realtime
        document.getElementById('realtime-toggle')?.addEventListener('click', () => {
            this.toggleRealtime();
        });
        
        // Botón refresh
        document.getElementById('refresh-preview')?.addEventListener('click', () => {
            this.generatePreview();
        });
    },
    
    /**
     * Configura el panel de exportación
     */
    setupExportPanel() {
        // Botones de resolución
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                
                const res = parseInt(btn.dataset.res);
                document.getElementById('custom-width').value = res;
                document.getElementById('custom-height').value = res;
            });
        });
        
        // Botones de formato
        document.querySelectorAll('.format-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.format-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
        
        // Validación de canales
        const channelCheckboxes = ['channel-r', 'channel-g', 'channel-b'];
        channelCheckboxes.forEach(id => {
            document.getElementById(id)?.addEventListener('change', function() {
                const anyChecked = channelCheckboxes.some(cid => document.getElementById(cid).checked);
                if (!anyChecked) {
                    this.checked = true;
                    UIUtils.toast('Al menos un canal debe estar seleccionado', 'warning');
                }
            });
        });
        
        // Botón exportar
        document.getElementById('export-btn')?.addEventListener('click', () => {
            this.exportImage();
        });
        
        // Exportar configuración
        document.getElementById('export-config-btn')?.addEventListener('click', () => {
            this.exportConfig();
        });
        
        // Importar configuración
        document.getElementById('import-config-btn')?.addEventListener('click', () => {
            document.getElementById('config-file-input')?.click();
        });
        
        document.getElementById('config-file-input')?.addEventListener('change', (e) => {
            this.importConfig(e.target.files[0]);
        });
    },
    
    /**
     * Configura el modal de ajustes
     */
    setupSettingsModal() {
        const modal = document.getElementById('settings-modal');
        const btn = document.getElementById('settings-btn');
        const closeBtn = document.getElementById('close-settings');
        const saveBtn = document.getElementById('save-settings');
        const resetBtn = document.getElementById('reset-settings');
        
        // Abrir modal
        btn?.addEventListener('click', () => {
            this.loadSettingsToForm();
            modal.classList.add('active');
        });
        
        // Cerrar modal
        closeBtn?.addEventListener('click', () => {
            modal.classList.remove('active');
        });
        
        // Cerrar al hacer clic fuera
        modal?.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
        
        // Guardar
        saveBtn?.addEventListener('click', () => {
            this.saveSettingsFromForm();
            modal.classList.remove('active');
            UIUtils.toast('Configuración guardada', 'success');
        });
        
        // Restablecer
        resetBtn?.addEventListener('click', () => {
            UIUtils.confirm({
                title: 'Restablecer configuración',
                message: '¿Estás seguro de que quieres restablecer todos los ajustes a sus valores por defecto?',
                onConfirm: () => {
                    AppConfig.reset();
                    this.loadSettingsToForm();
                    UIUtils.toast('Configuración restablecida', 'success');
                }
            });
        });
        
        // Actualizar valores mostrados
        document.getElementById('update-interval')?.addEventListener('input', function() {
            document.getElementById('update-interval-value').textContent = `${this.value}ms`;
        });
        
        document.getElementById('accent-color')?.addEventListener('input', function() {
            document.getElementById('accent-color-value').textContent = this.value;
        });
    },
    
    /**
     * Exporta la imagen
     */
    async exportImage() {
        if (!this.activeGenerator) {
            UIUtils.toast('Selecciona un generador primero', 'error');
            return;
        }
        
        const width = parseInt(document.getElementById('custom-width').value) || 1024;
        const height = parseInt(document.getElementById('custom-height').value) || 1024;
        
        const maxSize = 22000;
        if (width > maxSize || height > maxSize) {
            UIUtils.toast(`Resolución máxima: ${maxSize}×${maxSize}`, 'error');
            return;
        }
        
        const format = document.querySelector('.format-btn.active')?.dataset.format || 'png';
        
        // Mostrar progreso
        const progressContainer = document.getElementById('export-progress');
        const progressFill = document.getElementById('progress-fill');
        const progressText = document.getElementById('progress-text');
        
        progressContainer.style.display = 'flex';
        progressFill.style.width = '0%';
        progressText.textContent = '0%';
        
        const tempCanvas = document.createElement('canvas');
        
        // Simular progreso
        let progress = 0;
        const progressInterval = setInterval(() => {
            progress += 5;
            if (progress <= 90) {
                progressFill.style.width = `${progress}%`;
                progressText.textContent = `${progress}%`;
            }
        }, 50);
        
        // Generar imagen
        await new Promise(resolve => {
            setTimeout(() => {
                this.activeGenerator.generate(tempCanvas, width, height);
                clearInterval(progressInterval);
                progressFill.style.width = '100%';
                progressText.textContent = '100%';
                resolve();
            }, 100);
        });
        
        // Aplicar canales
        const ctx = tempCanvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;
        
        const useR = document.getElementById('channel-r').checked;
        const useG = document.getElementById('channel-g').checked;
        const useB = document.getElementById('channel-b').checked;
        
        for (let i = 0; i < data.length; i += 4) {
            if (!useR) data[i] = 0;
            if (!useG) data[i + 1] = 0;
            if (!useB) data[i + 2] = 0;
        }
        
        ctx.putImageData(imageData, 0, 0);
        
        // Descargar
        const link = document.createElement('a');
        link.download = `noise_${this.activeGenerator.info.id}_${width}x${height}.${format}`;
        
        let mimeType = 'image/png';
        let quality = 1;
        
        switch (format) {
            case 'jpg':
            case 'jpeg':
                mimeType = 'image/jpeg';
                quality = 0.95;
                break;
            case 'bmp':
                mimeType = 'image/bmp';
                break;
        }
        
        link.href = tempCanvas.toDataURL(mimeType, quality);
        link.click();
        
        setTimeout(() => {
            progressContainer.style.display = 'none';
            UIUtils.toast('Imagen exportada correctamente', 'success');
        }, 500);
    },
    
    /**
     * Exporta la configuración a JSON
     */
    exportConfig() {
        const config = AppConfig.export();
        const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `noise_config_${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        
        URL.revokeObjectURL(url);
        UIUtils.toast('Configuración exportada', 'success');
    },
    
    /**
     * Importa configuración desde JSON
     */
    importConfig(file) {
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const config = JSON.parse(e.target.result);
                const generatorConfig = AppConfig.import(config);
                
                if (generatorConfig) {
                    this.setConfig(generatorConfig);
                }
                
                UIUtils.toast('Configuración importada', 'success');
            } catch (err) {
                console.error('Error importing config:', err);
                UIUtils.toast('Error al importar configuración', 'error');
            }
        };
        reader.readAsText(file);
    },
    
    /**
     * Carga los ajustes al formulario
     */
    loadSettingsToForm() {
        document.getElementById('preview-resolution').value = AppConfig.get('previewResolution');
        document.getElementById('realtime-resolution').value = AppConfig.get('realtimeResolution');
        document.getElementById('update-interval').value = AppConfig.get('updateInterval');
        document.getElementById('update-interval-value').textContent = `${AppConfig.get('updateInterval')}ms`;
        document.getElementById('accent-color').value = AppConfig.get('accentColor');
        document.getElementById('accent-color-value').textContent = AppConfig.get('accentColor');
    },
    
    /**
     * Guarda los ajustes desde el formulario
     */
    saveSettingsFromForm() {
        AppConfig.setMultiple({
            previewResolution: parseInt(document.getElementById('preview-resolution').value),
            realtimeResolution: parseInt(document.getElementById('realtime-resolution').value),
            updateInterval: parseInt(document.getElementById('update-interval').value),
            accentColor: document.getElementById('accent-color').value
        });
        
        AppConfig.apply();
    }
});

// ============================================
// INICIALIZACIÓN DE LA APLICACIÓN
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    // Inicializar API
    NoiseAPI.init();
    
    // Generar miniaturas
    generateThumbnails();
    
    // Configurar búsqueda
    setupSearch();
});

/**
 * Genera las miniaturas de todos los generadores
 */
async function generateThumbnails() {
    const loadingScreen = document.getElementById('loading-screen');
    const loadingBar = document.getElementById('loading-bar');
    const loadingText = document.getElementById('loading-text');
    const noiseList = document.getElementById('noise-list');
    
    const generators = NoiseAPI.getAllGenerators();
    const total = generators.length;
    let completed = 0;
    
    // Crear tarjetas
    generators.forEach(generator => {
        const card = createNoiseCard(generator);
        noiseList.appendChild(card);
    });
    
    // Generar miniaturas
    for (const generator of generators) {
        const card = document.querySelector(`.noise-card[data-id="${generator.info.id}"]`);
        const thumbCanvas = card?.querySelector('canvas');
        
        if (thumbCanvas && generator.generateThumbnail) {
            try {
                await new Promise(resolve => {
                    setTimeout(() => {
                        generator.generateThumbnail(thumbCanvas);
                        resolve();
                    }, 0);
                });
            } catch (err) {
                console.error(`Error generating thumbnail for ${generator.info.id}:`, err);
            }
        }
        
        completed++;
        const percent = Math.floor((completed / total) * 100);
        
        if (loadingBar) loadingBar.style.width = `${percent}%`;
        if (loadingText) loadingText.textContent = `${percent}%`;
    }
    
    // Ocultar pantalla de carga
    setTimeout(() => {
        if (loadingScreen) {
            loadingScreen.classList.add('hidden');
            setTimeout(() => loadingScreen.remove(), 500);
        }
        
        // Generar previsualización inicial
        NoiseAPI.generatePreview();
    }, 300);
}

/**
 * Crea una tarjeta de generador
 */
function createNoiseCard(generator) {
    const card = document.createElement('div');
    card.className = 'noise-card';
    card.dataset.id = generator.info.id;
    
    card.innerHTML = `
        <div class="noise-card-header">
            <div class="noise-card-icon">
                <i class="fas ${generator.info.icon}"></i>
            </div>
            <span class="noise-card-name">${generator.info.name}</span>
        </div>
        <div class="noise-card-thumb">
            <canvas width="360" height="360"></canvas>
        </div>
    `;
    
    card.addEventListener('click', () => {
        NoiseAPI.setActiveGenerator(generator.info.id);
    });
    
    return card;
}

/**
 * Configura la búsqueda de generadores
 */
function setupSearch() {
    const searchInput = document.getElementById('noise-search');
    if (!searchInput) return;
    
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const cards = document.querySelectorAll('.noise-card');
        
        cards.forEach(card => {
            const id = card.dataset.id;
            const generator = NoiseAPI.getGenerator(id);
            
            if (generator) {
                const name = generator.info.name.toLowerCase();
                const description = (generator.info.description || '').toLowerCase();
                
                if (name.includes(query) || description.includes(query)) {
                    card.style.display = '';
                } else {
                    card.style.display = 'none';
                }
            }
        });
    });
}

// ============================================
// MANEJO DE ERRORES GLOBAL
// ============================================
window.addEventListener('error', (e) => {
    console.error('Global error:', e.error);
    UIUtils.toast('Ha ocurrido un error. Revisa la consola.', 'error', 5000);
});

window.addEventListener('unhandledrejection', (e) => {
    console.error('Unhandled rejection:', e.reason);
    UIUtils.toast('Error en operación asíncrona', 'error', 5000);
});
