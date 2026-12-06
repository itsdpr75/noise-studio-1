/* Registro de generadores y planificador cancelable de previsualizaciones. */
(function (root) {
    'use strict';

    const NoiseAPI = {
        generators: new Map(),
        activeGenerator: null,
        previewCanvas: null,
        state: {
            realtimeEnabled: true,
            mosaic: false,
            offsetView: false,
            isGenerating: false,
            updatePending: false,
            lastUpdate: 0,
            revision: 0,
            timer: null,
            previewController: null
        },
        viewState: {
            zoom: 1, panX: 0, panY: 0,
            isDragging: false, lastMouseX: 0, lastMouseY: 0
        },

        init() {
            this.previewCanvas = document.getElementById('preview-canvas');
            this.syncRealtimeButton();
            this.syncMosaicButton();
            this.syncOffsetButton();
        },

        register(generator) {
            if (!generator?.info?.id || typeof generator.generate !== 'function') {
                throw new Error('Generador inválido');
            }
            this.generators.set(generator.info.id, generator);
        },

        getGenerator(id) {
            return this.generators.get(id) || null;
        },

        getAllGenerators() {
            return Array.from(this.generators.values());
        },

        setActiveGenerator(id, { silent = false } = {}) {
            const generator = this.generators.get(id);
            if (!generator) return false;
            this.activeGenerator = generator;
            this.updateSidebarSelection();
            this.updateOptionsPanel();
            if (!silent) this.requestUpdate();
            return true;
        },

        updateSidebarSelection() {
            document.querySelectorAll('.noise-card').forEach(card => {
                const selected = this.activeGenerator?.info.id === card.dataset.id;
                card.classList.toggle('active', selected);
                card.setAttribute('aria-pressed', String(selected));
            });
        },

        updateOptionsPanel() {
            const container = document.getElementById('options-content');
            if (!container) return;
            container.replaceChildren();
            if (this.activeGenerator) {
                container.appendChild(this.activeGenerator.getOptionsHTML());
            }
        },

        invalidatePreview() {
            this.state.revision++;
            this.state.previewController?.abort();
            this.state.previewController = null;
            this.state.isGenerating = false;
        },

        requestUpdate() {
            if (!this.state.realtimeEnabled) {
                this.state.updatePending = true;
                return;
            }
            this.state.updatePending = false;
            clearTimeout(this.state.timer);
            this.invalidatePreview();
            const interval = Math.max(0, AppConfig.get('updateInterval') || 0);
            this.state.timer = setTimeout(() => {
                this.state.timer = null;
                if (this.state.realtimeEnabled) this.generatePreview();
            }, interval);
        },

        async generatePreview(manual = false) {
            if (!this.activeGenerator || !this.previewCanvas) return;
            clearTimeout(this.state.timer);
            this.state.timer = null;
            this.invalidatePreview();
            const revision = this.state.revision;
            const generator = this.activeGenerator;
            const options = NoiseCore.copyOptions(generator.options);
            const resolution = manual
                ? AppConfig.get('previewResolution')
                : AppConfig.get('realtimeResolution');
            const mosaic = this.state.mosaic;
            const offsetView = this.state.offsetView;
            const tileResolution = mosaic ? Math.max(1, Math.round(resolution / 3)) : resolution;
            const controller = new AbortController();
            this.state.previewController = controller;
            this.state.isGenerating = true;
            this.state.lastUpdate = performance.now();

            try {
                const result = await NoiseRenderer.render(
                    generator.info.id, options, tileResolution, tileResolution,
                    { signal: controller.signal }
                );
                if (revision !== this.state.revision) return;
                this.previewCanvas.width = resolution;
                this.previewCanvas.height = resolution;
                const context = this.previewCanvas.getContext('2d');
                const tileData = context.createImageData(tileResolution, tileResolution);
                tileData.data.set(result.data);

                if (mosaic) {
                    const tileCanvas = document.createElement('canvas');
                    tileCanvas.width = tileResolution;
                    tileCanvas.height = tileResolution;
                    tileCanvas.getContext('2d').putImageData(tileData, 0, 0);

                    // Componer a píxeles enteros evita las líneas semitransparentes
                    // que aparecen al dibujar cada trozo en posiciones fraccionarias.
                    const mosaicCanvas = document.createElement('canvas');
                    mosaicCanvas.width = tileResolution * 3;
                    mosaicCanvas.height = tileResolution * 3;
                    const mosaicContext = mosaicCanvas.getContext('2d');
                    for (let row = 0; row < 3; row++) {
                        for (let column = 0; column < 3; column++) {
                            mosaicContext.drawImage(
                                tileCanvas,
                                column * tileResolution,
                                row * tileResolution
                            );
                        }
                    }
                    context.imageSmoothingEnabled = true;
                    context.drawImage(mosaicCanvas, 0, 0, resolution, resolution);
                } else if (offsetView) {
                    const tileCanvas = document.createElement('canvas');
                    tileCanvas.width = tileResolution;
                    tileCanvas.height = tileResolution;
                    tileCanvas.getContext('2d').putImageData(tileData, 0, 0);
                    // Desplazar medio tile: la costura queda en el centro del canvas.
                    const half = Math.floor(resolution / 2);
                    for (let row = -1; row <= 0; row++) {
                        for (let column = -1; column <= 0; column++) {
                            context.drawImage(
                                tileCanvas,
                                half + column * resolution,
                                half + row * resolution
                            );
                        }
                    }
                } else {
                    context.putImageData(tileData, 0, 0);
                }
                this.updatePreviewTransform();
            } catch (error) {
                if (error.name !== 'AbortError' && revision === this.state.revision) {
                    console.error('Error generando previsualización:', error);
                    UIUtils.toast(`No se pudo generar la previsualización: ${error.message}`, 'error', 5000);
                }
            } finally {
                if (revision === this.state.revision) {
                    this.state.isGenerating = false;
                    this.state.previewController = null;
                }
            }
        },

        updatePreviewTransform() {
            if (!this.previewCanvas) return;
            const { zoom, panX, panY } = this.viewState;
            this.previewCanvas.style.transform =
                `translate(calc(-50% + ${panX}px), calc(-50% + ${panY}px)) scale(${zoom})`;
            const zoomInfo = document.getElementById('zoom-info');
            if (zoomInfo) zoomInfo.textContent = `Zoom: ${Math.round(zoom * 100)}%`;
        },

        resetView() {
            Object.assign(this.viewState, { zoom: 1, panX: 0, panY: 0 });
            this.updatePreviewTransform();
        },

        toggleRealtime() {
            this.state.realtimeEnabled = !this.state.realtimeEnabled;
            if (!this.state.realtimeEnabled) {
                clearTimeout(this.state.timer);
                this.state.timer = null;
                this.invalidatePreview();
            } else if (this.state.updatePending) {
                this.requestUpdate();
            }
            this.syncRealtimeButton();
            return this.state.realtimeEnabled;
        },

        syncRealtimeButton() {
            const button = document.getElementById('realtime-toggle');
            if (!button) return;
            button.classList.toggle('active', this.state.realtimeEnabled);
            button.setAttribute('aria-pressed', String(this.state.realtimeEnabled));
        },

        toggleMosaic() {
            this.state.mosaic = !this.state.mosaic;
            if (this.state.mosaic) this.state.offsetView = false;
            this.syncMosaicButton();
            this.syncOffsetButton();
            this.generatePreview();
            return this.state.mosaic;
        },

        syncMosaicButton() {
            const button = document.getElementById('mosaic-toggle');
            if (!button) return;
            button.classList.toggle('active', this.state.mosaic);
            button.setAttribute('aria-pressed', String(this.state.mosaic));
        },

        toggleOffset() {
            this.state.offsetView = !this.state.offsetView;
            if (this.state.offsetView) this.state.mosaic = false;
            this.syncOffsetButton();
            this.syncMosaicButton();
            this.generatePreview();
            return this.state.offsetView;
        },

        syncOffsetButton() {
            const button = document.getElementById('offset-toggle');
            if (!button) return;
            button.classList.toggle('active', this.state.offsetView);
            button.setAttribute('aria-pressed', String(this.state.offsetView));
        },

        getCurrentConfig() {
            return this.activeGenerator?.getConfig() || null;
        },

        setConfig(config) {
            if (!config || typeof config.type !== 'string') return false;
            const generator = this.generators.get(config.type);
            if (!generator) return false;
            generator.setConfig(config);
            this.setActiveGenerator(config.type, { silent: true });
            this.requestUpdate();
            return true;
        }
    };

    root.NoiseAPI = NoiseAPI;
})(globalThis);
