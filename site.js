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
const screenshotLinks = [...document.querySelectorAll('[data-screenshot]')];
if (imageViewer && typeof imageViewer.showModal === 'function' && screenshotLinks.length > 0) {
  const viewerImage = document.createElement('img');
  viewerImage.className = 'image-viewer-image';
  viewerImage.draggable = false;
  const viewerTitle = imageViewer.querySelector('#image-viewer-title');
  const viewerCaption = imageViewer.querySelector('#image-viewer-caption');
  const viewerHelp = imageViewer.querySelector('#image-viewer-help');
  const viewerOriginal = imageViewer.querySelector('.image-viewer-original');
  const viewerOriginalLabel = imageViewer.querySelector('.image-viewer-original-label');
  const viewerSize = imageViewer.querySelector('.image-viewer-size');
  const viewerViewport = imageViewer.querySelector('.image-viewer-viewport');
  const viewerNav = imageViewer.querySelector('.image-viewer-nav');
  const viewerPrev = imageViewer.querySelector('.image-viewer-prev');
  const viewerNext = imageViewer.querySelector('.image-viewer-next');
  const viewerCount = imageViewer.querySelector('.image-viewer-count');
  let triggerLink = null;
  let currentIndex = 0;
  let currentKind = 'screenshot';
  let currentFullSrc = '';
  let pendingActualSize = false;
  let pendingZoomAnchor = null;

  if (viewerNav && screenshotLinks.length <= 1) {
    viewerNav.hidden = true;
  }

  function mediaTerms() {
    if (currentKind === 'figure') {
      return {
        noun: 'figure',
        originalNoun: 'figure',
        originalLabel: 'Open original figure',
        previewLabel: 'Figure preview',
        actualLabel: 'Figure at actual size. Drag or scroll to inspect details.',
      };
    }
    return {
      noun: 'screenshot',
      originalNoun: 'image',
      originalLabel: 'Open original image',
      previewLabel: 'Screenshot preview',
      actualLabel: 'Screenshot at actual size. Drag or scroll to inspect details.',
    };
  }

  function fitHelpMessage() {
    const terms = mediaTerms();
    const browseHint = screenshotLinks.length > 1 ? ' Use Prev and Next or arrow keys to switch views.' : '';
    if (currentFullSrc && viewerImage.src !== currentFullSrc) {
      return `Fitted to your screen. Click the ${terms.noun} or choose Actual size to load full-resolution details.${browseHint}`;
    }
    return `Fitted to your screen. Click the ${terms.noun} or choose Actual size to inspect details.${browseHint}`;
  }

  function fitImage() {
    const terms = mediaTerms();
    imageViewer.classList.remove('is-actual-size', 'is-dragging');
    viewerSize.textContent = 'Actual size';
    viewerSize.setAttribute('aria-pressed', 'false');
    viewerViewport.setAttribute('aria-label', terms.previewLabel);
    viewerViewport.scrollTo(0, 0);
  }

  function enterActualSize(anchor = null) {
    const terms = mediaTerms();
    imageViewer.classList.add('is-actual-size');
    viewerSize.textContent = 'Fit to screen';
    viewerSize.setAttribute('aria-pressed', 'true');
    viewerViewport.setAttribute('aria-label', terms.actualLabel);
    viewerHelp.textContent = `Actual size. Drag or scroll to pan across the ${terms.noun}; click the ${terms.noun} or choose Fit to screen to return.`;
    if (anchor && viewerImage.naturalWidth && viewerImage.naturalHeight) {
      const targetLeft = anchor.rx * viewerImage.naturalWidth - viewerViewport.clientWidth / 2;
      const targetTop = anchor.ry * viewerImage.naturalHeight - viewerViewport.clientHeight / 2;
      viewerViewport.scrollTo(Math.max(0, targetLeft), Math.max(0, targetTop));
    }
    viewerViewport.focus({ preventScroll: true });
  }

  function requestActualSize(anchor = null) {
    if (currentFullSrc && viewerImage.src !== currentFullSrc) {
      const terms = mediaTerms();
      pendingActualSize = true;
      pendingZoomAnchor = anchor;
      viewerSize.disabled = true;
      viewerViewport.setAttribute('aria-busy', 'true');
      viewerHelp.textContent = `Loading the full-resolution ${terms.noun}.`;
      viewerImage.src = currentFullSrc;
      if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
    } else {
      enterActualSize(anchor);
    }
  }

  function showLoadedImage() {
    if (!imageViewer.open || !viewerImage.naturalWidth) return;
    viewerImage.hidden = false;
    viewerImage.style.setProperty('--image-natural-width', `${viewerImage.naturalWidth}px`);
    viewerSize.disabled = false;
    viewerViewport.setAttribute('aria-busy', 'false');
    if (pendingActualSize) {
      const anchor = pendingZoomAnchor;
      pendingActualSize = false;
      pendingZoomAnchor = null;
      enterActualSize(anchor);
      return;
    }
    viewerHelp.textContent = fitHelpMessage();
  }

  function loadScreenshotAt(index) {
    const total = screenshotLinks.length;
    currentIndex = ((index % total) + total) % total;
    const link = screenshotLinks[currentIndex];
    currentKind = link.dataset.mediaKind === 'figure' ? 'figure' : 'screenshot';
    currentFullSrc = link.href;
    pendingActualSize = false;
    pendingZoomAnchor = null;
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
    if (viewerCount) viewerCount.textContent = `${currentIndex + 1} / ${total}`;
  }

  viewerImage.addEventListener('load', showLoadedImage);
  viewerImage.addEventListener('error', () => {
    if (!imageViewer.open) return;
    const terms = mediaTerms();
    pendingActualSize = false;
    pendingZoomAnchor = null;
    viewerImage.hidden = true;
    viewerSize.disabled = true;
    viewerViewport.setAttribute('aria-busy', 'false');
    viewerHelp.textContent = `The preview could not load. Use ${terms.originalLabel} to view the ${terms.noun}.`;
  });

  viewerSize.addEventListener('click', () => {
    if (imageViewer.classList.contains('is-actual-size')) {
      pendingActualSize = false;
      pendingZoomAnchor = null;
      fitImage();
      viewerHelp.textContent = fitHelpMessage();
    } else {
      requestActualSize(null);
    }
  });

  viewerPrev?.addEventListener('click', () => {
    loadScreenshotAt(currentIndex - 1);
    if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
  });

  viewerNext?.addEventListener('click', () => {
    loadScreenshotAt(currentIndex + 1);
    if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
  });

  let dragActive = false;
  let dragMoved = false;
  let suppressNextImageClick = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragScrollLeft = 0;
  let dragScrollTop = 0;

  viewerViewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !imageViewer.classList.contains('is-actual-size')) return;
    dragActive = true;
    dragMoved = false;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    dragScrollLeft = viewerViewport.scrollLeft;
    dragScrollTop = viewerViewport.scrollTop;
    imageViewer.classList.add('is-dragging');
    viewerViewport.setPointerCapture?.(event.pointerId);
  });

  viewerViewport.addEventListener('pointermove', event => {
    if (!dragActive) return;
    const dx = event.clientX - dragStartX;
    const dy = event.clientY - dragStartY;
    if (!dragMoved && Math.hypot(dx, dy) > 5) dragMoved = true;
    if (dragMoved) {
      viewerViewport.scrollLeft = dragScrollLeft - dx;
      viewerViewport.scrollTop = dragScrollTop - dy;
    }
  });

  function endDrag(event) {
    if (!dragActive) return;
    if (dragMoved) suppressNextImageClick = true;
    dragActive = false;
    dragMoved = false;
    imageViewer.classList.remove('is-dragging');
    if (event && viewerViewport.hasPointerCapture?.(event.pointerId)) {
      viewerViewport.releasePointerCapture(event.pointerId);
    }
  }

  viewerViewport.addEventListener('pointerup', endDrag);
  viewerViewport.addEventListener('pointercancel', endDrag);

  viewerImage.addEventListener('click', event => {
    if (suppressNextImageClick) {
      suppressNextImageClick = false;
      return;
    }
    if (viewerSize.disabled || viewerImage.hidden) return;
    if (imageViewer.classList.contains('is-actual-size')) {
      fitImage();
      viewerHelp.textContent = fitHelpMessage();
    } else {
      const rect = viewerImage.getBoundingClientRect();
      const anchor = rect.width > 0 && rect.height > 0
        ? {
            rx: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
            ry: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
          }
        : null;
      requestActualSize(anchor);
    }
  });

  let closingTimer = 0;
  function requestCloseViewer() {
    if (!imageViewer.open) return;
    if (reducedMotion.matches || imageViewer.classList.contains('is-closing')) {
      clearTimeout(closingTimer);
      imageViewer.classList.remove('is-closing');
      imageViewer.close();
      return;
    }
    imageViewer.classList.add('is-closing');
    closingTimer = setTimeout(() => {
      imageViewer.classList.remove('is-closing');
      if (imageViewer.open) imageViewer.close();
    }, 150);
  }

  imageViewer.querySelector('form[method="dialog"]')?.addEventListener('submit', event => {
    if (reducedMotion.matches) return;
    event.preventDefault();
    requestCloseViewer();
  });

  imageViewer.addEventListener('cancel', event => {
    if (reducedMotion.matches) return;
    event.preventDefault();
    requestCloseViewer();
  });

  imageViewer.addEventListener('click', event => {
    if (event.target !== imageViewer) return;
    const rect = imageViewer.getBoundingClientRect();
    const outside = event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom;
    if (outside) requestCloseViewer();
  });

  imageViewer.addEventListener('keydown', event => {
    if (!imageViewer.classList.contains('is-actual-size') && screenshotLinks.length > 1
      && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        loadScreenshotAt(currentIndex - 1);
        if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        loadScreenshotAt(currentIndex + 1);
        if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
        return;
      }
    }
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
    clearTimeout(closingTimer);
    imageViewer.classList.remove('is-closing');
    pendingActualSize = false;
    pendingZoomAnchor = null;
    dragActive = false;
    dragMoved = false;
    suppressNextImageClick = false;
    fitImage();
    triggerLink?.focus({ preventScroll: true });
  });

  screenshotLinks.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      clearTimeout(closingTimer);
      imageViewer.classList.remove('is-closing');
      triggerLink = link;
      loadScreenshotAt(index);
      imageViewer.showModal();
      if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
    });
  });
}

