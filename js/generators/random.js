/* Adaptador de ruido aleatorio con distribuciones y suavizado separable. */
(function (root) {
    'use strict';

    const RandomNoise = {
        info: {
            id: 'random',
            name: 'Random Noise',
            description: 'Ruido aleatorio puro con opciones de suavizado',
            icon: 'fa-dice',
            category: 'basic'
        },
        options: {},

        getParameterGroups() {
            return [
                {
                    title: 'Parámetros Random', icon: 'fa-dice',
                    parameters: [
                        { key: 'distribution', type: 'select', label: 'Distribución', default: 'uniform', values: ['uniform', 'gaussian', 'perlin-like'], choices: [{ value: 'uniform', label: 'Uniforme (aleatorio puro)' }, { value: 'gaussian', label: 'Gaussiana (campana)' }, { value: 'perlin-like', label: 'Value noise (suave)' }], icon: 'fa-chart-bar' },
                        { key: 'smoothness', type: 'slider', label: 'Suavizado', min: 0, max: 10, step: 1, default: 0, integer: true, icon: 'fa-water' }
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
            return GeneratorOptions.renderToCanvas(canvas, width, height, 'random', options);
        },

        generateThumbnail(canvas) {
            return this.generate(canvas, 160, 160, { smoothness: 0, domainWarping: false });
        },

        getOptionsHTML() {
            return UIUtils.buildOptionsPanel(this);
        },

        getConfig() {
            return { type: 'random', options: NoiseCore.copyOptions(this.options) };
        },

        setConfig(config) {
            this.options = NoiseCore.validateGroups(this.getParameterGroups(), config.options);
        }
    };

    RandomNoise.init();
    NoiseAPI.register(RandomNoise);
    root.RandomNoise = RandomNoise;
})(globalThis);
