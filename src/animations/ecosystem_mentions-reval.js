const mentions = document.querySelector('.ecosystem__mentions');
if (mentions) initReveal(mentions, 'ecosystem__mentions--visible');

function initReveal(element, visibleClass) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
        element.classList.add(visibleClass);
        return;
    }

    element.classList.add('is-animated');
    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        element.classList.add(visibleClass);
        observer.disconnect();
    }, { threshold: 0.2 });

    observer.observe(element);
}
