// Не загружаем видео ниже сгиба и оставляем постеры при reduced motion.
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const visible = new Set();
const connection = navigator.connection;

function updatePlayback() {
    for (const video of visible) {
        if (document.hidden || motion.matches || connection?.saveData) {
            video.pause();
        } else if (video.paused && document.readyState === 'complete') {
            // Браузер может запретить автовоспроизведение даже без звука.
            video.play().catch(() => {});
        }
    }
}

if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (isIntersecting) {
                visible.add(target);
            } else {
                visible.delete(target);
                target.pause();
            }
        }
        updatePlayback();
    });

    document.querySelectorAll('video[data-motion]').forEach(video => observer.observe(video));
    // Let the browser finish the poster, styles and fonts before streaming.
    window.addEventListener('load', updatePlayback, { once: true });
    motion.addEventListener('change', updatePlayback);
    connection?.addEventListener('change', updatePlayback);
    document.addEventListener('visibilitychange', updatePlayback);
}
