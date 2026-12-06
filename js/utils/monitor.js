/* Monitor de refresco de la interfaz y memoria, sin solapar bucles o mediciones. */
(function (root) {
    'use strict';

    const ResourceMonitor = {
        fpsElement: null,
        memoryElement: null,
        running: false,
        frameCount: 0,
        lastFpsUpdate: 0,
        rafId: null,
        memoryTimer: null,

        init() {
            this.stop();
            this.fpsElement = document.getElementById('fps-counter');
            this.memoryElement = document.getElementById('memory-counter');
            if (!this.fpsElement || !this.memoryElement) return;
            this.running = true;
            this.frameCount = 0;
            this.lastFpsUpdate = performance.now();
            const countFrame = now => {
                if (!this.running) return;
                this.frameCount++;
                const elapsed = now - this.lastFpsUpdate;
                if (elapsed >= 500) {
                    const fps = Math.round(this.frameCount * 1000 / elapsed);
                    this.fpsElement.textContent = `FPS UI: ${fps}`;
                    this.fpsElement.style.color = fps >= 55 ? '#27ae60' : fps >= 30 ? '#f39c12' : '#e74c3c';
                    this.frameCount = 0;
                    this.lastFpsUpdate = now;
                }
                this.rafId = requestAnimationFrame(countFrame);
            };
            this.rafId = requestAnimationFrame(countFrame);
            this.startMemoryMonitor();
        },

        async startMemoryMonitor() {
            if (!performance.measureUserAgentSpecificMemory) {
                this.memoryElement.textContent = 'Mem: N/A';
                this.memoryElement.title = 'API no soportada en este navegador';
                return;
            }
            const update = async () => {
                if (!this.running) return;
                try {
                    const memory = await performance.measureUserAgentSpecificMemory();
                    const usedMB = memory.bytes / 1048576;
                    this.memoryElement.textContent = `Mem: ${usedMB.toFixed(1)} MB`;
                    this.memoryElement.style.color = usedMB < 100 ? '#27ae60' : usedMB < 500 ? '#f39c12' : '#e74c3c';
                } catch (error) {
                    this.memoryElement.textContent = 'Mem: --';
                }
                if (this.running) this.memoryTimer = setTimeout(update, 2000);
            };
            await update();
        },

        stop() {
            this.running = false;
            if (this.rafId !== null) cancelAnimationFrame(this.rafId);
            this.rafId = null;
            clearTimeout(this.memoryTimer);
            this.memoryTimer = null;
        }
    };

    const PerformanceTimer = {
        marks: new Map(),
        start(name) {
            this.marks.set(name, performance.now());
        },
        end(name) {
            const start = this.marks.get(name);
            if (start === undefined) return 0;
            this.marks.delete(name);
            return performance.now() - start;
        },
        measure(name, fn) {
            this.start(name);
            try {
                return fn();
            } finally {
                console.log(`[Performance] ${name}: ${this.end(name).toFixed(2)}ms`);
            }
        },
        async measureAsync(name, fn) {
            this.start(name);
            try {
                return await fn();
            } finally {
                console.log(`[Performance] ${name}: ${this.end(name).toFixed(2)}ms`);
            }
        }
    };

    document.addEventListener('DOMContentLoaded', () => ResourceMonitor.init());
    root.ResourceMonitor = ResourceMonitor;
    root.PerformanceTimer = PerformanceTimer;
})(globalThis);
