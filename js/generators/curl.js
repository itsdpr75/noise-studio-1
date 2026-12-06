/* Curl Noise: campo rotacional derivado de un potencial fractal. */
(function (root) {
    'use strict';

    const CurlNoise = GeneratorOptions.createAdapter({
        info: {
            id: 'curl',
            name: 'Curl Noise',
            description: 'Campo de remolinos derivado de un potencial fractal',
            icon: 'fa-hurricane',
            category: 'flow'
        },
        type: 'curl',
        groups: () => [
            {
                title: 'Parámetros Curl', icon: 'fa-hurricane',
                parameters: [
                    { key: 'curlMode', type: 'select', label: 'Salida', default: 'angle', values: ['angle', 'magnitude', 'both'], choices: [{ value: 'angle', label: 'Ángulo del flujo' }, { value: 'magnitude', label: 'Magnitud' }, { value: 'both', label: 'Ángulo + magnitud' }], icon: 'fa-compass' },
                    ...GeneratorOptions.fractalParameters()
                ]
            },
            GeneratorOptions.seedGroup(),
            GeneratorOptions.globalGroup(),
            GeneratorOptions.colorGroup()
        ]
    });

    CurlNoise.init();
    NoiseAPI.register(CurlNoise);
    root.CurlNoise = CurlNoise;
})(globalThis);
