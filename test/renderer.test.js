import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOrbit } from '../src/animations/coins/renderer.js';

test('a slow renderer coalesces scrolling and cannot restart a hidden animation', async t => {
    const frames = new Map();
    const draws = [];
    const classes = new Set();
    let id = 0;
    let worker;
    class Worker {
        constructor() { worker = this; }
        postMessage(message) {
            if (message.canvas) this.reply('ready');
            else draws.push(message.progress);
        }
        reply(data) { this.onmessage({ data }); }
    }
    const window = Object.assign(new EventTarget(), { Worker, scrollY: 1000, innerHeight: 800 });
    const canvas = {
        clientWidth: 760, clientHeight: 1100, offsetTop: 0, offsetLeft: 0,
        setAttribute() {}, transferControlToOffscreen: () => ({}),
    };
    const browser = {
        window, Worker, document: { createElement: () => canvas }, devicePixelRatio: 2,
        DOMMatrixReadOnly: class { a = 1; b = 0; },
        ResizeObserver: class { observe() {} },
        getComputedStyle: () => ({ width: '1000px', left: '0px', top: '0px' }),
        requestAnimationFrame(fn) { frames.set(++id, fn); return id; },
        cancelAnimationFrame(handle) { frames.delete(handle); },
    };
    for (const [key, value] of Object.entries(browser)) {
        const original = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { value, configurable: true });
        t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
    }
    function tick(time) {
        assert.equal(frames.size, 1);
        const [[handle, fn]] = frames;
        frames.delete(handle);
        fn(time);
    }
    const pending = createOrbit({
        getBoundingClientRect: () => ({ top: 1000 - window.scrollY, height: 900 }),
        classList: { add: key => classes.add(key), remove: key => classes.delete(key) },
    }, { parentElement: { append() {} } });
    tick(0);
    tick(16);
    const orbit = await pending;
    orbit.setActive(true);
    tick(32);
    assert.deepEqual(draws, [0]);
    assert.equal(classes.size, 0, 'hold the WebP until the first frame is ready');
    for (const y of [300, 400, 500, 1600]) {
        window.scrollY = y;
        window.dispatchEvent(new Event('scroll'));
    }
    assert.equal(frames.size, 0, 'at most one frame in flight');
    worker.reply('painted');
    assert.ok(classes.has('is-orbiting'));
    tick(84);
    assert.ok(draws[1] > 0, 'only the latest target was used');
    orbit.setActive(false);
    worker.reply('painted');
    assert.equal(classes.size, 0);
    assert.equal(frames.size, 0);

    orbit.setActive(true);
    tick(116);
    worker.reply('lost');
    assert.equal(classes.size, 0);
    assert.equal(frames.size, 0);
    worker.reply('ready');
    tick(150);
    worker.reply('painted');
    assert.ok(classes.has('is-orbiting'));
    assert.equal(frames.size, 0, 'no idle draws');
});
