/* Coordinación de la interfaz, exportación y arranque de Noise Studio. */
(function (root) {
    'use strict';

    const MAX_SIDE = 22000;
    const MAX_PIXELS = 22000 * 22000;
    const WARNING_PIXELS = 16777216;
    const CRITICAL_PIXELS = 67108864;

    function canvasToBlob(canvas, type, quality) {
        return new Promise((resolve, reject) => {
            canvas.toBlob(blob => {
                if (!blob) reject(new Error('El navegador no pudo codificar la imagen'));
                else if (blob.type !== type) reject(new Error(`El formato ${type} no está soportado`));
                else resolve(blob);
            }, type, quality);
        });
    }

    function encodeBMP(data, width, height) {
        const rowSize = Math.floor((24 * width + 31) / 32) * 4;
        const imageSize = rowSize * height;
        const buffer = new ArrayBuffer(54 + imageSize);
        const view = new DataView(buffer);
        view.setUint8(0, 0x42);
        view.setUint8(1, 0x4D);
        view.setUint32(2, 54 + imageSize, true);
        view.setUint32(10, 54, true);
        view.setUint32(14, 40, true);
        view.setInt32(18, width, true);
        view.setInt32(22, height, true);
        view.setUint16(26, 1, true);
        view.setUint16(28, 24, true);
        view.setUint32(34, imageSize, true);
        view.setInt32(38, 2835, true);
        view.setInt32(42, 2835, true);
        for (let y = 0; y < height; y++) {
            const sourceY = height - 1 - y;
            let target = 54 + y * rowSize;
            for (let x = 0; x < width; x++) {
                const source = (sourceY * width + x) * 4;
                view.setUint8(target++, data[source + 2]);
                view.setUint8(target++, data[source + 1]);
                view.setUint8(target++, data[source]);
            }
        }
        return new Blob([buffer], { type: 'image/bmp' });
    }

    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    const App = {
        exporting: false,
        exportWorker: null,
        exportAbort: null,

        init() {
            NoiseAPI.init();
            this.setupPreviewInteractions();
            this.setupExportPanel();
            this.setupSettingsModal();
            this.setupSearch();
            this.generateThumbnails();
        },

        setupPreviewInteractions() {
            const container = document.getElementById('preview-container');
            if (!container) return;
            container.addEventListener('wheel', event => {
                event.preventDefault();
                const factor = event.deltaY > 0 ? 0.9 : 1.1;
                NoiseAPI.viewState.zoom = Math.max(0.1, Math.min(10, NoiseAPI.viewState.zoom * factor));
                NoiseAPI.updatePreviewTransform();
            }, { passive: false });
            container.addEventListener('pointerdown', event => {
                if (event.button !== 0) return;
                container.setPointerCapture(event.pointerId);
                Object.assign(NoiseAPI.viewState, {
                    isDragging: true,
                    lastMouseX: event.clientX,
                    lastMouseY: event.clientY
                });
                container.style.cursor = 'grabbing';
            });
            container.addEventListener('pointermove', event => {
                if (!NoiseAPI.viewState.isDragging) return;
                NoiseAPI.viewState.panX += event.clientX - NoiseAPI.viewState.lastMouseX;
                NoiseAPI.viewState.panY += event.clientY - NoiseAPI.viewState.lastMouseY;
                NoiseAPI.viewState.lastMouseX = event.clientX;
                NoiseAPI.viewState.lastMouseY = event.clientY;
                NoiseAPI.updatePreviewTransform();
            });
            const stopDragging = () => {
                NoiseAPI.viewState.isDragging = false;
                container.style.cursor = 'grab';
            };
            container.addEventListener('pointerup', stopDragging);
            container.addEventListener('pointercancel', stopDragging);
            document.getElementById('reset-view')?.addEventListener('click', () => NoiseAPI.resetView());
            document.getElementById('realtime-toggle')?.addEventListener('click', () => NoiseAPI.toggleRealtime());
            document.getElementById('mosaic-toggle')?.addEventListener('click', () => NoiseAPI.toggleMosaic());
            document.getElementById('refresh-preview')?.addEventListener('click', () => NoiseAPI.generatePreview(true));
        },

        setupExportPanel() {
            document.querySelectorAll('.preset-btn').forEach(button => {
                button.addEventListener('click', () => {
                    document.querySelectorAll('.preset-btn').forEach(item => item.classList.remove('active'));
                    button.classList.add('active');
                    document.getElementById('custom-width').value = button.dataset.res;
                    document.getElementById('custom-height').value = button.dataset.res;
                    this.updateResolutionWarning();
                });
            });
            document.querySelectorAll('.format-btn').forEach(button => {
                button.addEventListener('click', () => {
                    document.querySelectorAll('.format-btn').forEach(item => item.classList.remove('active'));
                    button.classList.add('active');
                });
            });
            for (const id of ['custom-width', 'custom-height']) {
                document.getElementById(id)?.addEventListener('input', () => {
                    document.querySelectorAll('.preset-btn').forEach(item => item.classList.remove('active'));
                    this.updateResolutionWarning();
                });
            }
            this.updateResolutionWarning();
            const channelIds = ['channel-r', 'channel-g', 'channel-b'];
            for (const id of channelIds) {
                document.getElementById(id)?.addEventListener('change', event => {
                    if (!channelIds.some(channel => document.getElementById(channel).checked)) {
                        event.target.checked = true;
                        UIUtils.toast('Al menos un canal debe estar seleccionado', 'warning');
                    }
                });
            }
            document.getElementById('export-btn')?.addEventListener('click', () => this.exportImage());
            document.getElementById('cancel-export')?.addEventListener('click', () => this.cancelExport());
            document.getElementById('export-config-btn')?.addEventListener('click', () => this.exportConfig());
            document.getElementById('import-config-btn')?.addEventListener('click', () => {
                document.getElementById('config-file-input')?.click();
            });
            document.getElementById('config-file-input')?.addEventListener('change', event => {
                const file = event.target.files[0];
                event.target.value = '';
                this.importConfig(file);
            });
        },

        getExportSettings() {
            const width = Number(document.getElementById('custom-width').value);
            const height = Number(document.getElementById('custom-height').value);
            if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
                throw new Error('La resolución debe usar números enteros positivos');
            }
            if (width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) {
                throw new Error(`Máximo: ${MAX_SIDE}px por lado y ${UIUtils.formatNumber(MAX_PIXELS)} píxeles en total`);
            }
            const format = document.querySelector('.format-btn.active')?.dataset.format || 'png';
            const channels = {
                r: document.getElementById('channel-r').checked,
                g: document.getElementById('channel-g').checked,
                b: document.getElementById('channel-b').checked
            };
            if (!channels.r && !channels.g && !channels.b) throw new Error('Selecciona al menos un canal');
            return { width, height, format, channels };
        },

        applyExportSettings(settings) {
            if (!settings) return;
            document.getElementById('custom-width').value = settings.width;
            document.getElementById('custom-height').value = settings.height;
            document.getElementById('channel-r').checked = settings.channels.r;
            document.getElementById('channel-g').checked = settings.channels.g;
            document.getElementById('channel-b').checked = settings.channels.b;
            document.querySelectorAll('.format-btn').forEach(button => {
                button.classList.toggle('active', button.dataset.format === settings.format);
            });
            document.querySelectorAll('.preset-btn').forEach(button => {
                button.classList.toggle('active', Number(button.dataset.res) === settings.width && settings.width === settings.height);
            });
            this.updateResolutionWarning();
        },

        updateResolutionWarning() {
            const warning = document.getElementById('resolution-warning');
            if (!warning) return;
            const width = Number(document.getElementById('custom-width').value);
            const height = Number(document.getElementById('custom-height').value);
            if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
                warning.hidden = true;
                return;
            }
            const pixels = width * height;
            if (pixels <= WARNING_PIXELS) {
                warning.hidden = true;
                warning.classList.remove('is-blocked');
                return;
            }
            const rgba = pixels * 4;
            const critical = pixels > CRITICAL_PIXELS;
            warning.hidden = false;
            warning.classList.toggle('is-critical', critical);
            if (critical) {
                warning.textContent = `⚠ ${width}×${height}: ~${UIUtils.formatBytes(rgba)} de datos RGBA y hasta ~${UIUtils.formatBytes(rgba * 2)} durante la exportación. Puede agotar la memoria del navegador y fallar; PNG/JPG además puede superar el tamaño máximo de canvas. Usa tu propio criterio.`;
            } else {
                warning.textContent = `⚠ ${width}×${height}: ~${UIUtils.formatBytes(rgba)} de datos RGBA y hasta ~${UIUtils.formatBytes(rgba * 2)} durante la exportación. Puede tardar mucho o fallar si el equipo no tiene memoria suficiente.`;
            }
        },

        async exportImage() {
            if (this.exporting || !NoiseAPI.activeGenerator) return;
            let settings;
            try {
                settings = this.getExportSettings();
            } catch (error) {
                UIUtils.toast(error.message, 'error');
                return;
            }
            const generatorId = NoiseAPI.activeGenerator.info.id;
            const options = NoiseCore.copyOptions(NoiseAPI.activeGenerator.options);
            const progressContainer = document.getElementById('export-progress');
            const progressFill = document.getElementById('progress-fill');
            const progressText = document.getElementById('progress-text');
            const exportButton = document.getElementById('export-btn');
            this.exporting = true;
            exportButton.disabled = true;
            progressContainer.style.display = 'flex';
            progressFill.style.width = '0%';
            progressText.textContent = '0%';

            const onProgress = progress => {
                const percent = Math.min(100, Math.floor(progress * 100));
                progressFill.style.width = `${percent}%`;
                progressText.textContent = `${percent}%`;
            };

            try {
                const blob = await this.renderExport(generatorId, options, settings, onProgress);
                onProgress(1);
                downloadBlob(blob, `noise_${generatorId}_${settings.width}x${settings.height}.${settings.format}`);
                UIUtils.toast('Descarga iniciada', 'success');
            } catch (error) {
                if (error.name === 'AbortError') {
                    UIUtils.toast('Exportación cancelada', 'info');
                } else {
                    console.error('Error exportando:', error);
                    UIUtils.toast(`No se pudo exportar: ${error.message}`, 'error', 5000);
                }
            } finally {
                this.exporting = false;
                this.exportAbort = null;
                exportButton.disabled = false;
                progressContainer.style.display = 'none';
            }
        },

        /* La generación y la codificación se hacen en un Worker para no bloquear la UI. */
        renderExport(generatorId, options, settings, onProgress) {
            return new Promise((resolve, reject) => {
                let worker;
                try {
                    worker = new Worker('js/export-worker.js');
                } catch (error) {
                    worker = null;
                }
                if (!worker) {
                    this.renderExportFallback(generatorId, options, settings, onProgress).then(resolve, reject);
                    return;
                }
                const finish = () => {
                    worker.terminate();
                    this.exportWorker = null;
                    this.exportAbort = null;
                };
                this.exportWorker = worker;
                this.exportAbort = () => {
                    finish();
                    reject(new DOMException('Exportación cancelada', 'AbortError'));
                };
                worker.onmessage = async event => {
                    const message = event.data;
                    if (message.kind === 'progress') {
                        onProgress(message.progress);
                    } else if (message.kind === 'done') {
                        const blob = message.blob || new Blob([message.buffer], { type: message.mime });
                        finish();
                        resolve(blob);
                    } else if (message.kind === 'raw') {
                        try {
                            const blob = await this.encodeExport(
                                new Uint8ClampedArray(message.buffer), settings, message.mime
                            );
                            finish();
                            resolve(blob);
                        } catch (error) {
                            finish();
                            reject(error);
                        }
                    } else if (message.kind === 'error') {
                        finish();
                        reject(new Error(message.message));
                    }
                };
                worker.onerror = event => {
                    finish();
                    reject(new Error(event.message || 'Error en el Worker de exportación'));
                };
                worker.postMessage({
                    type: generatorId,
                    options,
                    width: settings.width,
                    height: settings.height,
                    channels: settings.channels,
                    format: settings.format
                });
            });
        },

        async renderExportFallback(generatorId, options, settings, onProgress) {
            const result = await NoiseRenderer.render(
                generatorId, options, settings.width, settings.height, { onProgress }
            );
            const pixels = result.data;
            for (let i = 0; i < pixels.length; i += 4) {
                if (!settings.channels.r) pixels[i] = 0;
                if (!settings.channels.g) pixels[i + 1] = 0;
                if (!settings.channels.b) pixels[i + 2] = 0;
            }
            return this.encodeExport(
                pixels, settings, settings.format === 'jpg' ? 'image/jpeg' : 'image/png'
            );
        },

        async encodeExport(pixels, settings, mimeType) {
            if (settings.format === 'bmp') {
                return encodeBMP(pixels, settings.width, settings.height);
            }
            const canvas = document.createElement('canvas');
            canvas.width = settings.width;
            canvas.height = settings.height;
            const context = canvas.getContext('2d');
            const imageData = context.createImageData(settings.width, settings.height);
            imageData.data.set(pixels);
            context.putImageData(imageData, 0, 0);
            return canvasToBlob(canvas, mimeType, 0.95);
        },

        cancelExport() {
            this.exportAbort?.();
        },

        exportConfig() {
            try {
                const config = AppConfig.export(this.getExportSettings());
                const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
                downloadBlob(blob, `noise_config_${new Date().toISOString().slice(0, 10)}.json`);
                UIUtils.toast('Configuración exportada', 'success');
            } catch (error) {
                UIUtils.toast(error.message, 'error');
            }
        },

        importConfig(file) {
            if (!file) return;
            const reader = new FileReader();
            reader.onerror = () => UIUtils.toast('No se pudo leer el archivo', 'error');
            reader.onload = () => {
                try {
                    const parsed = JSON.parse(reader.result);
                    const imported = AppConfig.import(parsed);
                    if (imported.generator && !NoiseAPI.setConfig(imported.generator)) {
                        throw new Error('No se pudo aplicar el generador importado');
                    }
                    this.applyExportSettings(imported.export);
                    NoiseAPI.requestUpdate();
                    UIUtils.toast('Configuración importada', 'success');
                } catch (error) {
                    console.error('Error importando configuración:', error);
                    UIUtils.toast(`Error al importar: ${error.message}`, 'error', 5000);
                }
            };
            reader.readAsText(file);
        },

        setupSettingsModal() {
            const modal = document.getElementById('settings-modal');
            const openButton = document.getElementById('settings-btn');
            const close = () => {
                modal.classList.remove('active');
                openButton.focus();
            };
            openButton?.addEventListener('click', () => {
                this.loadSettingsToForm();
                modal.classList.add('active');
                modal.setAttribute('role', 'dialog');
                modal.setAttribute('aria-modal', 'true');
                document.getElementById('close-settings').focus();
            });
            document.getElementById('close-settings')?.addEventListener('click', close);
            modal?.addEventListener('click', event => {
                if (event.target === modal) close();
            });
            document.addEventListener('keydown', event => {
                if (event.key === 'Escape' && modal.classList.contains('active')) close();
            });
            document.getElementById('save-settings')?.addEventListener('click', () => {
                try {
                    AppConfig.setMultiple({
                        previewResolution: Number(document.getElementById('preview-resolution').value),
                        realtimeResolution: Number(document.getElementById('realtime-resolution').value),
                        updateInterval: Number(document.getElementById('update-interval').value),
                        accentColor: document.getElementById('accent-color').value
                    });
                    AppConfig.apply();
                    close();
                    NoiseAPI.generatePreview(!NoiseAPI.state.realtimeEnabled);
                    UIUtils.toast('Configuración guardada', 'success');
                } catch (error) {
                    UIUtils.toast(error.message, 'error');
                }
            });
            document.getElementById('reset-settings')?.addEventListener('click', () => {
                UIUtils.confirm({
                    title: 'Restablecer configuración',
                    message: '¿Quieres restablecer todos los ajustes a sus valores por defecto?',
                    onConfirm: () => {
                        AppConfig.reset();
                        this.loadSettingsToForm();
                        NoiseAPI.generatePreview(!NoiseAPI.state.realtimeEnabled);
                        UIUtils.toast('Configuración restablecida', 'success');
                    }
                });
            });
            document.getElementById('update-interval')?.addEventListener('input', event => {
                document.getElementById('update-interval-value').textContent = `${event.target.value}ms`;
            });
            document.getElementById('accent-color')?.addEventListener('input', event => {
                document.getElementById('accent-color-value').textContent = event.target.value;
            });
        },

        loadSettingsToForm() {
            document.getElementById('preview-resolution').value = AppConfig.get('previewResolution');
            document.getElementById('realtime-resolution').value = AppConfig.get('realtimeResolution');
            document.getElementById('update-interval').value = AppConfig.get('updateInterval');
            document.getElementById('update-interval-value').textContent = `${AppConfig.get('updateInterval')}ms`;
            document.getElementById('accent-color').value = AppConfig.get('accentColor');
            document.getElementById('accent-color-value').textContent = AppConfig.get('accentColor');
        },

        setupSearch() {
            const input = document.getElementById('noise-search');
            input?.addEventListener('input', () => {
                const query = input.value.trim().toLowerCase();
                document.querySelectorAll('.noise-card').forEach(card => {
                    const generator = NoiseAPI.getGenerator(card.dataset.id);
                    const text = `${generator.info.name} ${generator.info.description}`.toLowerCase();
                    card.hidden = !text.includes(query);
                });
            });
        },

        createNoiseCard(generator) {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'noise-card';
            card.dataset.id = generator.info.id;
            card.setAttribute('aria-label', generator.info.name);
            card.setAttribute('aria-pressed', 'false');
            card.innerHTML = `
                <div class="noise-card-header">
                    <div class="noise-card-icon"><i class="fas ${generator.info.icon}"></i></div>
                    <span class="noise-card-name">${generator.info.name}</span>
                </div>
                <div class="noise-card-thumb"><canvas width="160" height="160"></canvas></div>`;
            card.addEventListener('click', () => NoiseAPI.setActiveGenerator(generator.info.id));
            return card;
        },

        async generateThumbnails() {
            const loadingScreen = document.getElementById('loading-screen');
            const loadingBar = document.getElementById('loading-bar');
            const loadingText = document.getElementById('loading-text');
            const noiseList = document.getElementById('noise-list');
            const generators = NoiseAPI.getAllGenerators();
            noiseList.replaceChildren();
            for (const generator of generators) noiseList.appendChild(this.createNoiseCard(generator));
            if (!NoiseAPI.activeGenerator && generators.length) {
                NoiseAPI.setActiveGenerator(generators[0].info.id, { silent: true });
            } else {
                NoiseAPI.updateSidebarSelection();
                NoiseAPI.updateOptionsPanel();
            }

            let completed = 0;
            for (const generator of generators) {
                await new Promise(resolve => setTimeout(resolve, 0));
                try {
                    const canvas = document.querySelector(`.noise-card[data-id="${generator.info.id}"] canvas`);
                    generator.generateThumbnail(canvas);
                } catch (error) {
                    console.error(`Error generando miniatura ${generator.info.id}:`, error);
                }
                completed++;
                const percent = Math.round(completed / generators.length * 100);
                loadingBar.style.width = `${percent}%`;
                loadingText.textContent = `${percent}%`;
            }
            loadingScreen.classList.add('is-hidden');
            setTimeout(() => loadingScreen.remove(), 500);
            NoiseAPI.generatePreview();
        }
    };

    document.addEventListener('DOMContentLoaded', () => App.init());
    window.addEventListener('error', event => {
        console.error('Error global:', event.error);
    });
    window.addEventListener('unhandledrejection', event => {
        if (event.reason?.name === 'AbortError') return;
        console.error('Promesa rechazada:', event.reason);
        UIUtils.toast('Error en una operación asíncrona', 'error');
    });

    root.NoiseApp = App;
})(globalThis);
