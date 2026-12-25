// Появление элементов снизу при попадании в область видимости.
// Работает для любых [data-reveal]; [data-reveal-child] анимируются,
// когда их родитель с [data-reveal] получил .is-revealed.
(() => {
    const items = document.querySelectorAll('.footer [data-reveal]');
    if (!items.length) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || !('IntersectionObserver' in window)) {
        items.forEach((el) => el.classList.add('is-revealed'));
        return;
    }

    // скрывающие стили включаются только после этого класса — без JS контент виден
    document.documentElement.classList.add('reveal-ready');

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-revealed');
                observer.unobserve(entry.target);
            });
        },
        {
            threshold: 0.2,
            rootMargin: '0px 0px -8% 0px',
        }
    );

    items.forEach((el) => observer.observe(el));
})();

// Селектор региона в футере.
document.querySelectorAll('[data-lang-select]').forEach(select => {
    const toggle = select.querySelector('[data-lang-toggle]');
    const list = select.querySelector('[data-lang-list]');
    const options = [...list.querySelectorAll('[data-lang-option]')];

    function setOpen(open) {
        select.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        if (open) list.querySelector('[aria-selected="true"]').focus();
    }

    function choose(option) {
        select.dataset.value = option.dataset.value;
        select.querySelector('[data-lang-current-label]').textContent = option.textContent.trim();
        select.querySelector('[data-lang-current-flag]').src = option.querySelector('img').src;
        options.forEach(item => {
            item.setAttribute('aria-selected', String(item === option));
        });
        setOpen(false);
        toggle.focus();
    }

    toggle.addEventListener('click', () => setOpen(!select.classList.contains('is-open')));
    list.addEventListener('click', event => {
        const option = event.target.closest('[data-lang-option]');
        if (option) choose(option);
    });

    select.addEventListener('keydown', event => {
        const index = options.indexOf(event.target);
        const last = options.length - 1;
        const positions = {
            ArrowDown: Math.min(last, index + 1),
            ArrowUp: Math.max(0, index - 1),
            Home: 0,
            End: last,
        };

        if (event.key in positions) {
            event.preventDefault();
            if (index === -1) setOpen(true);
            else options[positions[event.key]].focus();
        } else if (event.key === 'Escape') {
            setOpen(false);
            toggle.focus();
        } else if (index !== -1 && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            choose(options[index]);
        }
    });

    select.addEventListener('focusout', event => {
        if (!select.contains(event.relatedTarget)) setOpen(false);
    });
    document.addEventListener('pointerdown', event => {
        if (!select.contains(event.target)) setOpen(false);
    });
});
