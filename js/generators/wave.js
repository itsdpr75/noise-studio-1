/* Ondas e interferencia: suma de senos con distorsión de ruido. */
(function (root) {
    'use strict';

    const WaveNoise = GeneratorOptions.createAdapter({
        info: {
            id: 'wave',
            name: 'Ondas / Interferencia',
            description: 'Suma de ondas sinusoidales con distorsión de ruido',
            icon: 'fa-water',
            category: 'pattern'
        },
        type: 'wave',
        groups: () => [
            {
                title: 'Parámetros de Onda', icon: 'fa-water',
                parameters: [
                    { key: 'waveCount', type: 'slider', label: 'Número de ondas', min: 1, max: 8, step: 1, default: 3, integer: true, icon: 'fa-layer-group' },
                    { key: 'waveFrequency', type: 'slider', label: 'Frecuencia de onda', min: 1, max: 12, step: 1, default: 4, integer: true, icon: 'fa-tachometer-alt' },
                    { key: 'waveAngle', type: 'slider', label: 'Ángulo base', min: 0, max: 180, step: 1, default: 30, icon: 'fa-angle-right' },
                    { key: 'waveSharpness', type: 'slider', label: 'Nitidez', min: 0.2, max: 4, step: 0.1, default: 1, icon: 'fa-adjust' },
                    { key: 'waveDistortion', type: 'slider', label: 'Distorsión', min: 0, max: 1, step: 0.01, default: 0.3, icon: 'fa-wind' },
                    ...GeneratorOptions.fractalParameters()
                ]
            },
            GeneratorOptions.seedGroup(),
            GeneratorOptions.globalGroup(),
            GeneratorOptions.colorGroup()
        ]
    });

    WaveNoise.init();
    NoiseAPI.register(WaveNoise);
    root.WaveNoise = WaveNoise;
})(globalThis);
