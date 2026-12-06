/* Gabor Noise: convolución dispersa de sinusoides con envolvente gaussiana. */
(function (root) {
    'use strict';

    const GaborNoise = GeneratorOptions.createAdapter({
        info: {
            id: 'gabor',
            name: 'Gabor Noise',
            description: 'Textura anisotrópica tipo cepillado o pelo',
            icon: 'fa-feather-alt',
            category: 'texture'
        },
        type: 'gabor',
        groups: () => [
            {
                title: 'Parámetros Gabor', icon: 'fa-feather-alt',
                parameters: [
                    { key: 'gaborCells', type: 'slider', label: 'Densidad de impulsos', min: 2, max: 64, step: 1, default: 16, integer: true, icon: 'fa-border-all' },
                    { key: 'gaborFrequency', type: 'slider', label: 'Frecuencia', min: 1, max: 16, step: 0.5, default: 5, icon: 'fa-tachometer-alt' },
                    { key: 'gaborBandwidth', type: 'slider', label: 'Ancho de banda', min: 0.3, max: 4, step: 0.1, default: 1.5, icon: 'fa-arrows-alt-h' },
                    { key: 'gaborOrientationSpread', type: 'slider', label: 'Dispersión de orientación', min: 0, max: 1, step: 0.05, default: 1, icon: 'fa-compass' },
                    { key: 'jitter', type: 'slider', label: 'Jitter', min: 0, max: 2, step: 0.1, default: 1, icon: 'fa-random' }
                ]
            },
            GeneratorOptions.seedGroup(),
            GeneratorOptions.globalGroup(),
            GeneratorOptions.colorGroup()
        ]
    });

    GaborNoise.init();
    NoiseAPI.register(GaborNoise);
    root.GaborNoise = GaborNoise;
})(globalThis);
