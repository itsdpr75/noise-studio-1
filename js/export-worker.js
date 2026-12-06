/* Worker de exportación: genera, aplica canales y codifica sin bloquear la UI. */
'use strict';

importScripts('core/noise-utils.js', 'core/noise-engine.js');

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

        if (format === 'bmp') {
            const buffer = encodeBMP(data, width, height);
            self.postMessage({ kind: 'done', mime: 'image/bmp', buffer }, [buffer]);
            return;
        }

        const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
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
