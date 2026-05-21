/**
 * Generador de Ruido Voronoi (Diagrama de Voronoi)
 * Genera patrones de células con múltiples métricas de distancia
 */

const VoronoiNoise = {
    // Información del generador
    info: {
        id: 'voronoi',
        name: 'Voronoi Noise',
        description: 'Patrones de células con múltiples métricas de distancia',
        icon: 'fa-th',
        category: 'cellular'
    },

    // Opciones por defecto
    defaults: {
        // Opciones específicas de Voronoi
        density: 50,          // Densidad de celdas (puntos por eje)
        metric: 'euclidean',  // 'euclidean', 'manhattan', 'chebyshev', 'minkowski'
        minkowskiP: 3,
        coloring: 'distance', // 'distance', 'cell', 'edges', 'f2-f1'
        edgeWidth: 0.05,
        jitter: 1.0,
        
        // Semilla
        seed: 12345,
        useSeed: true,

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

    // Cache de puntos de Voronoi
    voronoiCache: null,
    cacheKey: null,

    /**
     * Inicializa el generador
     */
    init() {
        this.options = { ...this.defaults };
    },

    /**
     * Generador de números pseudoaleatorios con semilla (hash de coordenadas)
     */
    hash(x, y) {
        const seed = this.options.seed;
        let n = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
        return n - Math.floor(n);
    },

    /**
     * Genera puntos de Voronoi para una celda específica (grid cell)
     * Usa hash para reproducibilidad
     */
    getPointInCell(cellX, cellY, density) {
        const key = `${cellX},${cellY}`;
        
        // Usar hash para posición base
        const randX = this.hash(cellX, cellY);
        const randY = this.hash(cellY, cellX);
        
        // Jitter para desplazar del centro
        const jitter = this.options.jitter;
        const cellSize = 1 / density;
        
        // Posición base en el centro de la celda
        const baseX = (cellX + 0.5) * cellSize;
        const baseY = (cellY + 0.5) * cellSize;
        
        // Aplicar jitter
        const offsetX = (randX - 0.5) * cellSize * jitter;
        const offsetY = (randY - 0.5) * cellSize * jitter;
        
        return {
            x: baseX + offsetX,
            y: baseY + offsetY,
            id: cellX + cellY * density
        };
    },

    /**
     * Calcula la distancia según la métrica seleccionada
     */
    calculateDistance(x1, y1, x2, y2) {
        const dx = Math.abs(x2 - x1);
        const dy = Math.abs(y2 - y1);

        switch (this.options.metric) {
            case 'euclidean':
                return Math.sqrt(dx * dx + dy * dy);
            case 'manhattan':
                return dx + dy;
            case 'chebyshev':
                return Math.max(dx, dy);
            case 'minkowski':
                const p = this.options.minkowskiP;
                return Math.pow(Math.pow(dx, p) + Math.pow(dy, p), 1 / p);
            default:
                return Math.sqrt(dx * dx + dy * dy);
        }
    },

    /**
     * Encuentra las distancias F1 y F2 (puntos más cercanos)
     * Para Voronoi no tileable
     */
    findF1F2(x, y, density) {
        // Determinar en qué celda estamos
        const cellSize = 1 / density;
        const cellX = Math.floor(x / cellSize);
        const cellY = Math.floor(y / cellSize);

        let f1 = Infinity, f2 = Infinity;
        let id1 = -1;

        // Revisar celdas 3x3 alrededor
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const px = cellX + dx;
                const py = cellY + dy;
                const point = this.getPointInCell(px, py, density);
                
                const dist = this.calculateDistance(x, y, point.x, point.y);
                
                if (dist < f1) {
                    f2 = f1;
                    f1 = dist;
                    id1 = point.id;
                } else if (dist < f2) {
                    f2 = dist;
                }
            }
        }

        return { f1, f2, id1 };
    },

    /**
     * Encuentra F1 y F2 para Voronoi tileable
     * Usa wrapping de coordenadas
     */
    findF1F2Tileable(x, y, density) {
        // Normalizar a [0, 1]
        const nx = x - Math.floor(x);
        const ny = y - Math.floor(y);
        
        const cellSize = 1 / density;
        const cellX = Math.floor(nx / cellSize);
        const cellY = Math.floor(ny / cellSize);

        let f1 = Infinity, f2 = Infinity;
        let id1 = -1;

        // Revisar celdas 3x3 con wrapping
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                let px = cellX + dx;
                let py = cellY + dy;
                
                // Wrapping
                let offsetX = 0, offsetY = 0;
                if (px < 0) { px = density - 1; offsetX = -1; }
                if (px >= density) { px = 0; offsetX = 1; }
                if (py < 0) { py = density - 1; offsetY = -1; }
                if (py >= density) { py = 0; offsetY = 1; }
                
                const point = this.getPointInCell(px, py, density);
                
                // Aplicar offset de wrapping
                const worldPx = point.x + offsetX;
                const worldPy = point.y + offsetY;
                
                const dist = this.calculateDistance(nx, ny, worldPx, worldPy);
                
                if (dist < f1) {
                    f2 = f1;
                    f1 = dist;
                    id1 = point.id;
                } else if (dist < f2) {
                    f2 = dist;
                }
            }
        }

        return { f1, f2, id1 };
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
     * Genera un color para una celda basado en su ID
     */
    getCellColor(id) {
        // Usar hash para generar color consistente
        const r = this.hash(id, 1) * 255;
        const g = this.hash(id, 2) * 255;
        const b = this.hash(id, 3) * 255;
        return { r, g, b };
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

        const density = opts.density || 50;
        const scale = opts.scale || 1;
        const offsetX = opts.offsetX || 0;
        const offsetY = opts.offsetY || 0;

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                // Coordenadas normalizadas [0, 1] con escala y offset
                const nx = (x / width) * scale + offsetX * 0.001;
                const ny = (y / height) * scale + offsetY * 0.001;

                // Obtener F1 y F2
                let result;
                if (opts.tileable) {
                    result = this.findF1F2Tileable(nx, ny, density);
                } else {
                    result = this.findF1F2(nx, ny, density);
                }

                // Calcular valor según modo de coloreado
                let r, g, b;
                
                switch (opts.coloring) {
                    case 'distance':
                        // Gradiente de distancia
                        const distValue = Math.min(1, result.f1 * density * 2);
                        r = g = b = distValue * 255;
                        break;

                    case 'cell':
                        // Color por celda
                        const color = this.getCellColor(result.id1);
                        r = color.r;
                        g = color.g;
                        b = color.b;
                        break;

                    case 'edges':
                        // Bordes de celdas
                        const edgeDist = result.f2 - result.f1;
                        const isEdge = edgeDist < opts.edgeWidth ? 0 : 255;
                        r = g = b = isEdge;
                        break;

                    case 'f2-f1':
                        // Diferencia F2-F1 (patrón de grietas)
                        const diffValue = Math.min(1, (result.f2 - result.f1) * density * 4);
                        r = g = b = diffValue * 255;
                        break;

                    default:
                        r = g = b = result.f1 * density * 2 * 255;
                }

                // Aplicar threshold
                const intensity = (r + g + b) / 3 / 255;
                const thresholded = this.applyThreshold(intensity);
                
                if (opts.invert) {
                    r = (1 - thresholded) * 255;
                    g = (1 - thresholded) * 255;
                    b = (1 - thresholded) * 255;
                } else {
                    r = thresholded * 255;
                    g = thresholded * 255;
                    b = thresholded * 255;
                }

                // Aplicar canales
                const idx = (y * width + x) * 4;
                data[idx] = opts.redChannel ? r : 0;
                data[idx + 1] = opts.greenChannel ? g : 0;
                data[idx + 2] = opts.blueChannel ? b : 0;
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
            density: Math.min(20, this.options.density)
        };
        return this.generate(canvas, 360, 360, thumbOpts);
    },

    /**
     * Obtiene HTML de opciones
     */
    getOptionsHTML() {
        const container = document.createElement('div');

        // Grupo: Parámetros Voronoi
        const voronoiGroup = UIUtils.createOptionGroup('Parámetros Voronoi', 'fa-th');

        // Densidad
        voronoiGroup.appendChild(UIUtils.createSlider({
            label: 'Densidad de celdas',
            min: 5,
            max: 150,
            value: this.options.density,
            step: 1,
            onChange: (val) => {
                this.options.density = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-border-all'
        }));

        // Métrica de distancia
        voronoiGroup.appendChild(UIUtils.createSelect({
            id: 'opt-metric',
            label: 'Métrica de distancia',
            options: [
                { value: 'euclidean', label: 'Euclidiana (circular)' },
                { value: 'manhattan', label: 'Manhattan (diamante)' },
                { value: 'chebyshev', label: 'Chebyshev (cuadrado)' },
                { value: 'minkowski', label: 'Minkowski (ajustable)' }
            ],
            value: this.options.metric,
            onChange: (val) => {
                this.options.metric = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-ruler'
        }));

        // Minkowski P
        if (this.options.metric === 'minkowski') {
            voronoiGroup.appendChild(UIUtils.createSlider({
                label: 'Exponente Minkowski (P)',
                min: 0.5,
                max: 10,
                value: this.options.minkowskiP,
                step: 0.5,
                onChange: (val) => {
                    this.options.minkowskiP = val;
                    window.NoiseAPI?.requestUpdate();
                },
                icon: 'fa-superscript'
            }));
        }

        // Modo de coloreado
        voronoiGroup.appendChild(UIUtils.createSelect({
            id: 'opt-coloring',
            label: 'Modo de coloreado',
            options: [
                { value: 'distance', label: 'Distancia (gradiente)' },
                { value: 'cell', label: 'Colores por celda' },
                { value: 'edges', label: 'Bordes (líneas)' },
                { value: 'f2-f1', label: 'F2-F1 (grietas)' }
            ],
            value: this.options.coloring,
            onChange: (val) => {
                this.options.coloring = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-paint-brush'
        }));

        // Ancho de bordes
        if (this.options.coloring === 'edges') {
            voronoiGroup.appendChild(UIUtils.createSlider({
                label: 'Ancho de bordes',
                min: 0.001,
                max: 0.2,
                value: this.options.edgeWidth,
                step: 0.001,
                onChange: (val) => {
                    this.options.edgeWidth = val;
                    window.NoiseAPI?.requestUpdate();
                },
                icon: 'fa-arrows-alt-h'
            }));
        }

        // Jitter
        voronoiGroup.appendChild(UIUtils.createSlider({
            label: 'Jitter (dispersión)',
            min: 0,
            max: 2,
            value: this.options.jitter,
            step: 0.1,
            onChange: (val) => {
                this.options.jitter = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-random'
        }));

        // Semilla
        voronoiGroup.appendChild(UIUtils.createSlider({
            label: 'Semilla',
            min: 0,
            max: 99999,
            value: this.options.seed,
            step: 1,
            onChange: (val) => {
                this.options.seed = val;
                window.NoiseAPI?.requestUpdate();
            },
            icon: 'fa-seedling'
        }));

        // Botón random semilla
        const randomSeedBtn = document.createElement('button');
        randomSeedBtn.className = 'btn secondary';
        randomSeedBtn.style.width = '100%';
        randomSeedBtn.style.marginTop = '8px';
        randomSeedBtn.innerHTML = '<i class="fas fa-dice"></i> Semilla aleatoria';
        randomSeedBtn.addEventListener('click', () => {
            this.options.seed = Math.floor(Math.random() * 99999);
            window.NoiseAPI?.requestUpdate();
            // Actualizar slider
            const slider = voronoiGroup.querySelector('input[type="range"]');
            if (slider) slider.value = this.options.seed;
        });
        voronoiGroup.appendChild(randomSeedBtn);

        container.appendChild(voronoiGroup);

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
            type: 'voronoi',
            options: { ...this.options }
        };
    },

    setConfig(config) {
        if (config.options) {
            this.options = { ...this.defaults, ...config.options };
        }
    }
};

VoronoiNoise.init();

function registerVoronoi() {
    if (typeof NoiseAPI !== 'undefined' && NoiseAPI.register) {
        NoiseAPI.register(VoronoiNoise);
    } else {
        setTimeout(registerVoronoi, 10);
    }
}
registerVoronoi();
