import vertex from './coin.vert.glsl?raw';
import fragment from './coin.frag.glsl?raw';
import { count, projectCoins } from './path.js';
import { createMotion, measureCadence } from './motion.js';

const SEGMENTS = 72;
const MAX_PIXELS = 1_200_000;

// The two faces and the rounded rim share a single indexed mesh.
// The vertex shader revolves its 14 profile points around each coin's axis.
async function createScene(gl) {
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    // Let the browser paint the WebP while it finishes compiling the shaders.
    while (parallel && !gl.isContextLost() &&
        !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
        await new Promise(requestAnimationFrame);
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const message = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error(message || 'Unable to link coin shaders');
    }
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program, 'segments'), SEGMENTS);
    gl.enable(gl.CULL_FACE);
    gl.frontFace(gl.CW);

    const indices = [];
    for (let ring = 0; ring < 13; ring++) {
        for (let i = 0; i < SEGMENTS; i++) {
            const a = ring * SEGMENTS + i;
            const b = ring * SEGMENTS + (i + 1) % SEGMENTS;
            indices.push(a, b, b + SEGMENTS, a, b + SEGMENTS, a + SEGMENTS);
        }
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    const instances = new Float32Array(count * 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, instances.byteLength, gl.DYNAMIC_DRAW);
    for (const location of [0, 1]) {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 32, location * 16);
        gl.vertexAttribDivisor(location, 1);
    }

    return (progress, view) => {
        const visible = projectCoins(instances, progress, view);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances, 0, visible * 8);
        gl.drawElementsInstanced(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0, visible);
    };
}

// Read the WebP's CSS frame only on resize. Its crop and breakpoints remain
// the source of truth for both the fallback and animated versions.
function resize(gl, artwork) {
    const { canvas } = gl;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return null;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(MAX_PIXELS / (width * height)));
    const style = getComputedStyle(artwork);
    const transform = new DOMMatrixReadOnly(style.transform);
    const scale = parseFloat(style.width) / 1792;
    const projection = {
        width,
        cos: transform.a,
        sin: transform.b,
        left: 2 * (parseFloat(style.left) - canvas.offsetLeft) / width - 1,
        top: 2 * (parseFloat(style.top) - canvas.offsetTop) / height - 1,
        sx: 2 * scale / width,
        sy: 2 * scale / height,
    };
    const pixelsWide = Math.round(width * ratio);
    const pixelsHigh = Math.round(height * ratio);
    if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
    if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
    gl.viewport(0, 0, canvas.width, canvas.height);
    return projection;
}

export async function createOrbit(section, artwork) {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { antialias: true, depth: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const [initialScene, slow] = await Promise.all([createScene(gl), measureCadence()]);
    let draw = initialScene;
    const motion = createMotion(slow);
    canvas.className = 'ecosystem__orbit';
    canvas.setAttribute('aria-hidden', 'true');
    artwork.parentElement.append(canvas);

    let view;
    let origin;
    let height;
    let viewport;
    let target;
    let firstFrame = true;
    let frame = 0;
    let active = false;

    function requestDraw() {
        if (!frame && active && draw) frame = requestAnimationFrame(tick);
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
            view = resize(gl, artwork);
            if (!view) return;
        }
        if (firstFrame) motion.reset(target, view.width);
        if (motion.advance(target, time)) requestDraw();
        draw(motion.position, view);
        if (firstFrame) {
            section.classList.add('is-orbiting');
            firstFrame = false;
        }
    }

    function sync() {
        if (active && draw && !gl.isContextLost()) {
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
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        draw = null;
        sync();
    });
    canvas.addEventListener('webglcontextrestored', async () => {
        try {
            draw = await createScene(gl);
        } catch (error) {
            console.warn('Tradecamp coin animation unavailable', error);
        }
        sync();
    });
    return { setActive(value) { active = value; sync(); } };
}
