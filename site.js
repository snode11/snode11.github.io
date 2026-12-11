// Core navigation, project disclosures and original-image links use native HTML.
const navigation = document.querySelector('.section-nav');
const navigationLinks = [...navigation.querySelectorAll('a')];
const pageSections = navigationLinks.map(link => document.querySelector(link.hash));
const readingNavigation = document.querySelector('.reading-nav');
const readingLinks = [...readingNavigation.querySelectorAll('a')];
const progressBar = document.querySelector('.scroll-progress-bar');
document.body.classList.add('has-reading-nav');
let framePending = false;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function updateLocation() {
  let activeSection = pageSections[0];
  for (const section of pageSections) {
    if (section.getBoundingClientRect().top <= 120) activeSection = section;
  }
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 8) {
    activeSection = pageSections[pageSections.length - 1];
  }
  for (const link of [...navigationLinks, ...readingLinks]) {
    if (link.hash === `#${activeSection.id}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  if (progressBar) {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    progressBar.style.transform = `scaleX(${ratio})`;
  }
  readingNavigation.hidden = !window.matchMedia('(max-width: 900px)').matches
    || navigation.getBoundingClientRect().bottom >= 0;
  framePending = false;
}

function scheduleLocationUpdate() {
  if (!framePending) {
    framePending = true;
    requestAnimationFrame(updateLocation);
  }
}

window.addEventListener('scroll', scheduleLocationUpdate, { passive: true });
window.addEventListener('resize', scheduleLocationUpdate);
window.addEventListener('load', updateLocation);
updateLocation();

const imageViewer = document.querySelector('.image-viewer');
if (imageViewer && typeof imageViewer.showModal === 'function') {
  const viewerImage = document.createElement('img');
  viewerImage.className = 'image-viewer-image';
  const viewerTitle = imageViewer.querySelector('#image-viewer-title');
  const viewerCaption = imageViewer.querySelector('#image-viewer-caption');
  const viewerHelp = imageViewer.querySelector('#image-viewer-help');
  const viewerOriginal = imageViewer.querySelector('.image-viewer-original');
  const viewerOriginalLabel = imageViewer.querySelector('.image-viewer-original-label');
  const viewerSize = imageViewer.querySelector('.image-viewer-size');
  const viewerViewport = imageViewer.querySelector('.image-viewer-viewport');
  let triggerLink = null;
  let currentKind = 'screenshot';
  let currentFullSrc = '';
  let pendingActualSize = false;

  function mediaTerms() {
    if (currentKind === 'figure') {
      return {
        noun: 'figure',
        originalNoun: 'figure',
        originalLabel: 'Open original figure',
        previewLabel: 'Figure preview',
        actualLabel: 'Figure at actual size. Scroll to inspect details.',
      };
    }
    return {
      noun: 'screenshot',
      originalNoun: 'image',
      originalLabel: 'Open original image',
      previewLabel: 'Screenshot preview',
      actualLabel: 'Screenshot at actual size. Scroll to inspect details.',
    };
  }

  function fitHelpMessage() {
    const terms = mediaTerms();
    if (currentFullSrc && viewerImage.src !== currentFullSrc) {
      return `Fitted to your screen. Choose Actual size to load full-resolution details, or open the original ${terms.originalNoun}.`;
    }
    return `Fitted to your screen. Choose Actual size to inspect details, or open the original ${terms.originalNoun}.`;
  }

  function fitImage() {
    const terms = mediaTerms();
    imageViewer.classList.remove('is-actual-size');
    viewerSize.textContent = 'Actual size';
    viewerSize.setAttribute('aria-pressed', 'false');
    viewerViewport.setAttribute('aria-label', terms.previewLabel);
    viewerViewport.scrollTo(0, 0);
  }

  function enterActualSize() {
    const terms = mediaTerms();
    imageViewer.classList.add('is-actual-size');
    viewerSize.textContent = 'Fit to screen';
    viewerSize.setAttribute('aria-pressed', 'true');
    viewerViewport.setAttribute('aria-label', terms.actualLabel);
    viewerHelp.textContent = `Actual size. Scroll sideways and vertically to inspect the ${terms.noun}. Choose Fit to screen to see the whole ${terms.noun}.`;
    viewerViewport.focus({ preventScroll: true });
  }

  function showLoadedImage() {
    if (!imageViewer.open || !viewerImage.naturalWidth) return;
    viewerImage.hidden = false;
    viewerImage.style.setProperty('--image-natural-width', `${viewerImage.naturalWidth}px`);
    viewerSize.disabled = false;
    viewerViewport.setAttribute('aria-busy', 'false');
    if (pendingActualSize) {
      pendingActualSize = false;
      enterActualSize();
      return;
    }
    viewerHelp.textContent = fitHelpMessage();
  }

  viewerImage.addEventListener('load', showLoadedImage);
  viewerImage.addEventListener('error', () => {
    if (!imageViewer.open) return;
    const terms = mediaTerms();
    pendingActualSize = false;
    viewerImage.hidden = true;
    viewerSize.disabled = true;
    viewerViewport.setAttribute('aria-busy', 'false');
    viewerHelp.textContent = `The preview could not load. Use ${terms.originalLabel} to view the ${terms.noun}.`;
  });

  viewerSize.addEventListener('click', () => {
    if (imageViewer.classList.contains('is-actual-size')) {
      pendingActualSize = false;
      fitImage();
      viewerHelp.textContent = fitHelpMessage();
    } else if (currentFullSrc && viewerImage.src !== currentFullSrc) {
      const terms = mediaTerms();
      pendingActualSize = true;
      viewerSize.disabled = true;
      viewerViewport.setAttribute('aria-busy', 'true');
      viewerHelp.textContent = `Loading the full-resolution ${terms.noun}.`;
      viewerImage.src = currentFullSrc;
      if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
    } else {
      enterActualSize();
    }
  });

  imageViewer.addEventListener('click', event => {
    if (event.target !== imageViewer) return;
    const rect = imageViewer.getBoundingClientRect();
    const outside = event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom;
    if (outside) imageViewer.close();
  });

  imageViewer.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const focusable = [...imageViewer.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')]
      .filter(element => element.getClientRects().length > 0);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  imageViewer.addEventListener('close', () => {
    pendingActualSize = false;
    fitImage();
    triggerLink?.focus({ preventScroll: true });
  });

  for (const link of document.querySelectorAll('[data-screenshot]')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      triggerLink = link;
      currentKind = link.dataset.mediaKind === 'figure' ? 'figure' : 'screenshot';
      currentFullSrc = link.href;
      pendingActualSize = false;
      const terms = mediaTerms();
      const previewSrc = link.dataset.preview
        ? new URL(link.dataset.preview, document.baseURI).href
        : currentFullSrc;
      fitImage();
      viewerSize.disabled = true;
      viewerImage.hidden = true;
      viewerViewport.setAttribute('aria-busy', 'true');
      viewerHelp.textContent = previewSrc !== currentFullSrc
        ? `Loading the ${terms.noun} preview.`
        : `Loading the full-resolution ${terms.noun}.`;
      viewerImage.alt = link.dataset.alt || link.querySelector('img')?.alt || link.dataset.title || '';
      viewerImage.src = previewSrc;
      viewerViewport.replaceChildren(viewerImage);
      viewerTitle.textContent = link.dataset.title;
      const figure = link.closest('figure');
      viewerCaption.textContent = link.dataset.caption
        || (figure ? [...figure.querySelectorAll('figcaption p')].map(paragraph => paragraph.textContent.trim()).join(' ') : '');
      viewerOriginal.href = currentFullSrc;
      if (viewerOriginalLabel) viewerOriginalLabel.textContent = terms.originalLabel;
      imageViewer.showModal();
      if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
    });
  }
}

// Arrival mark: after an in-page jump, a paper strip swipes under the destination heading.
function markArrival(hash) {
  if (reducedMotion.matches || !hash || hash === '#top' || hash === '#main') return;
  const target = document.querySelector(hash);
  if (!target) return;
  const heading = target.matches('h2, h3') ? target : target.querySelector('h2, h3');
  if (!heading || heading.classList.contains('intro-heading')) return;
  heading.querySelector('.arrival-mark')?.remove();
  const range = document.createRange();
  range.selectNodeContents(heading);
  const mark = document.createElement('span');
  mark.className = 'arrival-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.style.width = `${Math.min(range.getBoundingClientRect().width, heading.clientWidth)}px`;
  heading.append(mark);
  setTimeout(() => mark.remove(), 2200);
}

for (const link of document.querySelectorAll('a[href^="#"]')) {
  link.addEventListener('click', () => {
    const hash = link.hash;
    const startY = window.scrollY;
    let done = false;
    let timer = 0;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('scrollend', finish);
      markArrival(hash);
    };
    const onScroll = () => {
      clearTimeout(timer);
      if ('onscrollend' in window) window.addEventListener('scrollend', finish, { once: true });
      timer = setTimeout(finish, 900);
    };
    window.addEventListener('scroll', onScroll, { once: true, passive: true });
    // If the target is already in view and no scroll starts, mark arrival promptly instead of waiting 900ms.
    timer = setTimeout(() => {
      if (Math.abs(window.scrollY - startY) < 2) finish();
    }, 100);
  });
}

// Concept illustrations settle onto the board the first time they scroll into view.
if ('IntersectionObserver' in window) {
  const artObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.dataset.reveal = 'done';
      artObserver.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -10% 0px' });
  for (const art of document.querySelectorAll('.project-art')) {
    art.dataset.reveal = 'pending';
    artObserver.observe(art);
  }
}

// Clicking an email address also copies it, so the address is usable without a mail app.
const copyStatus = document.querySelector('.copy-status');
for (const link of document.querySelectorAll('a[href^="mailto:"]:not([href*="?"])')) {
  link.addEventListener('click', () => {
    const address = link.href.slice('mailto:'.length);
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(address).then(() => {
      if (copyStatus) copyStatus.textContent = `Email address copied: ${address}`;
      if (!link.classList.contains('email-link')) return;
      link.querySelector('.copy-slip')?.remove();
      const slip = document.createElement('span');
      slip.className = 'copy-slip';
      slip.setAttribute('aria-hidden', 'true');
      slip.textContent = 'Copied';
      link.append(slip);
      setTimeout(() => slip.remove(), 1900);
    }, () => {});
  });
}
