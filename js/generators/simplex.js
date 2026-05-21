/**
 * Generador de Ruido Simplex
 * Implementación del ruido Simplex 2D/3D - más rápido y con menos artefactos que Perlin
 */

const SimplexNoise = {
    // Información del generador
    info: {
        id: 'simplex',
        name: 'Simplex Noise',
        description: 'Ruido Simplex, más rápido y con menos artefactos direccionales',
        icon: 'fa-shapes',
        category: 'gradient'
    },

    // Opciones por defecto
    defaults: {
        // Opciones específicas de Simplex
        octaves: 4,
        persistence: 0.5,
        lacunarity: 2.0,
        frequency: 1.0,
        amplitude: 1.0,
        dimension: '2D',

        // Domain Warping
        domainWarping: false,
        warpOctaves: 2,
        warpFrequency: 2.0,
        warpAmplitude: 50,

        // Semilla
        seed: 12345,

        // Opciones globales
        tileable: false,
        scale: 1.0,
        offsetX: 0,
        offsetY: 0,
        offsetZ: 0,
        threshold: 0.5,
        thresholdSoftness: 0.1,
        invert: false,

        // Opciones de color
        redChannel: true,
        greenChannel: true,
        blueChannel: true,
        grayscale: false
    },

    // Estado actual
    options: {},

    // Tablas de gradientes
    grad3: [
        [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
        [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
        [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]
    ],

    perm: [],
    permMod12: [],

    /**
     * Inicializa el generador
     */
    init() {
        this.options = { ...this.defaults };
        this.initPermutation();
    },

    /**
     * Inicializa la tabla de permutaciones con seed
     */
    initPermutation() {
        const seed = this.options.seed;
        const p = new Uint8Array(256);
        
        for (let i = 0; i < 256; i++) {
            p[i] = i;
        }

        // Barajar con seed
        for (let i = 255; i > 0; i--) {
            const j = Math.floor(this.seededRandom(i + seed) * (i + 1));
            [p[i], p[j]] = [p[j], p[i]];
        }

        // Extender a 512
        this.perm = new Uint8Array(512);
        this.permMod12 = new Uint8Array(512);
        for (let i = 0; i < 512; i++) {
            this.perm[i] = p[i & 255];
            this.permMod12[i] = this.perm[i] % 12;
        }
    },

    /**
     * Generador pseudoaleatorio con seed
     */
    seededRandom(n) {
        const x = Math.sin(n * 12.9898 + this.options.seed * 0.001) * 43758.5453;
        return x - Math.floor(x);
    },

    /**
     * Producto punto 2D
     */
    dot2(g, x, y) {
        return g[0] * x + g[1] * y;
    },

    /**
     * Producto punto 3D
     */
    dot3(g, x, y, z) {
        return g[0] * x + g[1] * y + g[2] * z;
    },

    /**
     * Ruido Simplex 2D
     */
    noise2D(xin, yin) {
        const F2 = 0.5 * (Math.sqrt(3.0) - 1.0);
        const G2 = (3.0 - Math.sqrt(3.0)) / 6.0;

        let n0, n1, n2;

        let s = (xin + yin) * F2;
        let i = Math.floor(xin + s);
        let j = Math.floor(yin + s);
        let t = (i + j) * G2;
        let X0 = i - t;
        let Y0 = j - t;
        let x0 = xin - X0;
        let y0 = yin - Y0;

        let i1, j1;
        if (x0 > y0) {
            i1 = 1;
            j1 = 0;
        } else {
            i1 = 0;
            j1 = 1;
        }

        let x1 = x0 - i1 + G2;
        let y1 = y0 - j1 + G2;
        let x2 = x0 - 1.0 + 2.0 * G2;
        let y2 = y0 - 1.0 + 2.0 * G2;

        let ii = i & 255;
        let jj = j & 255;

        let gi0 = this.permMod12[ii + this.perm[jj]];
        let gi1 = this.permMod12[ii + i1 + this.perm[jj + j1]];
        let gi2 = this.permMod12[ii + 1 + this.perm[jj + 1]];

        let t0 = 0.5 - x0 * x0 - y0 * y0;
        if (t0 < 0) {
            n0 = 0.0;
        } else {
            t0 *= t0;
            n0 = t0 * t0 * this.dot2(this.grad3[gi0], x0, y0);
        }

        let t1 = 0.5 - x1 * x1 - y1 * y1;
        if (t1 < 0) {
            n1 = 0.0;
        } else {
            t1 *= t1;
            n1 = t1 * t1 * this.dot2(this.grad3[gi1], x1, y1);
        }

        let t2 = 0.5 - x2 * x2 - y2 * y2;
        if (t2 < 0) {
            n2 = 0.0;
        } else {
            t2 *= t2;
            n2 = t2 * t2 * this.dot2(this.grad3[gi2], x2, y2);
        }

        return 70.0 * (n0 + n1 + n2);
    },

    /**
     * Ruido Simplex 3D
     */
    noise3D(xin, yin, zin) {
        const F3 = 1.0 / 3.0;
        const G3 = 1.0 / 6.0;

        let s = (xin + yin + zin) * F3;
        let i = Math.floor(xin + s);
        let j = Math.floor(yin + s);
        let k = Math.floor(zin + s);
        let t = (i + j + k) * G3;
        let X0 = i - t;
        let Y0 = j - t;
        let Z0 = k - t;
        let x0 = xin - X0;
        let y0 = yin - Y0;
        let z0 = zin - Z0;

        let i1, j1, k1;
        let i2, j2, k2;

        if (x0 >= y0) {
            if (y0 >= z0) {
                i1 = 1; j1 = 0; k1 = 0;
                i2 = 1; j2 = 1; k2 = 0;
            } else if (x0 >= z0) {
                i1 = 1; j1 = 0; k1 = 0;
                i2 = 1; j2 = 0; k2 = 1;
            } else {
                i1 = 0; j1 = 0; k1 = 1;
                i2 = 1; j2 = 0; k2 = 1;
            }
        } else {
            if (y0 < z0) {
                i1 = 0; j1 = 0; k1 = 1;
                i2 = 0; j2 = 1; k2 = 1;
            } else if (x0 < z0) {
                i1 = 0; j1 = 1; k1 = 0;
                i2 = 0; j2 = 1; k2 = 1;
            } else {
                i1 = 0; j1 = 1; k1 = 0;
                i2 = 1; j2 = 1; k2 = 0;
            }
        }

        let x1 = x0 - i1 + G3;
        let y1 = y0 - j1 + G3;
        let z1 = z0 - k1 + G3;
        let x2 = x0 - i2 + 2.0 * G3;
        let y2 = y0 - j2 + 2.0 * G3;
        let z2 = z0 - k2 + 2.0 * G3;
        let x3 = x0 - 1.0 + 3.0 * G3;
        let y3 = y0 - 1.0 + 3.0 * G3;
        let z3 = z0 - 1.0 + 3.0 * G3;

        let ii = i & 255;
        let jj = j & 255;
        let kk = k & 255;

        let gi0 = this.permMod12[ii + this.perm[jj + this.perm[kk]]];
        let gi1 = this.permMod12[ii + i1 + this.perm[jj + j1 + this.perm[kk + k1]]];
        let gi2 = this.permMod12[ii + i2 + this.perm[jj + j2 + this.perm[kk + k2]]];
        let gi3 = this.permMod12[ii + 1 + this.perm[jj + 1 + this.perm[kk + 1]]];

        let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
        let n0 = t0 < 0 ? 0.0 : (t0 *= t0, t0 * t0 * this.dot3(this.grad3[gi0], x0, y0, z0));

        let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
        let n1 = t1 < 0 ? 0.0 : (t1 *= t1, t1 * t1 * this.dot3(this.grad3[gi1], x1, y1, z1));

        let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
        let n2 = t2 < 0 ? 0.0 : (t2 *= t2, t2 * t2 * this.dot3(this.grad3[gi2], x2, y2, z2));

        let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
        let n3 = t3 < 0 ? 0.0 : (t3 *= t3, t3 * t3 * this.dot3(this.grad3[gi3], x3, y3, z3));

        return 32.0 * (n0 + n1 + n2 + n3);
    },

    /**
     * Fractal Brownian Motion 2D
     */
    fbm2D(x, y) {
        let total = 0;
        let amplitude = this.options.amplitude;
        let frequency = this.options.frequency;
        let maxValue = 0;

        for (let i = 0; i < this.options.octaves; i++) {
            total += this.noise2D(x * frequency, y * frequency) * amplitude;
            maxValue += amplitude;
            amplitude *= this.options.persistence;
            frequency *= this.options.lacunarity;
        }

        return total / maxValue;
    },

    /**
     * Fractal Brownian Motion 3D
     */
    fbm3D(x, y, z) {
        let total = 0;
        let amplitude = this.options.amplitude;
        let frequency = this.options.frequency;
        let maxValue = 0;

        for (let i = 0; i < this.options.octaves; i++) {
            total += this.noise3D(x * frequency, y * frequency, z * frequency) * amplitude;
            maxValue += amplitude;
            amplitude *= this.options.persistence;
            frequency *= this.options.lacunarity;
        }

        return total / maxValue;
    },

    /**
     * Domain Warping
     */
    domainWarp(x, y, z) {
        if (!this.options.domainWarping) {
            return { x, y, z: z || 0 };
        }

        const warpFreq = this.options.warpFrequency;
        const warpAmp = this.options.warpAmplitude * 0.001;
        const warpOct = this.options.warpOctaves;

        let wx = 0, wy = 0, wz = 0;
        let amp = 1;
        let freq = warpFreq;

        for (let i = 0; i < warpOct; i++) {
            if (this.options.dimension === '3D') {
                wx += this.noise3D(x * freq, y * freq, z * freq) * amp;
                wy += this.noise3D(x * freq + 1000, y * freq + 1000, z * freq) * amp;
                wz += this.noise3D(x * freq, y * freq + 1000, z * freq + 1000) * amp;
            } else {
                wx += this.noise2D(x * freq, y * freq) * amp;
                wy += this.noise2D(x * freq + 1000, y * freq + 1000) * amp;
            }
            amp *= 0.5;
            freq *= 2;
        }

        return {
            x: x + wx * warpAmp,
            y: y + wy * warpAmp,
            z: z + (wz || 0) * warpAmp
        };
    },

    /**
     * Ruido tileable
     */
    tileableNoise(x, y, width, height) {
        const s = x / width;
        const t = y / height;

        const nx = Math.cos(s * Math.PI * 2);
        const ny = Math.sin(s * Math.PI * 2);
        const nz = Math.cos(t * Math.PI * 2);
        const nw = Math.sin(t * Math.PI * 2);

        if (this.options.dimension === '3D') {
            const n1 = this.fbm3D(nx, ny, nz);
            const n2 = this.fbm3D(nx + 100, ny + 100, nw);
            return (n1 + n2) / 2;
        }

        const n1 = this.fbm2D(nx, ny);
        const n2 = this.fbm2D(nz, nw);
        return (n1 + n2) / 2;
    },

    /**
     * Aplica threshold suave
     */
    applyThreshold(value) {
        const threshold = this.options.threshold;
        const softness = this.options.thresholdSoftness;

        if (softness <= 0) {
            return value < threshold ? 0 : 1;
        }

        const edge0 = Math.max(0, threshold - softness);
        const edge1 = Math.min(1, threshold + softness);

        if (value <= edge0) return 0;
        if (value >= edge1) return 1;

        const t = (value - edge0) / (edge1 - edge0);
        return t * t * (3 - 2 * t);
    },

    /**
     * Genera el ruido en un canvas
     */
    generate(canvas, width, height, customOptions = null) {
        const opts = customOptions || this.options;

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        const imageData = ctx.createImageData(width, height);
        const data = imageData.data;

        const scale = opts.scale || 1;
        const baseScale = 0.01;
        const offsetX = opts.offsetX || 0;
        const offsetY = opts.offsetY || 0;
        const offsetZ = opts.offsetZ || 0;

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let nx = x * baseScale * scale + offsetX;
                let ny = y * baseScale * scale + offsetY;

                // Domain warping
                if (opts.domainWarping) {
                    const warped = this.domainWarp(nx, ny, offsetZ);
                    nx = warped.x;
                    ny = warped.y;
                }

                let value;
                if (opts.tileable) {
                    value = this.tileableNoise(x, y, width, height);
                } else {
                    if (opts.dimension === '3D') {
                        value = this.fbm3D(nx, ny, offsetZ);
                    } else {
                        value = this.fbm2D(nx, ny);
                    }
                }

                value = (value + 1) / 2;
                value = this.applyThreshold(value);

                if (opts.invert) {
                    value = 1 - value;
                }

                const intensity = Math.floor(value * 255);
                const idx = (y * width + x) * 4;

                if (opts.grayscale) {
                    data[idx] = intensity;
                    data[idx + 1] = intensity;
                    data[idx + 2] = intensity;
                } else {
                    data[idx] = opts.redChannel ? intensity : 0;
                    data[idx + 1] = opts.greenChannel ? intensity : 0;
                    data[idx + 2] = opts.blueChannel ? intensity : 0;
                }
                data[idx + 3] = 255;
            }
        }

        ctx.putImageData(imageData, 0, 0);
        return canvas;
    },

    /**
     * Genera miniatura rápida
     */
    generateThumbnail(canvas) {
        const thumbOpts = {
            ...this.options,
            octaves: 2,
            domainWarping: false
        };
        return this.generate(canvas, 360, 360, thumbOpts);
    },

    /**
     * Obtiene HTML de opciones
     */
    getOptionsHTML() {
        const container = document.createElement('div');

        // Grupo: Parámetros Simplex
        const simplexGroup = UIUtils.createOptionGroup('Parámetros Simplex', 'fa-shapes');

        simplexGroup.appendChild(UIUtils.createSelect({
            id: 'opt-dimension',
            label: 'Dimensión',
            options: [
                { value: '2D', label: '2D (más rápido)' },
                { value: '3D', label: '3D (más detalle)' }
            ],
            value: this.options.dimension,
            onChange: (val) => {
                this.options.dimension = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-cube'
        }));

        simplexGroup.appendChild(UIUtils.createSlider({
            label: 'Octavas',
            min: 1,
            max: 10,
            value: this.options.octaves,
            step: 1,
            onChange: (val) => {
                this.options.octaves = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-layer-group'
        }));

        simplexGroup.appendChild(UIUtils.createSlider({
            label: 'Persistencia',
            min: 0,
            max: 1,
            value: this.options.persistence,
            step: 0.05,
            onChange: (val) => {
                this.options.persistence = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-signal'
        }));

        simplexGroup.appendChild(UIUtils.createSlider({
            label: 'Lacunaridad',
            min: 1,
            max: 4,
            value: this.options.lacunarity,
            step: 0.1,
            onChange: (val) => {
                this.options.lacunarity = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-compress-arrows-alt'
        }));

        simplexGroup.appendChild(UIUtils.createSlider({
            label: 'Frecuencia',
            min: 0.1,
            max: 5,
            value: this.options.frequency,
            step: 0.1,
            onChange: (val) => {
                this.options.frequency = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-tachometer-alt'
        }));

        simplexGroup.appendChild(UIUtils.createSlider({
            label: 'Amplitud',
            min: 0.1,
            max: 3,
            value: this.options.amplitude,
            step: 0.1,
            onChange: (val) => {
                this.options.amplitude = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-arrows-alt-v'
        }));

        container.appendChild(simplexGroup);

        // Grupo: Domain Warping
        const warpGroup = UIUtils.createOptionGroup('Domain Warping', 'fa-brain');

        warpGroup.appendChild(UIUtils.createCheckbox({
            id: 'opt-warp',
            label: 'Activar Domain Warping',
            checked: this.options.domainWarping,
            onChange: (checked) => {
                this.options.domainWarping = checked;
                window.NoiseAPI?.requestUpdate();
            }
        }));

        if (this.options.domainWarping) {
            warpGroup.appendChild(UIUtils.createSlider({
                label: 'Octavas de warp',
                min: 1,
                max: 4,
                value: this.options.warpOctaves,
                step: 1,
                onChange: (val) => {
                    this.options.warpOctaves = val;
                    window.NoiseAPI?.requestUpdate();
                },
                icon: 'fa-layer-group'
            }));

            warpGroup.appendChild(UIUtils.createSlider({
                label: 'Frecuencia de warp',
                min: 0.5,
                max: 10,
                value: this.options.warpFrequency,
                step: 0.5,
                onChange: (val) => {
                    this.options.warpFrequency = val;
                    window.NoiseAPI?.requestUpdate();
                },
                icon: 'fa-tachometer-alt'
            }));

            warpGroup.appendChild(UIUtils.createSlider({
                label: 'Amplitud de warp',
                min: 0,
                max: 200,
                value: this.options.warpAmplitude,
                step: 5,
                onChange: (val) => {
                    this.options.warpAmplitude = val;
                    window.NoiseAPI?.requestUpdate();
                },
                icon: 'fa-arrows-alt-v'
            }));
        }

        container.appendChild(warpGroup);

        // Grupo: Semilla
        const seedGroup = UIUtils.createOptionGroup('Semilla', 'fa-seedling');

        seedGroup.appendChild(UIUtils.createSlider({
            label: 'Valor de semilla',
            min: 0,
            max: 99999,
            value: this.options.seed,
            step: 1,
            onChange: (val) => {
                this.options.seed = val;
                this.initPermutation();
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-hashtag'
        }));

        const randomSeedBtn = document.createElement('button');
        randomSeedBtn.className = 'btn secondary';
        randomSeedBtn.style.width = '100%';
        randomSeedBtn.style.marginTop = '8px';
        randomSeedBtn.innerHTML = '<i class="fas fa-dice"></i> Semilla aleatoria';
        randomSeedBtn.addEventListener('click', () => {
            this.options.seed = Math.floor(Math.random() * 99999);
            this.initPermutation();
            window.NoiseAPI?.requestUpdate();
            const slider = seedGroup.querySelector('input[type="range"]');
            if (slider) slider.value = this.options.seed;
        });
        seedGroup.appendChild(randomSeedBtn);

        container.appendChild(seedGroup);

        // Grupo: Opciones globales
        const globalGroup = UIUtils.createOptionGroup('Opciones Globales', 'fa-globe');

        globalGroup.appendChild(UIUtils.createCheckbox({
            id: 'opt-tileable',
            label: 'Tileable (sin costuras)',
            checked: this.options.tileable,
            onChange: (checked) => {
                this.options.tileable = checked;
                window.NoiseAPI?.requestUpdate();
            }
        }));

        globalGroup.appendChild(UIUtils.createSlider({
            label: 'Escala de textura',
            min: 0.1,
            max: 10,
            value: this.options.scale,
            step: 0.1,
            onChange: (val) => {
                this.options.scale = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-expand'
        }));

        globalGroup.appendChild(UIUtils.createSlider({
            label: 'Posición X',
            min: -1000,
            max: 1000,
            value: this.options.offsetX,
            step: 1,
            onChange: (val) => {
                this.options.offsetX = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-arrows-alt-h'
        }));

        globalGroup.appendChild(UIUtils.createSlider({
            label: 'Posición Y',
            min: -1000,
            max: 1000,
            value: this.options.offsetY,
            step: 1,
            onChange: (val) => {
                this.options.offsetY = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-arrows-alt-v'
        }));

        if (this.options.dimension === '3D') {
            globalGroup.appendChild(UIUtils.createSlider({
                label: 'Posición Z',
                min: -1000,
                max: 1000,
                value: this.options.offsetZ,
                step: 1,
                onChange: (val) => {
                    this.options.offsetZ = val;
                    window.NoiseAPI?.requestUpdate();
                },
                icon: 'fa-cube'
            }));
        }

        globalGroup.appendChild(UIUtils.createSlider({
            label: 'Threshold',
            min: 0,
            max: 1,
            value: this.options.threshold,
            step: 0.01,
            onChange: (val) => {
                this.options.threshold = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-adjust'
        }));

        globalGroup.appendChild(UIUtils.createSlider({
            label: 'Suavidad del threshold',
            min: 0,
            max: 0.5,
            value: this.options.thresholdSoftness,
            step: 0.01,
            onChange: (val) => {
                this.options.thresholdSoftness = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-water'
        }));

        globalGroup.appendChild(UIUtils.createCheckbox({
            id: 'opt-invert',
            label: 'Invertir colores',
            checked: this.options.invert,
            onChange: (checked) => {
                this.options.invert = checked;
                window.NoiseAPI?.requestUpdate();
            }
        }));

        container.appendChild(globalGroup);

        // Grupo: Canales de color
        const colorGroup = UIUtils.createOptionGroup('Canales de Color', 'fa-palette');

        colorGroup.appendChild(UIUtils.createCheckbox({
            id: 'opt-grayscale',
            label: 'Escala de grises',
            checked: this.options.grayscale,
            onChange: (checked) => {
                this.options.grayscale = checked;
                window.NoiseAPI?.requestUpdate();
            }
        }));

        colorGroup.appendChild(UIUtils.createCheckbox({
            id: 'opt-red',
            label: 'Canal Rojo',
            checked: this.options.redChannel,
            onChange: (checked) => {
                this.options.redChannel = checked;
                window.NoiseAPI?.requestUpdate();
            }
        }));

        colorGroup.appendChild(UIUtils.createCheckbox({
            id: 'opt-green',
            label: 'Canal Verde',
            checked: this.options.greenChannel,
            onChange: (checked) => {
                this.options.greenChannel = checked;
                window.NoiseAPI?.requestUpdate();
            }
        }));

        colorGroup.appendChild(UIUtils.createCheckbox({
            id: 'opt-blue',
            label: 'Canal Azul',
            checked: this.options.blueChannel,
            onChange: (checked) => {
                this.options.blueChannel = checked;
                window.NoiseAPI?.requestUpdate();
            }
        }));

        container.appendChild(colorGroup);

        return container;
    },

    getConfig() {
        return {
            type: 'simplex',
            options: { ...this.options }
        };
    },

    setConfig(config) {
        if (config.options) {
            this.options = { ...this.defaults, ...config.options };
            this.initPermutation();
        }
    }
};

SimplexNoise.init();

function registerSimplex() {
    if (typeof NoiseAPI !== 'undefined' && NoiseAPI.register) {
        NoiseAPI.register(SimplexNoise);
    } else {
        setTimeout(registerSimplex, 10);
    }
}
registerSimplex();
