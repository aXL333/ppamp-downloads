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

// Native disclosures also work without JS. Hover previews can be pinned by clicking.
const highlights = document.querySelectorAll('.signal');
let preview = null;

function closeHighlights() {
  for (const item of highlights) item.open = false;
  preview = null;
}

for (const item of highlights) {
  const label = item.querySelector('summary');
  const tip = item.querySelector('.signal-tip');
  item.addEventListener('toggle', () => {
    item.classList.remove('tip-above');
    if (!item.open) return;
    const bounds = tip.getBoundingClientRect();
    const top = tip.offsetParent.getBoundingClientRect().top;
    if (bounds.bottom > window.innerHeight && top - bounds.height > header.offsetHeight) {
      item.classList.add('tip-above');
    }
  });

  function showPreview() {
    if (item.open) return;
    closeHighlights();
    item.open = true;
    preview = item;
  }

  item.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showPreview();
  });
  item.addEventListener('pointerleave', () => {
    if (preview === item && !label.matches(':focus-visible')) closeHighlights();
  });
  label.addEventListener('focus', () => {
    if (label.matches(':focus-visible')) showPreview();
  });
  label.addEventListener('blur', () => {
    if (item.open) closeHighlights();
  });
  label.addEventListener('click', event => {
    if (preview === item && event.detail > 0) {
      event.preventDefault();
      preview = null;
    }
  });
}

document.addEventListener('pointerdown', event => {
  if (document.querySelector('.signal[open]') && !event.target.closest('.signal[open]')) closeHighlights();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeHighlights();
});
