/* Worker nativo: mantiene la generación pesada fuera del hilo de la interfaz. */
'use strict';

importScripts('core/noise-utils.js', 'core/noise-engine.js');

self.onmessage = event => {
    const { type, width, height, options } = event.data;
    try {
        let lastProgress = -1;
        const data = NoiseEngine.generate(type, width, height, options, progress => {
            const rounded = Math.floor(progress * 100);
            if (rounded !== lastProgress) {
                lastProgress = rounded;
                self.postMessage({ kind: 'progress', progress });
            }
        });
        self.postMessage({ kind: 'done', width, height, buffer: data.buffer }, [data.buffer]);
    } catch (error) {
        self.postMessage({ kind: 'error', message: error.message || String(error) });
    }
};
