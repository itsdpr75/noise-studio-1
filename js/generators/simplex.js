/* Adaptador del generador Simplex 2D/3D y Simplex 4D para texturas tileables. */
(function (root) {
    'use strict';

    const SimplexNoise = {
        info: {
            id: 'simplex',
            name: 'Simplex Noise',
            description: 'Ruido Simplex, más rápido y con menos artefactos direccionales',
            icon: 'fa-shapes',
            category: 'gradient'
        },
        options: {},

        getParameterGroups() {
            const offsetZ = {
                key: 'offsetZ', type: 'slider', label: 'Posición Z', min: -1000, max: 1000,
                step: 1, default: 0, icon: 'fa-cube', visible: o => o.dimension === '3D'
            };
            return [
                {
                    title: 'Parámetros Simplex', icon: 'fa-shapes',
                    parameters: [
                        { key: 'dimension', type: 'select', label: 'Dimensión (2D/3D sin tile)', default: '2D', values: ['2D', '3D'], choices: [{ value: '2D', label: '2D (más rápido)' }, { value: '3D', label: '3D (corte adicional)' }], structural: true, icon: 'fa-cube' },
                        { key: 'octaves', type: 'slider', label: 'Octavas', min: 1, max: 10, step: 1, default: 4, integer: true, icon: 'fa-layer-group' },
                        { key: 'persistence', type: 'slider', label: 'Persistencia', min: 0, max: 1, step: 0.05, default: 0.5, icon: 'fa-signal' },
                        { key: 'lacunarity', type: 'slider', label: 'Lacunaridad', min: 1, max: 4, step: 0.1, default: 2, icon: 'fa-compress-arrows-alt' },
                        { key: 'frequency', type: 'slider', label: 'Frecuencia', min: 0.1, max: 5, step: 0.1, default: 1, icon: 'fa-tachometer-alt' },
                        { key: 'amplitude', type: 'slider', label: 'Amplitud', min: 0.1, max: 3, step: 0.1, default: 1, icon: 'fa-arrows-alt-v' },
                        { key: 'fractalMode', type: 'select', label: 'Modo fractal', default: 'fbm', values: ['fbm', 'turbulence', 'billow', 'ridged'], choices: [{ value: 'fbm', label: 'fBm (suave)' }, { value: 'turbulence', label: 'Turbulencia (nubes)' }, { value: 'billow', label: 'Billow (ondas)' }, { value: 'ridged', label: 'Ridged (crestas)' }], icon: 'fa-braille' }
                    ]
                },
                GeneratorOptions.domainWarpingGroup(),
                GeneratorOptions.seedGroup(),
                GeneratorOptions.globalGroup([offsetZ]),
                GeneratorOptions.colorGroup()
            ];
        },

        init() {
            this.options = NoiseCore.schemaDefaults(this.getParameterGroups());
        },

        generate(canvas, width, height, customOptions = null) {
            const options = customOptions
                ? NoiseCore.validateGroups(this.getParameterGroups(), { ...this.options, ...customOptions })
                : this.options;
            return GeneratorOptions.renderToCanvas(canvas, width, height, 'simplex', options);
        },

        generateThumbnail(canvas) {
            return this.generate(canvas, 160, 160, { octaves: 2, domainWarping: false });
        },

        getOptionsHTML() {
            return UIUtils.buildOptionsPanel(this);
        },

        getConfig() {
            return { type: 'simplex', options: NoiseCore.copyOptions(this.options) };
        },

        setConfig(config) {
            this.options = NoiseCore.validateGroups(this.getParameterGroups(), config.options);
        }
    };

    SimplexNoise.init();
    NoiseAPI.register(SimplexNoise);
    root.SimplexNoise = SimplexNoise;
})(globalThis);
