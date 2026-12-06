/* Mármol y madera: senos deformados por turbulencia de ruido. */
(function (root) {
    'use strict';

    const MarbleNoise = GeneratorOptions.createAdapter({
        info: {
            id: 'marble',
            name: 'Mármol / Madera',
            description: 'Vetas orgánicas de mármol o anillos de madera',
            icon: 'fa-gem',
            category: 'pattern'
        },
        type: 'marble',
        groups: () => [
            {
                title: 'Parámetros Mármol', icon: 'fa-gem',
                parameters: [
                    { key: 'marblePattern', type: 'select', label: 'Patrón', default: 'marble', values: ['marble', 'wood'], choices: [{ value: 'marble', label: 'Mármol (vetas)' }, { value: 'wood', label: 'Madera (anillos)' }], icon: 'fa-shapes' },
                    { key: 'veins', type: 'slider', label: 'Número de vetas', min: 1, max: 20, step: 1, default: 5, integer: true, icon: 'fa-bars' },
                    { key: 'marbleTurbulence', type: 'slider', label: 'Turbulencia', min: 0, max: 5, step: 0.1, default: 2, icon: 'fa-wind' },
                    { key: 'marbleSharpness', type: 'slider', label: 'Nitidez', min: 0.2, max: 4, step: 0.1, default: 1, icon: 'fa-adjust' },
                    ...GeneratorOptions.fractalParameters()
                ]
            },
            GeneratorOptions.seedGroup(),
            GeneratorOptions.globalGroup(),
            GeneratorOptions.colorGroup()
        ]
    });

    MarbleNoise.init();
    NoiseAPI.register(MarbleNoise);
    root.MarbleNoise = MarbleNoise;
})(globalThis);
