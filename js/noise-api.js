/**
 * API Interna de Generadores de Ruido
 * Se carga antes de los generadores para que puedan registrarse
 */

const NoiseAPI = {
    // Registro de generadores
    generators: new Map(),
    
    // Generador activo
    activeGenerator: null,
    
    // Estado de la aplicación
    state: {
        realtimeEnabled: true,
        isGenerating: false,
        updatePending: false,
        lastUpdate: 0
    },
    
    // Canvas de previsualización
    previewCanvas: null,
    previewCtx: null,
    
    // Zoom y pan
    viewState: {
        zoom: 1,
        panX: 0,
        panY: 0,
        isDragging: false,
        lastMouseX: 0,
        lastMouseY: 0
    },
    
    /**
     * Registra un generador de ruido
     * @param {object} generator - Objeto generador con info, options, generate, etc.
     */
    register(generator) {
        if (!generator || !generator.info || !generator.info.id) {
            console.error('Invalid generator:', generator);
            return;
        }
        
        this.generators.set(generator.info.id, generator);
        console.log(`Generator registered: ${generator.info.name}`);
        
        // Si es el primer generador, activarlo
        if (!this.activeGenerator) {
            this.setActiveGenerator(generator.info.id);
        }
    },
    
    /**
     * Obtiene un generador por ID
     * @param {string} id - ID del generador
     * @returns {object|null} - Generador o null
     */
    getGenerator(id) {
        return this.generators.get(id) || null;
    },
    
    /**
     * Obtiene todos los generadores registrados
     * @returns {Array} - Array de generadores
     */
    getAllGenerators() {
        return Array.from(this.generators.values());
    },
    
    /**
     * Establece el generador activo
     * @param {string} id - ID del generador
     */
    setActiveGenerator(id) {
        const generator = this.generators.get(id);
        if (!generator) {
            console.error(`Generator not found: ${id}`);
            return;
        }
        
        this.activeGenerator = generator;
        
        // Actualizar UI si está disponible
        if (this.updateSidebarSelection) {
            this.updateSidebarSelection();
        }
        if (this.updateOptionsPanel) {
            this.updateOptionsPanel();
        }
        if (this.requestUpdate) {
            this.requestUpdate();
        }
        
        console.log(`Active generator: ${generator.info.name}`);
    },
    
    /**
     * Actualiza la selección visual en el sidebar
     */
    updateSidebarSelection() {
        document.querySelectorAll('.noise-card').forEach(card => {
            card.classList.remove('active');
            if (this.activeGenerator && card.dataset.id === this.activeGenerator.info.id) {
                card.classList.add('active');
            }
        });
    },
    
    /**
     * Actualiza el panel de opciones
     */
    updateOptionsPanel() {
        const container = document.getElementById('options-content');
        if (!container || !this.activeGenerator) return;
        
        container.innerHTML = '';
        
        if (this.activeGenerator.getOptionsHTML) {
            const optionsHTML = this.activeGenerator.getOptionsHTML();
            container.appendChild(optionsHTML);
        }
    },
    
    /**
     * Solicita una actualización de la previsualización
     */
    requestUpdate() {
        if (!this.state.realtimeEnabled) {
            this.state.updatePending = true;
            return;
        }
        
        const now = performance.now();
        const interval = (typeof AppConfig !== 'undefined' && AppConfig.get) 
            ? AppConfig.get('updateInterval') || 200 
            : 200;
        
        if (now - this.state.lastUpdate < interval) {
            // Debounce
            if (!this.state.updatePending) {
                this.state.updatePending = true;
                setTimeout(() => {
                    this.state.updatePending = false;
                    this.generatePreview();
                }, interval - (now - this.state.lastUpdate));
            }
            return;
        }
        
        this.generatePreview();
    },
    
    /**
     * Genera la previsualización
     */
    generatePreview() {
        if (!this.activeGenerator || !this.previewCanvas) return;
        
        this.state.isGenerating = true;
        this.state.lastUpdate = performance.now();
        this.state.updatePending = false;
        
        const resolution = (typeof AppConfig !== 'undefined' && AppConfig.get)
            ? AppConfig.get('realtimeResolution') || 256
            : 256;
        
        // Usar setTimeout para no bloquear la UI
        setTimeout(() => {
            this.activeGenerator.generate(this.previewCanvas, resolution, resolution);
            this.updatePreviewTransform();
            this.state.isGenerating = false;
        }, 0);
    },
    
    /**
     * Actualiza la transformación del canvas (zoom/pan)
     */
    updatePreviewTransform() {
        if (!this.previewCanvas) return;
        
        const { zoom, panX, panY } = this.viewState;
        const transform = `translate(calc(-50% + ${panX}px), calc(-50% + ${panY}px)) scale(${zoom})`;
        this.previewCanvas.style.transform = transform;
        
        // Actualizar info de zoom
        const zoomInfo = document.getElementById('zoom-info');
        if (zoomInfo) {
            zoomInfo.textContent = `Zoom: ${Math.round(zoom * 100)}%`;
        }
    },
    
    /**
     * Resetea la vista
     */
    resetView() {
        this.viewState.zoom = 1;
        this.viewState.panX = 0;
        this.viewState.panY = 0;
        this.updatePreviewTransform();
    },
    
    /**
     * Activa/desactiva la previsualización en tiempo real
     */
    
    toggleRealtime() {
        this.state.realtimeEnabled = !this.state.realtimeEnabled;
        
        const btn = document.getElementById('realtime-toggle');
        if (btn) {
            btn.classList.toggle('active', this.state.realtimeEnabled);
        }
        
        if (this.state.realtimeEnabled && this.state.updatePending) {
            this.generatePreview();
        }
        
        return this.state.realtimeEnabled;
    },
    
    /**
     * Obtiene la configuración actual
     * @returns {object} - Configuración
     */
    getCurrentConfig() {
        if (!this.activeGenerator) return null;
        return this.activeGenerator.getConfig ? this.activeGenerator.getConfig() : null;
    },
    
    /**
     * Establece la configuración
     * @param {object} config - Configuración
     */
    setConfig(config) {
        if (!config || !config.type) return;
        
        const generator = this.generators.get(config.type);
        if (generator && generator.setConfig) {
            this.setActiveGenerator(config.type);
            generator.setConfig(config);
            this.updateOptionsPanel();
            this.requestUpdate();
        }
    }
};

// Exponer globalmente
window.NoiseAPI = NoiseAPI;
