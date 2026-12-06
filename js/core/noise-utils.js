/* Utilidades compartidas del motor de ruido. Compatible con navegador y Worker. */
(function (root) {
    'use strict';

    const TAU = Math.PI * 2;

    function clamp(value, min = 0, max = 1) {
        return Math.max(min, Math.min(max, value));
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function fade(t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    }

    function smoothstep(edge0, edge1, value) {
        if (edge0 === edge1) return value < edge0 ? 0 : 1;
        const t = clamp((value - edge0) / (edge1 - edge0));
        return t * t * (3 - 2 * t);
    }

    function mod(value, divisor) {
        return ((value % divisor) + divisor) % divisor;
    }

    function fract(value) {
        return value - Math.floor(value);
    }

    /* PRNG entero: evita las correlaciones y la pérdida de precisión de sin(). */
    function mulberry32(seed) {
        let state = seed >>> 0;
        return function () {
            state = (state + 0x6D2B79F5) | 0;
            let value = state;
            value = Math.imul(value ^ (value >>> 15), value | 1);
            value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
            return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
        };
    }

    function hash2(x, y, seed = 0) {
        let value = Math.imul(x | 0, 0x1F123BB5) ^ Math.imul(y | 0, 0x5F356495) ^ (seed | 0);
        value = Math.imul(value ^ (value >>> 16), 0x45D9F3B);
        value = Math.imul(value ^ (value >>> 16), 0x45D9F3B);
        value ^= value >>> 16;
        return (value >>> 0) / 4294967296;
    }

    function createPermutation(seed) {
        const permutation = new Uint8Array(256);
        const random = mulberry32(seed);
        for (let i = 0; i < 256; i++) permutation[i] = i;
        for (let i = 255; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            const temporary = permutation[i];
            permutation[i] = permutation[j];
            permutation[j] = temporary;
        }
        const result = new Uint8Array(512);
        for (let i = 0; i < 512; i++) result[i] = permutation[i & 255];
        return result;
    }

    function schemaDefaults(groups) {
        const defaults = {};
        for (const group of groups) {
            for (const parameter of group.parameters) {
                if (parameter.key) defaults[parameter.key] = parameter.default;
            }
        }
        return defaults;
    }

    function validateGroups(groups, input = {}) {
        const result = schemaDefaults(groups);
        if (!input || typeof input !== 'object' || Array.isArray(input)) return result;

        for (const group of groups) {
            for (const parameter of group.parameters) {
                const key = parameter.key;
                if (!key || !Object.prototype.hasOwnProperty.call(input, key)) continue;
                const value = input[key];
                const defaultValue = parameter.default;

                if (typeof defaultValue === 'boolean') {
                    if (typeof value === 'boolean') result[key] = value;
                    continue;
                }
                if (typeof defaultValue === 'number') {
                    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
                    let normalized = value;
                    if (Number.isFinite(parameter.min)) normalized = Math.max(parameter.min, normalized);
                    if (Number.isFinite(parameter.max)) normalized = Math.min(parameter.max, normalized);
                    if (parameter.integer) normalized = Math.round(normalized);
                    result[key] = normalized;
                    continue;
                }
                if (typeof defaultValue === 'string') {
                    const allowed = parameter.values || [];
                    if (typeof value === 'string' && (!allowed.length || allowed.includes(value))) {
                        result[key] = value;
                    }
                }
            }
        }
        return result;
    }

    function applyThreshold(value, options) {
        if (!options.thresholdEnabled) return clamp(value);
        const threshold = options.threshold;
        const softness = options.thresholdSoftness;
        if (softness <= 0) return value < threshold ? 0 : 1;
        return smoothstep(
            Math.max(0, threshold - softness),
            Math.min(1, threshold + softness),
            value
        );
    }

    function writeScalar(data, index, value, options) {
        let normalized = applyThreshold(clamp(value), options);
        if (options.invert) normalized = 1 - normalized;
        const intensity = Math.round(clamp(normalized) * 255);

        if (options.grayscale) {
            data[index] = intensity;
            data[index + 1] = intensity;
            data[index + 2] = intensity;
        } else {
            data[index] = options.redChannel ? intensity : 0;
            data[index + 1] = options.greenChannel ? intensity : 0;
            data[index + 2] = options.blueChannel ? intensity : 0;
        }
        data[index + 3] = 255;
    }

    function writeRGB(data, index, red, green, blue, options) {
        let r = clamp(red);
        let g = clamp(green);
        let b = clamp(blue);

        if (options.grayscale) {
            const luminance = r * 0.2126 + g * 0.7152 + b * 0.0722;
            r = g = b = luminance;
        }
        if (options.invert) {
            r = 1 - r;
            g = 1 - g;
            b = 1 - b;
        }

        if (options.grayscale) {
            const intensity = Math.round(r * 255);
            data[index] = intensity;
            data[index + 1] = intensity;
            data[index + 2] = intensity;
        } else {
            data[index] = options.redChannel ? Math.round(r * 255) : 0;
            data[index + 1] = options.greenChannel ? Math.round(g * 255) : 0;
            data[index + 2] = options.blueChannel ? Math.round(b * 255) : 0;
        }
        data[index + 3] = 255;
    }

    function copyOptions(options) {
        return JSON.parse(JSON.stringify(options));
    }

    root.NoiseCore = {
        TAU,
        clamp,
        lerp,
        fade,
        smoothstep,
        mod,
        fract,
        mulberry32,
        hash2,
        createPermutation,
        schemaDefaults,
        validateGroups,
        applyThreshold,
        writeScalar,
        writeRGB,
        copyOptions
    };
})(globalThis);
