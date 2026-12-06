/* Utilidades compartidas del motor de ruido. Compatible con navegador y Worker. */
(function (root) {
    'use strict';

    const TAU = Math.PI * 2;

    const PALETTES = {
        gray: [
            { position: 0, color: '#000000' },
            { position: 1, color: '#ffffff' }
        ],
        viridis: [
            { position: 0, color: '#440154' },
            { position: 0.25, color: '#3b528b' },
            { position: 0.5, color: '#21918c' },
            { position: 0.75, color: '#5ec962' },
            { position: 1, color: '#fde725' }
        ],
        magma: [
            { position: 0, color: '#000004' },
            { position: 0.25, color: '#51127c' },
            { position: 0.5, color: '#b73779' },
            { position: 0.75, color: '#fc8961' },
            { position: 1, color: '#fcfdbf' }
        ],
        terrain: [
            { position: 0, color: '#1b3a5b' },
            { position: 0.3, color: '#2f6f4e' },
            { position: 0.55, color: '#8fae4c' },
            { position: 0.75, color: '#b28a55' },
            { position: 1, color: '#f2f2f2' }
        ],
        fire: [
            { position: 0, color: '#000000' },
            { position: 0.35, color: '#7a1500' },
            { position: 0.7, color: '#f26800' },
            { position: 1, color: '#ffe066' }
        ],
        ice: [
            { position: 0, color: '#020814' },
            { position: 0.4, color: '#144d8a' },
            { position: 0.75, color: '#6fc2e8' },
            { position: 1, color: '#ffffff' }
        ],
        copper: [
            { position: 0, color: '#1b0d05' },
            { position: 0.5, color: '#a5521f' },
            { position: 1, color: '#f7c99b' }
        ],
        pastel: [
            { position: 0, color: '#5b8ff9' },
            { position: 0.35, color: '#9b59b6' },
            { position: 0.7, color: '#f6bd60' },
            { position: 1, color: '#f7ede2' }
        ]
    };

    const DEFAULT_RAMP = PALETTES.magma;
    const DEFAULT_RED_RAMP = [{ position: 0, color: '#000000' }, { position: 1, color: '#ff0000' }];
    const DEFAULT_GREEN_RAMP = [{ position: 0, color: '#000000' }, { position: 1, color: '#00ff00' }];
    const DEFAULT_BLUE_RAMP = [{ position: 0, color: '#000000' }, { position: 1, color: '#0000ff' }];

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
                if (!parameter.key) continue;
                const value = parameter.default;
                defaults[parameter.key] = Array.isArray(value)
                    ? value.map(stop => ({ ...stop }))
                    : value;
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

                if (Array.isArray(defaultValue)) {
                    result[key] = sanitizeRamp(value, defaultValue);
                    continue;
                }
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

    function sanitizeRamp(value, fallback = DEFAULT_RAMP) {
        const source = Array.isArray(value) && value.length ? value : fallback;
        const stops = source
            .filter(stop => stop && typeof stop === 'object' &&
                Number.isFinite(stop.position) &&
                typeof stop.color === 'string' && /^#[0-9a-f]{6}$/i.test(stop.color))
            .map(stop => ({ position: clamp(stop.position), color: stop.color.toLowerCase() }))
            .sort((a, b) => a.position - b.position)
            .slice(0, 16);
        if (!stops.length) {
            return fallback.map(stop => ({ ...stop }));
        }
        return stops;
    }

    /* --- Interpolación de color en OKLab (más natural que sRGB) --- */
    function srgbToLinear(channel) {
        return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
    }

    function linearToSrgb(channel) {
        return channel <= 0.0031308 ? 12.92 * channel : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055;
    }

    function hexToRgb(hex) {
        return [
            parseInt(hex.slice(1, 3), 16) / 255,
            parseInt(hex.slice(3, 5), 16) / 255,
            parseInt(hex.slice(5, 7), 16) / 255
        ];
    }

    function rgbToOklab(red, green, blue) {
        const r = srgbToLinear(red);
        const g = srgbToLinear(green);
        const b = srgbToLinear(blue);
        const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
        const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
        const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
        return [
            0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
        ];
    }

    function oklabToRgb(lightness, a, b) {
        const l = Math.pow(lightness + 0.3963377774 * a + 0.2158037573 * b, 3);
        const m = Math.pow(lightness - 0.1055613458 * a - 0.0638541728 * b, 3);
        const s = Math.pow(lightness - 0.0894841775 * a - 1.2914855480 * b, 3);
        return [
            clamp(linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
            clamp(linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
            clamp(linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s))
        ];
    }

    function mixOklab(colorA, colorB, t) {
        const labA = rgbToOklab(...colorA);
        const labB = rgbToOklab(...colorB);
        return oklabToRgb(
            lerp(labA[0], labB[0], t),
            lerp(labA[1], labB[1], t),
            lerp(labA[2], labB[2], t)
        );
    }

    function buildRampLUT(stops, reverse = false) {
        const ramp = sanitizeRamp(stops);
        const lut = new Uint8ClampedArray(256 * 3);
        for (let i = 0; i < 256; i++) {
            let t = i / 255;
            if (reverse) t = 1 - t;
            let color;
            if (t <= ramp[0].position) {
                color = hexToRgb(ramp[0].color);
            } else if (t >= ramp[ramp.length - 1].position) {
                color = hexToRgb(ramp[ramp.length - 1].color);
            } else {
                for (let s = 0; s < ramp.length - 1; s++) {
                    const from = ramp[s];
                    const to = ramp[s + 1];
                    if (t >= from.position && t <= to.position) {
                        const local = (t - from.position) / Math.max(1e-9, to.position - from.position);
                        color = mixOklab(hexToRgb(from.color), hexToRgb(to.color), local);
                        break;
                    }
                }
            }
            lut[i * 3] = Math.round(color[0] * 255);
            lut[i * 3 + 1] = Math.round(color[1] * 255);
            lut[i * 3 + 2] = Math.round(color[2] * 255);
        }
        return lut;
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

    function applyTone(value, options) {
        let result = clamp(value);
        const gamma = options.gamma ?? 1;
        if (gamma !== 1) result = Math.pow(result, gamma);
        const contrast = options.contrast ?? 0;
        if (contrast !== 0) result = (result - 0.5) * (1 + contrast) + 0.5;
        return clamp(result);
    }

    /* Construye una vez por render las tablas de color que se consultan por píxel. */
    function createColorizer(options) {
        const mode = options.colorMode || 'mono';
        const ramp = mode === 'ramp' ? buildRampLUT(options.ramp, options.rampReverse) : null;
        const red = mode === 'channels' ? buildRampLUT(options.redRamp, options.rampReverse) : null;
        const green = mode === 'channels' ? buildRampLUT(options.greenRamp, options.rampReverse) : null;
        const blue = mode === 'channels' ? buildRampLUT(options.blueRamp, options.rampReverse) : null;

        return {
            write(data, index, value) {
                let normalized = applyThreshold(clamp(value), options);
                if (options.invert) normalized = 1 - normalized;
                normalized = applyTone(normalized, options);
                const lutIndex = Math.round(normalized * 255) * 3;

                let r;
                let g;
                let b;
                if (mode === 'ramp') {
                    r = ramp[lutIndex];
                    g = ramp[lutIndex + 1];
                    b = ramp[lutIndex + 2];
                } else if (mode === 'channels') {
                    r = red[lutIndex];
                    g = green[lutIndex];
                    b = blue[lutIndex];
                } else {
                    const intensity = Math.round(normalized * 255);
                    r = g = b = intensity;
                }

                if (options.grayscale) {
                    const luminance = Math.round(r * 0.2126 + g * 0.7152 + b * 0.0722);
                    r = g = b = luminance;
                }
                data[index] = options.redChannel ? r : 0;
                data[index + 1] = options.greenChannel ? g : 0;
                data[index + 2] = options.blueChannel ? b : 0;
                data[index + 3] = 255;
            }
        };
    }

    function writeScalar(data, index, value, options) {
        createColorizer(options).write(data, index, value);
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

    function encodeBMP(data, width, height) {
        const rowSize = Math.floor((24 * width + 31) / 32) * 4;
        const imageSize = rowSize * height;
        const buffer = new ArrayBuffer(54 + imageSize);
        const view = new DataView(buffer);
        view.setUint8(0, 0x42);
        view.setUint8(1, 0x4D);
        view.setUint32(2, 54 + imageSize, true);
        view.setUint32(10, 54, true);
        view.setUint32(14, 40, true);
        view.setInt32(18, width, true);
        view.setInt32(22, height, true);
        view.setUint16(26, 1, true);
        view.setUint16(28, 24, true);
        view.setUint32(34, imageSize, true);
        view.setInt32(38, 2835, true);
        view.setInt32(42, 2835, true);
        for (let y = 0; y < height; y++) {
            const sourceY = height - 1 - y;
            let target = 54 + y * rowSize;
            for (let x = 0; x < width; x++) {
                const source = (sourceY * width + x) * 4;
                view.setUint8(target++, data[source + 2]);
                view.setUint8(target++, data[source + 1]);
                view.setUint8(target++, data[source]);
            }
        }
        return buffer;
    }

    function encodeTGA(data, width, height) {
        if (width > 65535 || height > 65535) {
            throw new RangeError('TGA admite como máximo 65535 px por lado');
        }
        const buffer = new ArrayBuffer(18 + width * height * 4);
        const bytes = new Uint8Array(buffer);
        const view = new DataView(buffer);
        bytes[2] = 2;
        view.setUint16(12, width, true);
        view.setUint16(14, height, true);
        bytes[16] = 32;
        bytes[17] = 0x28;
        let target = 18;
        for (let i = 0; i < data.length; i += 4) {
            bytes[target++] = data[i + 2];
            bytes[target++] = data[i + 1];
            bytes[target++] = data[i];
            bytes[target++] = data[i + 3];
        }
        return buffer;
    }

    function copyOptions(options) {
        return JSON.parse(JSON.stringify(options));
    }

    root.NoiseCore = {
        TAU,
        PALETTES,
        DEFAULT_RAMP,
        DEFAULT_RED_RAMP,
        DEFAULT_GREEN_RAMP,
        DEFAULT_BLUE_RAMP,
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
        sanitizeRamp,
        buildRampLUT,
        applyThreshold,
        applyTone,
        createColorizer,
        writeScalar,
        writeRGB,
        encodeBMP,
        encodeTGA,
        copyOptions
    };
})(globalThis);
