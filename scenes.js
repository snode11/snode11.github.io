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
  // "Pause motion" stops what moves on its own. Something the reader asks for with a button
  // (a gust, a replay, a new route) still plays, unless the system asks for reduced motion.
  const canAnimate = userAsked => (userAsked
    ? !motion.isReduced() && !document.hidden
    : !motion.isPaused());

  // ==================== READABLE STEP LINE ====================
  // The labels drawn inside an illustration end up 5-8px tall at the size the page shows it.
  // This line under the picture says in plain text what the current step shows. Every line is
  // stacked in one grid cell, so the caption keeps the height of the longest and never jumps.
  function makeStepLine(figure, lines) {
    const caption = figure.querySelector('.diorama-caption');
    if (!caption) return () => {};
    const line = document.createElement('p');
    line.className = 'scene-step';
    const spans = new Map();
    for (const [key, text] of Object.entries(lines)) {
      const span = document.createElement('span');
      span.textContent = text;
      spans.set(key, span);
      line.append(span);
    }
    caption.prepend(line);
    return key => {
      for (const [k, span] of spans) span.classList.toggle('is-current', k === key);
    };
  }

  // ==================== SHARED FLAT PAPER SHADOWS ====================
  // Blurred SVG drop-shadow filters are re-rasterized whenever anything inside or over them
  // moves. With JavaScript available, each filtered element gets a flat offset shadow copy
  // instead; the no-JS static illustration keeps the original filters.
  const SHADOW_COLOR = '#0a281d';
  const FLAT_SHADOWS = {
    'paper-shadow': { dx: 2, dy: 4, opacity: 0.2 },
    'paper-shadow-soft': { dx: 1.5, dy: 2.5, opacity: 0.15 },
    'paper-shadow-lifted': { dx: 4, dy: 10, opacity: 0.22 },
  };

  function paintAsShadow(node) {
    if (node.tagName?.toLowerCase() === 'text') return false;
    for (const txt of [...node.querySelectorAll('text')]) txt.remove();
    for (const el of [node, ...node.querySelectorAll('*')]) {
      const fill = el.getAttribute('fill');
      if (fill && fill !== 'none') el.setAttribute('fill', SHADOW_COLOR);
      const stroke = el.getAttribute('stroke');
      if (stroke && stroke !== 'none') el.setAttribute('stroke', SHADOW_COLOR);
      for (const attr of ['filter', 'opacity', 'fill-opacity', 'stroke-opacity', 'id']) el.removeAttribute(attr);
    }
    return true;
  }

  function resolveShadowClone(svg, source) {
    if (source.tagName?.toLowerCase() === 'text') return null;
    const copy = source.cloneNode(true);
    const uses = copy.tagName.toLowerCase() === 'use' ? [copy] : [...copy.querySelectorAll('use')];
    for (const useEl of uses) {
      const href = useEl.getAttribute('href') || useEl.getAttribute('xlink:href');
      const target = href && href.startsWith('#') ? svg.querySelector(href) : null;
      if (!target) continue;
      const expanded = target.cloneNode(true);
      expanded.removeAttribute('id');
      const x = parseFloat(useEl.getAttribute('x') || '0');
      const y = parseFloat(useEl.getAttribute('y') || '0');
      const ownTransform = useEl.getAttribute('transform') || '';
      const shift = (x || y) ? `translate(${x} ${y})` : '';
      const combined = [shift, ownTransform, expanded.getAttribute('transform') || ''].filter(Boolean).join(' ');
      if (combined) expanded.setAttribute('transform', combined);
      if (useEl === copy) {
        return paintAsShadow(expanded) ? expanded : null;
      }
      useEl.replaceWith(expanded);
    }
    return paintAsShadow(copy) ? copy : null;
  }

  /**
   * Replaces filter-based shadows inside `svg` with flat shadow copies.
   * `movers` are elements animated by script; the returned Map lists, for each mover,
   * the shadow copies that must receive the same transform.
   */
  function bakeFlatShadows(svg, movers = []) {
    const twins = new Map(movers.map(el => [el, []]));
    movers.forEach((el, i) => el.setAttribute('data-shadow-key', String(i)));
    for (const el of [...svg.querySelectorAll('[filter]')]) {
      const match = /#([\w-]+)/.exec(el.getAttribute('filter') || '');
      const spec = match && FLAT_SHADOWS[match[1]];
      if (!spec) continue;
      const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      wrap.setAttribute('class', 'paper-flat-shadow');
      wrap.setAttribute('transform', `translate(${spec.dx} ${spec.dy})`);
      wrap.setAttribute('opacity', String(spec.opacity));
      wrap.setAttribute('fill', SHADOW_COLOR);
      wrap.setAttribute('aria-hidden', 'true');
      // Static groups (including parallax layers) hold their shadow as the first child so it
      // inherits the group's own transform; leaf shapes and script-animated elements get a
      // sibling shadow whose offset stays fixed while the element rotates.
      const insideGroup = el.tagName.toLowerCase() === 'g' && !el.hasAttribute('data-shadow-key');
      const sources = insideGroup ? [...el.children] : [el];
      for (const source of sources) {
        const shadowNode = resolveShadowClone(svg, source);
        if (shadowNode) wrap.appendChild(shadowNode);
      }
      el.removeAttribute('filter');
      if (insideGroup) el.insertBefore(wrap, el.firstChild);
      else el.parentNode.insertBefore(wrap, el);
      for (const node of wrap.querySelectorAll('[data-shadow-key]')) {
        twins.get(movers[Number(node.getAttribute('data-shadow-key'))])?.push(node);
      }
    }
    return twins;
  }

  // ==================== 1. WIND FARM VISUALIZATION ====================
  function initWindScene() {
    const figure = document.querySelector('[data-scene="wind"]');
    if (!figure) return;

    const stage = figure.querySelector('.diorama-stage');
    const svg = figure.querySelector('.diorama-svg');
    const originX = el => parseFloat((el.dataset.origin || '0').split(',')[0]);
    const rotors = [...figure.querySelectorAll('.wind-rotor')].map(el => ({
      el,
      cx: parseFloat(el.dataset.cx || '0'),
      cy: parseFloat(el.dataset.cy || '0'),
      baseDegPerSec: parseFloat(el.dataset.speed || '0.6') * 62,
      angle: parseFloat(el.dataset.phase || '0'),
      speedMult: 1,
      inertia: 0.045 + Math.random() * 0.025,
    }));
    const clouds = [...figure.querySelectorAll('.wind-cloud')].map((el, i) => {
      let centerX = 560;
      try {
        const box = el.getBBox();
        centerX = box.x + box.width / 2;
      } catch (_) {}
      return {
        el,
        centerX,
        x: 0,
        speed: [9, 6.2, 4.5][i] || 6,
        minX: [-280, -1080, -1140][i] || -300,
        maxX: [1180, 320, 140][i] || 1180,
      };
    });
    const pines = [...figure.querySelectorAll('.wind-pine')].map(el => ({
      el,
      x: originX(el),
      phase: parseFloat(el.dataset.phase || '0'),
    }));
    const grasses = [...figure.querySelectorAll('.wind-grass')].map((el, idx) => ({
      el,
      x: originX(el),
      phase: idx * 1.4,
    }));
    const parallaxLayers = [...figure.querySelectorAll('[data-depth]')].map(el => ({
      el,
      depth: parseFloat(el.dataset.depth || '0'),
    }));
    const windStreaks = figure.querySelector('.wind-streaks');
    const gustBtn = figure.querySelector('[data-wind-gust]');
    const statusEl = figure.querySelector('.scene-status');

    const movers = [...rotors, ...clouds, ...pines, ...grasses].map(item => item.el);
    const twins = svg ? bakeFlatShadows(svg, movers) : new Map();
    const withTwins = el => [el, ...(twins.get(el) || [])];
    for (const item of [...rotors, ...clouds, ...pines, ...grasses]) item.nodes = withTwins(item.el);
    const setAttr = (item, value) => { for (const n of item.nodes) n.setAttribute('transform', value); };
    const setStyle = (item, value) => { for (const n of item.nodes) n.style.transform = value; };

    // Gusts enter from the left and travel across the scene as a wind front.
    const FRONT_SPEED = 1300; // viewBox units per second
    const IDLE_FRAME_MS = 40; // ~24 fps while nobody is interacting
    let gusts = [];

    let inView = false;
    let rafId = 0;
    let idleTimer = 0;
    let lastTime = 0;
    let elapsed = 0;
    let hoverTarget = 0;
    let hoverLevel = 0;
    let pointerX = 0;
    let pointerY = 0;
    let smoothPx = 0;
    let smoothPy = 0;

    function gustAt(x) {
      let total = 0;
      for (const g of gusts) {
        const t = elapsed - g.start - x / FRONT_SPEED;
        if (t > 0) total += g.amp * (1 - Math.exp(-t * 7)) * Math.exp(-t * 1.15);
      }
      return total;
    }

    const windAt = x => 1 + hoverLevel + gustAt(x);

    function renderStaticPose() {
      for (const r of rotors) setAttr(r, `rotate(${r.angle.toFixed(1)} ${r.cx} ${r.cy})`);
      for (const l of parallaxLayers) l.el.style.transform = '';
      for (const p of pines) setStyle(p, '');
      for (const g of grasses) setStyle(g, '');
      windStreaks?.classList.remove('is-blowing');
    }

    function step(now) {
      rafId = 0;
      if (!inView || !canAnimate(gusts.length > 0)) {
        if (gusts.length) stopLoop();
        return;
      }
      const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0.016;
      lastTime = now;
      elapsed += dt;

      hoverLevel += (hoverTarget - hoverLevel) * Math.min(1, dt * 2.6);
      if (hoverTarget === 0 && hoverLevel < 0.005) hoverLevel = 0;
      gusts = gusts.filter(g => elapsed - g.start < 7);

      const peakWind = Math.max(windAt(120), windAt(560), windAt(1000));
      windStreaks?.classList.toggle('is-blowing', peakWind > 1.35);

      // Each rotor responds to the wind at its own hub, with individual inertia
      for (const r of rotors) {
        r.speedMult += (windAt(r.cx) - r.speedMult) * Math.min(1, r.inertia * (dt * 60));
        r.angle = (r.angle + r.baseDegPerSec * r.speedMult * dt) % 360;
        setAttr(r, `rotate(${r.angle.toFixed(2)} ${r.cx} ${r.cy})`);
      }

      for (const c of clouds) {
        c.x += c.speed * (0.75 + windAt(c.centerX + c.x) * 0.32) * dt;
        if (c.x > c.maxX) c.x = c.minX;
        setAttr(c, `translate(${c.x.toFixed(1)} 0)`);
      }

      // Pines and grass sway from their roots with the local wind
      for (const p of pines) {
        const w = windAt(p.x) - 1;
        const deg = Math.sin(elapsed * 1.55 + p.phase) * (0.7 + w * 1.45) + w * 0.85;
        setStyle(p, `rotate(${deg.toFixed(2)}deg)`);
      }
      for (const g of grasses) {
        const w = windAt(g.x) - 1;
        const deg = Math.sin(elapsed * 2.2 + g.phase) * (0.7 + w * 1.45) * 1.35 + w * 1.4;
        setStyle(g, `rotate(${deg.toFixed(2)}deg)`);
      }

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

      // While nobody is interacting, wait between frames with a timer instead of skipping
      // animation frames: every requested frame makes the browser restyle the whole page.
      const idle = hoverTarget === 0 && hoverLevel < 0.005 && gusts.length === 0
        && Math.abs(smoothPx) < 0.002 && Math.abs(smoothPy) < 0.002;
      if (idle) idleTimer = setTimeout(() => { idleTimer = 0; rafId = requestAnimationFrame(step); }, IDLE_FRAME_MS);
      else rafId = requestAnimationFrame(step);
    }

    function ensureRunning() {
      if (idleTimer) {
        // Leave the slow idle cadence at once when someone hovers or asks for a gust.
        clearTimeout(idleTimer);
        idleTimer = 0;
        rafId = requestAnimationFrame(step);
        return;
      }
      if (inView && canAnimate(gusts.length > 0) && !rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(step);
      }
    }

    function stopLoop() {
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = 0;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
      gusts = [];
      windStreaks?.classList.remove('is-blowing');
    }

    function triggerGust() {
      if (motion.isReduced()) {
        if (statusEl) statusEl.textContent = 'Wind gust preview is disabled while reduced motion is active.';
        return;
      }
      const amp = Math.min(1.85, 2.6 - gustAt(0));
      if (amp > 0.1) gusts.push({ start: elapsed, amp });
      if (statusEl) statusEl.textContent = 'Brief gust sweeping across the three concept wind turbines.';
      ensureRunning();
    }

    stage?.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && finePointer.matches) {
        hoverTarget = 0.85;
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
      hoverTarget = 0;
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
    const svg = figure.querySelector('.diorama-svg');
    if (svg) bakeFlatShadows(svg);
    const actionBtns = [...figure.querySelectorAll('[data-orderdp-action]')];
    const statusEl = figure.querySelector('.scene-status');

    const STATE_MESSAGES = {
      all: 'Showing all six concept training samples.',
      selected: 'Top-q loss selection: capturing both the cloud-occluded hard plane example and the mislabeled ship outlier.',
      replaced: 'Retention-aware local rank replacement: damping the mislabeled ship outlier while retaining the hard plane example and a clean mid-rank sample.',
    };
    const CYCLE_ORDER = ['all', 'selected', 'replaced'];
    const showStep = makeStepLine(figure, {
      all: 'Step 1 of 3 · Six training samples, before any selection.',
      selected: 'Step 2 of 3 · Plain top-q keeps the two highest-loss samples: a hard plane and a ship mislabeled “Plane”.',
      replaced: 'Step 3 of 3 · Local replacement keeps the hard plane and swaps the mislabeled ship for a clean mid-rank sample.',
    });

    // The first view walks through the method once: all samples, what plain Top-q keeps,
    // then the local replacement. Each step stays up long enough to read the change.
    const AUTO_STEPS = [
      { state: 'selected', at: 900 },
      { state: 'replaced', at: 3900 },
    ];
    let userTookOver = false;
    let autoTimers = [];

    function clearAutoTimers() {
      for (const t of autoTimers) clearTimeout(t);
      autoTimers = [];
    }

    function setState(nextState, announce = true) {
      const validState = STATE_MESSAGES[nextState] ? nextState : 'all';
      figure.dataset.state = validState;
      showStep(validState);
      for (const btn of actionBtns) {
        btn.setAttribute('aria-pressed', String(btn.dataset.orderdpAction === validState));
      }
      if (announce && statusEl) {
        statusEl.textContent = STATE_MESSAGES[validState];
      }
    }

    for (const btn of actionBtns) {
      btn.addEventListener('click', () => {
        clearAutoTimers();
        userTookOver = true;
        setState(btn.dataset.orderdpAction, true);
      });
    }

    stage?.addEventListener('click', event => {
      const card = event.target.closest?.('.sample-card');
      clearAutoTimers();
      userTookOver = true;
      if (card) {
        // Clicking the mislabeled outlier or replacement card jumps directly to the illustrative contrast
        const id = card.dataset.card;
        if (id === '4' && figure.dataset.state !== 'replaced') {
          setState('replaced', true);
          return;
        }
        if (id === '1' && figure.dataset.state === 'all') {
          setState('selected', true);
          return;
        }
      }
      const curIdx = CYCLE_ORDER.indexOf(figure.dataset.state || 'all');
      const nextState = CYCLE_ORDER[(curIdx + 1) % CYCLE_ORDER.length];
      setState(nextState, true);
    });

    function playAutoSteps() {
      clearAutoTimers();
      if (motion.isAmbientDisabled()) {
        // Without motion, show the step that explains the method instead of the plain grid.
        setState('replaced', false);
        return;
      }
      // Coming back part-way, the next step follows after a short pause.
      const from = Math.max(0, CYCLE_ORDER.indexOf(figure.dataset.state || 'all'));
      const remaining = AUTO_STEPS.slice(from);
      const shift = from > 0 && remaining.length ? remaining[0].at - 1800 : 0;
      for (const step of remaining) {
        autoTimers.push(setTimeout(() => {
          if (canAnimate(false)) setState(step.state, false);
        }, step.at - shift));
      }
    }

    setState(motion.isAmbientDisabled() ? 'replaced' : (figure.dataset.state || 'all'), false);

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!userTookOver && figure.dataset.state !== 'replaced') playAutoSteps();
          } else {
            // Scrolled away part-way: pick the walk-through up again next time it is in view.
            clearAutoTimers();
          }
        }
      }, { threshold: 0.55 });
      obs.observe(figure);
    }

    motion.subscribe(paused => {
      if (paused) clearAutoTimers();
    });
  }

  // ==================== 3. LEAFLAB REGIONAL DISTILLATION ====================
  function initLeafLabScene() {
    const figure = document.querySelector('[data-scene="leaflab"]');
    if (!figure) return;

    const svg = figure.querySelector('.diorama-svg');
    if (svg) bakeFlatShadows(svg);
    const cropFrames = [...figure.querySelectorAll('.leaf-crop-frame')];
    const cropBtns = [...figure.querySelectorAll('[data-leaf-crop]')];
    const replayBtn = figure.querySelector('[data-leaf-replay]');
    const statusEl = figure.querySelector('.scene-status');

    const cropNames = ['Tip venation', 'Midrib and veins', 'Serrated margin'];
    const showStep = makeStepLine(figure, {
      none: 'Full image → local crops → transfer to a single-image student.',
      0: 'Crop 1 of 3 · Tip venation, transferred to the single-image student.',
      1: 'Crop 2 of 3 · Midrib and veins, transferred to the single-image student.',
      2: 'Crop 3 of 3 · Serrated margin, transferred to the single-image student.',
    });
    let demoTimers = [];
    let autoPlayed = false;
    let pinnedFocus = null;

    function clearDemoTimers() {
      for (const t of demoTimers) clearTimeout(t);
      demoTimers = [];
    }

    function setFocus(focusVal, announce = false) {
      figure.dataset.focus = focusVal;
      showStep(focusVal);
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

    function playDemoSequence(announce = false, userAsked = false) {
      clearDemoTimers();
      pinnedFocus = null;
      if (!canAnimate(userAsked)) {
        setFocus('1', announce);
        return;
      }
      setFocus('none', false);
      const steps = [
        { delay: 260, val: '0' },
        { delay: 1320, val: '1' },
        { delay: 2380, val: '2' },
        { delay: 3440, val: '1' },
      ];
      for (const s of steps) {
        demoTimers.push(setTimeout(() => {
          if (canAnimate(userAsked) && pinnedFocus === null) {
            setFocus(s.val, false);
          }
        }, s.delay));
      }
      if (announce && statusEl) {
        statusEl.textContent = 'Replaying local crop sequence: tip, midrib, margin, and resting on midrib transfer.';
      }
    }

    cropBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        clearDemoTimers();
        autoPlayed = true;
        const val = btn.dataset.leafCrop;
        if (figure.dataset.focus === val) {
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
          setFocus('1', false);
        }
      });
      frame.addEventListener('click', () => {
        clearDemoTimers();
        autoPlayed = true;
        if (figure.dataset.focus === idx && pinnedFocus === idx) {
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
          if (figure.dataset.focus === idx && pinnedFocus === idx) {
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
      playDemoSequence(true, true);
    });

    setFocus(motion.isAmbientDisabled() ? '1' : (figure.dataset.focus || 'none'), false);

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!autoPlayed && !motion.isAmbientDisabled()) {
              autoPlayed = true;
              demoTimers.push(setTimeout(() => playDemoSequence(false), 450));
            } else if (!autoPlayed && motion.isAmbientDisabled()) {
              autoPlayed = true;
              setFocus('1', false);
            }
          } else if (demoTimers.length) {
            // Left part-way through the sequence: rest on the midrib crop, never on a bare leaf.
            clearDemoTimers();
            if (pinnedFocus === null) setFocus('1', false);
          }
        }
      }, { threshold: 0.4 });
      obs.observe(figure);
    }

    motion.subscribe(paused => {
      if (paused) {
        clearDemoTimers();
        if (figure.dataset.focus === 'none' && pinnedFocus === null) setFocus('1', false);
      }
    });
  }

  // ==================== 4. WAYFINDER INDOOR NAVIGATION ====================
  function initWayFinderScene() {
    const figure = document.querySelector('[data-scene="wayfinder"]');
    if (!figure) return;

    const svg = figure.querySelector('.diorama-svg');
    if (svg) bakeFlatShadows(svg);
    const routePath = figure.querySelector('.wf-route-path');
    const routeShadow = figure.querySelector('.wf-route-shadow');
    const locator = figure.querySelector('.wf-locator');
    const startPin = figure.querySelector('.wf-start-pin');
    const destButtons = [...figure.querySelectorAll('[data-wf-dest]')];
    const destTargets = [...figure.querySelectorAll('[data-wf-target]')];
    const roomHits = [...figure.querySelectorAll('[data-wf-room]')];
    const roomStamps = [...figure.querySelectorAll('[data-wf-stamp]')];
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
      for (const room of roomHits) {
        const active = room.dataset.wfRoom === destKey;
        room.classList.toggle('is-active', active);
        room.classList.toggle('is-arrived', active && arrived);
      }
      for (const stamp of roomStamps) {
        const active = stamp.dataset.wfStamp === destKey;
        stamp.classList.toggle('is-active', active);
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

    function playRoute(destKey, announce = false, userAsked = announce) {
      cancelRouteAnim();
      const route = ROUTES[destKey] || ROUTES.study;
      currentDest = destKey;
      routePath.setAttribute('d', route.d);
      routeShadow.setAttribute('d', route.d);

      if (!canAnimate(userAsked)) {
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
        if (!canAnimate(userAsked)) {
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

    roomHits.forEach(room => {
      const key = room.dataset.wfRoom;
      room.addEventListener('click', () => {
        autoPlayed = true;
        playRoute(key, true);
      });
      room.addEventListener('pointerenter', () => {
        const target = destTargets.find(t => t.dataset.wfTarget === key);
        target?.classList.add('is-room-hover');
      });
      room.addEventListener('pointerleave', () => {
        const target = destTargets.find(t => t.dataset.wfTarget === key);
        target?.classList.remove('is-room-hover');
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

  function initAmbientShadows() {
    for (const svg of document.querySelectorAll('.board-scene svg')) {
      const pines = [...svg.querySelectorAll('.board-pine')];
      const twins = bakeFlatShadows(svg, pines);
      for (const [pine, shadowNodes] of twins) {
        pine._shadowTwins = shadowNodes;
      }
    }
  }

  initAmbientShadows();
  initWindScene();
  initOrderDPScene();
  initLeafLabScene();
  initWayFinderScene();
})();