// Bottom collapse control inside expanded project disclosures.
for (const button of document.querySelectorAll('.details-collapse')) {
  button.addEventListener('click', () => {
    const details = button.closest('details');
    if (!details) return;
    const summary = details.querySelector('summary');
    details.open = false;
    if (summary) {
      if (summary.getBoundingClientRect().top < 24) {
        summary.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
      }
      summary.focus({ preventScroll: true });
    }
  });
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
  const rects = [...range.getClientRects()].filter(rect => rect.width > 0);
  const lastRect = rects[rects.length - 1] || range.getBoundingClientRect();
  const headingRect = heading.getBoundingClientRect();
  const leftOffset = Math.max(0, lastRect.left - headingRect.left);
  const mark = document.createElement('span');
  mark.className = 'arrival-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.style.left = `${leftOffset - 4}px`;
  mark.style.width = `${Math.min(lastRect.width + 8, heading.clientWidth - leftOffset + 4)}px`;
  heading.append(mark);
  setTimeout(() => mark.remove(), 2200);
}

for (const link of document.querySelectorAll('a[href^="#"]')) {
  link.addEventListener('click', () => {
    const hash = link.hash;
    const startY = window.scrollY;
    let done = false;
    let idleTimer = 0;
    let safetyTimer = 0;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(idleTimer);
      clearTimeout(safetyTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('scrollend', finish);
      markArrival(hash);
    };
    const onScroll = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(finish, 180);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    if ('onscrollend' in window) window.addEventListener('scrollend', finish, { once: true });
    idleTimer = setTimeout(() => {
      if (Math.abs(window.scrollY - startY) < 2) finish();
    }, 120);
    safetyTimer = setTimeout(finish, 2200);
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
  }, { rootMargin: '0px 0px -2% 0px', threshold: 0.05 });
  for (const art of document.querySelectorAll('.project-art')) {
    art.dataset.reveal = 'pending';
    artObserver.observe(art);
  }
}

