const header = document.querySelector('.hero__layout .header');
const toggle = header.querySelector('.header__menu-toggle');

function setExpanded(expanded) {
    toggle.setAttribute('aria-expanded', String(expanded));
}

header.classList.add('has-menu-toggle');
toggle.addEventListener('click', () => setExpanded(toggle.getAttribute('aria-expanded') !== 'true'));

header.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setExpanded(false);
        toggle.focus();
    }
});

header.addEventListener('focusout', event => {
    if (!header.contains(event.relatedTarget)) setExpanded(false);
});

document.addEventListener('click', event => {
    if (!header.contains(event.target) || event.target.closest('a')) setExpanded(false);
});
