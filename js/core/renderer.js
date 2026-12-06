/* Renderizado asíncrono con Worker y fallback compatible con file://. */
(function (root) {
    'use strict';

    function render(type, options, width, height, { onProgress = null, signal = null } = {}) {
        return new Promise((resolve, reject) => {
            if (signal?.aborted) {
                reject(new DOMException('Operación cancelada', 'AbortError'));
                return;
            }

            let worker = null;
            let fallbackTimer = null;
            let settled = false;
            const cleanup = () => {
                if (worker) worker.terminate();
                if (fallbackTimer !== null) clearTimeout(fallbackTimer);
                signal?.removeEventListener('abort', abort);
            };
            const succeed = data => {
                if (settled) return;
                settled = true;
                cleanup();
                resolve({ data, width, height });
            };
            const fail = error => {
                if (settled) return;
                settled = true;
                cleanup();
                reject(error);
            };
            const abort = () => fail(new DOMException('Operación cancelada', 'AbortError'));
            signal?.addEventListener('abort', abort, { once: true });

            const canUseWorker = typeof Worker !== 'undefined' && root.location?.protocol !== 'file:';
            if (canUseWorker) {
                try {
                    worker = new Worker('js/noise-worker.js');
                    worker.onmessage = event => {
                        const message = event.data;
                        if (message.kind === 'progress') {
                            onProgress?.(message.progress);
                        } else if (message.kind === 'done') {
                            onProgress?.(1);
                            succeed(new Uint8ClampedArray(message.buffer));
                        } else if (message.kind === 'error') {
                            fail(new Error(message.message));
                        }
                    };
                    worker.onerror = event => fail(new Error(event.message || 'Error en el Worker'));
                    worker.postMessage({ type, options, width, height });
                    return;
                } catch (error) {
                    worker?.terminate();
                    worker = null;
                }
            }

            fallbackTimer = setTimeout(() => {
                try {
                    const data = root.NoiseEngine.generate(type, width, height, options, onProgress);
                    onProgress?.(1);
                    succeed(data);
                } catch (error) {
                    fail(error);
                }
            }, 0);
        });
    }

    root.NoiseRenderer = { render };
})(globalThis);
