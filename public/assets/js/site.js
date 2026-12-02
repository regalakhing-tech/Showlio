// Shared behaviour for the Explore, Features and About pages: icons, the header and its phone menu,
// account buttons, the FAQ and a gentle reveal as sections scroll into view.
import { information } from './site-info.js';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="/assets/icons.svg#${name}"/></svg>`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

$$('[data-icon]').forEach((element) => { element.innerHTML = icon(element.dataset.icon); });

const header = $('.site-header');
const nav = $('#main-nav');
const menu = $('.menu-toggle');
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  // Swap only the icon reference: replacing the svg would detach the clicked element mid-event,
  // and the outside-click check below would then close the menu straight away.
  menu.querySelector('use')?.setAttribute('href', `/assets/icons.svg#${open ? 'close' : 'menu'}`);
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setMenu(false); });
document.addEventListener('click', (event) => { if (!event.composedPath().includes(header)) setMenu(false); });
const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Account screens live on their own page.
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (button?.dataset.action === 'create') location.href = '/auth/#create';
  if (button?.dataset.action === 'signin') location.href = '/auth/';
});

$('#copyright-year')?.replaceChildren(String(new Date().getFullYear()));

// The footer's help, policy and social buttons open the same small dialog as on the home page.
const dialog = $('#preview-dialog');
let lastFocus;
document.addEventListener('click', (event) => {
  const info = event.target.closest('[data-info]');
  if (info && dialog) {
    const [title, copy] = information[info.dataset.info] ?? information.help;
    lastFocus = document.activeElement;
    $('#dialog-content').innerHTML = `<p class="eyebrow">SHOWLIO COMMUNITY</p><h2 id="dialog-title">${title}</h2><p class="dialog-description">${copy}</p><button class="button button-primary" data-dialog-close>Keep Exploring ${icon('arrow')}</button>`;
    dialog.showModal();
    document.body.classList.add('dialog-open');
  }
  if (event.target.closest('[data-dialog-close], .dialog-close')) dialog?.close();
});
dialog?.addEventListener('click', (event) => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
dialog?.addEventListener('close', () => { document.body.classList.remove('dialog-open'); if (lastFocus?.isConnected) lastFocus.focus(); });

// The home page's reveal: things rise (cards pop, photos come into focus) as they reach the screen,
// one after another. Content is only hidden by this script, so it stays visible without it.
if (!reduced() && 'IntersectionObserver' in window) {
  const items = [];
  for (const group of $$('[data-stagger]')) [...group.children].forEach((child, index) => items.push([child, 'up', index]));
  for (const element of $$('[data-anim]')) {
    const siblings = [...element.parentElement.children].filter((child) => child.dataset.anim === element.dataset.anim);
    items.push([element, element.dataset.anim, Math.max(0, siblings.indexOf(element))]);
  }
  const watch = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const element = entry.target;
      watch.unobserve(element);
      element.classList.add('is-revealed');
      const index = Number(element.style.getPropertyValue('--i') || 0);
      // Hand the element back to its own hover styles once it has arrived.
      setTimeout(() => { element.classList.remove('reveal', 'is-revealed'); element.removeAttribute('data-reveal'); element.style.removeProperty('--i'); }, 1600 + index * 80);
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  for (const [element, kind, index] of items) {
    element.classList.add('reveal');
    if (kind !== 'up') element.dataset.reveal = kind;
    element.style.setProperty('--i', String(Math.min(index, 6)));
    watch.observe(element);
  }
}
