/**
 * Monitor de recursos del sistema
 * Mide FPS y consumo de memoria en tiempo real
 */

const ResourceMonitor = {
    // Elementos DOM
    fpsElement: null,
    memoryElement: null,
    
    // Estado
    isRunning: false,
    frameCount: 0,
    lastTime: 0,
    lastFpsUpdate: 0,
    fps: 0,
    
    // Memoria
    memoryInterval: null,
    
    /**
     * Inicializa el monitor
     */
    init() {
        this.fpsElement = document.getElementById('fps-counter');
        this.memoryElement = document.getElementById('memory-counter');
        
        if (!this.fpsElement || !this.memoryElement) {
            console.warn('Monitor elements not found');
            return;
        }
        
        this.isRunning = true;
        this.lastTime = performance.now();
        this.lastFpsUpdate = this.lastTime;
        
        // Iniciar loops
        this.startFpsLoop();
        this.startMemoryMonitor();
    },
    
    /**
     * Loop de conteo de FPS
     */
    startFpsLoop() {
        const countFrame = () => {
            if (!this.isRunning) return;
            
            const now = performance.now();
            this.frameCount++;
            
            // Actualizar FPS cada 500ms
            if (now - this.lastFpsUpdate >= 500) {
                this.fps = Math.round((this.frameCount * 1000) / (now - this.lastFpsUpdate));
                this.updateFpsDisplay();
                
                this.frameCount = 0;
                this.lastFpsUpdate = now;
            }
            
            requestAnimationFrame(countFrame);
        };
        
        requestAnimationFrame(countFrame);
    },
    
    /**
     * Actualiza el display de FPS
     */
    updateFpsDisplay() {
        if (!this.fpsElement) return;
        
        this.fpsElement.textContent = `FPS: ${this.fps}`;
        
        // Color según rendimiento
        if (this.fps >= 55) {
            this.fpsElement.style.color = '#27ae60'; // Verde
        } else if (this.fps >= 30) {
            this.fpsElement.style.color = '#f39c12'; // Amarillo
        } else {
            this.fpsElement.style.color = '#e74c3c'; // Rojo
        }
    },
    
    /**
     * Inicia el monitoreo de memoria
     */
    startMemoryMonitor() {
        // Verificar si la API está disponible
        if (!performance.measureUserAgentSpecificMemory) {
            this.memoryElement.textContent = 'Mem: N/A';
            this.memoryElement.title = 'API no soportada en este navegador';
            return;
        }
        
        // Actualizar cada 2 segundos
        this.memoryInterval = setInterval(async () => {
            await this.updateMemoryDisplay();
        }, 2000);
        
        // Primera lectura
        this.updateMemoryDisplay();
    },
    
    /**
     * Actualiza el display de memoria
     */
    async updateMemoryDisplay() {
        if (!this.memoryElement) return;
        
        try {
            const memory = await performance.measureUserAgentSpecificMemory();
            const usedMB = (memory.bytes / (1024 * 1024)).toFixed(1);
            
            this.memoryElement.textContent = `Mem: ${usedMB} MB`;
            
            // Color según consumo
            const used = parseFloat(usedMB);
            if (used < 100) {
                this.memoryElement.style.color = '#27ae60';
            } else if (used < 500) {
                this.memoryElement.style.color = '#f39c12';
            } else {
                this.memoryElement.style.color = '#e74c3c';
            }
        } catch (error) {
            // La API puede no estar disponible o requerir contexto seguro
            this.memoryElement.textContent = 'Mem: --';
            console.warn('Memory measurement not available:', error);
        }
    },
    
    /**
     * Obtiene el FPS actual
     * @returns {number} - FPS
     */
    getFps() {
        return this.fps;
    },
    
    /**
     * Detiene el monitoreo
     */
    stop() {
        this.isRunning = false;
        if (this.memoryInterval) {
            clearInterval(this.memoryInterval);
            this.memoryInterval = null;
        }
    },
    
    /**
     * Reinicia el monitoreo
     */
    restart() {
        this.stop();
        this.frameCount = 0;
        this.init();
    }
};

/**
 * Utilidades de timing para medir rendimiento
 */
const PerformanceTimer = {
    marks: new Map(),
    
    /**
     * Inicia una medición
     * @param {string} name - Nombre de la marca
     */
    start(name) {
        this.marks.set(name, performance.now());
    },
    
    /**
     * Finaliza una medición y devuelve el tiempo
     * @param {string} name - Nombre de la marca
     * @returns {number} - Tiempo en ms
     */
    end(name) {
        const start = this.marks.get(name);
        if (!start) {
            console.warn(`Mark "${name}" not found`);
            return 0;
        }
        
        const duration = performance.now() - start;
        this.marks.delete(name);
        return duration;
    },
    
    /**
     * Mide una función
     * @param {string} name - Nombre de la medición
     * @param {Function} fn - Función a medir
     * @returns {*} - Resultado de la función
     */
    measure(name, fn) {
        this.start(name);
        const result = fn();
        const duration = this.end(name);
        console.log(`[Performance] ${name}: ${duration.toFixed(2)}ms`);
        return result;
    },
    
    /**
     * Mide una función async
     * @param {string} name - Nombre de la medición
     * @param {Function} fn - Función async a medir
     * @returns {Promise<*>} - Resultado de la función
     */
    async measureAsync(name, fn) {
        this.start(name);
        const result = await fn();
        const duration = this.end(name);
        console.log(`[Performance] ${name}: ${duration.toFixed(2)}ms`);
        return result;
    }
};

// Inicializar al cargar
document.addEventListener('DOMContentLoaded', () => {
    ResourceMonitor.init();
});
