/* Adaptador Voronoi/Worley con distancias toroidales y color RGB por celda. */
(function (root) {
    'use strict';

    const VoronoiNoise = {
        info: {
            id: 'voronoi',
            name: 'Voronoi Noise',
            description: 'Patrones de células con múltiples métricas de distancia',
            icon: 'fa-th',
            category: 'cellular'
        },
        options: {},

        getParameterGroups() {
            const globalGroup = GeneratorOptions.globalGroup([], o => o.coloring !== 'cell');
            const thresholdParameter = globalGroup.parameters.find(parameter => parameter.key === 'threshold');
            if (thresholdParameter) thresholdParameter.default = 0.64;
            return [
                {
                    title: 'Parámetros Voronoi', icon: 'fa-th',
                    parameters: [
                        { key: 'density', type: 'slider', label: 'Densidad de celdas', min: 2, max: 150, step: 1, default: 50, integer: true, icon: 'fa-border-all' },
                        { key: 'metric', type: 'select', label: 'Métrica de distancia', default: 'euclidean', values: ['euclidean', 'manhattan', 'chebyshev', 'minkowski'], choices: [{ value: 'euclidean', label: 'Euclidiana (circular)' }, { value: 'manhattan', label: 'Manhattan (diamante)' }, { value: 'chebyshev', label: 'Chebyshev (cuadrado)' }, { value: 'minkowski', label: 'Minkowski (ajustable)' }], structural: true, icon: 'fa-ruler' },
                        { key: 'minkowskiP', type: 'slider', label: 'Exponente Minkowski (P)', min: 1, max: 10, step: 0.5, default: 3, icon: 'fa-superscript', visible: o => o.metric === 'minkowski' },
                        { key: 'coloring', type: 'select', label: 'Modo de coloreado', default: 'f2-f1', values: ['distance', 'cell', 'edges', 'f2-f1'], choices: [{ value: 'distance', label: 'Distancia (gradiente)' }, { value: 'cell', label: 'Colores por celda' }, { value: 'edges', label: 'Bordes (líneas)' }, { value: 'f2-f1', label: 'F2-F1 (grietas)' }], structural: true, icon: 'fa-paint-brush' },
                        { key: 'edgeWidth', type: 'slider', label: 'Ancho de bordes', min: 0.001, max: 0.2, step: 0.001, default: 0.05, icon: 'fa-arrows-alt-h', visible: o => o.coloring === 'edges' },
                        { key: 'jitter', type: 'slider', label: 'Jitter (dispersión)', min: 0, max: 2, step: 0.1, default: 1.8, icon: 'fa-random' },
                        { key: 'seed', type: 'seed', label: 'Semilla', min: 0, max: 99999, step: 1, default: 12345, integer: true, icon: 'fa-seedling' }
                    ]
                },
                globalGroup,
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
            return GeneratorOptions.renderToCanvas(canvas, width, height, 'voronoi', options);
        },

        generateThumbnail(canvas) {
            return this.generate(canvas, 160, 160, {
                density: Math.min(20, this.options.density),
                coloring: 'f2-f1',
                jitter: 1.8,
                metric: 'euclidean',
                thresholdEnabled: true,
                threshold: 0.64
            });
        },

        getOptionsHTML() {
            return UIUtils.buildOptionsPanel(this);
        },

        getConfig() {
            return { type: 'voronoi', options: NoiseCore.copyOptions(this.options) };
        },

        setConfig(config) {
            this.options = NoiseCore.validateGroups(this.getParameterGroups(), config.options);
        }
    };

    VoronoiNoise.init();
    NoiseAPI.register(VoronoiNoise);
    root.VoronoiNoise = VoronoiNoise;
})(globalThis);