// Footer cut-paper Cartman gives a brief stop-motion wave when first reached.
const cartman = document.querySelector('.cartman-corner');
function triggerCartmanWave() {
  if (!cartman || reducedMotion.matches || cartman.classList.contains('is-waving')) return;
  cartman.classList.add('is-waving');
}
if (cartman) {
  cartman.addEventListener('animationend', () => cartman.classList.remove('is-waving'));
  if ('IntersectionObserver' in window) {
    const cartmanObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        triggerCartmanWave();
        cartmanObserver.unobserve(entry.target);
      }
    }, { threshold: 0.35 });
    cartmanObserver.observe(cartman);
  }
  document.querySelector('.site-footer a')?.addEventListener('mouseenter', triggerCartmanWave);
}

// Dedicated copy button copies the email address without launching a system mail client.
const copyStatus = document.querySelector('.copy-status');
for (const button of document.querySelectorAll('[data-copy-email]')) {
  button.addEventListener('click', () => {
    const address = button.dataset.copyEmail;
    if (!address || !navigator.clipboard) return;
    navigator.clipboard.writeText(address).then(() => {
      if (copyStatus) copyStatus.textContent = `Email address copied: ${address}`;
      button.querySelector('.copy-slip')?.remove();
      const slip = document.createElement('span');
      slip.className = 'copy-slip';
      slip.setAttribute('aria-hidden', 'true');
      slip.textContent = 'Copied';
      button.append(slip);
      setTimeout(() => slip.remove(), 1900);
    }, () => {});
  });
}

// Expand closed research details while printing so quantitative metrics and controls appear in PDF exports.
let closedBeforePrint = [];
window.addEventListener('beforeprint', () => {
  closedBeforePrint = [...document.querySelectorAll('details.project-details:not([open])')];
  for (const details of closedBeforePrint) details.open = true;
});
window.addEventListener('afterprint', () => {
  for (const details of closedBeforePrint) details.open = false;
  closedBeforePrint = [];
});
