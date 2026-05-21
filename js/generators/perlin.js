/**
 * Generador de Ruido Perlin
 * Implementación clásica del ruido Perlin 2D con todas las opciones
 */

const PerlinNoise = {
    // Información del generador
    info: {
        id: 'perlin',
        name: 'Perlin Noise',
        description: 'Ruido Perlin clásico, suave y continuo',
        icon: 'fa-wave-square',
        category: 'gradient'
    },

    // Opciones por defecto
    defaults: {
        // Opciones específicas de Perlin
        octaves: 4,
        persistence: 0.5,
        lacunarity: 2.0,
        frequency: 1.0,
        amplitude: 1.0,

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

    // Tabla de permutaciones
    permutation: [],
    p: [],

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
        this.permutation = new Array(256);
        
        for (let i = 0; i < 256; i++) {
            this.permutation[i] = i;
        }
        
        // Barajar con seed (Fisher-Yates con PRNG)
        for (let i = 255; i > 0; i--) {
            const j = Math.floor(this.seededRandom(i + seed) * (i + 1));
            [this.permutation[i], this.permutation[j]] = [this.permutation[j], this.permutation[i]];
        }

        // Duplicar para evitar overflow
        this.p = new Array(512);
        for (let i = 0; i < 512; i++) {
            this.p[i] = this.permutation[i % 256];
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
     * Interpolación suave (fade)
     */
    fade(t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    },

    /**
     * Interpolación lineal
     */
    lerp(t, a, b) {
        return a + t * (b - a);
    },

    /**
     * Producto punto con gradiente
     */
    grad(hash, x, y) {
        const h = hash & 15;
        const u = h < 8 ? x : y;
        const v = h < 4 ? y : h === 12 || h === 14 ? x : 0;
        return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
    },

    /**
     * Ruido Perlin 2D básico
     */
    noise2D(x, y) {
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;

        x -= Math.floor(x);
        y -= Math.floor(y);

        const u = this.fade(x);
        const v = this.fade(y);

        const A = this.p[X] + Y;
        const AA = this.p[A];
        const AB = this.p[A + 1];
        const B = this.p[X + 1] + Y;
        const BA = this.p[B];
        const BB = this.p[B + 1];

        return this.lerp(v,
            this.lerp(u, this.grad(this.p[AA], x, y), this.grad(this.p[BA], x - 1, y)),
            this.lerp(u, this.grad(this.p[AB], x, y - 1), this.grad(this.p[BB], x - 1, y - 1))
        );
    },

    /**
     * Ruido Perlin con múltiples octavas (fractal Brownian Motion)
     */
    fbm(x, y) {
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
     * Ruido tileable usando interpolación en los bordes
     */
    tileableNoise(x, y, width, height) {
        const nx = x / width;
        const ny = y / height;
        
        const ux = nx * 2 * Math.PI;
        const uy = ny * 2 * Math.PI;
        
        const wx = Math.cos(ux);
        const wy = Math.sin(ux);
        const wz = Math.cos(uy);
        const ww = Math.sin(uy);
        
        const n1 = this.fbm(wx * 10, wy * 10);
        const n2 = this.fbm(wz * 10, ww * 10);
        
        return (n1 + n2) / 2;
    },

    /**
     * Domain Warping - distorsiona las coordenadas de entrada
     */
    domainWarp(x, y) {
        if (!this.options.domainWarping) {
            return { x, y };
        }

        const warpFreq = this.options.warpFrequency;
        const warpAmp = this.options.warpAmplitude * 0.001;
        const warpOct = this.options.warpOctaves;

        let wx = 0, wy = 0;
        let amp = 1;
        let freq = warpFreq;

        for (let i = 0; i < warpOct; i++) {
            wx += this.noise2D(x * freq, y * freq) * amp;
            wy += this.noise2D(x * freq + 1000, y * freq + 1000) * amp;
            amp *= 0.5;
            freq *= 2;
        }

        return {
            x: x + wx * warpAmp,
            y: y + wy * warpAmp
        };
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

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let nx = x * baseScale * scale + offsetX;
                let ny = y * baseScale * scale + offsetY;

                // Aplicar domain warping
                if (opts.domainWarping) {
                    const warped = this.domainWarp(nx, ny);
                    nx = warped.x;
                    ny = warped.y;
                }

                let value;
                if (opts.tileable) {
                    value = this.tileableNoise(x, y, width, height);
                } else {
                    value = this.fbm(nx, ny);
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
     * Genera una miniatura rápida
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
     * Obtiene el HTML de opciones para este generador
     */
    getOptionsHTML() {
        const container = document.createElement('div');

        // Grupo: Parámetros Perlin
        const perlinGroup = UIUtils.createOptionGroup('Parámetros Perlin', 'fa-wave-square');

        perlinGroup.appendChild(UIUtils.createSlider({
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

        perlinGroup.appendChild(UIUtils.createSlider({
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

        perlinGroup.appendChild(UIUtils.createSlider({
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

        perlinGroup.appendChild(UIUtils.createSlider({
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

        perlinGroup.appendChild(UIUtils.createSlider({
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

        container.appendChild(perlinGroup);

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
            type: 'perlin',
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

PerlinNoise.init();

function registerPerlin() {
    if (typeof NoiseAPI !== 'undefined' && NoiseAPI.register) {
        NoiseAPI.register(PerlinNoise);
    } else {
        setTimeout(registerPerlin, 10);
    }
}
registerPerlin();
