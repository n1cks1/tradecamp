import vertex from './coin.vert.glsl?raw';
import fragment from './coin.frag.glsl?raw';
import { count, projectCoins } from './path.js';

const SEGMENTS = 72;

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
    while (parallel && typeof requestAnimationFrame === 'function' && !gl.isContextLost() &&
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

export async function createPainter(canvas, notify) {
    const gl = canvas.getContext('webgl2', { antialias: true, depth: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL 2 unavailable');
    let draw = await createScene(gl);
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        draw = null;
        notify('lost');
    });
    canvas.addEventListener('webglcontextrestored', async () => {
        try {
            draw = await createScene(gl);
            notify('ready');
        } catch {
            notify('lost');
        }
    });

    return (progress, view) => {
        if (!draw) return;
        if (canvas.width !== view.pixelsWide || canvas.height !== view.pixelsHigh) {
            if (canvas.width !== view.pixelsWide) canvas.width = view.pixelsWide;
            if (canvas.height !== view.pixelsHigh) canvas.height = view.pixelsHigh;
            gl.viewport(0, 0, canvas.width, canvas.height);
        }
        draw(progress, view);
        notify('painted');
    };
}
