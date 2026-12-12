// Interactive cut-paper research dioramas: Wind Farm, OrderDP, LeafLab, and WayFinder.
(() => {
  'use strict';

  const motion = window.__paperMotion || {
    isPaused: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden,
    isAmbientDisabled: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    isReduced: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    subscribe: () => () => {},
  };
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  // ==================== 1. WIND FARM VISUALIZATION ====================
  function initWindScene() {
    const figure = document.querySelector('[data-scene="wind"]');
    if (!figure) return;

    const stage = figure.querySelector('.diorama-stage');
    const rotors = [...figure.querySelectorAll('.wind-rotor')].map(el => ({
      el,
      cx: parseFloat(el.dataset.cx || '0'),
      cy: parseFloat(el.dataset.cy || '0'),
      baseDegPerSec: parseFloat(el.dataset.speed || '0.6') * 62,
      angle: parseFloat(el.dataset.phase || '0'),
      speedMult: 1,
      inertia: 0.045 + Math.random() * 0.025,
    }));
    const clouds = [...figure.querySelectorAll('.wind-cloud')].map((el, i) => ({
      el,
      x: 0,
      speed: [9, 6.2, 4.5][i] || 6,
      minX: [-280, -1080, -1140][i] || -300,
      maxX: [1180, 320, 140][i] || 1180,
    }));
    const pines = [...figure.querySelectorAll('.wind-pine')].map(el => ({
      el,
      phase: parseFloat(el.dataset.phase || '0'),
    }));
    const grasses = [...figure.querySelectorAll('.wind-grass')];
    const parallaxLayers = [...figure.querySelectorAll('[data-depth]')].map(el => ({
      el,
      depth: parseFloat(el.dataset.depth || '0'),
    }));
    const skyShade = figure.querySelector('.wind-sky-shade');
    const windStreaks = figure.querySelector('.wind-streaks');
    const gustBtn = figure.querySelector('[data-wind-gust]');
    const statusEl = figure.querySelector('.scene-status');

    let inView = false;
    let rafId = 0;
    let lastTime = 0;
    let elapsed = 0;
    let hoverBoost = 0;
    let gustBoost = 0;
    let pointerX = 0;
    let pointerY = 0;
    let smoothPx = 0;
    let smoothPy = 0;

    function renderStaticPose() {
      for (const r of rotors) {
        r.el.setAttribute('transform', `rotate(${r.angle.toFixed(1)} ${r.cx} ${r.cy})`);
      }
      for (const l of parallaxLayers) l.el.style.transform = '';
      for (const p of pines) p.el.style.transform = '';
      for (const g of grasses) g.style.transform = '';
      windStreaks?.classList.remove('is-blowing');
    }

    function step(now) {
      rafId = 0;
      if (!inView || motion.isPaused()) return;
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
      lastTime = now;
      elapsed += dt;

      // Decay transient gust smoothly
      if (gustBoost > 0.005) {
        gustBoost *= Math.exp(-dt * 1.15);
      } else {
        gustBoost = 0;
      }

      const targetWind = 1 + hoverBoost + gustBoost;
      windStreaks?.classList.toggle('is-blowing', targetWind > 1.35);

      // Update each turbine rotor around its own hub with individual inertia
      for (const r of rotors) {
        r.speedMult += (targetWind - r.speedMult) * Math.min(1, r.inertia * (dt * 60));
        r.angle = (r.angle + r.baseDegPerSec * r.speedMult * dt) % 360;
        r.el.setAttribute('transform', `rotate(${r.angle.toFixed(2)} ${r.cx} ${r.cy})`);
      }

      // Gently drift clouds and shift subtle ambient cloud light
      let cloudCycle = 0;
      for (const c of clouds) {
        c.x += c.speed * (0.75 + targetWind * 0.32) * dt;
        if (c.x > c.maxX) c.x = c.minX;
        c.el.setAttribute('transform', `translate(${c.x.toFixed(1)} 0)`);
      }
      cloudCycle = (Math.sin(elapsed * 0.24) + 1) * 0.5;
      if (skyShade) {
        skyShade.setAttribute('opacity', (cloudCycle * 0.055).toFixed(3));
      }

      // Subtle wind sway on pines and foreground grass anchored at roots
      const swayAmp = 0.7 + (targetWind - 1) * 1.45;
      for (const p of pines) {
        const deg = Math.sin(elapsed * 1.55 + p.phase) * swayAmp + (targetWind - 1) * 0.85;
        p.el.style.transform = `rotate(${deg.toFixed(2)}deg)`;
      }
      grasses.forEach((g, idx) => {
        const deg = Math.sin(elapsed * 2.2 + idx * 1.4) * (swayAmp * 1.35) + (targetWind - 1) * 1.4;
        g.style.transform = `rotate(${deg.toFixed(2)}deg)`;
      });

      // Smooth multi-depth diorama parallax on desktop pointer
      smoothPx += (pointerX - smoothPx) * Math.min(1, dt * 6);
      smoothPy += (pointerY - smoothPy) * Math.min(1, dt * 6);
      if (Math.abs(smoothPx) > 0.002 || Math.abs(smoothPy) > 0.002) {
        for (const l of parallaxLayers) {
          const tx = smoothPx * l.depth * 8;
          const ty = smoothPy * l.depth * 5;
          l.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
        }
      } else {
        for (const l of parallaxLayers) {
          if (l.el.style.transform) l.el.style.transform = '';
        }
      }

      rafId = requestAnimationFrame(step);
    }

    function ensureRunning() {
      if (inView && !motion.isPaused() && !rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(step);
      }
    }

    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
      windStreaks?.classList.remove('is-blowing');
    }

    function triggerGust() {
      if (motion.isReduced()) {
        if (statusEl) statusEl.textContent = 'Wind gust preview is disabled while reduced motion is active.';
        return;
      }
      gustBoost = Math.min(2.6, gustBoost + 1.85);
      if (statusEl) statusEl.textContent = 'Brief gust accelerating the three concept wind turbines.';
      ensureRunning();
    }

    stage?.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && finePointer.matches) {
        hoverBoost = 0.85;
        ensureRunning();
      }
    });
    stage?.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || !finePointer.matches) return;
      const rect = stage.getBoundingClientRect();
      pointerX = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      pointerY = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    }, { passive: true });
    stage?.addEventListener('pointerleave', () => {
      hoverBoost = 0;
      pointerX = 0;
      pointerY = 0;
    });
    stage?.addEventListener('click', triggerGust);
    gustBtn?.addEventListener('click', triggerGust);

    renderStaticPose();

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(entries => {
        for (const entry of entries) {
          inView = entry.isIntersecting;
          if (inView) ensureRunning();
          else stopLoop();
        }
      }, { threshold: 0.08 });
      obs.observe(figure);
    } else {
      inView = true;
      ensureRunning();
    }

    motion.subscribe(paused => {
      if (paused) stopLoop();
      else ensureRunning();
    });
  }

  // ==================== 2. ORDERDP DYNAMIC DATA PRUNING ====================
  function initOrderDPScene() {
    const figure = document.querySelector('[data-scene="orderdp"]');
    if (!figure) return;

    const stage = figure.querySelector('.diorama-stage');
    const btnSelect = figure.querySelector('[data-orderdp-action="select"]');
    const btnAll = figure.querySelector('[data-orderdp-action="all"]');
    const statusEl = figure.querySelector('.scene-status');

    let autoPlayed = false;
    let autoTimer = 0;

    function setState(nextState, announce = true) {
      figure.dataset.state = nextState;
      const isSelected = nextState === 'selected';
      btnSelect?.setAttribute('aria-pressed', String(isSelected));
      btnAll?.setAttribute('aria-pressed', String(!isSelected));
      if (announce && statusEl) {
        statusEl.textContent = isSelected
          ? 'Selected by loss: highlighting one cloud-occluded hard plane example and one mislabeled ship example.'
          : 'Showing all six concept training samples.';
      }
    }

    btnSelect?.addEventListener('click', () => {
      clearTimeout(autoTimer);
      autoPlayed = true;
      setState('selected', true);
    });
    btnAll?.addEventListener('click', () => {
      clearTimeout(autoTimer);
      autoPlayed = true;
      setState('all', true);
    });
    stage?.addEventListener('click', () => {
      clearTimeout(autoTimer);
      autoPlayed = true;
      setState(figure.dataset.state === 'selected' ? 'all' : 'selected', true);
    });

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!autoPlayed && !motion.isAmbientDisabled()) {
              autoPlayed = true;
              autoTimer = setTimeout(() => {
                if (!motion.isPaused()) setState('selected', false);
              }, 700);
            }
          } else {
            clearTimeout(autoTimer);
          }
        }
      }, { threshold: 0.35 });
      obs.observe(figure);
    }
  }

  // ==================== 3. LEAFLAB REGIONAL DISTILLATION ====================
  function initLeafLabScene() {
    const figure = document.querySelector('[data-scene="leaflab"]');
    if (!figure) return;

    const cropFrames = [...figure.querySelectorAll('.leaf-crop-frame')];
    const cropBtns = [...figure.querySelectorAll('[data-leaf-crop]')];
    const replayBtn = figure.querySelector('[data-leaf-replay]');
    const statusEl = figure.querySelector('.scene-status');

    const cropNames = ['Tip venation', 'Midrib and veins', 'Serrated margin'];
    let demoTimers = [];
    let autoPlayed = false;
    let pinnedFocus = null;

    function clearDemoTimers() {
      for (const t of demoTimers) clearTimeout(t);
      demoTimers = [];
    }

    function setFocus(focusVal, announce = false) {
      figure.dataset.focus = focusVal;
      for (const btn of cropBtns) {
        btn.setAttribute('aria-pressed', String(btn.dataset.leafCrop === focusVal));
      }
      if (announce && statusEl) {
        if (focusVal === 'none') {
          statusEl.textContent = 'Showing full cut-paper leaf.';
        } else {
          const idx = Number(focusVal);
          statusEl.textContent = `Inspecting local crop: ${cropNames[idx] || 'region'} with conceptual transfer arrow to single-image view.`;
        }
      }
    }

    function playDemoSequence(announce = false) {
      clearDemoTimers();
      pinnedFocus = null;
      if (motion.isReduced()) {
        setFocus('1', announce);
        return;
      }
      setFocus('none', false);
      const steps = [
        { delay: 260, val: '0' },
        { delay: 1350, val: '1' },
        { delay: 2450, val: '2' },
        { delay: 3550, val: 'none' },
      ];
      for (const s of steps) {
        demoTimers.push(setTimeout(() => {
          if (!motion.isPaused() && pinnedFocus === null) {
            setFocus(s.val, false);
          }
        }, s.delay));
      }
      if (announce && statusEl) {
        statusEl.textContent = 'Replaying local crop sequence: full leaf, tip, midrib, margin, and back to full leaf.';
      }
    }

    cropBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        clearDemoTimers();
        autoPlayed = true;
        const val = btn.dataset.leafCrop;
        if (pinnedFocus === val) {
          pinnedFocus = null;
          setFocus('none', true);
        } else {
          pinnedFocus = val;
          setFocus(val, true);
        }
      });
    });

    cropFrames.forEach(frame => {
      const idx = frame.dataset.crop;
      frame.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' && finePointer.matches && pinnedFocus === null) {
          clearDemoTimers();
          autoPlayed = true;
          setFocus(idx, false);
        }
      });
      frame.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse' && finePointer.matches && pinnedFocus === null) {
          setFocus('none', false);
        }
      });
      frame.addEventListener('click', () => {
        clearDemoTimers();
        autoPlayed = true;
        if (pinnedFocus === idx) {
          pinnedFocus = null;
          setFocus('none', true);
        } else {
          pinnedFocus = idx;
          setFocus(idx, true);
        }
      });
      frame.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          clearDemoTimers();
          autoPlayed = true;
          if (pinnedFocus === idx) {
            pinnedFocus = null;
            setFocus('none', true);
          } else {
            pinnedFocus = idx;
            setFocus(idx, true);
          }
        }
      });
    });

    replayBtn?.addEventListener('click', () => {
      autoPlayed = true;
      playDemoSequence(true);
    });

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!autoPlayed && !motion.isAmbientDisabled()) {
              autoPlayed = true;
              demoTimers.push(setTimeout(() => playDemoSequence(false), 450));
            }
          } else {
            clearDemoTimers();
          }
        }
      }, { threshold: 0.35 });
      obs.observe(figure);
    }

    motion.subscribe(paused => {
      if (paused) clearDemoTimers();
    });
  }

  // ==================== 4. WAYFINDER INDOOR NAVIGATION ====================
  function initWayFinderScene() {
    const figure = document.querySelector('[data-scene="wayfinder"]');
    if (!figure) return;

    const routePath = figure.querySelector('.wf-route-path');
    const routeShadow = figure.querySelector('.wf-route-shadow');
    const locator = figure.querySelector('.wf-locator');
    const startPin = figure.querySelector('.wf-start-pin');
    const destButtons = [...figure.querySelectorAll('[data-wf-dest]')];
    const destTargets = [...figure.querySelectorAll('[data-wf-target]')];
    const replayBtn = figure.querySelector('[data-wf-replay]');
    const statusEl = figure.querySelector('.scene-status');

    // Strictly doorway-guided paths through the central corridor (y=350) — zero wall crossings
    const ROUTES = {
      study: {
        label: 'Study',
        d: 'M 186 544 L 262 544 L 262 350 L 860 350 L 860 226 L 932 166',
        end: [932, 166],
      },
      lounge: {
        label: 'Lounge',
        d: 'M 186 544 L 262 544 L 262 350 L 262 186',
        end: [262, 186],
      },
      reading: {
        label: 'Reading room',
        d: 'M 186 544 L 262 544 L 262 350 L 860 350 L 860 516',
        end: [860, 516],
      },
    };

    let currentDest = 'study';
    let animRaf = 0;
    let autoPlayed = false;
    let inView = false;

    function syncDestinationUI(destKey, arrived) {
      figure.dataset.dest = destKey;
      for (const btn of destButtons) {
        btn.setAttribute('aria-pressed', String(btn.dataset.wfDest === destKey));
      }
      for (const target of destTargets) {
        const active = target.dataset.wfTarget === destKey;
        target.classList.toggle('is-active', active);
        target.classList.toggle('is-arrived', active && arrived);
      }
    }

    function cancelRouteAnim() {
      if (animRaf) {
        cancelAnimationFrame(animRaf);
        animRaf = 0;
      }
    }

    function setInstantRoute(destKey) {
      const route = ROUTES[destKey] || ROUTES.study;
      currentDest = destKey;
      routePath.setAttribute('d', route.d);
      routeShadow.setAttribute('d', route.d);
      routePath.style.strokeDasharray = '';
      routePath.style.strokeDashoffset = '';
      routeShadow.style.strokeDasharray = '';
      routeShadow.style.strokeDashoffset = '';
      locator.setAttribute('transform', `translate(${route.end[0]}, ${route.end[1]})`);
      syncDestinationUI(destKey, false);
    }

    function playRoute(destKey, announce = false) {
      cancelRouteAnim();
      const route = ROUTES[destKey] || ROUTES.study;
      currentDest = destKey;
      routePath.setAttribute('d', route.d);
      routeShadow.setAttribute('d', route.d);

      if (motion.isReduced() || motion.isPaused()) {
        setInstantRoute(destKey);
        if (announce && statusEl) statusEl.textContent = `Showing indoor route from Lobby to ${route.label}.`;
        return;
      }

      const totalLen = routePath.getTotalLength();
      routePath.style.strokeDasharray = `${totalLen}`;
      routePath.style.strokeDashoffset = `${totalLen}`;
      routeShadow.style.strokeDasharray = `${totalLen}`;
      routeShadow.style.strokeDashoffset = `${totalLen}`;
      syncDestinationUI(destKey, false);

      // Gentle start pin drop
      startPin.classList.remove('is-dropping');
      void startPin.offsetWidth;
      startPin.classList.add('is-dropping');

      const startPoint = routePath.getPointAtLength(0);
      locator.setAttribute('transform', `translate(${startPoint.x.toFixed(1)}, ${startPoint.y.toFixed(1)})`);

      const duration = Math.max(1150, Math.min(1850, totalLen * 1.45));
      const startTime = performance.now() + 180;

      function tick(now) {
        animRaf = 0;
        if (motion.isPaused()) {
          setInstantRoute(destKey);
          return;
        }
        const rawT = Math.max(0, Math.min(1, (now - startTime) / duration));
        // Smooth path easing (cubic ease-in-out)
        const eased = rawT < 0.5
          ? 4 * rawT * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

        const drawn = totalLen * eased;
        routePath.style.strokeDashoffset = `${(totalLen - drawn).toFixed(1)}`;
        routeShadow.style.strokeDashoffset = `${(totalLen - drawn).toFixed(1)}`;

        const pt = routePath.getPointAtLength(drawn);
        locator.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);

        if (rawT < 1) {
          animRaf = requestAnimationFrame(tick);
        } else {
          routePath.style.strokeDashoffset = '0';
          routeShadow.style.strokeDashoffset = '0';
          syncDestinationUI(destKey, true);
        }
      }

      if (announce && statusEl) {
        statusEl.textContent = `Drawing indoor route from Lobby to ${route.label}.`;
      }
      animRaf = requestAnimationFrame(tick);
    }

    destButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        autoPlayed = true;
        playRoute(btn.dataset.wfDest, true);
      });
    });

    destTargets.forEach(target => {
      const key = target.dataset.wfTarget;
      target.addEventListener('click', () => {
        autoPlayed = true;
        playRoute(key, true);
      });
      target.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          autoPlayed = true;
          playRoute(key, true);
        }
      });
    });

    replayBtn?.addEventListener('click', () => {
      autoPlayed = true;
      playRoute(currentDest, true);
    });

    // Initialize clean resting state for no-animation fallback before first intersection
    setInstantRoute('study');

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(entries => {
        for (const entry of entries) {
          inView = entry.isIntersecting;
          if (inView) {
            if (!autoPlayed && !motion.isAmbientDisabled()) {
              autoPlayed = true;
              playRoute(currentDest, false);
            }
          } else {
            cancelRouteAnim();
            setInstantRoute(currentDest);
          }
        }
      }, { threshold: 0.35 });
      obs.observe(figure);
    }

    motion.subscribe(paused => {
      if (paused) {
        cancelRouteAnim();
        setInstantRoute(currentDest);
      }
    });
  }

  initWindScene();
  initOrderDPScene();
  initLeafLabScene();
  initWayFinderScene();
})();
