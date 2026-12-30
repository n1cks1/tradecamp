import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMotion, measureCadence } from '../src/animations/coins/motion.js';
import { count, projectCoins } from '../src/animations/coins/path.js';

test('a single slow frame during setup does not shorten the path', async () => {
    const measure = times => measureCadence(callback => callback(times.shift()));
    assert.equal(await measure([0, 33, 67, 100]), true);
    assert.equal(await measure([0, 52, 61]), false);
    assert.equal(await measure([0, 17]), false);
});

function settle(motion, target, hz, time = 0) {
    for (let i = 0; i < 3 * hz; i++) {
        time += 1000 / hz;
        if (!motion.advance(target, time)) return time;
    }
    assert.fail('Motion did not settle within three seconds');
}

for (const hz of [30, 60, 90, 120, 144]) {
    test(`fast swipe, reversal and rest at ${hz} Hz`, () => {
        const motion = createMotion(hz === 30);
        motion.reset(-.76, 760);
        let time = 0;
        let peak = 0;
        for (const target of [.5, -.5, .4]) {
            for (let i = 0; i < hz / 2; i++) {
                const before = motion.position;
                time += 1000 / hz;
                motion.advance(target, time);
                peak = Math.max(peak, Math.abs(motion.position - before));
            }
        }
        assert.ok(peak > .9 / hz * (hz === 30 ? .35 : 1), 'animation should move');
        assert.ok(peak <= (hz === 30 ? .0125 : 1.051 / hz), 'travel per frame');
        const end = settle(motion, 0, hz, time);
        assert.equal(motion.position, 0);
        assert.equal(motion.advance(0, end + 1000), false);
    });
}

test('a frame stall or power change does not move the artwork backwards', () => {
    const motion = createMotion(false);
    motion.reset(.2, 760);
    let time = 0;
    for (const dt of [8, 8, 9, 8, 630, 33, 34, 33, 34, 32, 34, 33, 8, 8]) {
        const before = motion.position;
        motion.advance(.9, time += dt);
        assert.ok(motion.position >= before);
        assert.ok(motion.position - before < .0125);
    }
    motion.reset(-.5, 760);
    assert.ok(motion.position > -.2 && motion.position < -.15);
    settle(motion, 0, 120);
    motion.reset(-.5, 760);
    assert.equal(motion.position, -.5);
});

test('small canvases retain the original range even on a slower display', () => {
    const motion = createMotion(true);
    motion.reset(-.7, 125);
    const end = settle(motion, .6, 30);
    assert.ok(end < 2000);
    assert.equal(motion.position, .6);
});

test('the entire path projects to finite positions and valid rotations', () => {
    const angle = 22.9 * Math.PI / 180;
    const view = { left: -.166, top: -1.61, sx: .001567, sy: .00106,
        cos: Math.cos(angle), sin: Math.sin(angle) };
    const data = new Float32Array(count * 8);
    for (let i = -1000; i <= 1000; i++) {
        const n = projectCoins(data, i / 1000, view);
        assert.ok(n > 0 && n <= count);
        for (let k = 0; k < 8 * n; k += 8) {
            assert.ok(Number.isFinite(data[k] + data[k + 1] + data[k + 7]));
            assert.ok(data[k + 2] > 0 && data[k + 3] > 0);
            assert.ok(Math.abs(data[k + 4] ** 2 + data[k + 5] ** 2 - 1) < 1e-6);
            assert.ok(Math.abs(data[k + 6]) <= 1);
        }
    }
});
