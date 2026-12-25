// Не загружаем видео ниже сгиба и оставляем постеры при reduced motion.
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const visible = new Set();

function updatePlayback() {
    for (const video of visible) {
        if (document.hidden || motion.matches) {
            video.pause();
        } else {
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
    motion.addEventListener('change', updatePlayback);
    document.addEventListener('visibilitychange', updatePlayback);
}
