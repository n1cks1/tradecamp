// Orthographic key poses of the original 1792 × 2400 artwork.
// x, y, radius, axle roll (deg), cosine of the viewing angle.
const poses = [
    [675, -465, 205, -18, .41], [715, -325, 204, -24, .47], [770, -191, 203, -28, .50],
    [826, -59, 202, -30, .54], [877, 67, 201, -30, .58], [922, 192, 200, -26, .62],
    [948, 315, 198, -9, .66], [936, 448, 198, 14, .60], [875, 562, 198, 37, .47],
    [782, 652, 198, 48, .415], [679, 727, 199, 54, .385], [570, 795, 200, 56, .37],
    [462, 861, 200, 52, .22], [366, 931, 201, 45, .043], [302, 1000, 202, 32, -.33],
    [271, 1077, 204, 19, -.60], [287, 1137, 207, 4, -.705], [333, 1183, 210, -14, -.75],
    [407, 1215, 214, -30, -.75], [502, 1236, 219, -42, -.70], [616, 1247, 224, -52, -.64],
    [742, 1248, 228, -59, -.57], [880, 1239, 232, -63, -.445], [1029, 1247, 233, -54, -.25],
    [1176, 1284, 233, -43, -.094], [1311, 1349, 233, -32, -.018], [1431, 1438, 232, -21, -.040],
    [1532, 1548, 230, -11, -.16], [1606, 1673, 227, 2, -.37], [1654, 1796, 226, 14, -.52],
    [1683, 1917, 228, 29, -.61], [1696, 2026, 231, 42, -.68],
];
export const count = poses.length - 3;

// The camera sees the far bend first, then each of the two arcs coming
// towards it. Draw from back to front so adjacent rims overlap naturally.
const bend = 12;
const radians = Math.PI / 180;

export function projectCoins(data, progress, view) {
    const { left, top, sx, sy, cos, sin } = view;
    // Measure travel in coin spacings. Open the fan about its midpoint so
    // changing the gap cannot send the far end racing around the bend.
    const spread = progress * progress;
    const gap = 1 + .024 * spread;
    const start = 1.12 * progress - (count - 1) * (gap - 1) / 2;
    const split = Math.ceil((bend - start) / gap);

    let offset = 0;
    for (let j = 0; j < count; j++) {
        const coin = j < split ? split - 1 - j : j;
        const position = start + coin * gap;
        if (position < 0 || position >= count) continue;

        // Sample the spline separately for each coin, including its tilt.
        const i = Math.floor(position);
        const t = position - i;
        const t2 = t * t;
        const t3 = t2 * t;
        const wa = -.5 * t3 + t2 - .5 * t;
        const wb = 1.5 * t3 - 2.5 * t2 + 1;
        const wc = -1.5 * t3 + 2 * t2 + .5 * t;
        const wd = .5 * (t3 - t2);
        const sample = key => wa * poses[i][key] + wb * poses[i + 1][key]
            + wc * poses[i + 2][key] + wd * poses[i + 3][key];
        const x = sample(0);
        const y = sample(1);
        const radius = sample(2) * (1 - .035 * spread);
        const rx = radius * sx;
        const ry = radius * sy;
        const cy = top + sy * (sin * x + cos * y);
        const cx = left + sx * (cos * x - sin * y);
        if (Math.abs(cx) > 1 + rx * 1.02 || Math.abs(cy) > 1 + ry * 1.02) continue;

        // Bank out over the final two poses. In shorter crops start turning
        // 1.5 radii before the bottom, leaving room for the tilted rim.
        const remaining = count - position;
        const exit = Math.max(0, 1 - remaining / 2, 1.5 - (1 - cy) / ry);
        if (exit >= 1) continue;

        // Pass edge-on through the tight bend, where draw order reverses.
        const bank = progress * (1 - Math.exp(-.2 * (position - bend + .6) ** 2));
        const roll = coin * .64 + progress * 1.2;
        const angle = sample(3) * radians + .075 * bank * Math.sin(roll);
        const tilt = Math.acos(sample(4)) + .15 * bank * Math.cos(roll);
        const u = Math.cos(angle);
        const v = Math.sin(angle);
        data[offset++] = cx + (1 + rx * 1.02 - cx) * exit * exit;
        data[offset++] = cy;
        data[offset++] = rx;
        data[offset++] = ry;
        data[offset++] = u * cos - v * sin;
        data[offset++] = u * sin + v * cos;
        data[offset++] = Math.cos(tilt);
        // Studio lighting follows the position along the track, not the coin ID.
        data[offset++] = position - 2;
    }
    return offset / 8;
}
