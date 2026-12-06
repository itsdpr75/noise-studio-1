/* Value Noise: retícula interpolada, con aspecto más geométrico que Perlin. */
(function (root) {
    'use strict';

    const ValueNoise = GeneratorOptions.createAdapter({
        info: {
            id: 'value',
            name: 'Value Noise',
            description: 'Ruido de valor interpolado en retícula, con carácter más geométrico',
            icon: 'fa-border-all',
            category: 'gradient'
        },
        type: 'value',
        groups: () => [
            { title: 'Parámetros Value', icon: 'fa-border-all', parameters: GeneratorOptions.fractalParameters() },
            GeneratorOptions.domainWarpingGroup(),
            GeneratorOptions.seedGroup(),
            GeneratorOptions.globalGroup(),
            GeneratorOptions.colorGroup()
        ]
    });

    ValueNoise.init();
    NoiseAPI.register(ValueNoise);
    root.ValueNoise = ValueNoise;
})(globalThis);
