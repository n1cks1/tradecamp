import { createPainter } from './scene.js';

let paint;
self.onmessage = async ({ data }) => {
    if (data.canvas) {
        try {
            paint = await createPainter(data.canvas, status => self.postMessage(status));
            self.postMessage('ready');
        } catch {
            self.postMessage('unavailable');
        }
    } else {
        paint(data.progress, data.view);
    }
};
