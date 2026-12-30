const SPEED = 1.05;
const RESPONSE_MS = 72;
const SETTLED = .0005;
const LONG_FRAME_MS = 24;
const SHORT_PATH_WIDTH = 270;

// Sample consecutive animation frames, not scroll events. One missed frame
// during startup shouldn't switch a fast screen to the shorter travel.
export function measureCadence(schedule = requestAnimationFrame) {
    return new Promise(resolve => {
        let last;
        let slowFrames = 0;
        function sample(time) {
            if (last !== undefined) {
                if (time - last < LONG_FRAME_MS) return resolve(false);
                if (++slowFrames === 3) return resolve(true);
            }
            last = time;
            schedule(sample);
        }
        schedule(sample);
    });
}

export function createMotion(slow) {
    let scale;
    let shortPath;
    let lead;
    let position;
    let previous;
    let changed = 0;

    function reset(scroll, width) {
        // Keep a stable scroll-to-pose mapping throughout a pass. On a wide
        // screen at 30 Hz, shorten both the path and speed by the same factor
        // so a flick never leaves a long queue of movement to replay.
        shortPath = Math.min(1, SHORT_PATH_WIDTH / width);
        scale = slow ? shortPath : 1;
        position = lead = scroll * scale;
        previous = undefined;
        changed = 0;
    }

    function advance(scroll, time) {
        const interval = previous === undefined ? 8 : time - previous;
        if (previous !== undefined) {
            // Remember sustained refresh changes for the next entry. Avoid
            // reversing direction just because the power source changed.
            changed = (slow ? interval < 21 : interval >= LONG_FRAME_MS) ? changed + 1 : 0;
            if (changed >= 4) {
                slow = !slow;
                changed = 0;
            }
        }

        // Both paths pass through the same centre. Only switch paths there
        // or on entry, never halfway around the bend.
        if (Math.abs(scroll) < .01) scale = slow ? shortPath : 1;
        const target = scroll * scale;
        const elapsed = Math.max(0, Math.min(interval, 1000 / 30));
        const gain = 1 - Math.exp(-elapsed / RESPONSE_MS);
        // Bound the change on a single late frame as well as the speed per
        // second. The second filter eases both starts and reversals.
        const step = interval >= LONG_FRAME_MS ? shortPath / 30 : 1 / 60;
        const limit = SPEED * Math.min(scale * elapsed / 1000, step);
        lead += Math.max(-limit, Math.min(limit, (target - lead) * gain));
        position += Math.max(-limit, Math.min(limit, (lead - position) * gain));
        if (Math.abs(target - position) < SETTLED && Math.abs(target - lead) < SETTLED) {
            position = lead = target;
            previous = undefined;
            return false;
        }
        previous = time;
        return true;
    }

    return { reset, advance, get position() { return position; } };
}
