/* Adaptador del generador Perlin: metadatos, opciones y conexión con el motor puro. */
(function (root) {
    'use strict';

    const PerlinNoise = {
        info: {
            id: 'perlin',
            name: 'Perlin Noise',
            description: 'Ruido Perlin clásico, suave y continuo',
            icon: 'fa-wave-square',
            category: 'gradient'
        },
        options: {},

        getParameterGroups() {
            return [
                {
                    title: 'Parámetros Perlin', icon: 'fa-wave-square',
                    parameters: [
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
                GeneratorOptions.globalGroup(),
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
            return GeneratorOptions.renderToCanvas(canvas, width, height, 'perlin', options);
        },

        generateThumbnail(canvas) {
            return this.generate(canvas, 160, 160, { octaves: 2, domainWarping: false });
        },

        getOptionsHTML() {
            return UIUtils.buildOptionsPanel(this);
        },

        getConfig() {
            return { type: 'perlin', options: NoiseCore.copyOptions(this.options) };
        },

        setConfig(config) {
            this.options = NoiseCore.validateGroups(this.getParameterGroups(), config.options);
        }
    };

    PerlinNoise.init();
    NoiseAPI.register(PerlinNoise);
    root.PerlinNoise = PerlinNoise;
})(globalThis);
