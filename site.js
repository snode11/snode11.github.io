// Core navigation, project disclosures, noticeboard micro-motion, upgraded image viewer, and subtle easter eggs.
(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const narrowScreen = window.matchMedia('(max-width: 900px)');

  // ==================== SHARED MOTION CONTROLLER ====================
  const motionListeners = new Set();
  const MOTION_KEY = 'paperNoticeboardMotionPaused';
  let userMotionPaused = false;
  try {
    userMotionPaused = localStorage.getItem(MOTION_KEY) === '1';
  } catch (_) {}

  const motionToggleBtns = [...document.querySelectorAll('.motion-toggle')];

  function isMotionPaused() {
    return reducedMotion.matches || userMotionPaused || document.hidden;
  }

  function isAmbientDisabled() {
    return reducedMotion.matches || userMotionPaused;
  }

  function syncMotionState() {
    const disabled = isAmbientDisabled();
    document.documentElement.dataset.motion = disabled ? 'paused' : 'active';
    for (const btn of motionToggleBtns) {
      btn.hidden = reducedMotion.matches;
      btn.setAttribute('aria-pressed', String(userMotionPaused));
      const lbl = btn.querySelector('.motion-toggle-label');
      if (lbl) lbl.textContent = userMotionPaused ? 'Resume motion' : 'Pause motion';
    }
    const pausedNow = isMotionPaused();
    for (const fn of motionListeners) {
      try { fn(pausedNow); } catch (_) {}
    }
  }

  for (const btn of motionToggleBtns) {
    btn.addEventListener('click', () => {
      userMotionPaused = !userMotionPaused;
      try {
        localStorage.setItem(MOTION_KEY, userMotionPaused ? '1' : '0');
      } catch (_) {}
      syncMotionState();
    });
  }

  reducedMotion.addEventListener?.('change', syncMotionState);
  document.addEventListener('visibilitychange', syncMotionState);

  window.__paperMotion = {
    isPaused: isMotionPaused,
    isAmbientDisabled,
    isReduced: () => reducedMotion.matches,
    subscribe(fn) {
      motionListeners.add(fn);
      return () => motionListeners.delete(fn);
    },
  };
  syncMotionState();

  // ==================== NAVIGATION, PROJECT TRACKING & PROGRESS ====================
  const navigation = document.querySelector('.section-nav');
  const navigationLinks = navigation ? [...navigation.querySelectorAll('.nav-tab')] : [];
  const pageSections = navigationLinks.map(link => document.querySelector(link.hash)).filter(Boolean);
  const readingNavigation = document.querySelector('.reading-nav');
  const readingLinks = readingNavigation ? [...readingNavigation.querySelectorAll('.reading-nav-bar a')] : [];
  const readingProjectsToggle = readingNavigation?.querySelector('.reading-projects-toggle');
  const readingProjectsDrawer = readingNavigation?.querySelector('.reading-projects-drawer');
  const readingDrawerLinks = readingProjectsDrawer ? [...readingProjectsDrawer.querySelectorAll('a')] : [];
  const projectIndex = document.querySelector('.project-index');
  const projectIndexLinks = projectIndex ? [...projectIndex.querySelectorAll('a')] : [];
  const projectTargets = projectIndexLinks.map(link => document.querySelector(link.hash)).filter(Boolean);
  const projectsSection = document.querySelector('#projects');
  const progressBar = document.querySelector('.scroll-progress-bar');

  document.body.classList.add('has-reading-nav');

  let lastActiveSectionId = pageSections[0]?.id || '';
  let framePending = false;

  function setDrawerOpen(open) {
    if (!readingProjectsToggle || !readingProjectsDrawer) return;
    readingProjectsToggle.setAttribute('aria-expanded', String(open));
    readingProjectsDrawer.hidden = !open;
  }

  if (readingProjectsToggle && readingProjectsDrawer) {
    readingProjectsToggle.addEventListener('click', () => {
      const nextOpen = readingProjectsDrawer.hidden;
      setDrawerOpen(nextOpen);
    });
    for (const link of readingDrawerLinks) {
      link.addEventListener('click', () => setDrawerOpen(false));
    }
    document.addEventListener('click', event => {
      if (!readingProjectsDrawer.hidden && !readingNavigation.contains(event.target)) {
        setDrawerOpen(false);
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !readingProjectsDrawer.hidden) {
        setDrawerOpen(false);
        readingProjectsToggle.focus();
      }
    });
  }

  function updateLocation() {
    framePending = false;
    if (pageSections.length === 0) return;

    let activeSection = pageSections[0];
    for (const section of pageSections) {
      if (section.getBoundingClientRect().top <= 130) activeSection = section;
    }
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 8) {
      activeSection = pageSections[pageSections.length - 1];
    }

    const sectionChanged = activeSection.id !== lastActiveSectionId;
    lastActiveSectionId = activeSection.id;

    for (const link of navigationLinks) {
      const isCurrent = link.hash === `#${activeSection.id}`;
      if (isCurrent) {
        link.setAttribute('aria-current', 'location');
        if (sectionChanged && !isAmbientDisabled()) {
          link.classList.remove('is-settling');
          void link.offsetWidth;
          link.classList.add('is-settling');
        }
      } else {
        link.removeAttribute('aria-current');
      }
    }

    for (const link of readingLinks) {
      if (link.hash === `#${activeSection.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (readingProjectsToggle) {
      if (activeSection.id === 'projects') readingProjectsToggle.setAttribute('aria-current', 'location');
      else readingProjectsToggle.removeAttribute('aria-current');
    }

    // Track current project item inside Selected work
    let activeProjectId = '';
    if (projectsSection) {
      const projRect = projectsSection.getBoundingClientRect();
      const inProjects = projRect.top <= 160 && projRect.bottom > 160;
      if (inProjects && projectTargets.length > 0) {
        activeProjectId = projectTargets[0].id;
        for (const target of projectTargets) {
          if (target.getBoundingClientRect().top <= 185) activeProjectId = target.id;
        }
      }
      if (projectIndex && !narrowScreen.matches) {
        const stuck = projectIndex.getBoundingClientRect().top <= 34 && projRect.bottom > 140;
        projectIndex.classList.toggle('is-stuck', stuck);
      } else if (projectIndex) {
        projectIndex.classList.remove('is-stuck');
      }
    }

    for (const link of [...projectIndexLinks, ...readingDrawerLinks]) {
      if (activeProjectId && link.hash === `#${activeProjectId}`) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    }

    if (progressBar) {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
    }

    if (readingNavigation && navigation) {
      const shouldHide = !narrowScreen.matches || navigation.getBoundingClientRect().bottom >= 0;
      readingNavigation.hidden = shouldHide;
      if (shouldHide) setDrawerOpen(false);
    }
  }

  for (const link of navigationLinks) {
    link.addEventListener('animationend', event => {
      if (event.animationName === 'tabSectionSettle') link.classList.remove('is-settling');
    });
  }

  function scheduleLocationUpdate() {
    if (!framePending) {
      framePending = true;
      requestAnimationFrame(updateLocation);
    }
  }

  window.addEventListener('scroll', scheduleLocationUpdate, { passive: true });
  window.addEventListener('resize', scheduleLocationUpdate, { passive: true });
  window.addEventListener('load', updateLocation);
  updateLocation();

  // ==================== PUSH-PIN PRESS FEEDBACK & LOOSE-PIN EASTER EGG ====================
  const tabWraps = [...document.querySelectorAll('.nav-tab-wrap')];
  for (const wrap of tabWraps) {
    const tab = wrap.querySelector('.nav-tab');
    const pin = wrap.querySelector('.nav-pin');
    let clickTimes = [];
    let looseTimer = 0;

    function pressPin() {
      if (isAmbientDisabled()) return;
      wrap.classList.remove('is-rebounding');
      wrap.classList.add('is-pressed');
    }

    function releasePin() {
      if (!wrap.classList.contains('is-pressed')) return;
      wrap.classList.remove('is-pressed');
      if (!isAmbientDisabled()) {
        wrap.classList.add('is-rebounding');
        setTimeout(() => wrap.classList.remove('is-rebounding'), 300);
      }
    }

    tab?.addEventListener('pointerdown', pressPin);
    tab?.addEventListener('pointerup', releasePin);
    tab?.addEventListener('pointerleave', releasePin);
    tab?.addEventListener('pointercancel', releasePin);

    // Clicking the push-pin itself (separate from link navigation): press feedback + 3 rapid clicks loosens pin!
    pin?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      if (isAmbientDisabled() || wrap.classList.contains('is-loose')) return;
      pressPin();
      setTimeout(releasePin, 110);
      const now = performance.now();
      clickTimes = clickTimes.filter(t => now - t < 2400);
      clickTimes.push(now);
      if (clickTimes.length >= 3) {
        clickTimes = [];
        wrap.classList.add('is-loose');
        clearTimeout(looseTimer);
        looseTimer = setTimeout(() => wrap.classList.remove('is-loose'), 1750);
      }
    });
  }

  // ==================== LOCAL-TIME AMBIENT NOTICEBOARD LIGHTING ====================
  // The inline <head> script sets the first value before paint; this keeps it current
  // across time-of-day boundaries and when a background tab becomes visible again.
  const boardScene = document.querySelector('.board-scene');
  let timeOfDayTimer = 0;
  function applyTimeOfDay() {
    clearTimeout(timeOfDayTimer);
    const compute = window.__paperTimeOfDay;
    if (!boardScene || typeof compute !== 'function') return;
    const { tod, msUntilChange } = compute(new Date());
    if (document.documentElement.dataset.timeOfDay !== tod) document.documentElement.dataset.timeOfDay = tod;
    if (msUntilChange !== null) {
      timeOfDayTimer = setTimeout(applyTimeOfDay, Math.min(30 * 60000, Math.max(1000, msUntilChange + 500)));
    }
  }
  applyTimeOfDay();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) applyTimeOfDay();
  });

  // ==================== LEFT NOTICEBOARD PARALLAX & NATURAL PINE BREEZES ====================
  const layerClouds = document.querySelector('.board-layer-clouds');
  const layerFar = document.querySelector('.board-layer-far');
  const layerMid = document.querySelector('.board-layer-mid');
  const layerFront = document.querySelector('.board-layer-front');
  const boardPines = [...document.querySelectorAll('.board-pine')];

  if (boardScene && layerFar && layerMid && layerFront) {
    const farLayers = [layerFar, layerClouds].filter(Boolean);
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let parallaxRaf = 0;

    function resetLayers() {
      for (const layer of [...farLayers, layerMid, layerFront]) layer.style.transform = '';
    }

    function tickParallax() {
      parallaxRaf = 0;
      if (isMotionPaused() || !finePointer.matches || narrowScreen.matches) {
        curX = 0;
        curY = 0;
        resetLayers();
        return;
      }
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;
      const far = `translate3d(${(curX * 1.6).toFixed(2)}px, ${(curY * 1.3).toFixed(2)}px, 0)`;
      for (const layer of farLayers) layer.style.transform = far;
      layerMid.style.transform = `translate3d(${(curX * 3.2).toFixed(2)}px, ${(curY * 2.4).toFixed(2)}px, 0)`;
      layerFront.style.transform = `translate3d(${(curX * 5.2).toFixed(2)}px, ${(curY * 3.8).toFixed(2)}px, 0)`;

      if (Math.abs(targetX - curX) > 0.008 || Math.abs(targetY - curY) > 0.008) {
        parallaxRaf = requestAnimationFrame(tickParallax);
      }
    }

    function requestParallax() {
      if (!parallaxRaf && !isMotionPaused() && finePointer.matches && !narrowScreen.matches) {
        parallaxRaf = requestAnimationFrame(tickParallax);
      }
    }

    window.addEventListener('pointermove', event => {
      if (isMotionPaused() || !finePointer.matches || narrowScreen.matches) return;
      targetX = ((event.clientX / Math.max(1, window.innerWidth)) - 0.5) * 2;
      targetY = ((event.clientY / Math.max(1, window.innerHeight)) - 0.5) * 2;
      requestParallax();
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
      targetX = 0;
      targetY = 0;
      requestParallax();
    });

    // Low-frequency breezes: a few pines at a time, reached in order along the wind direction,
    // each swinging out and settling back with a damped oscillation. Smaller pines swing
    // further so the tip movement stays visible.
    const pineInfo = boardPines.map(pine => {
      const x = parseFloat((pine.dataset.pineOrigin || '0').split(',')[0]);
      let height = 0;
      try { height = pine.getBBox().height; } catch (_) {}
      const amp = height > 0 ? Math.min(3, Math.max(1.5, 170 / height)) : 1.5;
      return { pine, x, amp };
    });
    const SCENE_WIDTH = 360; // board-layer viewBox width
    let breezeTimeout = 0;
    const activePineAnims = new Set();

    function swayPine(info, angle, delay) {
      const ease = 'cubic-bezier(.37, 0, .63, 1)';
      const anim = info.pine.animate([
        { transform: 'rotate(0deg)', easing: ease },
        { transform: `rotate(${angle.toFixed(2)}deg)`, offset: 0.3, easing: ease },
        { transform: `rotate(${(-angle * 0.35).toFixed(2)}deg)`, offset: 0.6, easing: ease },
        { transform: `rotate(${(angle * 0.12).toFixed(2)}deg)`, offset: 0.82, easing: ease },
        { transform: 'rotate(0deg)' },
      ], { duration: 2400, delay });
      activePineAnims.add(anim);
      const done = () => activePineAnims.delete(anim);
      anim.onfinish = done;
      anim.oncancel = done;
    }

    function scheduleNaturalBreeze() {
      clearTimeout(breezeTimeout);
      if (isMotionPaused() || pineInfo.length === 0 || typeof Element.prototype.animate !== 'function') return;
      const delay = 5200 + Math.random() * 5800;
      breezeTimeout = setTimeout(() => {
        if (isMotionPaused()) return;
        const count = 1 + Math.floor(Math.random() * 3);
        const picked = [...pineInfo].sort(() => Math.random() - 0.5).slice(0, count);
        // Positive rotation leans the crown right, i.e. wind arriving from the left edge
        const dir = Math.random() > 0.35 ? 1 : -1;
        const windEdge = dir > 0 ? 0 : SCENE_WIDTH;
        for (const info of picked) {
          const reachDelay = (Math.abs(info.x - windEdge) / SCENE_WIDTH) * 650;
          swayPine(info, info.amp * dir * (0.8 + Math.random() * 0.45), reachDelay);
        }
        scheduleNaturalBreeze();
      }, delay);
    }

    motionListeners.add(paused => {
      if (paused) {
        clearTimeout(breezeTimeout);
        for (const anim of [...activePineAnims]) anim.cancel();
        if (parallaxRaf) {
          cancelAnimationFrame(parallaxRaf);
          parallaxRaf = 0;
        }
        resetLayers();
      } else {
        scheduleNaturalBreeze();
      }
    });
    if (!isMotionPaused()) scheduleNaturalBreeze();
  }

  // ==================== SNOWY MOUNTAIN PAPER SNOWFLAKE EASTER EGG ====================
  const mountainTrigger = document.querySelector('.mountain-trigger');
  const snowLayer = document.querySelector('.board-snow-layer');
  if (mountainTrigger && snowLayer) {
    let lastSnowTime = 0;
    const SNOW_COOLDOWN = 2800;

    mountainTrigger.addEventListener('click', () => {
      if (isAmbientDisabled()) return;
      const now = performance.now();
      if (now - lastSnowTime < SNOW_COOLDOWN) return;
      lastSnowTime = now;

      const boardHeight = boardScene?.clientHeight || 620;
      const flakeCount = narrowScreen.matches ? 10 : 15;
      const flakes = [];

      for (let i = 0; i < flakeCount; i++) {
        const flake = document.createElement('span');
        flake.className = 'paper-flake';
        const size = 5 + Math.random() * 6;
        const left = 5 + Math.random() * 90;
        const dur = 3.1 + Math.random() * 1.9;
        const delay = Math.random() * 650;
        const drift = (Math.random() - 0.5) * 46;
        const rot = (Math.random() > 0.5 ? 1 : -1) * (110 + Math.random() * 140);
        flake.style.left = `${left.toFixed(1)}%`;
        flake.style.setProperty('--flake-size', `${size.toFixed(1)}px`);
        flake.style.setProperty('--flake-dur', `${dur.toFixed(2)}s`);
        flake.style.setProperty('--flake-delay', `${delay.toFixed(0)}ms`);
        flake.style.setProperty('--flake-drift', `${drift.toFixed(1)}px`);
        flake.style.setProperty('--flake-fall', `${(boardHeight * (0.72 + Math.random() * 0.28)).toFixed(0)}px`);
        flake.style.setProperty('--flake-rot', `${rot.toFixed(0)}deg`);
        snowLayer.append(flake);
        flakes.push(flake);
      }

      setTimeout(() => {
        for (const flake of flakes) flake.remove();
      }, 5900);
    });
  }

  // ==================== UPGRADED IMAGE VIEWER (FLIP, SWIPE, PINCH, DOUBLE-TAP) ====================
  const imageViewer = document.querySelector('.image-viewer');
  const screenshotLinks = [...document.querySelectorAll('[data-screenshot]')];

  if (imageViewer && typeof imageViewer.showModal === 'function' && screenshotLinks.length > 0) {
    const viewerImage = document.createElement('img');
    viewerImage.className = 'image-viewer-image';
    viewerImage.draggable = false;

    const viewerTitle = imageViewer.querySelector('#image-viewer-title');
    const viewerCaption = imageViewer.querySelector('#image-viewer-caption');
    const viewerHelp = imageViewer.querySelector('#image-viewer-help');
    const viewerOriginalLinks = [...imageViewer.querySelectorAll('.image-viewer-original')];
    const viewerOriginalLabels = [...imageViewer.querySelectorAll('.image-viewer-original-label')];
    const viewerSize = imageViewer.querySelector('.image-viewer-size');
    const viewerViewport = imageViewer.querySelector('.image-viewer-viewport');
    const viewerNav = imageViewer.querySelector('.image-viewer-nav');
    const viewerPrev = imageViewer.querySelector('.image-viewer-prev');
    const viewerNext = imageViewer.querySelector('.image-viewer-next');
    const viewerCount = imageViewer.querySelector('.image-viewer-count');
    const viewerMoreBtn = imageViewer.querySelector('.viewer-more-btn');
    const viewerMoreMenu = imageViewer.querySelector('.viewer-more-menu');

    let triggerLink = null;
    let currentIndex = 0;
    let currentKind = 'screenshot';
    let currentFullSrc = '';
    let pendingZoomRequest = null;

    // Unified transform-based zoom & pan state
    let scale = 1;
    let panX = 0;
    let panY = 0;
    const preloadedUrls = new Set();

    if (viewerNav && screenshotLinks.length <= 1) viewerNav.hidden = true;

    function setMoreOpen(open) {
      if (!viewerMoreBtn || !viewerMoreMenu) return;
      viewerMoreBtn.setAttribute('aria-expanded', String(open));
      viewerMoreMenu.hidden = !open;
    }

    viewerMoreBtn?.addEventListener('click', event => {
      event.stopPropagation();
      setMoreOpen(viewerMoreMenu.hidden);
    });
    imageViewer.addEventListener('click', event => {
      if (viewerMoreMenu && !viewerMoreMenu.hidden && !viewerMoreMenu.contains(event.target) && event.target !== viewerMoreBtn) {
        setMoreOpen(false);
      }
    });

    function mediaTerms() {
      if (currentKind === 'figure') {
        return {
          noun: 'figure',
          originalLabel: 'Open original figure',
          previewLabel: 'Figure preview',
          actualLabel: 'Zoomed figure. Drag to pan or tap Fit to screen.',
        };
      }
      return {
        noun: 'screenshot',
        originalLabel: 'Open original image',
        previewLabel: 'Screenshot preview',
        actualLabel: 'Zoomed screenshot. Drag to pan or tap Fit to screen.',
      };
    }

    function preloadAdjacent(index) {
      const total = screenshotLinks.length;
      if (total <= 1) return;
      for (const delta of [-1, 1]) {
        const link = screenshotLinks[((index + delta) % total + total) % total];
        const url = link.dataset.preview
          ? new URL(link.dataset.preview, document.baseURI).href
          : link.href;
        if (!preloadedUrls.has(url)) {
          preloadedUrls.add(url);
          const pre = new Image();
          pre.decoding = 'async';
          pre.src = url;
        }
      }
    }

    function getBaseImageRect() {
      const vw = viewerViewport.clientWidth;
      const vh = viewerViewport.clientHeight;
      const nw = viewerImage.naturalWidth || 1600;
      const nh = viewerImage.naturalHeight || 960;
      if (vw <= 0 || vh <= 0) return { w: 0, h: 0, vw, vh };
      const ratio = Math.min(vw / nw, vh / nh);
      return { w: nw * ratio, h: nh * ratio, vw, vh };
    }

    function getActualScale() {
      const base = getBaseImageRect();
      if (!base.w || !viewerImage.naturalWidth) return 2.2;
      return Math.max(1.5, Math.min(4.5, viewerImage.naturalWidth / base.w));
    }

    function clampPan() {
      const base = getBaseImageRect();
      const maxX = Math.max(0, (base.w * scale - base.vw) / 2);
      const maxY = Math.max(0, (base.h * scale - base.vh) / 2);
      panX = Math.min(maxX, Math.max(-maxX, panX));
      panY = Math.min(maxY, Math.max(-maxY, panY));
    }

    function applyTransform(animate = false) {
      clampPan();
      viewerImage.style.transition = animate && !reducedMotion.matches
        ? 'transform 220ms cubic-bezier(.22, .8, .3, 1), opacity 180ms ease'
        : 'opacity 180ms ease';
      viewerImage.style.transform = scale <= 1.01 && Math.abs(panX) < 0.5 && Math.abs(panY) < 0.5
        ? ''
        : `translate3d(${panX.toFixed(1)}px, ${panY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;

      const zoomed = scale > 1.04;
      imageViewer.classList.toggle('is-actual-size', zoomed);
      const terms = mediaTerms();
      viewerSize.textContent = zoomed ? 'Fit to screen' : 'Actual size';
      viewerSize.setAttribute('aria-pressed', String(zoomed));
      viewerViewport.setAttribute('aria-label', zoomed ? terms.actualLabel : terms.previewLabel);
    }

    function fitHelpMessage() {
      const terms = mediaTerms();
      const browseHint = screenshotLinks.length > 1 ? ' Use Prev/Next, arrow keys, or swipe to switch views.' : '';
      return `Fitted to screen. Click, double-tap, or pinch to zoom into full-resolution details.${browseHint}`;
    }

    function fitImage(animate = false) {
      scale = 1;
      panX = 0;
      panY = 0;
      imageViewer.classList.remove('is-actual-size', 'is-dragging');
      applyTransform(animate);
    }

    function zoomToPoint(targetScale, clientX, clientY, animate = true) {
      const base = getBaseImageRect();
      const vpRect = viewerViewport.getBoundingClientRect();
      const actualScale = getActualScale();
      const numericScale = targetScale === 'actual' ? actualScale : Number(targetScale);
      const clampedScale = Number.isFinite(numericScale)
        ? Math.max(1, Math.min(actualScale, numericScale))
        : actualScale;
      if (clampedScale <= 1.03) {
        fitImage(animate);
        viewerHelp.textContent = fitHelpMessage();
        return;
      }
      if (typeof clientX === 'number' && typeof clientY === 'number' && base.w > 0) {
        const cx = vpRect.left + vpRect.width / 2;
        const cy = vpRect.top + vpRect.height / 2;
        const pointX = (clientX - cx - panX) / scale;
        const pointY = (clientY - cy - panY) / scale;
        scale = clampedScale;
        panX = (clientX - cx) - pointX * scale;
        panY = (clientY - cy) - pointY * scale;
      } else {
        scale = clampedScale;
      }
      applyTransform(animate);
      const terms = mediaTerms();
      viewerHelp.textContent = `Zoomed (${Math.round(scale * 100)}%). Drag to pan across the ${terms.noun}; click or choose Fit to screen to reset.`;
    }

    function ensureFullResForZoom(targetScale, clientX, clientY) {
      if (currentFullSrc && viewerImage.src !== currentFullSrc) {
        const terms = mediaTerms();
        pendingZoomRequest = { targetScale, clientX, clientY };
        viewerSize.disabled = true;
        viewerViewport.setAttribute('aria-busy', 'true');
        viewerHelp.textContent = `Loading full-resolution ${terms.noun}…`;
        viewerImage.src = currentFullSrc;
        if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
      } else {
        const finalScale = targetScale === 'actual' ? getActualScale() : targetScale;
        zoomToPoint(finalScale, clientX, clientY, true);
      }
    }

    function showLoadedImage() {
      if (!imageViewer.open || !viewerImage.naturalWidth) return;
      viewerImage.hidden = false;
      viewerImage.classList.remove('is-swapping');
      viewerSize.disabled = false;
      viewerViewport.setAttribute('aria-busy', 'false');
      if (pendingZoomRequest) {
        const req = pendingZoomRequest;
        pendingZoomRequest = null;
        const finalScale = req.targetScale === 'actual' ? getActualScale() : req.targetScale;
        zoomToPoint(finalScale, req.clientX, req.clientY, true);
        return;
      }
      applyTransform(false);
      viewerHelp.textContent = fitHelpMessage();
    }

    function loadScreenshotAt(index, swapAnim = false) {
      const total = screenshotLinks.length;
      currentIndex = ((index % total) + total) % total;
      const link = screenshotLinks[currentIndex];
      currentKind = link.dataset.mediaKind === 'figure' ? 'figure' : 'screenshot';
      currentFullSrc = link.href;
      pendingZoomRequest = null;
      setMoreOpen(false);
      const terms = mediaTerms();
      const previewSrc = link.dataset.preview
        ? new URL(link.dataset.preview, document.baseURI).href
        : currentFullSrc;

      fitImage(false);
      viewerSize.disabled = true;
      if (swapAnim && !reducedMotion.matches) {
        viewerImage.classList.add('is-swapping');
      } else {
        viewerImage.hidden = true;
      }
      viewerViewport.setAttribute('aria-busy', 'true');
      viewerHelp.textContent = `Loading ${terms.noun}…`;
      viewerImage.alt = link.dataset.alt || link.querySelector('img')?.alt || link.dataset.title || '';
      viewerImage.src = previewSrc;
      if (!viewerViewport.contains(viewerImage)) viewerViewport.replaceChildren(viewerImage);
      viewerTitle.textContent = link.dataset.title || 'Application screenshot';
      const figure = link.closest('figure');
      viewerCaption.textContent = link.dataset.caption
        || (figure ? [...figure.querySelectorAll('figcaption p')].map(p => p.textContent.trim()).join(' ') : '');
      for (const orig of viewerOriginalLinks) orig.href = currentFullSrc;
      for (const lbl of viewerOriginalLabels) lbl.textContent = terms.originalLabel;
      if (viewerCount) viewerCount.textContent = `${currentIndex + 1} / ${total}`;
      preloadAdjacent(currentIndex);
    }

    viewerImage.addEventListener('load', showLoadedImage);
    viewerImage.addEventListener('error', () => {
      if (!imageViewer.open) return;
      const terms = mediaTerms();
      pendingZoomRequest = null;
      viewerImage.hidden = true;
      viewerSize.disabled = true;
      viewerViewport.setAttribute('aria-busy', 'false');
      viewerHelp.textContent = `The preview could not load. Use ${terms.originalLabel} to view the ${terms.noun}.`;
    });

    viewerSize.addEventListener('click', () => {
      if (scale > 1.04) {
        pendingZoomRequest = null;
        fitImage(true);
        viewerHelp.textContent = fitHelpMessage();
      } else {
        ensureFullResForZoom('actual', null, null);
      }
    });

    function switchScreenshot(delta) {
      if (screenshotLinks.length <= 1) return;
      loadScreenshotAt(currentIndex + delta, true);
      if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
    }

    viewerPrev?.addEventListener('click', () => switchScreenshot(-1));
    viewerNext?.addEventListener('click', () => switchScreenshot(1));

    // Unified Pointer Events: mouse drag pan, touch swipe (when fitted), pinch-to-zoom, and double-tap zoom
    const pointers = new Map();
    let gestureMode = 'none'; // 'pan' | 'swipe' | 'pinch'
    let dragMoved = false;
    let startPanX = 0;
    let startPanY = 0;
    let startPointerX = 0;
    let startPointerY = 0;
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let pinchStartPanX = 0;
    let pinchStartPanY = 0;
    let pinchStartMidX = 0;
    let pinchStartMidY = 0;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let swipeOffset = 0;

    function getPinchMetrics() {
      const pts = [...pointers.values()];
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      return {
        dist: Math.hypot(dx, dy),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
    }

    viewerViewport.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (viewerImage.hidden) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
      viewerViewport.setPointerCapture?.(event.pointerId);

      if (pointers.size === 2) {
        gestureMode = 'pinch';
        dragMoved = true;
        const m = getPinchMetrics();
        pinchStartDist = Math.max(10, m.dist);
        pinchStartScale = scale;
        pinchStartPanX = panX;
        pinchStartPanY = panY;
        pinchStartMidX = m.midX;
        pinchStartMidY = m.midY;
        imageViewer.classList.remove('is-dragging');
      } else if (pointers.size === 1) {
        dragMoved = false;
        swipeOffset = 0;
        startPointerX = event.clientX;
        startPointerY = event.clientY;
        startPanX = panX;
        startPanY = panY;
        if (scale > 1.04) {
          gestureMode = 'pan';
          imageViewer.classList.add('is-dragging');
        } else if (event.pointerType !== 'mouse' && screenshotLinks.length > 1) {
          gestureMode = 'swipe';
        } else {
          gestureMode = 'none';
        }
      }
    });

    viewerViewport.addEventListener('pointermove', event => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });

      if (gestureMode === 'pinch' && pointers.size === 2) {
        const m = getPinchMetrics();
        const nextScale = Math.max(1, Math.min(getActualScale(), pinchStartScale * (m.dist / pinchStartDist)));
        const vpRect = viewerViewport.getBoundingClientRect();
        const cx = vpRect.left + vpRect.width / 2;
        const cy = vpRect.top + vpRect.height / 2;
        const ptX = (pinchStartMidX - cx - pinchStartPanX) / pinchStartScale;
        const ptY = (pinchStartMidY - cy - pinchStartPanY) / pinchStartScale;
        scale = nextScale;
        panX = (m.midX - cx) - ptX * scale;
        panY = (m.midY - cy) - ptY * scale;
        applyTransform(false);
        if (scale > 1.25 && currentFullSrc && viewerImage.src !== currentFullSrc) {
          viewerImage.src = currentFullSrc;
        }
      } else if (gestureMode === 'pan' && pointers.size === 1) {
        const dx = event.clientX - startPointerX;
        const dy = event.clientY - startPointerY;
        if (!dragMoved && Math.hypot(dx, dy) > 5) dragMoved = true;
        if (dragMoved) {
          panX = startPanX + dx;
          panY = startPanY + dy;
          applyTransform(false);
        }
      } else if (gestureMode === 'swipe' && pointers.size === 1) {
        const dx = event.clientX - startPointerX;
        const dy = event.clientY - startPointerY;
        if (!dragMoved && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          dragMoved = true;
        }
        if (dragMoved) {
          swipeOffset = dx;
          viewerImage.style.transition = 'none';
          viewerImage.style.transform = `translate3d(${(dx * 0.45).toFixed(1)}px, 0, 0)`;
        }
      }
    });

    function handlePointerEnd(event) {
      if (!pointers.has(event.pointerId)) return;
      const info = pointers.get(event.pointerId);
      pointers.delete(event.pointerId);
      if (viewerViewport.hasPointerCapture?.(event.pointerId)) {
        viewerViewport.releasePointerCapture(event.pointerId);
      }

      if (gestureMode === 'pinch') {
        if (pointers.size === 0) {
          gestureMode = 'none';
          if (scale <= 1.04) fitImage(true);
        }
        return;
      }

      if (gestureMode === 'swipe') {
        gestureMode = 'none';
        if (dragMoved && Math.abs(swipeOffset) > 48) {
          switchScreenshot(swipeOffset < 0 ? 1 : -1);
        } else {
          applyTransform(true);
        }
        swipeOffset = 0;
        if (dragMoved) return;
      }

      if (gestureMode === 'pan') {
        imageViewer.classList.remove('is-dragging');
        gestureMode = 'none';
        if (dragMoved) return;
      }

      // Tap / Click zoom handling (click on desktop, double-tap on touch)
      if (!dragMoved && !viewerSize.disabled && !viewerImage.hidden && event.type === 'pointerup') {
        if (info.type === 'mouse') {
          if (scale > 1.04) {
            fitImage(true);
            viewerHelp.textContent = fitHelpMessage();
          } else {
            ensureFullResForZoom('actual', event.clientX, event.clientY);
          }
        } else {
          const now = performance.now();
          if (now - lastTapTime < 320 && Math.hypot(event.clientX - lastTapX, event.clientY - lastTapY) < 42) {
            lastTapTime = 0;
            if (scale > 1.04) {
              fitImage(true);
              viewerHelp.textContent = fitHelpMessage();
            } else {
              ensureFullResForZoom(Math.min(2.4, getActualScale()), event.clientX, event.clientY);
            }
          } else {
            lastTapTime = now;
            lastTapX = event.clientX;
            lastTapY = event.clientY;
          }
        }
      }
    }

    viewerViewport.addEventListener('pointerup', handlePointerEnd);
    viewerViewport.addEventListener('pointercancel', handlePointerEnd);

    // FLIP shared-element open and close transition
    let closingTimer = 0;
    let activeGhost = null;

    function clearGhost() {
      activeGhost?.remove();
      activeGhost = null;
    }

    function runFlipOpen(sourceLink) {
      const thumbImg = sourceLink?.querySelector('img');
      if (!thumbImg || reducedMotion.matches) {
        imageViewer.classList.remove('is-flip-opening', 'is-flip-managed');
        return;
      }
      const startRect = thumbImg.getBoundingClientRect();
      if (startRect.width < 10 || startRect.height < 10) {
        imageViewer.classList.remove('is-flip-opening', 'is-flip-managed');
        return;
      }
      const targetRect = viewerViewport.getBoundingClientRect();
      const nw = thumbImg.naturalWidth || 1600;
      const nh = thumbImg.naturalHeight || 960;
      const fitRatio = Math.min(targetRect.width / nw, targetRect.height / nh);
      const endW = nw * fitRatio;
      const endH = nh * fitRatio;
      const endLeft = targetRect.left + (targetRect.width - endW) / 2;
      const endTop = targetRect.top + (targetRect.height - endH) / 2;

      clearGhost();
      const ghost = document.createElement('img');
      ghost.className = 'viewer-flip-ghost';
      ghost.src = thumbImg.currentSrc || thumbImg.src;
      ghost.alt = '';
      ghost.style.left = `${startRect.left}px`;
      ghost.style.top = `${startRect.top}px`;
      ghost.style.width = `${startRect.width}px`;
      ghost.style.height = `${startRect.height}px`;
      document.body.append(ghost);
      activeGhost = ghost;

      const dx = endLeft - startRect.left;
      const dy = endTop - startRect.top;
      const sx = endW / startRect.width;
      const sy = endH / startRect.height;

      const anim = ghost.animate([
        { transform: 'translate3d(0, 0, 0) scale(1, 1)', transformOrigin: 'top left' },
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`, transformOrigin: 'top left' },
      ], { duration: 260, easing: 'cubic-bezier(.22, .8, .3, 1)', fill: 'forwards' });

      anim.onfinish = () => {
        imageViewer.classList.remove('is-flip-opening');
        clearGhost();
      };
      anim.oncancel = () => {
        imageViewer.classList.remove('is-flip-opening');
        clearGhost();
      };
    }

    function requestCloseViewer() {
      if (!imageViewer.open) return;
      setMoreOpen(false);
      if (reducedMotion.matches || imageViewer.classList.contains('is-closing') || imageViewer.classList.contains('is-flip-closing')) {
        clearTimeout(closingTimer);
        clearGhost();
        imageViewer.classList.remove('is-closing', 'is-flip-closing', 'is-flip-opening', 'is-flip-managed');
        imageViewer.close();
        return;
      }

      const activeLink = screenshotLinks[currentIndex] || triggerLink;
      const thumbImg = activeLink?.querySelector('img');
      const thumbRect = thumbImg?.getBoundingClientRect();
      const thumbInView = thumbRect && thumbRect.width > 10 && thumbRect.height > 10
        && thumbRect.bottom > 0 && thumbRect.top < window.innerHeight;
      const imgRect = viewerImage.getBoundingClientRect();

      if (thumbInView && imgRect.width > 10 && imgRect.height > 10 && scale <= 1.04) {
        clearGhost();
        const ghost = document.createElement('img');
        ghost.className = 'viewer-flip-ghost';
        ghost.src = viewerImage.currentSrc || viewerImage.src;
        ghost.alt = '';
        ghost.style.left = `${imgRect.left}px`;
        ghost.style.top = `${imgRect.top}px`;
        ghost.style.width = `${imgRect.width}px`;
        ghost.style.height = `${imgRect.height}px`;
        document.body.append(ghost);
        activeGhost = ghost;

        imageViewer.classList.add('is-flip-closing');
        const dx = thumbRect.left - imgRect.left;
        const dy = thumbRect.top - imgRect.top;
        const sx = thumbRect.width / imgRect.width;
        const sy = thumbRect.height / imgRect.height;

        const anim = ghost.animate([
          { transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 1, transformOrigin: 'top left' },
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`, opacity: 0.92, transformOrigin: 'top left' },
        ], { duration: 220, easing: 'cubic-bezier(.22, .8, .3, 1)', fill: 'forwards' });

        anim.onfinish = () => {
          clearGhost();
          imageViewer.classList.remove('is-flip-closing', 'is-flip-managed');
          if (imageViewer.open) imageViewer.close();
        };
        return;
      }

      imageViewer.classList.add('is-closing');
      closingTimer = setTimeout(() => {
        imageViewer.classList.remove('is-closing', 'is-flip-managed');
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
      if (scale <= 1.04 && screenshotLinks.length > 1 && !event.altKey && !event.ctrlKey && !event.metaKey) {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          switchScreenshot(-1);
          return;
        }
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          switchScreenshot(1);
          return;
        }
      }
      if (event.key !== 'Tab') return;
      const focusable = [...imageViewer.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')]
        .filter(element => element.getClientRects().length > 0);
      if (focusable.length === 0) return;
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

    window.addEventListener('resize', () => {
      if (imageViewer.open && scale > 1.04) applyTransform(false);
    }, { passive: true });

    imageViewer.addEventListener('close', () => {
      clearTimeout(closingTimer);
      clearGhost();
      imageViewer.classList.remove('is-closing', 'is-flip-opening', 'is-flip-closing', 'is-flip-managed');
      pendingZoomRequest = null;
      pointers.clear();
      gestureMode = 'none';
      setMoreOpen(false);
      fitImage(false);
      triggerLink?.focus({ preventScroll: true });
    });

    screenshotLinks.forEach((link, index) => {
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        clearTimeout(closingTimer);
        clearGhost();
        triggerLink = link;
        loadScreenshotAt(index, false);
        const canFlip = !reducedMotion.matches && Boolean(link.querySelector('img'));
        if (canFlip) imageViewer.classList.add('is-flip-opening', 'is-flip-managed');
        imageViewer.showModal();
        if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
        if (canFlip) runFlipOpen(link);
      });
    });
  }

  // ==================== DETAILS COLLAPSE CONTROL ====================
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

  // ==================== ARRIVAL MARK ON IN-PAGE JUMPS ====================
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

  // ==================== PROJECT ART FIRST-VIEW SETTLE ====================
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

  // ==================== FOOTER CARTMAN WAVE & FOREST FOX EASTER EGG ====================
  const cartman = document.querySelector('.cartman-corner');
  function triggerCartmanWave() {
    if (!cartman || isAmbientDisabled() || cartman.classList.contains('is-waving')) return;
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

  const critter = document.querySelector('.footer-critter');
  if (critter) {
    let peekTimer = 0;
    let happyTimer = 0;

    function triggerCritterPeek(duration = 2800) {
      if (isAmbientDisabled()) return;
      critter.classList.add('is-peeking');
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => critter.classList.remove('is-peeking'), duration);
    }

    function triggerCritterHappy() {
      if (isAmbientDisabled()) return;
      triggerCritterPeek(2400);
      critter.classList.remove('is-happy');
      void critter.offsetWidth;
      critter.classList.add('is-happy');
      clearTimeout(happyTimer);
      happyTimer = setTimeout(() => critter.classList.remove('is-happy'), 700);
    }

    critter.addEventListener('click', triggerCritterHappy);
    critter.addEventListener('mouseenter', triggerCritterHappy);

    if ('IntersectionObserver' in window) {
      const critterObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setTimeout(() => triggerCritterPeek(3000), 420);
          critterObserver.unobserve(entry.target);
        }
      }, { threshold: 0.3 });
      critterObserver.observe(critter);
    }
  }

  // ==================== COPY EMAIL BUTTON ====================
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

  // ==================== PRINT AUTO-EXPAND ====================
  let closedBeforePrint = [];
  window.addEventListener('beforeprint', () => {
    closedBeforePrint = [...document.querySelectorAll('details.project-details:not([open])')];
    for (const details of closedBeforePrint) details.open = true;
  });
  window.addEventListener('afterprint', () => {
    for (const details of closedBeforePrint) details.open = false;
    closedBeforePrint = [];
  });
})();
