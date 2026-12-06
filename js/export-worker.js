/* Worker de exportación: genera, aplica canales y codifica sin bloquear la UI. */
'use strict';

importScripts('core/noise-utils.js', 'core/noise-engine.js');

async function encodeImage(data, width, height, mimeType) {
    if (typeof OffscreenCanvas === 'undefined') return null;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) return null;
    const imageData = context.createImageData(width, height);
    imageData.data.set(data);
    context.putImageData(imageData, 0, 0);
    const blob = await canvas.convertToBlob({ type: mimeType, quality: 0.95 });
    return blob.type === mimeType ? blob : null;
}

self.onmessage = async event => {
    const { type, width, height, options, channels, format } = event.data;
    try {
        const data = NoiseEngine.generate(type, width, height, options, progress => {
            self.postMessage({ kind: 'progress', progress: progress * 0.85 });
        });

        for (let i = 0; i < data.length; i += 4) {
            if (!channels.r) data[i] = 0;
            if (!channels.g) data[i + 1] = 0;
            if (!channels.b) data[i + 2] = 0;
        }
        self.postMessage({ kind: 'progress', progress: 0.9 });

        if (format === 'bmp' || format === 'tga') {
            const buffer = format === 'bmp'
                ? NoiseCore.encodeBMP(data, width, height)
                : NoiseCore.encodeTGA(data, width, height);
            self.postMessage(
                { kind: 'done', mime: format === 'bmp' ? 'image/bmp' : 'image/x-tga', buffer },
                [buffer]
            );
            return;
        }

        const mime = format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
        const blob = await encodeImage(data, width, height, mime);
        if (blob) {
            self.postMessage({ kind: 'done', mime, blob });
            return;
        }

        // Sin OffscreenCanvas: se devuelve la imagen para codificarla en el hilo principal.
        self.postMessage({ kind: 'raw', width, height, mime, buffer: data.buffer }, [data.buffer]);
    } catch (error) {
        self.postMessage({ kind: 'error', message: error.message || String(error) });
    }
};
