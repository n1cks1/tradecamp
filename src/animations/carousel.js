// Бегущая строка с постоянной скоростью: скролл вниз → лента вправо, вверх → влево.
// Плюс .ecosystem наезжает на карусель при прокрутке.

const carousel = document.querySelector('.carousel');

if (carousel) {
    initMarquee(carousel);

    const ecosystem = document.querySelector('.ecosystem');
    if (ecosystem) initOverlap(carousel, ecosystem);
}

function initMarquee(root) {
    const track = root.querySelector('.carousel__track');
    const group = track && track.querySelector('.carousel__group');
    if (!group) return;

    const DESIGN_WIDTH = 1440;
    const SPEED = 50; // px/с на ширине макета, не зависит от скорости скролла

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let groupWidth = 0;
    let offset = 0;
    let direction = -1; // -1 влево, 1 вправо
    let lastScrollY = window.scrollY;
    let lastTime = 0;
    let rafId = 0;
    let buildId = 0;
    let inView = false;

    // держим offset в диапазоне (-groupWidth, 0] в обе стороны
    const wrap = (x) => (groupWidth ? ((x % groupWidth) - groupWidth) % groupWidth : 0);
    const scale = () => window.innerWidth / DESIGN_WIDTH;
    const render = () => {
        track.style.transform = `translate3d(${offset}px, 0, 0)`;
    };

    // клонируем группу столько раз, чтобы лента всегда перекрывала экран
    function build() {
        buildId = 0;
        track.querySelectorAll('[data-clone]').forEach((node) => node.remove());

        if (reducedMotion.matches) {
            track.style.transform = '';
            return;
        }

        root.scrollLeft = 0;
        groupWidth = group.getBoundingClientRect().width;
        if (!groupWidth) return;

        const copies = Math.ceil(root.clientWidth / groupWidth) + 1;
        for (let i = 0; i < copies; i++) {
            const clone = group.cloneNode(true);
            clone.dataset.clone = '';
            clone.setAttribute('aria-hidden', 'true');
            track.append(clone);
        }

        offset = wrap(offset);
        render();
    }

    function scheduleBuild() {
        if (!buildId) buildId = requestAnimationFrame(build);
    }

    function tick(time) {
        const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
        lastTime = time;

        offset = wrap(offset + direction * SPEED * scale() * dt);

        render();
        rafId = requestAnimationFrame(tick);
    }

    function start() {
        if (rafId || !inView || reducedMotion.matches) return;
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
    }

    function stop() {
        cancelAnimationFrame(rafId);
        rafId = 0;
    }

    function onScroll() {
        const y = window.scrollY;
        const delta = y - lastScrollY;
        lastScrollY = y;
        if (!delta) return;

        // меняется только направление; обновляем всегда,
        // чтобы при появлении на экране оно уже было верным
        direction = delta > 0 ? 1 : -1;
    }

    // крутим только пока карусель на экране
    new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        inView ? start() : stop();
    }).observe(root);

    new ResizeObserver(scheduleBuild).observe(root);
    new ResizeObserver(scheduleBuild).observe(group);

    reducedMotion.addEventListener('change', () => {
        build();
        reducedMotion.matches ? stop() : start();
    });
    window.addEventListener('scroll', onScroll, { passive: true });
    if (document.fonts) document.fonts.ready.then(scheduleBuild);

    build();
}

function initOverlap(root, next) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const RANGE = 0.8; // за какую долю высоты окна секция полностью накрывает карусель

    let start = 0;
    let range = 1;
    let shift = 0;
    let ticking = false;

    function measure() {
        const rootTop = root.getBoundingClientRect().top + window.scrollY;
        const nextRect = next.getBoundingClientRect();
        const nextTop = nextRect.top + window.scrollY;

        // насколько поднять секцию, чтобы её верх дошёл до верха карусели
        shift = nextTop - rootTop;

        // старт: верх секции показался у нижнего края окна
        start = Math.max(0, nextTop - window.innerHeight);

        range = Math.max(1, window.innerHeight * RANGE);
        update();
    }

    function update() {
        ticking = false;
        const progress = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, (window.scrollY - start) / range));
        // Сдвигаем только верхнюю границу, не меняя высоту документа при прокрутке.
        next.style.setProperty('--overlap', `${shift * progress}px`);
    }

    function onScroll() {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    reducedMotion.addEventListener('change', update);
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    if (document.fonts) document.fonts.ready.then(measure);

    measure();
}
