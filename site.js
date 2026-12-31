// Core navigation, project disclosures, noticeboard micro-motion, upgraded image viewer, and subtle easter eggs.
(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  // Same condition as the compact layout in styles.css: a narrow window, or one too short for the sidebar.
  const compactLayout = window.matchMedia('(max-width: 56.25em), (max-height: 35em)');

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
  const readingLinks = readingNavigation ? [...readingNavigation.querySelectorAll('.reading-nav-bar > a')] : [];
  const readingProjectsToggle = readingNavigation?.querySelector('.reading-projects-toggle');
  const readingProjectsDrawer = readingNavigation?.querySelector('.reading-projects-drawer');
  const readingDrawerLinks = readingProjectsDrawer ? [...readingProjectsDrawer.querySelectorAll('a')] : [];
  const projectIndex = document.querySelector('.project-index');
  const projectIndexLinks = projectIndex ? [...projectIndex.querySelectorAll('a')] : [];
  const projectTargets = projectIndexLinks.map(link => document.querySelector(link.hash)).filter(Boolean);
  const projectsSection = document.querySelector('#projects');
  const progressBar = document.querySelector('.scroll-progress-bar');

  let projectIndexSlider = null;
  let sliderVisible = false;
  if (projectIndex && projectIndexLinks.length > 0) {
    projectIndexSlider = document.createElement('span');
    projectIndexSlider.className = 'project-index-slider';
    projectIndexSlider.setAttribute('aria-hidden', 'true');
    projectIndex.prepend(projectIndexSlider);
    projectIndex.classList.add('has-slider');
  }

  // Publish the pinned index's rendered height so the sticky project illustrations sit below it
  // even when the links wrap to a second line (narrow desktop, split screen, text zoom).
  if (projectIndex && projectsSection) {
    const syncProjectIndexHeight = () => {
      projectsSection.style.setProperty('--project-index-h', `${Math.ceil(projectIndex.getBoundingClientRect().height)}px`);
    };
    syncProjectIndexHeight();
    if ('ResizeObserver' in window) new ResizeObserver(syncProjectIndexHeight).observe(projectIndex);
    else window.addEventListener('resize', syncProjectIndexHeight, { passive: true });
  }

  function syncProjectIndexSlider(activeLink) {
    if (!projectIndexSlider) return;
    if (!activeLink || compactLayout.matches) {
      projectIndexSlider.style.opacity = '0';
      sliderVisible = false;
      return;
    }
    const x = activeLink.offsetLeft;
    const y = activeLink.offsetTop;
    const w = activeLink.offsetWidth;
    const h = activeLink.offsetHeight;
    if (!w || !h) {
      projectIndexSlider.style.opacity = '0';
      sliderVisible = false;
      return;
    }
    if (!sliderVisible) {
      projectIndexSlider.classList.add('is-snapping');
      projectIndexSlider.style.width = `${w}px`;
      projectIndexSlider.style.height = `${h}px`;
      projectIndexSlider.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      void projectIndexSlider.offsetWidth;
      projectIndexSlider.classList.remove('is-snapping');
      projectIndexSlider.style.opacity = '1';
      sliderVisible = true;
    } else {
      projectIndexSlider.style.width = `${w}px`;
      projectIndexSlider.style.height = `${h}px`;
      projectIndexSlider.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      projectIndexSlider.style.opacity = '1';
    }
  }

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
    for (const link of [...readingDrawerLinks, ...readingLinks]) {
      link.addEventListener('click', () => setDrawerOpen(false));
    }
    document.addEventListener('click', event => {
      if (
        !readingProjectsDrawer.hidden
        && !readingProjectsDrawer.contains(event.target)
        && !readingProjectsToggle.contains(event.target)
      ) {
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

  // ==================== READING BAR TUCK ====================
  // The bottom reading bar covers part of a small screen, so it can slide out of the way while
  // someone reads on and come back when they need it.
  let lastTuckY = window.scrollY;
  let scrollTravel = 0;
  let pendingJump = null;

  function resetReadingBar() {
    lastTuckY = Math.max(0, window.scrollY);
    scrollTravel = 0;
    readingNavigation?.classList.remove('is-tucked');
  }

  // Decides whether the bar should be tucked away. Called on scroll while the bar is in use.
  //   travel      px moved in the current direction since the last turn (down > 0, up < 0)
  //   remaining   px left to the end of the page
  //   viewHeight  window height in px
  //   tucked      whether the bar is tucked right now
  // Returns true to tuck the bar and false to show it.
  function shouldTuckReadingBar({ travel, remaining, viewHeight, tucked }) {
    // Near the end of the page the reader is choosing where to go next.
    if (remaining < viewHeight * 0.5) return false;
    // A deliberate scroll down tucks the bar; a shorter scroll up brings it back.
    if (travel > 48) return true;
    if (travel < -24) return false;
    return tucked;
  }

  function updateReadingBarTuck() {
    if (!readingNavigation || pendingJump) return;
    const y = Math.max(0, window.scrollY);
    const delta = y - lastTuckY;
    lastTuckY = y;
    if (delta !== 0) scrollTravel = Math.sign(delta) === Math.sign(scrollTravel) ? scrollTravel + delta : delta;
    // Never hide the bar while its project drawer is open or keyboard focus is inside it.
    const inUse = readingNavigation.hidden
      || readingProjectsDrawer?.hidden === false
      || readingNavigation.querySelector(':focus-visible') !== null;
    const tuck = !inUse && shouldTuckReadingBar({
      travel: scrollTravel,
      remaining: document.documentElement.scrollHeight - window.innerHeight - y,
      viewHeight: window.innerHeight,
      tucked: readingNavigation.classList.contains('is-tucked'),
    });
    readingNavigation.classList.toggle('is-tucked', tuck);
  }

  const sectionSpyThresholds = new Map();

  function getAnchorTopOffset(element) {
    const rootPad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const elMargin = element ? (parseFloat(getComputedStyle(element).scrollMarginTop) || 0) : 0;
    return rootPad + elMargin;
  }

  function refreshScrollThresholds() {
    sectionSpyThresholds.clear();
    for (const section of pageSections) {
      sectionSpyThresholds.set(section, Math.ceil(getAnchorTopOffset(section)) + 4);
    }
    if (projectsSection && !sectionSpyThresholds.has(projectsSection)) {
      sectionSpyThresholds.set(projectsSection, Math.ceil(getAnchorTopOffset(projectsSection)) + 4);
    }
  }

  function getSectionSpyThreshold(section) {
    if (!section) return 164;
    if (!sectionSpyThresholds.has(section)) {
      sectionSpyThresholds.set(section, Math.ceil(getAnchorTopOffset(section)) + 4);
    }
    return sectionSpyThresholds.get(section);
  }

  refreshScrollThresholds();

  function updateLocation() {
    framePending = false;
    if (pageSections.length === 0) return;

    let activeSection = pageSections[0];
    for (const section of pageSections) {
      if (section.getBoundingClientRect().top <= getSectionSpyThreshold(section)) activeSection = section;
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
      const projThreshold = getSectionSpyThreshold(projectsSection);
      // On desktop the active tape stays until the pinned index itself has scrolled out.
      const trackEdge = projectIndex && !compactLayout.matches
        ? Math.max(0, projectIndex.getBoundingClientRect().bottom)
        : projThreshold;
      const inProjects = projRect.top <= projThreshold && projRect.bottom > trackEdge;
      if (inProjects && projectTargets.length > 0) {
        // A project counts as current once its heading reaches ~40% of the viewport, so the tape
        // switches when the next project actually fills the screen, not only when it reaches the bar.
        const projectSpyLine = Math.max(185, Math.round(window.innerHeight * 0.4));
        activeProjectId = projectTargets[0].id;
        for (const target of projectTargets) {
          if (target.getBoundingClientRect().top <= projectSpyLine) activeProjectId = target.id;
        }
      }
      if (projectIndex && !compactLayout.matches) {
        // Keep the paper backing for as long as the bar is pinned; the sticky container
        // pushes it out together with its background at the end of Selected work.
        const stuck = projectIndex.getBoundingClientRect().top <= 34 && projRect.bottom > 0;
        projectIndex.classList.toggle('is-stuck', stuck);
      } else if (projectIndex) {
        projectIndex.classList.remove('is-stuck');
      }
    }

    let activeDesktopProjectLink = null;
    for (const link of projectIndexLinks) {
      if (activeProjectId && link.hash === `#${activeProjectId}`) {
        link.setAttribute('aria-current', 'location');
        activeDesktopProjectLink = link;
      } else {
        link.removeAttribute('aria-current');
      }
    }
    for (const link of readingDrawerLinks) {
      if (activeProjectId && link.hash === `#${activeProjectId}`) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    }
    syncProjectIndexSlider(activeDesktopProjectLink);

    if (progressBar) {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
    }

    if (readingNavigation && navigation) {
      const shouldHide = !compactLayout.matches || navigation.getBoundingClientRect().bottom >= 0;
      readingNavigation.hidden = shouldHide;
      if (shouldHide) setDrawerOpen(false);
      updateReadingBarTuck();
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
  window.addEventListener('resize', () => {
    refreshScrollThresholds();
    scheduleLocationUpdate();
  }, { passive: true });
  function handleHistoryJump() {
    setDrawerOpen(false);
    if (pendingJump?.hash !== location.hash) {
      const restoreY = pendingJump?.originHash === location.hash ? pendingJump.originY : undefined;
      trackPageJump(location.hash, false, restoreY);
    }
    scheduleLocationUpdate();
  }
  window.addEventListener('hashchange', handleHistoryJump);
  window.addEventListener('popstate', handleHistoryJump);
  window.addEventListener('load', () => {
    refreshScrollThresholds();
    updateLocation();
  });
  document.fonts?.ready?.then(() => {
    refreshScrollThresholds();
    scheduleLocationUpdate();
  }, () => {});
  updateLocation();

  // ==================== PUSH-PIN PRESS FEEDBACK & PROGRESSIVE 3-STAGE LOOSE-PIN EASTER EGG ====================
  const tabWraps = [...document.querySelectorAll('.nav-tab-wrap')];
  for (const wrap of tabWraps) {
    const tab = wrap.querySelector('.nav-tab');
    const pin = wrap.querySelector('.nav-pin');
    let pinStage = 0;
    let stageResetTimer = 0;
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

    // Progressive loosening: click 1 tilts -7deg, click 2 tilts -15deg with paper sag, click 3 drops & recovers!
    pin?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      if (isAmbientDisabled() || wrap.classList.contains('is-loose')) return;
      clearTimeout(stageResetTimer);
      pinStage += 1;

      if (pinStage < 3) {
        wrap.dataset.pinStage = String(pinStage);
        pressPin();
        setTimeout(releasePin, 110);
        stageResetTimer = setTimeout(() => {
          pinStage = 0;
          delete wrap.dataset.pinStage;
        }, 2800);
      } else {
        pinStage = 0;
        delete wrap.dataset.pinStage;
        wrap.classList.add('is-loose');
        clearTimeout(looseTimer);
        looseTimer = setTimeout(() => wrap.classList.remove('is-loose'), 1750);
      }
    });
  }

  // ==================== LOCAL-TIME AMBIENT NOTICEBOARD LIGHTING & SKY PREVIEW ====================
  // The inline <head> script sets the first value before paint; this keeps it current
  // across time-of-day boundaries and lets curious visitors cycle all 4 lighting moods.
  const boardScene = document.querySelector('.board-scene');
  const skyTodBtn = document.querySelector('.sky-tod-btn');
  const skyTodToast = skyTodBtn?.querySelector('.sky-tod-toast');
  const skyTodStatus = document.querySelector('.sky-tod-status');
  const TOD_ORDER = ['morning', 'day', 'sunset', 'night'];
  const TOD_LABELS = {
    morning: 'Dawn light',
    day: 'Daylight',
    sunset: 'Sunset glow',
    night: 'Night sky',
  };
  let manualTodOverride = null;
  let manualStepsTaken = 0;
  let todToastTimer = 0;
  let timeOfDayTimer = 0;

  function applyTimeOfDay() {
    clearTimeout(timeOfDayTimer);
    if (manualTodOverride) {
      if (document.documentElement.dataset.timeOfDay !== manualTodOverride) {
        document.documentElement.dataset.timeOfDay = manualTodOverride;
      }
      return;
    }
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

  function showTodToast(label, announceText) {
    if (skyTodToast) {
      skyTodToast.textContent = label;
      skyTodToast.classList.add('is-visible');
      clearTimeout(todToastTimer);
      todToastTimer = setTimeout(() => skyTodToast.classList.remove('is-visible'), 1650);
    }
    if (skyTodStatus) skyTodStatus.textContent = announceText;
  }

  skyTodBtn?.addEventListener('click', () => {
    if (manualStepsTaken >= TOD_ORDER.length) {
      manualTodOverride = null;
      manualStepsTaken = 0;
      skyTodBtn.removeAttribute('data-preview-active');
      applyTimeOfDay();
      const restored = document.documentElement.dataset.timeOfDay || 'day';
      showTodToast('Local time', `Restored local time lighting (${TOD_LABELS[restored] || restored}).`);
      return;
    }
    const current = document.documentElement.dataset.timeOfDay || 'day';
    const curIdx = Math.max(0, TOD_ORDER.indexOf(current));
    const nextTod = TOD_ORDER[(curIdx + 1) % TOD_ORDER.length];
    manualTodOverride = nextTod;
    manualStepsTaken += 1;
    skyTodBtn.setAttribute('data-preview-active', 'true');
    applyTimeOfDay();
    showTodToast(TOD_LABELS[nextTod], `Previewing ${TOD_LABELS[nextTod].toLowerCase()} on noticeboard sidebar.`);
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
    let parallaxTime = 0;

    function resetLayers() {
      for (const layer of [...farLayers, layerMid, layerFront]) layer.style.transform = '';
    }

    function tickParallax(now) {
      parallaxRaf = 0;
      if (isMotionPaused() || !finePointer.matches || compactLayout.matches) {
        curX = 0;
        curY = 0;
        parallaxTime = 0;
        resetLayers();
        return;
      }
      // Ease by elapsed time, so the drift feels the same at 60 Hz and 120 Hz.
      const dt = parallaxTime ? Math.min(0.05, (now - parallaxTime) / 1000) : 1 / 60;
      const ease = 1 - Math.exp(-5 * dt);
      parallaxTime = now;
      curX += (targetX - curX) * ease;
      curY += (targetY - curY) * ease;
      const far = `translate3d(${(curX * 1.6).toFixed(2)}px, ${(curY * 1.3).toFixed(2)}px, 0)`;
      for (const layer of farLayers) layer.style.transform = far;
      layerMid.style.transform = `translate3d(${(curX * 3.2).toFixed(2)}px, ${(curY * 2.4).toFixed(2)}px, 0)`;
      layerFront.style.transform = `translate3d(${(curX * 5.2).toFixed(2)}px, ${(curY * 3.8).toFixed(2)}px, 0)`;

      if (Math.abs(targetX - curX) > 0.008 || Math.abs(targetY - curY) > 0.008) {
        parallaxRaf = requestAnimationFrame(tickParallax);
      } else {
        parallaxTime = 0;
      }
    }

    function requestParallax() {
      if (!parallaxRaf && !isMotionPaused() && finePointer.matches && !compactLayout.matches) {
        parallaxRaf = requestAnimationFrame(tickParallax);
      }
    }

    window.addEventListener('pointermove', event => {
      if (isMotionPaused() || !finePointer.matches || compactLayout.matches) return;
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
      const keyframes = [
        { transform: 'rotate(0deg)', easing: ease },
        { transform: `rotate(${angle.toFixed(2)}deg)`, offset: 0.3, easing: ease },
        { transform: `rotate(${(-angle * 0.35).toFixed(2)}deg)`, offset: 0.6, easing: ease },
        { transform: `rotate(${(angle * 0.12).toFixed(2)}deg)`, offset: 0.82, easing: ease },
        { transform: 'rotate(0deg)' },
      ];
      for (const node of [info.pine, ...(info.pine._shadowTwins || [])]) {
        const anim = node.animate(keyframes, { duration: 2400, delay });
        activePineAnims.add(anim);
        const done = () => activePineAnims.delete(anim);
        anim.onfinish = done;
        anim.oncancel = done;
      }
    }

    function scheduleNaturalBreeze() {
      clearTimeout(breezeTimeout);
      if (isMotionPaused() || pineInfo.length === 0 || typeof Element.prototype.animate !== 'function') return;
      const delay = 5200 + Math.random() * 5800;
      breezeTimeout = setTimeout(() => {
        if (isMotionPaused()) return;
        if (boardScene.classList.contains('is-offscreen')) {
          scheduleNaturalBreeze();
          return;
        }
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

  // On phones the noticeboard scene scrolls away with the page. Its stars and clouds keep
  // restyling the page every frame even when nobody can see them, so they rest while off screen.
  if (boardScene && 'IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      for (const entry of entries) boardScene.classList.toggle('is-offscreen', !entry.isIntersecting);
    }).observe(boardScene);
  }

  // ==================== SNOWY MOUNTAIN PAPER SNOWFLAKE EASTER EGG ====================
  const mountainTrigger = document.querySelector('.mountain-trigger');
  const snowLayer = document.querySelector('.board-snow-layer');
  if (mountainTrigger && snowLayer) {
    const SNOW_COOLDOWN = 2800;
    let lastSnowTime = -SNOW_COOLDOWN;
    let lastHintTime = -2400;

    function spawnSnowflakes(count, maxFallRatio = 1) {
      const boardHeight = boardScene?.clientHeight || 620;
      const flakes = [];
      for (let i = 0; i < count; i++) {
        const flake = document.createElement('span');
        flake.className = 'paper-flake';
        const size = 4.8 + Math.random() * (count <= 3 ? 3.4 : 6);
        const left = (count <= 3 ? 52 : 5) + Math.random() * (count <= 3 ? 36 : 90);
        const dur = (count <= 3 ? 2.2 : 3.1) + Math.random() * (count <= 3 ? 0.9 : 1.9);
        const delay = Math.random() * (count <= 3 ? 220 : 650);
        const drift = (Math.random() - 0.5) * (count <= 3 ? 24 : 46);
        const rot = (Math.random() > 0.5 ? 1 : -1) * (110 + Math.random() * 140);
        flake.style.left = `${left.toFixed(1)}%`;
        flake.style.setProperty('--flake-size', `${size.toFixed(1)}px`);
        flake.style.setProperty('--flake-dur', `${dur.toFixed(2)}s`);
        flake.style.setProperty('--flake-delay', `${delay.toFixed(0)}ms`);
        flake.style.setProperty('--flake-drift', `${drift.toFixed(1)}px`);
        flake.style.setProperty('--flake-fall', `${(boardHeight * maxFallRatio * (0.68 + Math.random() * 0.32)).toFixed(0)}px`);
        flake.style.setProperty('--flake-rot', `${rot.toFixed(0)}deg`);
        snowLayer.append(flake);
        flakes.push(flake);
      }
      setTimeout(() => {
        for (const flake of flakes) flake.remove();
      }, count <= 3 ? 3500 : 5900);
    }

    // Gentle hover affordance: 2 tiny snow specks drift from the right peak so visitors discover it
    mountainTrigger.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || !finePointer.matches || isAmbientDisabled()) return;
      const now = performance.now();
      if (now - lastHintTime < 2200 || now - lastSnowTime < SNOW_COOLDOWN) return;
      lastHintTime = now;
      spawnSnowflakes(2, 0.32);
    });

    mountainTrigger.addEventListener('click', () => {
      if (isAmbientDisabled()) return;
      const now = performance.now();
      if (now - lastSnowTime < SNOW_COOLDOWN) return;
      lastSnowTime = now;
      spawnSnowflakes(compactLayout.matches ? 10 : 15, 1);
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
    const viewerSize = imageViewer.querySelector('.image-viewer-size');
    const viewerViewport = imageViewer.querySelector('.image-viewer-viewport');
    const viewerNav = imageViewer.querySelector('.image-viewer-nav');
    const viewerPrev = imageViewer.querySelector('.image-viewer-prev');
    const viewerNext = imageViewer.querySelector('.image-viewer-next');
    const viewerCount = imageViewer.querySelector('.image-viewer-count');
    const viewerChipsWrap = imageViewer.querySelector('.image-viewer-chips');
    const viewerMoreBtn = imageViewer.querySelector('.viewer-more-btn');
    const viewerMoreMenu = imageViewer.querySelector('.viewer-more-menu');

    let triggerLink = null;
    let currentIndex = 0;
    let currentFullSrc = '';
    let pendingZoomRequest = null;

    // Unified transform-based zoom & pan state (1 image pixel === 1 CSS pixel at Actual size)
    const ZOOM_EPS = 1.01;
    let scale = 1;
    let panX = 0;
    let panY = 0;
    let isActualSizeMode = false;
    let lastBaseW = 0;
    let lastValidBase = { w: 0, h: 0, vw: 0, vh: 0 };
    let loadToken = 0;
    let handledToken = -1;
    let bgUpgradeToken = 0;
    let bgUpgradeSrc = '';
    let pendingSeamlessSwap = null;
    const preloadedUrls = new Set();
    const viewerChipBtns = [];

    if (viewerNav && screenshotLinks.length <= 1) viewerNav.hidden = true;

    if (viewerChipsWrap && screenshotLinks.length > 1) {
      viewerChipsWrap.hidden = false;
      screenshotLinks.forEach((link, idx) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'viewer-chip';
        chip.textContent = link.dataset.shortTitle || link.dataset.title || `View ${idx + 1}`;
        chip.setAttribute('aria-label', `Jump to ${link.dataset.title || chip.textContent} (${idx + 1} of ${screenshotLinks.length})`);
        chip.addEventListener('click', () => {
          if (idx === currentIndex) return;
          loadScreenshotAt(idx, true);
          if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
        });
        viewerChipsWrap.append(chip);
        viewerChipBtns.push(chip);
      });
    }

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

    function setViewerImageSrc(url) {
      loadToken += 1;
      viewerImage.src = url;
    }

    function cancelBackgroundUpgrade() {
      bgUpgradeToken += 1;
      bgUpgradeSrc = '';
      pendingSeamlessSwap = null;
    }

    function requestFullResUpgrade() {
      if (!currentFullSrc || viewerImage.src === currentFullSrc || pendingZoomRequest) return;
      if (bgUpgradeSrc === currentFullSrc) return;
      const targetSrc = currentFullSrc;
      const token = ++bgUpgradeToken;
      bgUpgradeSrc = targetSrc;

      const loader = new Image();
      loader.decoding = 'async';
      loader.src = targetSrc;

      const commitSwap = () => {
        if (token !== bgUpgradeToken) return;
        bgUpgradeSrc = '';
        if (!imageViewer.open || currentFullSrc !== targetSrc || viewerImage.src === targetSrc || pendingZoomRequest) {
          return;
        }
        const prevBase = getBaseImageRect();
        pendingSeamlessSwap = {
          prevBaseW: prevBase.w,
          wasActualSize: isActualSizeMode,
        };
        setViewerImageSrc(targetSrc);
        if (viewerImage.complete && viewerImage.naturalWidth > 0) {
          showLoadedImage();
        }
      };

      const failSwap = () => {
        if (token !== bgUpgradeToken) return;
        bgUpgradeSrc = '';
      };

      if (typeof loader.decode === 'function') {
        loader.decode().then(commitSwap, () => {
          if (loader.complete && loader.naturalWidth > 0) commitSwap();
          else failSwap();
        });
      } else {
        loader.onload = commitSwap;
        loader.onerror = failSwap;
      }
    }

    function getFullNaturalSize() {
      if (viewerImage.src === currentFullSrc && viewerImage.naturalWidth > 0 && viewerImage.naturalHeight > 0) {
        return { nw: viewerImage.naturalWidth, nh: viewerImage.naturalHeight };
      }
      const thumb = screenshotLinks[currentIndex]?.querySelector('img');
      const attrW = Number(thumb?.getAttribute('width')) || 0;
      const attrH = Number(thumb?.getAttribute('height')) || 0;
      if (attrW > 0 && attrH > 0) return { nw: attrW, nh: attrH };
      return {
        nw: viewerImage.naturalWidth || 1600,
        nh: viewerImage.naturalHeight || 960,
      };
    }

    function getBaseImageRect() {
      const dialogOffsetW = imageViewer.offsetWidth;
      const dialogRectW = dialogOffsetW > 0 ? imageViewer.getBoundingClientRect().width : 0;
      const dialogScale = dialogOffsetW > 0 && dialogRectW > 0 ? dialogRectW / dialogOffsetW : 1;
      const vpRect = viewerViewport.getBoundingClientRect();
      const vw = vpRect.width > 0 ? vpRect.width / dialogScale : viewerViewport.clientWidth;
      const vh = vpRect.height > 0 ? vpRect.height / dialogScale : viewerViewport.clientHeight;
      const nw = viewerImage.naturalWidth;
      const nh = viewerImage.naturalHeight;
      if (!Number.isFinite(vw) || !Number.isFinite(vh) || vw <= 0 || vh <= 0 || nw <= 0 || nh <= 0) {
        if (pendingSeamlessSwap && lastValidBase.w > 0 && vw > 0 && vh > 0) {
          return { w: lastValidBase.w, h: lastValidBase.h, vw, vh };
        }
        return { w: 0, h: 0, vw: Math.max(0, vw || 0), vh: Math.max(0, vh || 0) };
      }
      const ratio = Math.min(1, vw / nw, vh / nh);
      lastValidBase = { w: nw * ratio, h: nh * ratio, vw, vh };
      return lastValidBase;
    }

    function getActualScale() {
      const base = getBaseImageRect();
      const { nw } = getFullNaturalSize();
      if (!Number.isFinite(base.w) || base.w <= 0 || !Number.isFinite(nw) || nw <= 0) return 1;
      const exact = nw / base.w;
      return Number.isFinite(exact) && exact > 1 ? exact : 1;
    }

    function clampPan() {
      if (!Number.isFinite(scale) || scale < 1) scale = 1;
      if (!Number.isFinite(panX)) panX = 0;
      if (!Number.isFinite(panY)) panY = 0;
      const base = getBaseImageRect();
      if (base.w > 0) lastBaseW = base.w;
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
      const zoomed = scale > ZOOM_EPS;
      viewerImage.style.transform = !zoomed && Math.abs(panX) < 0.5 && Math.abs(panY) < 0.5
        ? ''
        : `translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scale(${scale.toFixed(6)})`;

      imageViewer.classList.toggle('is-actual-size', zoomed);
      viewerSize.textContent = zoomed ? 'Fit to screen' : 'Actual size';
      viewerSize.setAttribute('aria-pressed', String(zoomed));
      viewerViewport.setAttribute('aria-label', zoomed
        ? 'Zoomed screenshot. Drag or use arrow keys to pan, or choose Fit to screen.'
        : 'Screenshot preview');
    }

    function fitHelpMessage() {
      const browseHint = screenshotLinks.length > 1 ? ' Use Prev/Next, arrow keys, or swipe to switch views.' : '';
      return `Fitted to screen. Click, double-tap, or pinch to zoom into full-resolution details.${browseHint}`;
    }

    function zoomedHelpMessage(pct = Math.round(scale * 100)) {
      return `Zoomed (${pct}%). Drag, two-finger scroll, or use arrow keys to pan; click or choose Fit to screen to reset.`;
    }

    function fitImage(animate = false) {
      pendingSeamlessSwap = null;
      scale = 1;
      panX = 0;
      panY = 0;
      isActualSizeMode = false;
      imageViewer.classList.remove('is-actual-size', 'is-dragging');
      applyTransform(animate);
    }

    function resolveTargetScale(targetScale) {
      const actualScale = getActualScale();
      if (targetScale === 'actual') return actualScale;
      if (targetScale === 'double-tap') return Math.min(2.5, actualScale);
      const numericScale = Number(targetScale);
      return Number.isFinite(numericScale)
        ? Math.max(1, Math.min(actualScale, numericScale))
        : actualScale;
    }

    function zoomToPoint(targetScale, clientX, clientY, animate = true) {
      let actualScale = getActualScale();
      const clampedScale = resolveTargetScale(targetScale);
      if (clampedScale <= ZOOM_EPS) {
        viewerHelp.textContent = fitHelpMessage();
        fitImage(animate);
        return;
      }
      const prevScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
      isActualSizeMode = targetScale === 'actual' || Math.abs(clampedScale - actualScale) <= 0.005;
      const provisionalPct = Math.round((isActualSizeMode ? actualScale : clampedScale) * 100);
      viewerHelp.textContent = zoomedHelpMessage(provisionalPct);

      const base = getBaseImageRect();
      const vpRect = viewerViewport.getBoundingClientRect();
      actualScale = getActualScale();
      const nextScale = isActualSizeMode
        ? actualScale
        : Math.max(1, Math.min(actualScale, clampedScale));
      if (nextScale <= ZOOM_EPS) {
        viewerHelp.textContent = fitHelpMessage();
        fitImage(animate);
        return;
      }
      if (Number.isFinite(clientX) && Number.isFinite(clientY) && base.w > 0 && vpRect.width > 0 && vpRect.height > 0) {
        const cx = vpRect.left + vpRect.width / 2;
        const cy = vpRect.top + vpRect.height / 2;
        const pointX = (clientX - cx - panX) / prevScale;
        const pointY = (clientY - cy - panY) / prevScale;
        scale = nextScale;
        panX = (clientX - cx) - pointX * scale;
        panY = (clientY - cy) - pointY * scale;
      } else {
        scale = nextScale;
      }
      viewerHelp.textContent = zoomedHelpMessage();
      applyTransform(animate);
    }

    function ensureFullResForZoom(targetScale, clientX, clientY) {
      if (currentFullSrc && viewerImage.src !== currentFullSrc) {
        cancelBackgroundUpgrade();
        pendingZoomRequest = { targetScale, clientX, clientY };
        viewerSize.disabled = true;
        viewerViewport.setAttribute('aria-busy', 'true');
        viewerHelp.textContent = 'Loading full-resolution screenshot…';
        setViewerImageSrc(currentFullSrc);
        if (viewerImage.complete && viewerImage.naturalWidth) showLoadedImage();
      } else {
        zoomToPoint(targetScale, clientX, clientY, true);
      }
    }

    function showLoadedImage() {
      if (!imageViewer.open || !viewerImage.naturalWidth) return;
      if (handledToken === loadToken) return;
      handledToken = loadToken;
      viewerImage.hidden = false;
      viewerImage.classList.remove('is-swapping');
      viewerSize.disabled = false;
      viewerViewport.setAttribute('aria-busy', 'false');
      if (pendingZoomRequest) {
        const req = pendingZoomRequest;
        pendingZoomRequest = null;
        pendingSeamlessSwap = null;
        zoomToPoint(req.targetScale, req.clientX, req.clientY, true);
        return;
      }
      if (pendingSeamlessSwap) {
        const swap = pendingSeamlessSwap;
        pendingSeamlessSwap = null;
        const newBase = getBaseImageRect();
        const nextActual = getActualScale();
        if (swap.wasActualSize) {
          scale = nextActual;
        } else if (swap.prevBaseW > 0 && newBase.w > 0 && scale > ZOOM_EPS) {
          const renderedW = swap.prevBaseW * scale;
          scale = Math.max(1, Math.min(nextActual, renderedW / newBase.w));
          isActualSizeMode = Math.abs(scale - nextActual) <= 0.005;
        }
        applyTransform(false);
        viewerHelp.textContent = scale > ZOOM_EPS ? zoomedHelpMessage() : fitHelpMessage();
        return;
      }
      if (isActualSizeMode) {
        scale = getActualScale();
      }
      applyTransform(false);
      viewerHelp.textContent = scale > ZOOM_EPS ? zoomedHelpMessage() : fitHelpMessage();
    }

    function loadScreenshotAt(index, swapAnim = false) {
      const total = screenshotLinks.length;
      currentIndex = ((index % total) + total) % total;
      const link = screenshotLinks[currentIndex];
      currentFullSrc = link.href;
      pendingZoomRequest = null;
      cancelBackgroundUpgrade();
      lastValidBase = { w: 0, h: 0, vw: 0, vh: 0 };
      setMoreOpen(false);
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
      viewerHelp.textContent = 'Loading screenshot…';
      viewerImage.alt = link.querySelector('img')?.alt || link.dataset.title || '';
      setViewerImageSrc(previewSrc);
      if (!viewerViewport.contains(viewerImage)) viewerViewport.replaceChildren(viewerImage);
      viewerTitle.textContent = link.dataset.title || 'Application screenshot';
      const figure = link.closest('figure');
      viewerCaption.textContent = figure
        ? [...figure.querySelectorAll('figcaption p')].map(p => p.textContent.trim()).join(' ')
        : '';
      for (const orig of viewerOriginalLinks) orig.href = currentFullSrc;
      if (viewerCount) viewerCount.textContent = `${currentIndex + 1} / ${total}`;
      viewerChipBtns.forEach((chip, idx) => {
        if (idx === currentIndex) chip.setAttribute('aria-current', 'true');
        else chip.removeAttribute('aria-current');
      });
      preloadAdjacent(currentIndex);
    }

    viewerImage.addEventListener('load', showLoadedImage);
    viewerImage.addEventListener('error', () => {
      if (!imageViewer.open) return;
      pendingZoomRequest = null;
      cancelBackgroundUpgrade();
      viewerImage.hidden = true;
      viewerSize.disabled = true;
      viewerViewport.setAttribute('aria-busy', 'false');
      viewerHelp.textContent = 'The preview could not load. Use Open original image to view the screenshot.';
    });

    viewerSize.addEventListener('click', () => {
      if (scale > ZOOM_EPS) {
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
      try {
        viewerViewport.setPointerCapture?.(event.pointerId);
      } catch (_) {}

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
        if (scale > ZOOM_EPS) {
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
        const actualMax = getActualScale();
        const nextScale = Math.max(1, Math.min(actualMax, pinchStartScale * (m.dist / pinchStartDist)));
        const vpRect = viewerViewport.getBoundingClientRect();
        const cx = vpRect.left + vpRect.width / 2;
        const cy = vpRect.top + vpRect.height / 2;
        const ptX = (pinchStartMidX - cx - pinchStartPanX) / pinchStartScale;
        const ptY = (pinchStartMidY - cy - pinchStartPanY) / pinchStartScale;
        scale = nextScale;
        isActualSizeMode = Math.abs(scale - actualMax) <= 0.005;
        panX = (m.midX - cx) - ptX * scale;
        panY = (m.midY - cy) - ptY * scale;
        applyTransform(false);
        if (scale > 1.05) {
          requestFullResUpgrade();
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
      try {
        if (viewerViewport.hasPointerCapture?.(event.pointerId)) {
          viewerViewport.releasePointerCapture(event.pointerId);
        }
      } catch (_) {}

      if (gestureMode === 'pinch') {
        if (pointers.size === 0) {
          gestureMode = 'none';
          if (scale <= ZOOM_EPS) fitImage(true);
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
          if (scale > ZOOM_EPS) {
            fitImage(true);
            viewerHelp.textContent = fitHelpMessage();
          } else {
            ensureFullResForZoom('actual', event.clientX, event.clientY);
          }
        } else {
          const now = performance.now();
          if (now - lastTapTime < 320 && Math.hypot(event.clientX - lastTapX, event.clientY - lastTapY) < 42) {
            lastTapTime = 0;
            if (scale > ZOOM_EPS) {
              fitImage(true);
              viewerHelp.textContent = fitHelpMessage();
            } else {
              ensureFullResForZoom('double-tap', event.clientX, event.clientY);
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

    // macOS trackpad pinch-to-zoom (wheel + ctrlKey/metaKey) & zoomed two-finger trackpad pan
    viewerViewport.addEventListener('wheel', event => {
      if (viewerImage.hidden || !imageViewer.open) return;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const actualMax = getActualScale();
        const dy = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
        const factor = Math.exp(-dy * 0.011);
        const nextScale = Math.max(1, Math.min(actualMax, scale * factor));
        zoomToPoint(nextScale, event.clientX, event.clientY, false);
        if (nextScale > 1.05) {
          requestFullResUpgrade();
        }
        return;
      }
      if (scale > ZOOM_EPS) {
        event.preventDefault();
        const dx = event.deltaMode === 1 ? event.deltaX * 16 : event.deltaX;
        const dy = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
        panX -= dx;
        panY -= dy;
        applyTransform(false);
      }
    }, { passive: false });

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
      let nw = 0;
      let nh = 0;
      if (viewerImage.complete && viewerImage.naturalWidth > 0 && viewerImage.naturalHeight > 0) {
        nw = viewerImage.naturalWidth;
        nh = viewerImage.naturalHeight;
      } else {
        const fullSize = getFullNaturalSize();
        if (sourceLink.dataset.preview && fullSize.nw > 1600) {
          nw = 1600;
          nh = Math.max(1, Math.round((1600 * fullSize.nh) / fullSize.nw));
        } else {
          nw = fullSize.nw;
          nh = fullSize.nh;
        }
      }
      const fitRatio = Math.min(1, targetRect.width / nw, targetRect.height / nh);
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

      if (thumbInView && imgRect.width > 10 && imgRect.height > 10 && scale <= ZOOM_EPS) {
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
      if (viewerMoreMenu && !viewerMoreMenu.hidden) {
        event.preventDefault();
        setMoreOpen(false);
        viewerMoreBtn?.focus({ preventScroll: true });
        return;
      }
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
      if (event.key === 'Escape' && viewerMoreMenu && !viewerMoreMenu.hidden) {
        event.preventDefault();
        event.stopPropagation();
        setMoreOpen(false);
        viewerMoreBtn?.focus({ preventScroll: true });
        return;
      }
      if (!event.altKey && !event.ctrlKey && !event.metaKey) {
        if (scale > ZOOM_EPS && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
          event.preventDefault();
          const step = event.shiftKey ? 180 : 72;
          if (event.key === 'ArrowLeft') panX += step;
          else if (event.key === 'ArrowRight') panX -= step;
          else if (event.key === 'ArrowUp') panY += step;
          else if (event.key === 'ArrowDown') panY -= step;
          applyTransform(true);
          return;
        }
        if (scale <= ZOOM_EPS && screenshotLinks.length > 1) {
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
        if (!viewerSize.disabled && !viewerImage.hidden) {
          if (document.activeElement === viewerViewport && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            if (scale > ZOOM_EPS) {
              pendingZoomRequest = null;
              fitImage(true);
              viewerHelp.textContent = fitHelpMessage();
            } else {
              ensureFullResForZoom('actual', null, null);
            }
            return;
          }
          if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            const nextTarget = scale <= ZOOM_EPS
              ? Math.min(getActualScale(), 2)
              : Math.min(getActualScale(), scale * 1.35);
            ensureFullResForZoom(nextTarget, null, null);
            return;
          }
          if ((event.key === '-' || event.key === '_') && scale > ZOOM_EPS) {
            event.preventDefault();
            const nextScale = scale / 1.35;
            if (nextScale <= ZOOM_EPS) {
              pendingZoomRequest = null;
              fitImage(true);
              viewerHelp.textContent = fitHelpMessage();
            } else {
              zoomToPoint(nextScale, null, null, true);
            }
            return;
          }
          if (event.key === '0' && scale > ZOOM_EPS) {
            event.preventDefault();
            pendingZoomRequest = null;
            fitImage(true);
            viewerHelp.textContent = fitHelpMessage();
            return;
          }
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

    function syncViewerOnResize() {
      if (!imageViewer.open || viewerImage.hidden || !viewerImage.naturalWidth) return;
      if (isActualSizeMode) {
        const nextActual = getActualScale();
        if (nextActual <= ZOOM_EPS) {
          fitImage(false);
          viewerHelp.textContent = fitHelpMessage();
          return;
        }
        scale = nextActual;
        applyTransform(false);
        viewerHelp.textContent = zoomedHelpMessage();
        return;
      }
      if (scale > ZOOM_EPS) {
        const prevRenderedW = lastBaseW > 0 ? lastBaseW * scale : 0;
        const newBase = getBaseImageRect();
        const nextActual = getActualScale();
        if (newBase.w > 0 && prevRenderedW > 0) {
          const nextScale = Math.max(1, Math.min(nextActual, prevRenderedW / newBase.w));
          if (nextScale <= ZOOM_EPS) {
            fitImage(false);
            viewerHelp.textContent = fitHelpMessage();
            return;
          }
          const ratio = (newBase.w * nextScale) / prevRenderedW;
          panX *= ratio;
          panY *= ratio;
          scale = nextScale;
          isActualSizeMode = Math.abs(scale - nextActual) <= 0.005;
        }
        applyTransform(false);
        viewerHelp.textContent = zoomedHelpMessage();
        return;
      }
      const base = getBaseImageRect();
      if (base.w > 0) lastBaseW = base.w;
    }

    window.addEventListener('resize', syncViewerOnResize, { passive: true });
    window.visualViewport?.addEventListener('resize', syncViewerOnResize, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(syncViewerOnResize).observe(viewerViewport);

    imageViewer.addEventListener('close', () => {
      clearTimeout(closingTimer);
      clearGhost();
      imageViewer.classList.remove('is-closing', 'is-flip-opening', 'is-flip-closing', 'is-flip-managed');
      pendingZoomRequest = null;
      cancelBackgroundUpgrade();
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

  // ==================== CROSS-BROWSER SMOOTH DETAILS FOLDING & COLLAPSE ====================
  const activeDetailAnims = new Map();

  function cancelDetailAnim(details) {
    const running = activeDetailAnims.get(details);
    if (running) {
      activeDetailAnims.delete(details);
      running.onfinish = null;
      running.oncancel = null;
      running.cancel();
    }
    details.style.height = '';
    details.style.overflow = '';
    delete details.dataset.animating;
  }

  function openDetailsSmooth(details) {
    if (isAmbientDisabled() || typeof details.animate !== 'function') {
      cancelDetailAnim(details);
      details.open = true;
      scheduleLocationUpdate();
      return;
    }
    const startH = details.offsetHeight;
    cancelDetailAnim(details);
    details.open = true;
    const endH = details.scrollHeight;
    if (Math.abs(endH - startH) < 4) {
      scheduleLocationUpdate();
      return;
    }
    details.style.overflow = 'hidden';
    details.dataset.animating = 'opening';
    const anim = details.animate(
      [{ height: `${startH}px` }, { height: `${endH}px` }],
      { duration: 280, easing: 'cubic-bezier(.22, .8, .3, 1)' }
    );
    activeDetailAnims.set(details, anim);
    const cleanup = () => {
      activeDetailAnims.delete(details);
      details.style.height = '';
      details.style.overflow = '';
      delete details.dataset.animating;
      scheduleLocationUpdate();
    };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
  }

  function closeDetailsSmooth(details, returnFocusToSummary = false) {
    const summary = details.querySelector('summary');
    const finishScrollAndFocus = () => {
      if (returnFocusToSummary && summary) {
        if (summary.getBoundingClientRect().top < 36) {
          summary.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
        }
        summary.focus({ preventScroll: true });
      }
      scheduleLocationUpdate();
    };

    if (isAmbientDisabled() || typeof details.animate !== 'function') {
      cancelDetailAnim(details);
      details.open = false;
      finishScrollAndFocus();
      return;
    }

    const startH = details.offsetHeight;
    cancelDetailAnim(details);
    const endH = summary ? summary.offsetHeight : 44;
    if (Math.abs(startH - endH) < 4) {
      details.open = false;
      finishScrollAndFocus();
      return;
    }

    details.style.overflow = 'hidden';
    details.dataset.animating = 'closing';
    const anim = details.animate(
      [{ height: `${startH}px` }, { height: `${endH}px` }],
      { duration: 240, easing: 'cubic-bezier(.22, .8, .3, 1)' }
    );
    activeDetailAnims.set(details, anim);
    anim.onfinish = () => {
      activeDetailAnims.delete(details);
      details.open = false;
      details.style.height = '';
      details.style.overflow = '';
      delete details.dataset.animating;
      finishScrollAndFocus();
    };
    anim.oncancel = () => {
      activeDetailAnims.delete(details);
      details.style.height = '';
      details.style.overflow = '';
      delete details.dataset.animating;
    };
  }

  for (const details of document.querySelectorAll('details.project-details')) {
    const summary = details.querySelector('summary');
    summary?.addEventListener('click', event => {
      if (isAmbientDisabled() || typeof details.animate !== 'function') return;
      event.preventDefault();
      if (!details.open || details.dataset.animating === 'closing') {
        openDetailsSmooth(details);
      } else {
        closeDetailsSmooth(details, false);
      }
    });
  }

  for (const button of document.querySelectorAll('.details-collapse')) {
    button.addEventListener('click', () => {
      const details = button.closest('details');
      if (!details) return;
      closeDetailsSmooth(details, true);
    });
  }

  // ==================== HAND-DRAWN SVG ARRIVAL MARK ON IN-PAGE JUMPS ====================
  function markArrival(hash) {
    if (isAmbientDisabled() || !hash || hash === '#top' || hash === '#main') return;
    const target = document.querySelector(hash);
    if (!target) return;
    const heading = target.matches('h2, h3') ? target : target.querySelector('h2, h3');
    if (!heading || heading.classList.contains('intro-heading')) return;
    for (const old of heading.querySelectorAll('.arrival-mark')) old.remove();

    const range = document.createRange();
    range.selectNodeContents(heading);
    const rawRects = [...range.getClientRects()].filter(rect => rect.width > 4);
    const rects = rawRects.length > 0 ? rawRects.slice(0, 3) : [range.getBoundingClientRect()];
    const headingRect = heading.getBoundingClientRect();

    const created = [];
    rects.forEach((rect, idx) => {
      if (!rect || rect.width <= 0) return;
      const leftOffset = Math.max(0, rect.left - headingRect.left);
      const left = leftOffset - 4;
      const w = Math.max(24, Math.min(rect.width + 8, heading.clientWidth - leftOffset + 6));
      const h = Math.max(10, Math.round(rect.height * 0.42));
      const top = Math.round((rect.bottom - headingRect.top) - h * 0.88);

      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'arrival-mark');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
      svg.style.left = `${left.toFixed(1)}px`;
      svg.style.top = `${top}px`;
      svg.style.width = `${w.toFixed(1)}px`;
      svg.style.height = `${h}px`;

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const midY = (h * 0.44).toFixed(1);
      const startY = (h * 0.62).toFixed(1);
      const endY = (h * 0.54).toFixed(1);
      const strokeLen = Math.ceil(w + 14);
      path.setAttribute('d', `M 4 ${startY} Q ${(w * 0.48).toFixed(1)} ${midY} ${Math.max(8, w - 4).toFixed(1)} ${endY}`);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#f4cf64');
      path.setAttribute('stroke-width', `${Math.max(7, h * 0.72).toFixed(1)}`);
      path.setAttribute('stroke-linecap', 'round');
      path.style.setProperty('--mark-len', `${strokeLen}`);
      path.style.setProperty('--mark-delay', `${idx * 105}ms`);
      svg.append(path);
      heading.append(svg);
      created.push(svg);
    });

    if (created.length > 0) {
      setTimeout(() => {
        for (const el of created) el.remove();
      }, 2350);
    }
  }

  // Anchor travel belongs to the jump, not to the reader's next scroll gesture.
  function trackPageJump(hash, highlight, restoreY) {
    pendingJump?.cancel();
    resetReadingBar();
    let idleTimer;
    const cancel = () => {
      clearTimeout(idleTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('scrollend', finish);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchmove', cancel);
      window.removeEventListener('keydown', onKey);
      pendingJump = null;
      resetReadingBar();
    };
    const finish = () => {
      // A final compositor scroll delta can arrive after Back stops a smooth jump.
      if (restoreY !== undefined && window.scrollY !== restoreY) {
        window.scrollTo({ top: restoreY, behavior: 'instant' });
      }
      cancel();
      if (highlight) markArrival(hash);
    };
    const onKey = event => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) cancel();
    };
    const onScroll = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(finish, 180);
      window.addEventListener('scrollend', finish, { once: true });
    };
    pendingJump = { hash, cancel, originHash: location.hash, originY: window.scrollY };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchmove', cancel, { passive: true });
    window.addEventListener('keydown', onKey);
    // A link to the current position can complete without any scroll event.
    idleTimer = setTimeout(finish, 180);
    if (restoreY !== undefined) window.scrollTo({ top: restoreY, behavior: 'instant' });
  }

  for (const link of document.querySelectorAll('a[href^="#"]')) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      trackPageJump(link.hash, true);
    });
  }

  // ==================== PROJECT ART & PUBLIC METRIC BAR FIRST-VIEW SETTLE ====================
  const metricBars = [...document.querySelectorAll('[data-metric-bar]')];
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

    const metricObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.dataset.metricReady = 'done';
        metricObserver.unobserve(entry.target);
      }
    }, { threshold: 0.2 });
    for (const bar of metricBars) {
      bar.dataset.metricReady = isAmbientDisabled() ? 'done' : 'pending';
      if (!isAmbientDisabled()) metricObserver.observe(bar);
    }
    motionListeners.add(paused => {
      if (paused) {
        for (const bar of metricBars) bar.dataset.metricReady = 'done';
      }
    });
  }

  // ==================== SECTION HEADINGS, MANUSCRIPT STAMPS & BACKGROUND SLIPS FIRST-VIEW ====================
  // Each target plays its entrance once when it first scrolls into view. Without JavaScript, with reduced
  // motion or with motion paused, every target stays in its final static state.
  const firstViewGroups = [
    { selector: '.section-heading h2, .contact-section h2', stagger: 0 },
    { selector: '.manuscript-item', stagger: 70, group: '.manuscript-list' },
    { selector: '.background-group .education-entry', stagger: 70, group: '.background-group' },
  ];
  const firstViewTargets = [];
  const firstViewStagger = new Map();
  for (const { selector, stagger, group } of firstViewGroups) {
    for (const el of document.querySelectorAll(selector)) {
      firstViewStagger.set(el, { stagger, group: group ? el.closest(group) : el });
      firstViewTargets.push(el);
    }
  }
  if ('IntersectionObserver' in window && firstViewTargets.length && !isAmbientDisabled()) {
    const firstViewObserver = new IntersectionObserver(entries => {
      // Stagger only the items that arrive together, so an item reached on its own
      // never waits behind siblings that were shown earlier.
      const batchCount = new Map();
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const { stagger, group } = firstViewStagger.get(entry.target);
        const n = batchCount.get(group) || 0;
        batchCount.set(group, n + 1);
        entry.target.style.setProperty('--fv-delay', `${n * stagger}ms`);
        entry.target.dataset.firstView = 'done';
        firstViewObserver.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -4% 0px', threshold: 0.1 });
    for (const el of firstViewTargets) {
      el.dataset.firstView = 'pending';
      firstViewObserver.observe(el);
    }
    motionListeners.add(() => {
      if (!isAmbientDisabled()) return;
      for (const el of firstViewTargets) {
        el.dataset.firstView = 'done';
        firstViewObserver.unobserve(el);
      }
    });
  }

  // ==================== FOOTER CARTMAN WAVE ====================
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
    document.querySelector('.site-footer a')?.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && finePointer.matches) triggerCartmanWave();
    });
  }

  // ==================== COPY EMAIL BUTTON ====================
  const copyStatus = document.querySelector('.copy-status');
  const emailAddressLink = document.querySelector('.email-link');

  function selectEmailAddress(targetEl) {
    if (!targetEl || typeof window.getSelection !== 'function' || typeof document.createRange !== 'function') {
      return false;
    }
    try {
      const selection = window.getSelection();
      if (!selection) return false;
      const range = document.createRange();
      range.selectNodeContents(targetEl);
      selection.removeAllRanges();
      selection.addRange(range);
      return selection.toString().trim().length > 0;
    } catch (_) {
      return false;
    }
  }

  let statusRepeatParity = false;
  function announceCopyStatus(message, isError) {
    if (!copyStatus) return;
    statusRepeatParity = !statusRepeatParity;
    copyStatus.classList.toggle('is-error', isError);
    if (isError) {
      copyStatus.classList.remove('is-alerting');
      void copyStatus.offsetWidth;
      copyStatus.classList.add('is-alerting');
    } else {
      copyStatus.classList.remove('is-alerting');
    }
    copyStatus.textContent = statusRepeatParity ? message : `${message}\u00A0`;
  }

  for (const button of document.querySelectorAll('[data-copy-email]')) {
    let slipTimer = 0;
    let clickSeq = 0;

    function clearSuccessSlip() {
      clearTimeout(slipTimer);
      slipTimer = 0;
      button.querySelector('.copy-slip')?.remove();
    }

    function handleCopySuccess(address) {
      clearSuccessSlip();
      button.dataset.copyState = 'copied';
      announceCopyStatus(`Email address copied: ${address}`, false);
      const slip = document.createElement('span');
      slip.className = 'copy-slip';
      slip.setAttribute('aria-hidden', 'true');
      slip.textContent = 'Copied';
      button.append(slip);
      slipTimer = setTimeout(() => {
        slip.remove();
        if (button.dataset.copyState === 'copied') delete button.dataset.copyState;
      }, 1900);
    }

    function handleCopyFailure(address) {
      clearSuccessSlip();
      button.dataset.copyState = 'failed';
      const rowEmail = button.closest('.contact-email-row')?.querySelector('.email-link') || emailAddressLink;
      const selected = selectEmailAddress(rowEmail);
      const guidance = selected
        ? 'Couldn\u2019t copy automatically. The email address above is selected\u2014press Ctrl+C (\u2318C on Mac) or long-press to copy it manually.'
        : `Couldn\u2019t copy automatically. Please select and copy ${address} manually.`;
      announceCopyStatus(guidance, true);
    }

    button.addEventListener('click', () => {
      const address = button.dataset.copyEmail;
      if (!address) return;
      const seq = ++clickSeq;
      const clipboard = navigator.clipboard;
      if (!clipboard || typeof clipboard.writeText !== 'function') {
        handleCopyFailure(address);
        return;
      }
      let writePromise;
      try {
        writePromise = Promise.resolve(clipboard.writeText(address));
      } catch (_) {
        handleCopyFailure(address);
        return;
      }
      writePromise.then(
        () => {
          if (seq === clickSeq) handleCopySuccess(address);
        },
        () => {
          if (seq === clickSeq) handleCopyFailure(address);
        }
      );
    });
  }

  // ==================== DIRECT LINKS & SIDEBAR EMAIL ====================
  // Opening the page at #section: the head script turned smooth scrolling off for the first jump.
  // Late layout (fonts, images, scenes) can still move the target, so re-align it once after load,
  // unless the reader has already scrolled somewhere else.
  if (document.documentElement.classList.contains('initial-jump')) {
    let readerScrolled = false;
    const markScrolled = () => { readerScrolled = true; };
    for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) {
      window.addEventListener(type, markScrolled, { once: true, passive: true });
    }
    const realign = () => {
      let target = null;
      try { target = document.querySelector(decodeURIComponent(location.hash)); } catch (_) {}
      if (target && !readerScrolled) target.scrollIntoView({ behavior: 'auto', block: 'start' });
    };
    const settle = () => {
      realign();
      requestAnimationFrame(() => {
        realign();
        if (!readerScrolled) resetReadingBar();
        refreshScrollThresholds();
        updateLocation();
        document.documentElement.classList.remove('initial-jump');
      });
    };
    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    const loaded = document.readyState === 'complete'
      ? Promise.resolve()
      : new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
    Promise.all([fontsReady, loaded]).then(settle, settle);
  }

  // "Email" in the sidebar brings the reader to the visible address with its mail and copy options,
  // which also works on computers that have no mail app set up.
  for (const jump of document.querySelectorAll('[data-email-jump]')) {
    jump.addEventListener('click', () => {
      if (!emailAddressLink) return;
      // After the fragment jump, so keyboard users continue from the address.
      setTimeout(() => emailAddressLink.focus({ preventScroll: true }), 0);
      // Highlight the address once the scroll has arrived, so the reader actually sees the cue.
      let cued = false;
      const cue = () => {
        if (cued) return;
        cued = true;
        window.removeEventListener('scrollend', cue);
        emailAddressLink.classList.remove('is-arriving');
        void emailAddressLink.offsetWidth;
        emailAddressLink.classList.add('is-arriving');
        setTimeout(() => emailAddressLink.classList.remove('is-arriving'), 1700);
      };
      if ('onscrollend' in window) window.addEventListener('scrollend', cue, { once: true });
      setTimeout(cue, 'onscrollend' in window ? 1600 : 700);
    });
  }

  // ==================== PRINT AUTO-EXPAND ====================
  let closedBeforePrint = [];
  window.addEventListener('beforeprint', () => {
    for (const details of document.querySelectorAll('details.project-details')) {
      cancelDetailAnim(details);
    }
    closedBeforePrint = [...document.querySelectorAll('details.project-details:not([open])')];
    for (const details of closedBeforePrint) details.open = true;
  });
  window.addEventListener('afterprint', () => {
    for (const details of closedBeforePrint) details.open = false;
    closedBeforePrint = [];
  });
})();
