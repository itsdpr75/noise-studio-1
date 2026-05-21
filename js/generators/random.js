/**
 * Generador de Ruido Random (Aleatorio)
 * Ruido completamente aleatorio con opciones de suavizado
 */

const RandomNoise = {
    // Información del generador
    info: {
        id: 'random',
        name: 'Random Noise',
        description: 'Ruido aleatorio puro con opciones de suavizado',
        icon: 'fa-dice',
        category: 'basic'
    },

    // Opciones por defecto
    defaults: {
        // Opciones específicas de Random
        smoothness: 0,
        distribution: 'uniform',
        seed: 12345,

        // Domain Warping
        domainWarping: false,
        warpOctaves: 2,
        warpFrequency: 2.0,
        warpAmplitude: 50,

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

    // Cache de valores
    valueCache: null,

    /**
     * Inicializa el generador
     */
    init() {
        this.options = { ...this.defaults };
        this.valueCache = new Map();
    },

    /**
     * Generador de números pseudoaleatorios con semilla
     */
    seededRandom(x, y) {
        const seed = this.options.seed;
        const n = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
        return n - Math.floor(n);
    },

    /**
     * Generador de números aleatorios
     */
    random(x, y) {
        return this.seededRandom(x, y);
    },

    /**
     * Distribución gaussiana (Box-Muller)
     */
    gaussianRandom(x, y) {
        let u = this.seededRandom(x, y);
        let v = this.seededRandom(x + 1000, y + 1000);

        // Evitar log(0)
        if (u < 0.0001) u = 0.0001;

        // Box-Muller transform
        const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
        // Normalizar a [0, 1]
        return Math.max(0, Math.min(1, (num + 3) / 6));
    },

    /**
     * Distribución tipo Perlin (valores cercanos similares)
     */
    perlinLikeRandom(x, y) {
        const gridSize = Math.max(1, Math.floor(10 / this.options.scale));

        const x0 = Math.floor(x / gridSize) * gridSize;
        const x1 = x0 + gridSize;
        const y0 = Math.floor(y / gridSize) * gridSize;
        const y1 = y0 + gridSize;

        const v00 = this.random(x0, y0);
        const v10 = this.random(x1, y0);
        const v01 = this.random(x0, y1);
        const v11 = this.random(x1, y1);

        // Interpolación bilineal
        const tx = (x - x0) / gridSize;
        const ty = (y - y0) / gridSize;

        const v0 = v00 * (1 - tx) + v10 * tx;
        const v1 = v01 * (1 - tx) + v11 * tx;

        return v0 * (1 - ty) + v1 * ty;
    },

    /**
     * Obtiene un valor aleatorio según la distribución
     */
    getValue(x, y) {
        switch (this.options.distribution) {
            case 'gaussian':
                return this.gaussianRandom(x, y);
            case 'perlin-like':
                return this.perlinLikeRandom(x, y);
            case 'uniform':
            default:
                return this.random(x, y);
        }
    },

    /**
     * Domain Warping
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
            wx += this.random(x * freq, y * freq) * amp;
            wy += this.random(x * freq + 1000, y * freq + 1000) * amp;
            amp *= 0.5;
            freq *= 2;
        }

        return {
            x: x + wx * warpAmp,
            y: y + wy * warpAmp
        };
    },

    /**
     * Suavizado de caja (box blur)
     */
    smoothedValue(x, y, width, height) {
        const radius = Math.floor(this.options.smoothness);
        if (radius <= 0) {
            return this.getValue(x, y);
        }

        let sum = 0;
        let count = 0;

        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                let nx = x + dx;
                let ny = y + dy;

                if (this.options.tileable) {
                    nx = ((nx % width) + width) % width;
                    ny = ((ny % height) + height) % height;
                } else {
                    if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
                }

                sum += this.getValue(nx, ny);
                count++;
            }
        }

        return sum / count;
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
        const offsetX = opts.offsetX || 0;
        const offsetY = opts.offsetY || 0;

        this.valueCache.clear();

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let nx = x * scale + offsetX;
                let ny = y * scale + offsetY;

                // Domain warping
                if (opts.domainWarping) {
                    const warped = this.domainWarp(nx, ny);
                    nx = warped.x;
                    ny = warped.y;
                }

                // Obtener valor
                let value;
                if (opts.smoothness > 0) {
                    value = this.smoothedValue(nx, ny, width, height);
                } else {
                    value = this.getValue(nx, ny);
                }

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
            smoothness: 0,
            domainWarping: false
        };
        return this.generate(canvas, 360, 360, thumbOpts);
    },

    /**
     * Obtiene HTML de opciones
     */
    getOptionsHTML() {
        const container = document.createElement('div');

        // Grupo: Parámetros Random
        const randomGroup = UIUtils.createOptionGroup('Parámetros Random', 'fa-dice');

        randomGroup.appendChild(UIUtils.createSelect({
            id: 'opt-distribution',
            label: 'Distribución',
            options: [
                { value: 'uniform', label: 'Uniforme (aleatorio puro)' },
                { value: 'gaussian', label: 'Gaussiana (campana)' },
                { value: 'perlin-like', label: 'Tipo Perlin (suavizado)' }
            ],
            value: this.options.distribution,
            onChange: (val) => {
                this.options.distribution = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-chart-bar'
        }));

        randomGroup.appendChild(UIUtils.createSlider({
            label: 'Suavizado',
            min: 0,
            max: 10,
            value: this.options.smoothness,
            step: 1,
            onChange: (val) => {
                this.options.smoothness = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-water'
        }));

        container.appendChild(randomGroup);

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
            type: 'random',
            options: { ...this.options }
        };
    },

    setConfig(config) {
        if (config.options) {
            this.options = { ...this.defaults, ...config.options };
        }
    }
};

RandomNoise.init();

function registerRandom() {
    if (typeof NoiseAPI !== 'undefined' && NoiseAPI.register) {
        NoiseAPI.register(RandomNoise);
    } else {
        setTimeout(registerRandom, 10);
    }
}
registerRandom();
