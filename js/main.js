/* =========================================================================
   MAIN: renderer, scene switching, entry transition, station navigation,
   picking, info panels, counters, labels, sound and the cursor bubble.
   Flow: exterior (front page) → entering (fly-through) → inside (factory)
   ========================================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  THREE.ColorManagement.legacyMode = false;

  /* ---------- renderer + camera ---------- */
  const canvas = $("scene");
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, powerPreference: "high-performance",
    // no preserveDrawingBuffer: the bubble reads the canvas in the same frame
    // it is drawn (see loop), which avoids an extra full-screen copy per frame
  });
  /* Resolution scale. Starts at the device ratio (capped at 1.5) and is lowered
     automatically if the GPU can't hold the display's refresh rate (see loop). */
  const MAX_DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  let dpr = MAX_DPR;
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // hardware PCF: soft enough here, far cheaper than PCFSoft
  renderer.shadowMap.autoUpdate = false; // scenes are static: re-render shadows only when needed

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 900);

  /* ---------- UI refs ---------- */
  const ui = {
    front: $("front"), frontPrompt: $("frontPrompt"), enter: $("enterBtn"), lede: $("frontLede"),
    nav: $("nav"), hint: $("hint"), fade: $("fade"), toast: $("toast"), tip: $("tip"), labels: $("labels"),
    panel: $("panel"), panelClose: $("panelClose"), pEyebrow: $("panelEyebrow"), pTitle: $("panelTitle"),
    pBody: $("panelBody"), pFoot: $("panelFoot"), wasteNum: $("wasteNum"), pips: $("wastePips"),
    wasteCounter: $("wasteCounter"), sub: $("subCounters"), terms: $("termsBtn"), sound: $("soundBtn"), exit: $("exitBtn"),
  };
  ui.lede.textContent = CONTENT.lean.definition;

  /* ---------- stations inside the factory ---------- */
  const STATIONS = {
    floor: {
      pos: [0, 6.8, 15.2], target: [-0.8, 1.0, -2.6], fit: 30, fov: 52,
      hint: "Pick an area below, or click anything that glows. Drag to look around.",
    },
    waste: {
      pos: [-2.5, 5.6, 14.2], target: [-2.5, 0.95, 2.6], fit: 21, fov: 48,
      hint: "Click the flashing objects to find all 8 wastes (DOWNTIME).",
    },
    efficiency: {
      pos: [-13.2, 6.6, 8.2], target: [-1.2, 0.9, -1.5], fit: 14, fov: 50,
      hint: "Clean and orderly: click the 4 glowing machines and the efficiency board.",
    },
    balcony: {
      pos: [6.2, 6.3, 6.6], target: [5.2, 3.5, -7.4], fit: 24, fov: 56,
      hint: "Click a manager to learn their lean method. The truck and stockpile are clickable too.",
    },
  };

  /* ---------- state ---------- */
  let state = "loading"; // loading | exterior | entering | inside | leaving
  let ext = null, fac = null, active = null;
  let station = "floor";
  const look = { yaw: 0, pitch: 0, zoom: 1, tyaw: 0, tpitch: 0, tzoom: 1 };
  const cam = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  let tween = null;   // { fromPos, fromTarget, t0, dur }
  let enterT0 = 0, enterCurve = null;
  let pickables = [];
  let hovered = null;
  let openItem = null;
  let shadowFrames = 2;

  /* ---------- build after fonts are ready (canvas text uses them) ---------- */
  const fontsReady = Promise.race([
    Promise.all([
      document.fonts.load('700 60px "Inter Var"'),
      document.fonts.load('400 60px "Instrument Serif"'),
    ]),
    new Promise((r) => setTimeout(r, 2500)),
  ]).catch(() => {});

  fontsReady.then(() => {
    ext = Exterior.build(renderer);
    fac = Factory.build(renderer);
    pickables = [];
    for (const it of fac.items) {
      if (it.proxy) pickables.push(it.proxy);
      if (it.badge) pickables.push(it.badge);
    }
    // batch static geometry: one draw call per material instead of per mesh.
    // Clickable objects are merged within themselves (they keep their own
    // glow materials and hit proxies); the exterior's sliding doors are left alone.
    Kit.mergeStatic(fac.scene, (o) => Boolean(o.userData.item));
    for (const it of fac.items) { Kit.mergeStatic(it.group); it.glowMats = Kit.glowMaterialsOf(it.group); }
    Kit.mergeStatic(ext.scene, (o) => Boolean(o.userData.moving));
    buildPips();
    buildLabels();
    updateCounters();
    prewarm();
    showExterior(true);
    document.body.classList.remove("is-loading");
    paceGrace(2500);
    requestAnimationFrame(loop);
  });

  /* Upload every texture, compile every shader and draw both scenes' shadow
     maps once, during loading, so nothing hitches mid-transition later. */
  function prewarm() {
    const seen = new Set();
    for (const scene of [ext.scene, fac.scene]) {
      scene.traverse((o) => {
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) for (const k of ["map", "emissiveMap"]) {
          if (m[k] && !seen.has(m[k])) { seen.add(m[k]); renderer.initTexture(m[k]); }
        }
      });
      renderer.compile(scene, camera);
    }
    // each scene has its own sun light, so each keeps its own shadow map
    for (const [scene, pos, target] of [[fac.scene, [0, 7, 15], [0, 1, -2]], [ext.scene, [24, 8.5, 43], [-5, 5, 2]]]) {
      camera.position.set(...pos);
      camera.lookAt(...target);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
    }
    shadowFrames = 0;
  }

  /* ---------- cursor bubble: small, tight, driven by the main loop ---------- */
  const bubble = Bubble.createBubble(
    { output: $("bubble"), source: canvas, refractTarget: (e) => e.target === canvas, external: true },
    Bubble.SITE_CONFIGURATION,
  );

  /* =====================================================================
     EXTERIOR / ENTRY / EXIT
     ===================================================================== */
  /* exterior camera pose (recomputed only on resize, not every frame) */
  const extPose = { pos: new THREE.Vector3(), target: new THREE.Vector3(), aspect: 0 };
  function exteriorPose() {
    const aspect = window.innerWidth / window.innerHeight;
    if (extPose.aspect === aspect) return extPose;
    extPose.aspect = aspect;
    extPose.pos.copy(ext.view.pos);
    extPose.target.copy(ext.view.target);
    if (aspect < 1.25) { // narrow screens: centre the building and step back
      extPose.target.x = -2;
      const off = extPose.pos.clone().sub(extPose.target).multiplyScalar(Math.pow(1.25 / aspect, 0.85));
      extPose.pos.copy(extPose.target).add(off);
    }
    return extPose;
  }

  function showExterior(first) {
    active = ext;
    state = "exterior";
    if (typeof paceGrace === "function" && !first) paceGrace(800);
    ext.setDoors(0);
    const p = exteriorPose();
    cam.pos.copy(p.pos); cam.target.copy(p.target);
    ui.front.classList.remove("gone");
    ui.frontPrompt.classList.remove("gone");
    document.body.classList.remove("inside");
    if (!first) fadeTo(0, 700);
  }

  function enter() {
    if (state !== "exterior") return;
    Sound.click();
    state = "entering";
    enterT0 = performance.now();
    const start = exteriorPose();
    const pts = [start.pos.clone()].concat(ext.path.slice(1));
    enterCurve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    enterCurve.startTarget = start.target.clone();
    ui.front.classList.add("gone");
    ui.frontPrompt.classList.add("gone");
    hideTip();
    canvas.classList.remove("pointer");
  }

  function arriveInside() {
    active = fac;
    state = "inside";
    paceGrace(800);
    cam.pos.set(0, 2.4, 15.5);
    cam.target.set(0, 1.9, 7);
    document.body.classList.add("inside");
    goStation("floor", 2.0, true);
    fadeTo(0, 900);
    setTimeout(() => { if (state === "inside" && !openItem && station === "floor") showInfo("floor"); }, 1900);
  }

  function exit() {
    if (state !== "inside") return;
    Sound.click();
    closePanel(true);
    state = "leaving";
    fadeTo(1, 450);
    setTimeout(() => showExterior(false), 480);
  }

  function fadeTo(v, ms) {
    ui.fade.style.transition = `opacity ${ms}ms ease`;
    ui.fade.style.opacity = v;
  }

  /* =====================================================================
     STATIONS + CAMERA  (no allocations per frame: avoids GC hitches)
     ===================================================================== */
  for (const st of Object.values(STATIONS)) { st.vPos = V(st.pos); st.vTarget = V(st.target); }
  const _off = new THREE.Vector3(), _sph = new THREE.Spherical();
  const goal = { pos: new THREE.Vector3(), target: new THREE.Vector3() };

  function fitScale(st) {
    if (!st.vPos) { st.vPos = V(st.pos); st.vTarget = V(st.target); } // stations added at runtime
    const len = _off.subVectors(st.vPos, st.vTarget).length();
    const need = (st.fit / 2) / (Math.tan(THREE.MathUtils.degToRad((st.fov || 42) / 2)) * camera.aspect);
    return clamp(need / len, 1, 2.2);
  }

  function stationPose(name, yaw, pitch, zoom) {
    const st = STATIONS[name];
    const k = fitScale(st) * zoom;
    _off.subVectors(st.vPos, st.vTarget).multiplyScalar(k);
    _sph.setFromVector3(_off);
    _sph.theta += yaw;
    _sph.phi = clamp(_sph.phi - pitch, 0.2, 1.48);
    goal.target.copy(st.vTarget);
    goal.pos.setFromSpherical(_sph).add(st.vTarget);
    // never leave the hall (walls are one-sided, so outside would show the void)
    goal.pos.x = clamp(goal.pos.x, -16.3, 16.3);
    goal.pos.y = clamp(goal.pos.y, 1.2, 6.9);
    goal.pos.z = clamp(goal.pos.z, -10.3, 15.5);
    return goal;
  }

  function goStation(name, dur = 1.15, silent) {
    if (!STATIONS[name]) return;
    if (!silent) Sound.click();
    station = name;
    look.yaw = look.tyaw = 0;
    look.pitch = look.tpitch = 0;
    look.zoom = look.tzoom = 1;
    tween = { fromPos: cam.pos.clone(), fromTarget: cam.target.clone(), t0: performance.now(), dur: dur * 1000 };
    for (const b of ui.nav.querySelectorAll("[data-station]")) b.classList.toggle("active", b.dataset.station === name);
    setHint(STATIONS[name].hint);
  }

  let hintTimer = 0;
  function setHint(text) {
    ui.hint.textContent = text;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { ui.hint.textContent = ""; }, 7000);
  }

  function updateCamera(now, dt) {
    // frame-rate independent smoothing (same feel at 60, 120 or 144 Hz)
    const kLook = 1 - Math.exp(-dt * 7.7);
    const kFov = 1 - Math.exp(-dt * 3.7);
    if (state === "entering") {
      const p = clamp((now - enterT0) / 2700, 0, 1);
      const e = easeInOut(p);
      enterCurve.getPoint(e, cam.pos);
      cam.target.lerpVectors(enterCurve.startTarget, ext.pathTargets[1], easeInOut(clamp(p * 1.25, 0, 1)));
      ext.setDoors(smooth(0.18, 0.62, p));
      ui.fade.style.transition = "none";
      ui.fade.style.opacity = smooth(0.74, 1, p).toFixed(3);
      if (p >= 1) arriveInside();
    } else if (state === "inside" || state === "leaving") {
      look.yaw += (look.tyaw - look.yaw) * kLook;
      look.pitch += (look.tpitch - look.pitch) * kLook;
      look.zoom += (look.tzoom - look.zoom) * kLook;
      const g = stationPose(station, look.yaw, look.pitch, look.zoom);
      if (tween) {
        const k = clamp((now - tween.t0) / tween.dur, 0, 1);
        const e = easeInOut(k);
        cam.pos.lerpVectors(tween.fromPos, g.pos, e);
        cam.target.lerpVectors(tween.fromTarget, g.target, e);
        if (k >= 1) tween = null;
      } else {
        cam.pos.copy(g.pos);
        cam.target.copy(g.target);
      }
    } else if (state === "exterior") {
      const p = exteriorPose();
      cam.pos.copy(p.pos); cam.target.copy(p.target);
    }
    camera.position.copy(cam.pos);
    const wantFov = state === "inside" || state === "leaving" ? (STATIONS[station].fov || 42) : 42;
    if (Math.abs(camera.fov - wantFov) > 0.01) {
      camera.fov = state === "entering" ? wantFov : camera.fov + (wantFov - camera.fov) * kFov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(cam.target);
  }

  /* =====================================================================
     PICKING + POINTER
     ===================================================================== */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointer = { x: 0, y: 0, down: false, sx: 0, sy: 0, dragging: false, moved: false, overCanvas: false };

  function pick(x, y) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (state === "exterior") {
      return raycaster.intersectObjects(ext.clickables, false).length ? "building" : null;
    }
    if (state === "inside") {
      const hits = raycaster.intersectObjects(pickables, false);
      return hits.length ? hits[0].object.userData.item : null;
    }
    return null;
  }

  canvas.addEventListener("pointerdown", (e) => {
    pointer.down = true; pointer.dragging = false;
    pointer.sx = e.clientX; pointer.sy = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.moved = true; pointer.overCanvas = true;
    if (pointer.down && state === "inside") {
      const dx = e.clientX - pointer.sx, dy = e.clientY - pointer.sy;
      if (!pointer.dragging && Math.hypot(dx, dy) > 6) { pointer.dragging = true; canvas.classList.add("grab"); hideTip(); }
      if (pointer.dragging) {
        look.tyaw = clamp(look.tyaw - e.movementX * 0.0035, -0.5, 0.5);
        look.tpitch = clamp(look.tpitch + e.movementY * 0.0025, -0.18, 0.22);
      }
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    const wasDrag = pointer.dragging;
    pointer.down = false; pointer.dragging = false;
    canvas.classList.remove("grab");
    if (wasDrag) return;
    const hit = pick(e.clientX, e.clientY);
    if (hit === "building") enter();
    else if (hit && typeof hit === "object") activate(hit);
  });
  canvas.addEventListener("pointerleave", () => { pointer.overCanvas = false; setHover(null); hideTip(); });
  canvas.addEventListener("wheel", (e) => {
    if (state !== "inside") return;
    e.preventDefault();
    look.tzoom = clamp(look.tzoom * (e.deltaY > 0 ? 1.08 : 0.93), 0.62, 1.3);
  }, { passive: false });

  function hoverUpdate() {
    if (!pointer.moved || pointer.down || !pointer.overCanvas) return;
    pointer.moved = false;
    const hit = pick(pointer.x, pointer.y);
    if (state === "exterior") {
      ext.setHover(hit === "building");
      canvas.classList.toggle("pointer", hit === "building");
      if (hit) showTip("Enter the business", "Click to go inside"); else hideTip();
      return;
    }
    setHover(hit && typeof hit === "object" ? hit : null);
  }

  function setHover(it) {
    if (hovered === it) { if (it) placeTip(); return; }
    if (hovered) hovered.hover = false;
    hovered = it;
    canvas.classList.toggle("pointer", Boolean(it));
    if (!it) { hideTip(); return; }
    it.hover = true;
    const [title, sub] = tipText(it);
    showTip(title, sub);
  }

  function tipText(it) {
    if (it.kind === "waste") {
      const w = wasteByKey(it.key);
      return it.found ? [`${w.letter} · ${w.name}`, "Found: click to review"] : ["A source of waste?", "Click to inspect"];
    }
    const subs = { info: "Click to read", machine: "Efficiency measure", board: "Click to read", manager: "Click to talk", truck: "Just-in-time delivery", stockpile: "Just-in-case stock" };
    return [it.label || "Inspect", subs[it.kind] || "Click to open"];
  }

  function showTip(title, sub) {
    ui.tip.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ""}`;
    ui.tip.classList.add("show");
    tipSize.w = ui.tip.offsetWidth; tipSize.h = ui.tip.offsetHeight; // measured once per text change
    placeTip();
  }
  const tipSize = { w: 0, h: 0 };
  function placeTip() {
    const w = tipSize.w, h = tipSize.h; // cached: no layout reads while the cursor moves
    let x = pointer.x + 44, y = pointer.y + 30;
    if (x + w > window.innerWidth - 8) x = pointer.x - w - 44;
    if (y + h > window.innerHeight - 8) y = pointer.y - h - 30;
    ui.tip.style.transform = `translate(${x}px, ${y}px)`;
  }
  function hideTip() { ui.tip.classList.remove("show"); }

  /* =====================================================================
     ITEMS → PANELS
     ===================================================================== */
  const wasteByKey = (k) => CONTENT.wastes.find((w) => w.key === k);

  function activate(it) {
    Sound.click();
    if (it.kind === "waste") {
      const isNew = !it.found;
      fac.markFound(it);
      updateCounters();
      showWaste(it);
      if (isNew && countFound("waste") === 8) setTimeout(() => toast("All 8 wastes found: DOWNTIME complete!"), 400);
      return;
    }
    if (it.kind !== "info") fac.markFound(it);
    updateCounters();
    showInfo(it.key, it);
  }

  function showWaste(it) {
    const w = wasteByKey(it.key);
    const idx = CONTENT.wastes.indexOf(w);
    const acronym = CONTENT.wastes.map((x, i) => (i === idx ? `<i>${x.letter}</i>` : x.letter)).join("");
    openPanel({
      accent: "var(--amber)",
      eyebrow: `Feature 1 · Less waste · Waste ${idx + 1} of 8`,
      title: w.name,
      body: `
        <div class="waste-head"><div class="letter">${w.letter}</div><div class="acronym">${acronym}</div></div>
        <span class="block-label">What it is</span>
        <p>${w.what}</p>
        <div class="example"><span class="block-label">Example</span><p>${w.example}</p><span class="src">${w.exampleSrc}</span></div>`,
      foot: `<span>${countFound("waste")} of 8 wastes found</span><button class="btn small" type="button" data-close>Back to the belt</button>`,
    }, it);
  }

  function showInfo(key, it) {
    const C = CONTENT;
    let d = null;
    if (key === "floor") d = { accent: "var(--accent)", ...C.lean.floor, body: C.lean.floor.html };
    else if (key === "wasteIntro") d = { accent: "var(--amber)", ...C.wasteIntro, body: C.wasteIntro.html };
    else if (key === "efficiency") d = { accent: "var(--cyan)", ...C.efficiency, body: C.efficiency.html };
    else if (key === "kaizen") d = { accent: "var(--violet)", ...C.kaizen, body: C.kaizen.html, foot: `<span>${C.topTip}</span>` };
    else if (key === "jit") d = { accent: "var(--violet)", ...C.jit, body: C.jit.html };
    else if (key === "truck") d = { accent: "var(--violet)", ...C.truck, body: C.truck.html, foot: `<span>Talk to the JIT Manager for the full method.</span><button class="btn small" type="button" data-open="jit">JIT Manager</button>` };
    else if (key === "stockpile") d = { accent: "var(--amber)", ...C.stockpile, body: C.stockpile.html, foot: `<span>Compare with just-in-time.</span><button class="btn small" type="button" data-open="jit">JIT Manager</button>` };
    else if (key === "terms") d = {
      accent: "var(--accent)", eyebrow: "Glossary", title: "Key terms",
      body: `<dl class="terms">${C.keyTerms.map(([t, def]) => `<div><dt>${t}</dt><dd>${def}</dd></div>`).join("")}</dl>`,
    };
    else {
      const m = C.machines.find((x) => x.key === key);
      if (m) d = {
        accent: "var(--cyan)", eyebrow: `Feature 2 · Measuring efficiency · ${C.machines.indexOf(m) + 1} of 4`, title: m.name,
        body: `<span class="metric">${m.unit}</span>${m.html}<p class="note">${C.machineFooter}</p>`,
        foot: `<span>${countFound("machine")} of 4 measures explored</span><button class="btn small" type="button" data-open="efficiency">What is efficiency?</button>`,
      };
    }
    if (d) openPanel(d, it || null);
  }

  function openPanel(d, it) {
    openItem = it || { key: "panel" };
    ui.panel.style.setProperty("--panel-accent", d.accent || "var(--accent)");
    ui.pEyebrow.textContent = d.eyebrow || "";
    ui.pTitle.textContent = d.title || "";
    ui.pBody.innerHTML = d.body || "";
    ui.pFoot.innerHTML = d.foot || "";
    ui.panel.hidden = false;
    ui.panel.querySelector(".panel-scroll").scrollTop = 0;
    requestAnimationFrame(() => ui.panel.classList.add("open"));
  }

  function closePanel(silent) {
    if (!openItem) return;
    if (!silent) Sound.click();
    openItem = null;
    ui.panel.classList.remove("open");
    setTimeout(() => { if (!openItem) ui.panel.hidden = true; }, 360);
  }

  ui.panelClose.addEventListener("click", () => closePanel());
  ui.panel.addEventListener("click", (e) => {
    const close = e.target.closest("[data-close]");
    const open = e.target.closest("[data-open]");
    if (close) closePanel();
    if (open) { Sound.click(); showInfo(open.dataset.open, fac.items.find((i) => i.key === open.dataset.open)); }
  });

  /* ---------- counters ---------- */
  function countFound(kind) { return fac ? fac.items.filter((i) => i.kind === kind && i.found).length : 0; }
  function countAll(kind) { return fac ? fac.items.filter((i) => i.kind === kind).length : 0; }

  function buildPips() {
    ui.pips.innerHTML = CONTENT.wastes.map((w) => `<span class="pip" data-key="${w.key}" title="${w.name}">${w.letter}</span>`).join("");
  }
  function updateCounters() {
    const n = countFound("waste");
    ui.wasteNum.textContent = n;
    ui.wasteCounter.classList.toggle("done", n === 8);
    for (const p of ui.pips.children) {
      const it = fac.items.find((i) => i.kind === "waste" && i.key === p.dataset.key);
      p.classList.toggle("on", Boolean(it && it.found));
    }
    const rows = [];
    if (countAll("machine")) rows.push(`<div><span>Efficiency measures</span><b>${countFound("machine")}/${countAll("machine")}</b></div>`);
    if (countAll("manager")) rows.push(`<div><span>Managers met</span><b>${countFound("manager")}/${countAll("manager")}</b></div>`);
    ui.sub.innerHTML = rows.join("");
  }

  let toastTimer = 0;
  function toast(text) {
    ui.toast.textContent = text;
    ui.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove("show"), 3600);
  }

  /* ---------- 3D-pinned labels ---------- */
  let labelEls = [];
  function buildLabels() {
    ui.labels.innerHTML = "";
    labelEls = fac.items.filter((i) => i.labelAt).map((it) => {
      const el = document.createElement("div");
      el.className = `label3d ${it.labelColor || ""}`;
      el.textContent = it.label;
      ui.labels.appendChild(el);
      return { it, el, pos: V(it.labelAt), shownFound: false, x: NaN, y: NaN, o: -1 };
    });
  }
  /* Labels only touch the DOM when the camera actually moved (or a label
     changed), and only write values that differ: no per-frame layout work
     while the view is still. */
  const tmp = new THREE.Vector3();
  let labelKey = NaN;
  function updateLabels() {
    const inside = state === "inside" || state === "leaving";
    const e = camera.matrixWorld.elements;
    const key = inside ? e[12] + e[13] * 3 + e[14] * 7 + e[8] * 11 + e[9] * 13 + e[10] * 17 + camera.fov * 19 + window.innerWidth * 23 + window.innerHeight * 29 : -1;
    let changed = false;
    for (const L of labelEls) {
      if (L.it.found && !L.shownFound && L.it.kind !== "info") {
        L.shownFound = true;
        L.el.innerHTML = `${L.it.label}<span class="ok">✓</span>`;
        L.el.classList.add("green");
      }
    }
    if (key === labelKey) return;
    labelKey = key;
    for (const L of labelEls) {
      let o = 0, x = L.x, y = L.y;
      if (inside) {
        tmp.copy(L.pos).project(camera);
        const visible = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
        o = visible && camera.position.distanceTo(L.pos) < (L.it.labelRange || 30) ? 1 : 0;
        x = Math.round((tmp.x * 0.5 + 0.5) * window.innerWidth * 2) / 2;
        y = Math.round((-tmp.y * 0.5 + 0.5) * window.innerHeight * 2) / 2;
      }
      if (o !== L.o) { L.o = o; L.el.style.opacity = o; changed = true; }
      if (o && (x !== L.x || y !== L.y)) {
        L.x = x; L.y = y;
        L.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
      }
    }
    return changed;
  }

  /* ---------- nav + keys ---------- */
  ui.nav.addEventListener("click", (e) => {
    const b = e.target.closest("[data-station]");
    if (b && state === "inside") goStation(b.dataset.station);
  });
  ui.enter.addEventListener("click", enter);
  ui.exit.addEventListener("click", exit);
  ui.terms.addEventListener("click", () => { Sound.click(); showInfo("terms"); });
  ui.sound.addEventListener("click", () => {
    const on = Sound.toggle();
    ui.sound.textContent = on ? "🔊" : "🔈";
    ui.sound.setAttribute("aria-label", on ? "Sound on" : "Sound off");
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePanel();
    if (state === "exterior" && e.key === "Enter" && document.activeElement === document.body) enter();
    if (state !== "inside" || e.target.closest("input,textarea")) return;
    const map = { 1: "floor", 2: "waste", 3: "efficiency", 4: "balcony" };
    if (map[e.key]) goStation(map[e.key]);
  });

  /* ---------- resize ---------- */
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);

  /* ---------- adaptive resolution ----------
     requestAnimationFrame already runs in step with the display (60 Hz on a
     60 Hz screen), so every frame is synced to vsync. If the GPU can't keep
     that pace, frames get skipped. Every 90 frames (~1.5 s):
       - more than 10% of frames missed their slot → step resolution down
         (never below 0.75×) so motion stays smooth;
       - 4 clean windows in a row (~6 s) → step back up toward full quality,
         unless that level already failed recently (no see-sawing). */
  const MIN_DPR = 0.75;
  const pace = { refresh: 1000 / 60, frames: 0, slow: 0, clean: 0, holdUntil: 0, ceiling: MAX_DPR, ceilingUntil: 0, raisedAt: 0, ignoreUntil: 0 };
  /* one-off work (first frames after load, scene switches) is not a sign of
     a slow GPU, so frames in these windows are not judged */
  function paceGrace(ms) { pace.ignoreUntil = Math.max(pace.ignoreUntil, performance.now() + ms); pace.frames = pace.slow = 0; }
  function setDpr(v) { dpr = v; renderer.setPixelRatio(dpr); }
  function trackPace(now, dtMs) {
    if (dtMs <= 0 || dtMs > 250 || state === "loading" || state === "entering" || document.hidden || now < pace.ignoreUntil) return;
    if (dtMs > 4 && dtMs < pace.refresh * 0.92) pace.refresh = dtMs; // faster display than assumed
    pace.frames++;
    if (dtMs > pace.refresh * 1.5) pace.slow++;
    if (pace.frames < 90) return;
    const bad = pace.slow > 9;
    if (now > pace.ceilingUntil) pace.ceiling = MAX_DPR;
    if (bad && now > pace.holdUntil && dpr > MIN_DPR) {
      if (now - pace.raisedAt < 4000) { pace.ceiling = dpr - 0.25; pace.ceilingUntil = now + 30000; } // the last step up was too much
      setDpr(Math.max(MIN_DPR, Math.round((dpr - 0.25) * 100) / 100));
      pace.holdUntil = now + 1500;
      pace.clean = 0;
    } else if (!bad) {
      pace.clean = pace.slow === 0 ? pace.clean + 1 : 0;
      if (pace.clean >= 4 && dpr < Math.min(MAX_DPR, pace.ceiling)) {
        setDpr(Math.min(MAX_DPR, pace.ceiling, Math.round((dpr + 0.25) * 100) / 100));
        pace.raisedAt = now;
        pace.clean = 0;
      }
    }
    pace.frames = pace.slow = 0;
  }

  /* ---------- loop (one requestAnimationFrame for everything) ---------- */
  const clock0 = performance.now();
  let last = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dtMs = last ? now - last : 16.7;
    last = now;
    trackPace(now, dtMs);
    const dt = Math.min(dtMs / 1000, 0.1);
    const t = (now - clock0) / 1000;
    updateCamera(now, dt);
    hoverUpdate();
    if (active === ext) ext.update(t); else fac.update(t);
    if (shadowFrames > 0) { renderer.shadowMap.needsUpdate = true; shadowFrames--; }
    renderer.toneMappingExposure = active === ext ? 0.8 : 0.95;
    renderer.render(active.scene, camera);
    // the bubble reads the frame we just drew (same task, so the buffer is still valid)
    if (bubble) bubble.tick(now);
    updateLabels();
  }

  // debug hook for automated checks
  window.__lean = {
    renderer, get fac() { return fac; }, get ext() { return ext; }, camera, get dpr() { return dpr; },
    pinDpr(v) { setDpr(v); pace.holdUntil = pace.ceilingUntil = Infinity; pace.ceiling = v; }, // tests only
    get state() { return state; }, get station() { return station; }, items: () => fac && fac.items, goStation, enter, activate, stations: STATIONS,
    screenOf(id) { // screen position of an item's badge / proxy centre
      const it = fac.items.find((i) => i.id === id);
      const p = new THREE.Vector3();
      (it.badge || it.proxy).getWorldPosition(p);
      p.project(camera);
      return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
    },
  };
})();
