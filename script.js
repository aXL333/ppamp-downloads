// Keep the release page usable without JavaScript; this adds only subtle polish.
const header = document.querySelector('.site-header');
const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 12);
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

const details = document.querySelectorAll('.faq-list details');
for (const item of details) {
  item.addEventListener('toggle', () => {
    if (item.open) for (const other of details) if (other !== item) other.open = false;
  });
}

const heroArt = document.querySelector('.hero-art');
const motionToggle = document.querySelector('.motion-toggle');
const motionLabel = motionToggle?.querySelector('.motion-label');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setMotionPaused(paused) {
  heroArt?.classList.toggle('is-paused', paused);
  if (motionToggle) {
    motionToggle.setAttribute('aria-pressed', String(paused));
    motionToggle.setAttribute('aria-label', paused ? 'Play illustration animation' : 'Pause illustration animation');
  }
  if (motionLabel) motionLabel.textContent = paused ? 'Play motion' : 'Pause motion';
}

setMotionPaused(reducedMotion.matches);
motionToggle?.addEventListener('click', () => setMotionPaused(!heroArt?.classList.contains('is-paused')));
reducedMotion.addEventListener('change', event => setMotionPaused(event.matches));
