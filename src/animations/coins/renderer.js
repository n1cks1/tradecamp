import { createMotion, measureCadence } from './motion.js';

const MAX_PIXELS = 1_200_000;

async function createLayer(notify) {
    let canvas = document.createElement('canvas');
    if (canvas.transferControlToOffscreen && window.Worker) {
        let worker;
        try {
            worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module', name: 'Tradecamp coins' });
            const offscreen = canvas.transferControlToOffscreen();
            await new Promise((resolve, reject) => {
                worker.onerror = event => {
                    event.preventDefault();
                    reject();
                };
                worker.onmessage = ({ data }) => data === 'ready' ? resolve() : reject();
                worker.postMessage({ canvas: offscreen }, [offscreen]);
            });
            worker.onmessage = ({ data }) => notify(data);
            worker.onerror = () => notify('lost');
            return { canvas, paint: (progress, view) => worker.postMessage({ progress, view }) };
        } catch {
            // A transferred canvas cannot be reused if worker WebGL fails.
            worker?.terminate();
            canvas = document.createElement('canvas');
        }
    }
    const { createPainter } = await import('./scene.js');
    return { canvas, paint: await createPainter(canvas, notify) };
}

// Read the WebP's CSS frame only on resize. Its crop and breakpoints remain
// the source of truth for both the fallback and animated versions.
function resize(canvas, artwork) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return null;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(MAX_PIXELS / (width * height)));
    const style = getComputedStyle(artwork);
    const transform = new DOMMatrixReadOnly(style.transform);
    const scale = parseFloat(style.width) / 1792;
    return {
        width,
        pixelsWide: Math.round(width * ratio),
        pixelsHigh: Math.round(height * ratio),
        cos: transform.a,
        sin: transform.b,
        left: 2 * (parseFloat(style.left) - canvas.offsetLeft) / width - 1,
        top: 2 * (parseFloat(style.top) - canvas.offsetTop) / height - 1,
        sx: 2 * scale / width,
        sy: 2 * scale / height,
    };
}

export async function createOrbit(section, artwork) {
    let view;
    let origin;
    let height;
    let viewport;
    let target;
    let firstFrame = true;
    let frame = 0;
    let active = false;
    let ready = true;
    let busy = false;
    let dirty = false;

    const [{ canvas, paint }, slow] = await Promise.all([createLayer(onPaint), measureCadence()]);
    const motion = createMotion(slow);
    canvas.className = 'ecosystem__orbit';
    canvas.setAttribute('aria-hidden', 'true');
    artwork.parentElement.append(canvas);

    // Keep at most one frame in flight. If the device is busy, scroll events
    // replace the target instead of building a queue of stale worker messages.
    function requestDraw() {
        dirty = true;
        if (!busy && !frame && active && ready) frame = requestAnimationFrame(tick);
    }

    function onPaint(status) {
        busy = false;
        if (status === 'painted') {
            if (active && view && firstFrame) {
                section.classList.add('is-orbiting');
                firstFrame = false;
            }
            if (dirty) requestDraw();
        } else {
            ready = status === 'ready';
            sync();
        }
    }

    function readScroll() {
        const distance = window.scrollY - origin;
        const range = distance < 0 ? viewport : height;
        target = Math.max(-1, Math.min(1, distance / Math.max(1, range)));
    }

    function onScroll() {
        if (view) readScroll();
        requestDraw();
    }

    function tick(time) {
        frame = 0;
        if (!view) {
            const rect = section.getBoundingClientRect();
            origin = rect.top + window.scrollY;
            height = rect.height;
            viewport = window.innerHeight;
            readScroll();
            view = resize(canvas, artwork);
            if (!view) return;
        }
        if (firstFrame) motion.reset(target, view.width);
        dirty = motion.advance(target, time);
        busy = true;
        paint(motion.position, view);
    }

    function sync() {
        if (active && ready) {
            window.addEventListener('scroll', onScroll, { passive: true });
            window.addEventListener('resize', invalidate);
            requestDraw();
        } else {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', invalidate);
            cancelAnimationFrame(frame);
            frame = 0;
            view = null;
            firstFrame = true;
            section.classList.remove('is-orbiting');
        }
    }

    function invalidate() {
        view = null;
        requestDraw();
    }

    const observer = new ResizeObserver(invalidate);
    observer.observe(artwork);
    observer.observe(canvas);
    return { setActive(value) { active = value; sync(); } };
}
