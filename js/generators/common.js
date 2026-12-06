/* Esquemas de opciones compartidos por los adaptadores de generadores. */
(function (root) {
    'use strict';

    function domainWarpingGroup() {
        return {
            title: 'Domain Warping',
            icon: 'fa-brain',
            parameters: [
                { key: 'domainWarping', type: 'checkbox', label: 'Activar Domain Warping', default: false, structural: true },
                { key: 'warpOctaves', type: 'slider', label: 'Octavas de warp', min: 1, max: 4, step: 1, default: 2, integer: true, icon: 'fa-layer-group', visible: o => o.domainWarping },
                { key: 'warpFrequency', type: 'slider', label: 'Frecuencia de warp', min: 0.5, max: 10, step: 0.5, default: 2, icon: 'fa-tachometer-alt', visible: o => o.domainWarping },
                { key: 'warpAmplitude', type: 'slider', label: 'Amplitud de warp', min: 0, max: 200, step: 5, default: 50, icon: 'fa-arrows-alt-v', visible: o => o.domainWarping }
            ]
        };
    }

    function seedGroup() {
        return {
            title: 'Semilla',
            icon: 'fa-seedling',
            parameters: [
                { key: 'seed', type: 'seed', label: 'Valor de semilla', min: 0, max: 99999, step: 1, default: 12345, integer: true, icon: 'fa-hashtag' }
            ]
        };
    }

    function globalGroup(extraParameters = [], visible = null) {
        return {
            title: 'Opciones Globales',
            icon: 'fa-globe',
            parameters: [
                { key: 'tileable', type: 'checkbox', label: 'Tileable (sin costuras)', default: false, structural: true },
                { key: 'scale', type: 'slider', label: 'Escala de textura', min: 0.1, max: 10, step: 0.1, default: 1, icon: 'fa-expand' },
                { key: 'offsetX', type: 'slider', label: 'Posición X', min: -1000, max: 1000, step: 1, default: 0, icon: 'fa-arrows-alt-h' },
                { key: 'offsetY', type: 'slider', label: 'Posición Y', min: -1000, max: 1000, step: 1, default: 0, icon: 'fa-arrows-alt-v' },
                ...extraParameters,
                { key: 'thresholdEnabled', type: 'checkbox', label: 'Aplicar threshold', default: true, structural: true, visible },
                { key: 'threshold', type: 'slider', label: 'Threshold', min: 0, max: 1, step: 0.01, default: 0.5, icon: 'fa-adjust', visible: o => o.thresholdEnabled && (!visible || visible(o)) },
                { key: 'thresholdSoftness', type: 'slider', label: 'Suavidad del threshold', min: 0, max: 0.5, step: 0.01, default: 0.1, icon: 'fa-water', visible: o => o.thresholdEnabled && (!visible || visible(o)) },
                { key: 'invert', type: 'checkbox', label: 'Invertir colores', default: false }
            ]
        };
    }

    function colorGroup() {
        return {
            title: 'Color',
            icon: 'fa-palette',
            tab: 'color',
            parameters: [
                { key: 'colorMode', type: 'select', label: 'Modo de color', default: 'mono', values: ['mono', 'ramp', 'channels'], choices: [{ value: 'mono', label: 'Monocromo (canales)' }, { value: 'ramp', label: 'Rampa de color' }, { value: 'channels', label: 'Rampa por canal (RGB)' }], structural: true, icon: 'fa-palette' },
                { key: 'ramp', type: 'ramp', label: 'Rampa de color', default: NoiseCore.DEFAULT_RAMP, visible: o => o.colorMode === 'ramp' },
                { key: 'redRamp', type: 'ramp', label: 'Rampa roja', default: NoiseCore.DEFAULT_RED_RAMP, visible: o => o.colorMode === 'channels' },
                { key: 'greenRamp', type: 'ramp', label: 'Rampa verde', default: NoiseCore.DEFAULT_GREEN_RAMP, visible: o => o.colorMode === 'channels' },
                { key: 'blueRamp', type: 'ramp', label: 'Rampa azul', default: NoiseCore.DEFAULT_BLUE_RAMP, visible: o => o.colorMode === 'channels' },
                { key: 'rampReverse', type: 'checkbox', label: 'Invertir rampa', default: false, visible: o => o.colorMode !== 'mono' },
                { key: 'gamma', type: 'slider', label: 'Gamma', min: 0.1, max: 5, step: 0.05, default: 1, icon: 'fa-adjust' },
                { key: 'contrast', type: 'slider', label: 'Contraste', min: -0.5, max: 1, step: 0.05, default: 0, icon: 'fa-circle-half-stroke' },
                { key: 'grayscale', type: 'checkbox', label: 'Escala de grises', default: false },
                { key: 'redChannel', type: 'checkbox', label: 'Canal Rojo', default: true },
                { key: 'greenChannel', type: 'checkbox', label: 'Canal Verde', default: true },
                { key: 'blueChannel', type: 'checkbox', label: 'Canal Azul', default: true }
            ]
        };
    }

    function fractalParameters() {
        return [
            { key: 'octaves', type: 'slider', label: 'Octavas', min: 1, max: 10, step: 1, default: 4, integer: true, icon: 'fa-layer-group' },
            { key: 'persistence', type: 'slider', label: 'Persistencia', min: 0, max: 1, step: 0.05, default: 0.5, icon: 'fa-signal' },
            { key: 'lacunarity', type: 'slider', label: 'Lacunaridad', min: 1, max: 4, step: 0.1, default: 2, icon: 'fa-compress-arrows-alt' },
            { key: 'frequency', type: 'slider', label: 'Frecuencia', min: 0.1, max: 5, step: 0.1, default: 1, icon: 'fa-tachometer-alt' },
            { key: 'amplitude', type: 'slider', label: 'Amplitud', min: 0.1, max: 3, step: 0.1, default: 1, icon: 'fa-arrows-alt-v' },
            { key: 'fractalMode', type: 'select', label: 'Modo fractal', default: 'fbm', values: ['fbm', 'turbulence', 'billow', 'ridged'], choices: [{ value: 'fbm', label: 'fBm (suave)' }, { value: 'turbulence', label: 'Turbulencia (nubes)' }, { value: 'billow', label: 'Billow (ondas)' }, { value: 'ridged', label: 'Ridged (crestas)' }], icon: 'fa-braille' }
        ];
    }

    function createAdapter({ info, type, groups, thumbnailOverrides = {} }) {
        return {
            info,
            options: {},
            getParameterGroups() {
                return groups();
            },
            init() {
                this.options = NoiseCore.schemaDefaults(this.getParameterGroups());
            },
            generate(canvas, width, height, customOptions = null) {
                const options = customOptions
                    ? NoiseCore.validateGroups(this.getParameterGroups(), { ...this.options, ...customOptions })
                    : this.options;
                return renderToCanvas(canvas, width, height, type, options);
            },
            generateThumbnail(canvas) {
                return this.generate(canvas, 160, 160, thumbnailOverrides);
            },
            getOptionsHTML() {
                return UIUtils.buildOptionsPanel(this);
            },
            getConfig() {
                return { type, options: NoiseCore.copyOptions(this.options) };
            },
            setConfig(config) {
                this.options = NoiseCore.validateGroups(this.getParameterGroups(), config.options);
            }
        };
    }

    function renderToCanvas(canvas, width, height, type, options) {
        const data = root.NoiseEngine.generate(type, width, height, options);
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        const imageData = context.createImageData(width, height);
        imageData.data.set(data);
        context.putImageData(imageData, 0, 0);
        return canvas;
    }

    root.GeneratorOptions = {
        domainWarpingGroup,
        seedGroup,
        globalGroup,
        colorGroup,
        fractalParameters,
        createAdapter,
        renderToCanvas
    };
})(globalThis);
