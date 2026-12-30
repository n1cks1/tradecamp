// Бегущая строка с постоянной скоростью: скролл вниз → лента вправо, вверх → влево.
// Плюс .ecosystem наезжает на карусель при прокрутке.

const carousel = document.querySelector('.carousel');

if (carousel) {
    initMarquee(carousel);

    const art = document.querySelector('.ecosystem__art');
    if (art) initOverlap(carousel, art);
}

function initMarquee(root) {
    const track = root.querySelector('.carousel__track');
    const group = track && track.querySelector('.carousel__group');
    if (!group || !track.animate) return;

    const DESIGN_WIDTH = 1440;
    const SPEED = 50; // px/с на ширине макета, не зависит от скорости скролла

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let animation;
    let direction = 'normal';
    let lastScrollY = window.scrollY;
    let buildId = 0;
    let inView = false;

    // Let the browser run the transform between scroll events. Keep the
    // current point in the repeated text when resizing or changing direction.
    function build() {
        buildId = 0;
        const progress = animation?.effect.getComputedTiming().progress ?? 0;
        animation?.cancel();
        animation = null;
        track.querySelectorAll('[data-clone]').forEach((node) => node.remove());
        if (reducedMotion.matches) return;

        root.scrollLeft = 0;
        const groupWidth = group.getBoundingClientRect().width;
        if (!groupWidth) return;

        const copies = Math.ceil(root.clientWidth / groupWidth) + 1;
        for (let i = 0; i < copies; i++) {
            const clone = group.cloneNode(true);
            clone.dataset.clone = '';
            clone.setAttribute('aria-hidden', 'true');
            track.append(clone);
        }

        const duration = 1000 * groupWidth / (SPEED * window.innerWidth / DESIGN_WIDTH);
        animation = track.animate(
            [{ transform: 'translateX(0)' }, { transform: `translateX(-${groupWidth}px)` }],
            { duration, iterations: Infinity, direction }
        );
        animation.currentTime = duration * (direction === 'normal' ? progress : 1 - progress);
        if (!inView) animation.pause();
    }

    function scheduleBuild() {
        if (!buildId) buildId = requestAnimationFrame(build);
    }

    function onScroll() {
        const y = window.scrollY;
        const next = y > lastScrollY ? 'reverse' : 'normal';
        const moved = y !== lastScrollY;
        lastScrollY = y;
        if (!moved || next === direction) return;
        direction = next;
        if (!animation) return;

        const { duration, progress } = animation.effect.getComputedTiming();
        animation.effect.updateTiming({ direction });
        animation.currentTime = duration * (direction === 'normal' ? progress : 1 - progress);
    }

    new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (inView) animation?.play();
        else animation?.pause();
    }).observe(root);

    const sizes = new ResizeObserver(scheduleBuild);
    sizes.observe(root);
    sizes.observe(group);
    reducedMotion.addEventListener('change', scheduleBuild);
    window.addEventListener('scroll', onScroll, { passive: true });
    scheduleBuild();
}

function initOverlap(root, art) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const RANGE = 0.8; // за какую долю высоты окна секция полностью накрывает карусель
    const nativeScroll = CSS.supports('animation-timeline: view()') &&
        CSS.supports('animation-range: cover 0px cover 100px');

    let start = 0;
    let range = 1;
    let shift = 0;
    let lastOverlap = 0;
    let ticking = false;

    function measure() {
        // The decorated layer moves. Measure the static parent instead.
        const nextTop = art.parentElement.getBoundingClientRect().top + window.scrollY;
        shift = nextTop - (root.getBoundingClientRect().top + window.scrollY);

        // старт: верх секции показался у нижнего края окна
        start = Math.max(0, nextTop - window.innerHeight);

        range = Math.max(1, window.innerHeight * RANGE);
        if (nativeScroll) {
            // A tall viewport can already show the section at scrollY = 0.
            const offset = Math.max(0, window.innerHeight - nextTop);
            art.style.setProperty('--slide', `${shift}px`);
            art.style.setProperty('--slide-start', `${offset}px`);
            art.style.setProperty('--slide-end', `${offset + range}px`);
        } else {
            update();
        }
    }

    function update() {
        ticking = false;
        const progress = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, (window.scrollY - start) / range));
        // Сдвигаем только верхнюю границу, не меняя высоту документа при прокрутке.
        const overlap = shift * progress;
        if (overlap === lastOverlap) return;
        lastOverlap = overlap;
        art.style.setProperty('--overlap', `${overlap}px`);
    }

    function onScroll() {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }

    if (!nativeScroll) {
        window.addEventListener('scroll', onScroll, { passive: true });
        reducedMotion.addEventListener('change', update);
    }
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    if (document.fonts) document.fonts.ready.then(measure);

    measure();
}
