const artwork = document.querySelector('.ecosystem__coins');

if (artwork && 'IntersectionObserver' in window && 'ResizeObserver' in window) {
    const section = artwork.closest('.ecosystem__hero');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const connection = navigator.connection;
    let nearby = false;
    let visible = false;
    let loading = false;
    let orbit;

    async function update() {
        const enabled = !document.hidden && !motion.matches && !connection?.saveData;
        if (orbit) {
            orbit.setActive(visible && enabled);
        } else if ((nearby || visible) && enabled && !loading && document.readyState === 'complete') {
            loading = true;
            prepare.disconnect();
            try {
                const { createOrbit } = await import('./coins/renderer.js');
                orbit = await createOrbit(section, artwork);
                if (orbit) update();
            } catch (error) {
                // Keep the original WebP if WebGL or the optional chunk is unavailable.
                console.warn('Tradecamp coin animation unavailable', error);
            }
        }
    }

    // Compile and measure cadence just ahead of the first scroll into view.
    // The second observer still prevents drawing outside the section.
    const prepare = new IntersectionObserver(([entry]) => {
        nearby = entry.isIntersecting;
        if (nearby) update();
    }, { rootMargin: '200px 0px' });
    prepare.observe(section);

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        update();
    }).observe(section);
    window.addEventListener('load', update, { once: true });
    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', update);
    connection?.addEventListener('change', update);
}
