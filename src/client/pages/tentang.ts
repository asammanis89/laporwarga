import '../styles/app.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { $$ } from '../lib/dom';
import { mountPublic } from '../lib/layout';

/*
 * "Tentang" page: what LaporWarga is for, in pictures. The shared motion layer (startMotion via mountPublic) only counts
 * up the hero figures; this page adds its own GSAP: hero entrance, staggered reveals, and the flow line that draws as
 * you scroll. With prefers-reduced-motion nothing moves and everything is shown in its final state (CSS default).
 */
gsap.registerPlugin(ScrollTrigger);
mountPublic('tentang');

// Screenshot tabs (WAI-ARIA tabs: arrow keys move between tabs).
const tabs = $$<HTMLButtonElement>('.shot-tab');
function select(tab: HTMLButtonElement, focus = false) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(t.getAttribute('aria-controls')!)!;
    panel.hidden = !on;
    if (on && !reduced()) gsap.fromTo(panel, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', clearProps: 'opacity,transform' });
  }
  if (focus) tab.focus();
}
for (const [i, tab] of tabs.entries()) {
  tab.addEventListener('click', () => select(tab));
  tab.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Home') select(tabs[0]!, true);
    else if (e.key === 'End') select(tabs[tabs.length - 1]!, true);
    else if (step) select(tabs[(i + step + tabs.length) % tabs.length]!, true);
    else return;
    e.preventDefault();
  });
}

function reduced() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

if (!reduced()) {
  // Hero: text rises in, the screen slides in, the phone and the two chips pop after it; the chips then float gently.
  gsap
    .timeline({ defaults: { ease: 'power3.out' } })
    .from('.about-lead > *', { opacity: 0, y: 18, duration: 0.55, stagger: 0.07, clearProps: 'opacity,transform' })
    .from('.device', { opacity: 0, x: 48, rotate: 2, duration: 0.8, clearProps: 'opacity,transform' }, 0.15)
    .from('.phone', { opacity: 0, y: 60, duration: 0.7, clearProps: 'opacity,transform' }, 0.45)
    .from('.chip', { opacity: 0, scale: 0.6, duration: 0.5, stagger: 0.15, ease: 'back.out(1.8)', clearProps: 'opacity,transform' }, 0.75)
    .add(() => {
      gsap.to('.chip-ticket', { y: -6, duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      gsap.to('.chip-sla', { y: 6, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    });

  // Cards and tiles reveal in small staggered batches as they come into view.
  const reveal = $$('.about-reveal');
  gsap.set(reveal, { opacity: 0, y: 24 });
  ScrollTrigger.batch(reveal, {
    start: 'top 90%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.55, stagger: 0.08, ease: 'power2.out', clearProps: 'opacity,transform' }),
  });

  // Flow: the connecting line draws with the scroll (scaleX on wide screens, scaleY when the steps stack) and each step
  // appears when the line reaches it.
  const steps = $$('.flow-step');
  const mm = gsap.matchMedia();
  mm.add({ wide: '(min-width: 768px)', narrow: '(max-width: 767.98px)' }, (ctx) => {
    const wide = Boolean(ctx.conditions?.wide);
    const tl = gsap.timeline({
      scrollTrigger: { trigger: '.flow-wrap', start: wide ? 'top 80%' : 'top 75%', end: wide ? 'bottom 55%' : 'bottom 65%', scrub: 0.6 },
    });
    tl.fromTo('.flow-fill', wide ? { scaleX: 0 } : { scaleY: 0 }, { ...(wide ? { scaleX: 1 } : { scaleY: 1 }), duration: 1, ease: 'none' }, 0);
    steps.forEach((step, i) => {
      const at = (i / (steps.length - 1)) * 0.92;
      tl.from(step.querySelector('.flow-ico'), { scale: 0.4, opacity: 0, duration: 0.12, ease: 'back.out(2)' }, at);
      tl.from(step.querySelectorAll('h3, p'), { opacity: 0, y: 12, duration: 0.12 }, at + 0.03);
    });
  });
}

