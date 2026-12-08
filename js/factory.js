/* =========================================================================
   FACTORY: the interior scene.
   Layout (metres): hall x -17..17, z -11..16, entrance at z = 16.
     Waste belt (Feature 1)       along X at z =  2.5, x -10..8
     Efficiency belt (Feature 2)  along X at z = -1.5, x -10..8
     Managers' balcony (Methods)  along the back wall, deck y = 4.2
   Every clickable thing is registered as an "item":
     { id, kind, key, group, glowMats, halo, badge, phase, found, label }
   ========================================================================= */
const Factory = (function () {
  const { mat, metal, box, cyl, sphere, canvasTex } = Kit;

  const HALL = { x0: -17, x1: 17, z0: -11, z1: 16, h: 9.2 };
  const WASTE_Z = 2.5, EFF_Z = -1.5, BELT_X0 = -10, BELT_X1 = 8;
  const BELT_CX = (BELT_X0 + BELT_X1) / 2, BELT_L = BELT_X1 - BELT_X0;

  const AMBER = 0xffa31a, GREEN = 0x37d67a, CYAN = 0x38c6ff, VIOLET = 0xb18cff;

  function build(renderer) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1f27);
    scene.fog = new THREE.Fog(0x1a1f27, 30, 70);
    const items = [];

    /* =================== lights =================== */
    scene.add(new THREE.HemisphereLight(0xe8efff, 0x4a4540, 0.42));
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.15);
    sun.position.set(9, 22, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 19, bottom: -19, near: 2, far: 70 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xbcd4ff, 0.35);
    fill.position.set(-12, 10, -6);
    scene.add(fill);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;

    buildShell(scene);
    buildWasteBelt(scene, items);
    if (typeof Factory.stage2 === "function") Factory.stage2(scene, items);

    /* =================== glow animation =================== */
    function update(t) {
      for (const it of items) {
        if (!it.glowMats) continue;
        const period = it.period || 5.2;
        const ph = ((t + it.phase) % period + period) % period;
        const flash = Math.pow(Math.max(0, 1 - Math.abs(ph - 0.7) / 0.7), 2);
        const breathe = 0.5 + 0.5 * Math.sin(t * 1.6 + it.phase);
        const hov = it.hover ? 1 : 0;
        const base = it.found ? 0.04 : 0.1 + 0.08 * breathe;
        const k = base + (it.found ? 0.35 : 1) * flash * (it.flashGain || 0.85) + hov * 0.55;
        for (const m of it.glowMats) m.emissiveIntensity = k * (m.userData.glowScale || 1);
        if (it.halo) {
          it.halo.material.opacity = (it.found ? 0.22 : 0.32 + 0.18 * breathe) + flash * 0.6 + hov * 0.35;
          const s = 1 + flash * 0.18 + hov * 0.08;
          it.halo.scale.set(s, s, s);
        }
        if (it.badge) {
          const s = (it.badgeSize || 0.62) * (1 + hov * 0.18 + flash * 0.12);
          it.badge.scale.set(s, s, 1);
          if (it.badgeGlow) {
            it.badgeGlow.material.opacity = 0.35 + flash * 0.65 + hov * 0.3;
            const gs = (it.badgeSize || 0.62) * (2.4 + flash * 1.4);
            it.badgeGlow.scale.set(gs, gs, 1);
          }
        }
        if (it.extraUpdate) it.extraUpdate(t, flash, hov);
      }
    }

    function markFound(it) {
      if (it.found) return;
      it.found = true;
      if (it.badge && it.foundTex) it.badge.material.map = it.foundTex;
      const c = new THREE.Color(it.foundColor || GREEN);
      if (it.halo) it.halo.material.color.copy(c);
      if (it.badgeGlow) it.badgeGlow.material.color.copy(c);
      for (const m of it.glowMats || []) m.emissive.copy(c);
    }

    return { scene, items, update, markFound };
  }

  /* =====================================================================
     HALL SHELL: floor, walls, roof, skylights, columns, lamps, markings
     ===================================================================== */
  function buildShell(scene) {
    const W = HALL.x1 - HALL.x0, D = HALL.z1 - HALL.z0, H = HALL.h;
    const cx = (HALL.x0 + HALL.x1) / 2, cz = (HALL.z0 + HALL.z1) / 2;

    // polished concrete floor
    const floorTex = canvasTex(1024, 1024, (g, w, h) => {
      g.fillStyle = "#74787d"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const r = 40 + Math.random() * 160;
        const grd = g.createRadialGradient(Math.random() * w, Math.random() * h, 0, Math.random() * w, Math.random() * h, r);
        grd.addColorStop(0, `rgba(${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},0.035)`);
        grd.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
      }
      Kit.noise(g, w, h, 14);
      g.strokeStyle = "rgba(40,40,45,0.35)"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 1); g.lineTo(w, 1); g.moveTo(1, 0); g.lineTo(1, h); g.stroke();
    }, { repeat: [W / 6, D / 6] });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.6 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    scene.add(floor);

    // walls: single-sided, facing inward (a camera outside never sees them)
    const wallTex = canvasTex(1024, 512, (g, w, h) => {
      g.fillStyle = "#d9dcdf"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#24344a"; g.fillRect(0, h * 0.72, w, h * 0.28);       // lower navy band
      g.fillStyle = "#ffc629"; g.fillRect(0, h * 0.71, w, h * 0.012);      // safety line
      g.strokeStyle = "rgba(0,0,0,0.12)"; g.lineWidth = 3;
      for (let x = 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * 0.71); g.stroke(); }
      // high ribbon windows
      const grd = g.createLinearGradient(0, h * 0.1, 0, h * 0.28);
      grd.addColorStop(0, "#d7ecff"); grd.addColorStop(1, "#8fbbe6");
      g.fillStyle = grd; g.fillRect(0, h * 0.1, w, h * 0.17);
      g.fillStyle = "#2b3440";
      for (let x = 0; x < w; x += 64) g.fillRect(x, h * 0.1, 6, h * 0.17);
      Kit.noise(g, w, h, 8);
    }, { repeat: [1, 1] });
    function wall(len, x, z, ry) {
      const t = wallTex.clone(); t.needsUpdate = true;
      t.wrapS = THREE.RepeatWrapping; t.repeat.set(len / 12, 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, H),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05 }));
      m.position.set(x, H / 2, z);
      m.rotation.y = ry;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    }
    wall(W, cx, HALL.z0, 0);              // back (faces +z)
    wall(W, cx, HALL.z1, Math.PI);        // front (faces -z)
    wall(D, HALL.x0, cz, Math.PI / 2);    // left (faces +x)
    wall(D, HALL.x1, cz, -Math.PI / 2);   // right (faces -x)

    // ceiling
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0x3a4048, { side: THREE.BackSide, roughness: 0.9 }));
    ceil.rotation.x = -Math.PI / 2;
    ceil.position.set(cx, H, cz);
    scene.add(ceil);

    // skylights (bright strips) and roof trusses
    const skyM = new THREE.MeshBasicMaterial({ color: 0xeaf4ff });
    for (let z = HALL.z0 + 3; z < HALL.z1 - 1; z += 4.8) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(W - 4, 1.4), skyM);
      s.rotation.x = Math.PI / 2;
      s.position.set(cx, H - 0.02, z);
      scene.add(s);
    }
    const trussM = mat(0x5b6571, { metalness: 0.6, roughness: 0.45 });
    for (let x = HALL.x0 + 4; x < HALL.x1; x += 6) {
      scene.add(box(0.25, 0.35, D, trussM, x, H - 0.6, cz, { cast: false }));
      scene.add(box(0.12, 0.12, D, trussM, x, H - 1.5, cz, { cast: false }));
      for (let z = HALL.z0 + 1; z < HALL.z1; z += 2) {
        const d = box(0.07, 1.1, 0.07, trussM, x, H - 1.05, z, { cast: false });
        d.rotation.x = (z / 2) % 2 ? 0.6 : -0.6;
        scene.add(d);
      }
    }
    // columns (yellow steel) along side walls
    const colM = mat(0xe0a91a, { metalness: 0.35, roughness: 0.45 });
    for (let z = HALL.z0 + 2; z < HALL.z1; z += 6) for (const x of [HALL.x0 + 0.35, HALL.x1 - 0.35]) {
      scene.add(box(0.4, H, 0.4, colM, x, H / 2, z));
    }

    // pendant lamps
    for (let x = -12; x <= 12; x += 6) for (const z of [-4, 1, 6.5]) {
      const p = Props.pendant(1.5);
      p.position.set(x, H, z);
      scene.add(p);
    }

    // floor markings: walkways (yellow), zones (white)
    const lineM = new THREE.MeshStandardMaterial({ color: 0xffc629, roughness: 0.5, emissive: 0xffc629, emissiveIntensity: 0.15 });
    function stripe(x, z, w, d, m = lineM) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
      s.rotation.x = -Math.PI / 2;
      s.position.set(x, 0.006, z);
      s.receiveShadow = true;
      scene.add(s);
    }
    // central walkway between the belts
    stripe(BELT_CX, 1.0, BELT_L + 2, 0.12);
    stripe(BELT_CX, 0.0, BELT_L + 2, 0.12);
    // front aisle from the entrance
    stripe(-1.6, 12.5, 0.12, 7);
    stripe(1.6, 12.5, 0.12, 7);
    // pedestrian arrows
    const arrowTex = canvasTex(256, 256, (g) => {
      g.fillStyle = "#f2f2ee";
      g.beginPath(); g.moveTo(128, 20); g.lineTo(220, 130); g.lineTo(160, 130); g.lineTo(160, 236); g.lineTo(96, 236); g.lineTo(96, 130); g.lineTo(36, 130); g.closePath(); g.fill();
    });
    for (const z of [14.2, 11.6, 9.0]) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshStandardMaterial({ map: arrowTex, transparent: true, roughness: 0.6 }));
      a.rotation.x = -Math.PI / 2;
      a.position.set(0, 0.008, z);
      scene.add(a);
    }

    // entrance doors (open) on the front wall
    const doorFrame = mat(0x22262c, { metalness: 0.6, roughness: 0.35 });
    scene.add(box(4.2, 0.25, 0.3, doorFrame, 0, 3.5, HALL.z1 - 0.15));
    for (const s of [-1, 1]) scene.add(box(0.22, 3.5, 0.3, doorFrame, s * 2.0, 1.75, HALL.z1 - 0.15));
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.4), new THREE.MeshBasicMaterial({ color: 0xf7d8b0 }));
    outside.position.set(0, 1.7, HALL.z1 - 0.02);
    outside.rotation.y = Math.PI;
    scene.add(outside);

    // wall banner (front of hall, above the waste belt view)
    const banner = Kit.sign([
      { t: "LEAN CO.", size: 120, weight: 800, color: "#ffffff", spacing: 10 },
      { t: "Less waste  ·  Greater efficiency", size: 54, weight: 600, color: "#ffc629" },
    ], 7.2, 1.55, { w: 1400, h: 300, bg: "#1d3557", glow: 0.45 });
    banner.position.set(-1, 7.95, HALL.z0 + 0.05);
    banner.userData.noGlow = true;
    scene.add(banner);

    // general clutter along the side walls (pallets, a few cartons)
    for (const [x, z, r] of [[-15.2, 9, 0.2], [-15.4, 6.5, -0.1], [15.2, 9.5, 0.3]]) {
      const p = Kit.pallet();
      p.position.set(x, 0, z);
      p.rotation.y = r;
      scene.add(p);
      const c = Kit.carton(0.6, 0.5, 0.5, 1);
      c.position.set(x, 0.16, z);
      scene.add(c);
    }
    // fire extinguishers + safety signs on walls
    for (const x of [-14, 13]) {
      scene.add(cyl(0.12, 0.12, 0.55, mat(0xd62828, { roughness: 0.35 }), 14, x, 0.9, HALL.z1 - 0.25));
    }
  }

  /* =====================================================================
     FEATURE 1: WASTE CONVEYOR (messy) + 8 DOWNTIME objects
     ===================================================================== */
  function badgeTexture(letter, found, fill = "#ffb21f") {
    return canvasTex(256, 256, (g, w) => {
      g.beginPath(); g.arc(w / 2, w / 2, 112, 0, Math.PI * 2);
      g.fillStyle = found ? "#37d67a" : fill; g.fill();
      g.lineWidth = 10; g.strokeStyle = "rgba(255,255,255,0.9)"; g.stroke();
      g.fillStyle = "#14181f";
      g.font = `800 ${letter.length > 1 && !found ? 92 : 132}px ${Kit.FONT}`;
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(found ? "✓" : letter, w / 2, w / 2 + 8);
      if (found) {
        g.font = `800 50px ${Kit.FONT}`; g.fillStyle = "#0e2a18";
        g.fillText(letter, w / 2 + 70, w / 2 - 68);
      }
    });
  }

  /* register a clickable item with glow, halo and (optionally) a badge */
  function addItem(scene, items, o) {
    const it = Object.assign({ phase: items.length * 0.65, found: false, hover: false }, o);
    it.group.userData.item = it;
    scene.add(it.group);
    it.glowMats = Kit.glowable(it.glowTarget || it.group, it.color || AMBER);
    // hit proxy
    if (o.hit) {
      const [w, h, d, x, y, z] = o.hit;
      const p = Kit.hitBox(w, h, d, x, y, z);
      p.userData.item = it;
      it.group.add(p);
      it.proxy = p;
    }
    if (o.haloAt) {
      it.halo = Kit.floorRing(it.color || AMBER, o.haloR || 0.9, 0.5);
      it.halo.position.set(o.haloAt[0], o.haloY != null ? o.haloY : 0.02, o.haloAt[1]);
      scene.add(it.halo);
    }
    if (o.letter) {
      it.badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(o.letter, false, o.badgeFill), transparent: true }));
      it.badge.renderOrder = 20;
      it.foundTex = badgeTexture(o.letter, true);
      it.badgeGlow = Kit.glowSprite(it.color || AMBER, 1.5, 0.5);
      it.badgeGlow.material.depthWrite = false;
      it.badgeGlow.renderOrder = 19;
      it.badge.position.set(...o.badgeAt);
      it.badgeGlow.position.set(...o.badgeAt);
      scene.add(it.badgeGlow, it.badge);
      it.badge.userData.item = it;
    }
    items.push(it);
    return it;
  }

  function buildWasteBelt(scene, items) {
    const belt = Props.conveyor({ length: BELT_L, width: 1.1, dirty: true, motorColor: 0x7a4b2a });
    belt.position.set(BELT_CX, 0, WASTE_Z);
    scene.add(belt);
    const TOP = belt.userData.topY;

    /* ---- feature banner hanging above the belt (clickable intro) ---- */
    const bannerG = new THREE.Group();
    const b = Kit.sign([
      { t: "FEATURE 1", size: 54, weight: 700, color: "#ffc629", spacing: 8 },
      { t: "LESS WASTE", size: 128, weight: 800, color: "#ffffff", spacing: 6 },
      { t: "Find the 8 wastes: D·O·W·N·T·I·M·E", size: 46, weight: 600, color: "#c9d3e0" },
    ], 2.7, 0.77, { w: 1400, h: 400, bg: "#3a1f14", border: "#ffa31a", borderWidth: 10, radius: 30, glow: 0.5 });
    b.position.y = 1.75;
    bannerG.add(b);
    // standing sign on two posts at the start of the belt
    for (const s of [-1, 1]) bannerG.add(box(0.07, 2.1, 0.07, mat(0x2a2e34, { metalness: 0.5, roughness: 0.4 }), s * 1.2, 1.05, -0.04));
    bannerG.add(box(2.8, 0.86, 0.05, mat(0x2a2e34, { metalness: 0.5, roughness: 0.4 }), 0, 1.75, -0.04));
    bannerG.position.set(BELT_X0, 0, WASTE_Z + 1.5);
    bannerG.rotation.y = 0.55;
    addItem(scene, items, {
      id: "waste-intro", kind: "info", key: "wasteIntro", group: bannerG, label: "Feature 1: Less waste",
      hit: [2.8, 2.2, 0.4, 0, 1.1, 0], color: AMBER, flashGain: 0, period: 99,
    });

    /* ---- mess around the waste belt ---- */
    const oil = new THREE.MeshStandardMaterial({ color: 0x0f0d0b, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.85 });
    for (const [x, z, sx, sz] of [[-9.2, 3.9, 0.9, 0.5], [-3.1, 5.4, 0.6, 0.4], [1.0, 5.6, 1.1, 0.5], [6.9, 4.1, 0.7, 0.45], [-5.2, 1.7, 0.5, 0.3]]) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(1, 24), oil);
      p.rotation.x = -Math.PI / 2;
      p.scale.set(sx, sz, 1);
      p.position.set(x, 0.009, z);
      scene.add(p);
    }
    const paperM = mat(0xf1efe8, { flatShading: true, roughness: 0.9 });
    for (let i = 0; i < 18; i++) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06 + Math.random() * 0.05, 0), paperM);
      p.position.set(BELT_X0 + Math.random() * BELT_L, 0.05, WASTE_Z + 1.1 + Math.random() * 3);
      p.castShadow = true;
      scene.add(p);
    }
    // caution tape on the floor + fallen cone
    const tapeTex = canvasTex(512, 64, (g, w, h) => {
      g.fillStyle = "#ffc629"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#151515";
      for (let x = -64; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, 0); g.lineTo(x + 64, 0); g.lineTo(x + 32, h); g.fill(); }
    }, { repeat: [3, 1] });
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.1), new THREE.MeshStandardMaterial({ map: tapeTex, roughness: 0.6 }));
    tape.rotation.x = -Math.PI / 2; tape.rotation.z = 0.25;
    tape.position.set(-6.8, 0.012, 5.7);
    scene.add(tape);
    const cone = new THREE.Group();
    cone.add(cyl(0.02, 0.17, 0.55, mat(0xff6a13, { roughness: 0.5 }), 16, 0, 0.3, 0));
    cone.add(box(0.4, 0.04, 0.4, mat(0x222222), 0, 0.02, 0));
    cone.rotation.z = Math.PI / 2 - 0.15;
    cone.position.set(-0.9, 0.18, 6.1);
    scene.add(cone);
    // random cartons stacked badly behind the waste belt
    for (const [x, z, h, r] of [[-10.9, 1.6, 0.5, 0.4], [7.6, 3.8, 0.45, -0.3], [7.7, 3.9, 0.4, 0.6]]) {
      const c = Kit.carton(0.55, h, 0.5, 2);
      c.position.set(x, x > 7 && h < 0.45 ? 0.45 : 0, z);
      c.rotation.y = r;
      scene.add(c);
    }

    const X = (i) => BELT_X0 + 2 + i * 2; // D..E at x = -8, -6, ... , 6
    const FRONT = WASTE_Z + 1.55;        // in front of the belt (camera side)

    /* ---- D: Defects (on the belt: a broken product + reject bin) ---- */
    {
      const g = new THREE.Group();
      const x = X(0);
      const red = mat(0xd62828, { roughness: 0.45 });
      const halfGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.3, 24, 1, false, 0, Math.PI);
      const body = mat(0x2f7fd8, { roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide });
      const h1 = new THREE.Mesh(halfGeo, body); h1.castShadow = true;
      h1.position.set(x - 0.12, TOP + 0.13, WASTE_Z); h1.rotation.set(0.3, 0.4, 0.55);
      const h2 = new THREE.Mesh(halfGeo, body); h2.castShadow = true;
      h2.position.set(x + 0.18, TOP + 0.1, WASTE_Z + 0.05); h2.rotation.set(-0.2, Math.PI + 0.2, -0.75);
      g.add(h1, h2);
      const cap = cyl(0.11, 0.13, 0.06, mat(0xe9edf2, { metalness: 0.6, roughness: 0.3 }), 20, x + 0.45, TOP + 0.05, WASTE_Z - 0.2);
      cap.rotation.z = 1.3;
      g.add(cap);
      const shard = mat(0x2f7fd8, { flatShading: true, roughness: 0.3 });
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.035 + Math.random() * 0.03), shard);
        s.position.set(x - 0.3 + Math.random() * 0.6, TOP + 0.02, WASTE_Z - 0.3 + Math.random() * 0.6);
        s.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        g.add(s);
      }
      // reject tag on a stalk
      const tag = Kit.sign([{ t: "REJECT", size: 90, weight: 800, color: "#fff" }], 0.5, 0.22, { w: 512, h: 220, bg: "#d62828", glow: 0.4 });
      tag.position.set(x, TOP + 0.72, WASTE_Z - 0.1);
      g.add(tag);
      g.add(cyl(0.01, 0.01, 0.55, mat(0x333333), 6, x, TOP + 0.33, WASTE_Z - 0.12));
      // red reject bin in front, full of broken parts
      const bin = new THREE.Group();
      bin.add(box(0.8, 0.05, 0.6, red, 0, 0.03, 0));
      bin.add(box(0.8, 0.6, 0.05, red, 0, 0.3, 0.28));
      bin.add(box(0.8, 0.6, 0.05, red, 0, 0.3, -0.28));
      bin.add(box(0.05, 0.6, 0.6, red, 0.38, 0.3, 0));
      bin.add(box(0.05, 0.6, 0.6, red, -0.38, 0.3, 0));
      for (let i = 0; i < 5; i++) {
        const p = Kit.product(0.9);
        p.position.set(-0.22 + (i % 3) * 0.22, 0.42 + Math.floor(i / 3) * 0.12, -0.1 + (i % 2) * 0.18);
        p.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
        bin.add(p);
      }
      const binLabel = Kit.sign([{ t: "DEFECTS", size: 70, weight: 800, color: "#fff" }], 0.6, 0.18, { w: 512, h: 150, bg: "#8f1717", glow: 0.3 });
      binLabel.position.set(0, 0.42, 0.31);
      bin.add(binLabel);
      bin.position.set(x - 0.25, 0, FRONT);
      bin.rotation.y = 0.15;
      g.add(bin);
      addItem(scene, items, {
        id: "w-defects", kind: "waste", key: "defects", letter: "D", group: g,
        hit: [1.5, 1.6, 2.7, x, 0.8, WASTE_Z + 0.75], haloAt: [x - 0.1, FRONT - 0.3], haloR: 1.0,
        badgeAt: [x, 2.35, WASTE_Z + 0.4],
      });
    }

    /* ---- O: Overproduction (a heap of products far beyond the order) ---- */
    {
      const g = new THREE.Group();
      const x = X(1);
      const layers = [[5, 3], [4, 2], [3, 1], [2, 1]];
      layers.forEach(([nx, nz], L) => {
        for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
          const p = Kit.product();
          p.position.set(x + (i - (nx - 1) / 2) * 0.31, TOP + L * 0.36, WASTE_Z + (k - (nz - 1) / 2) * 0.31);
          g.add(p);
        }
      });
      // spilled on the floor in front
      for (let i = 0; i < 9; i++) {
        const p = Kit.product();
        const tipped = i % 3 !== 0;
        p.position.set(x - 0.8 + Math.random() * 1.6, tipped ? 0.15 : 0, WASTE_Z + 0.95 + Math.random() * 0.9);
        if (tipped) p.rotation.set(Math.PI / 2, Math.random() * 3, 0);
        g.add(p);
      }
      // order sign: only 3 wanted
      const sg = Kit.sign([
        { t: "CUSTOMER ORDER", size: 56, weight: 700, color: "#1d3557" },
        { t: "3 units", size: 120, weight: 800, color: "#d62828" },
      ], 0.9, 0.55, { w: 700, h: 430, bg: "#f6f4ee", border: "#1d3557", borderWidth: 10, radius: 24, glow: 0.35 });
      sg.position.set(x + 0.75, 1.05, FRONT + 0.2);
      sg.rotation.y = -0.25;
      g.add(sg);
      g.add(cyl(0.025, 0.03, 0.8, mat(0x333333), 8, x + 0.75, 0.4, FRONT + 0.18));
      addItem(scene, items, {
        id: "w-over", kind: "waste", key: "overproduction", letter: "O", group: g,
        hit: [1.9, 2.0, 2.6, x, 1.0, WASTE_Z + 0.7], haloAt: [x, FRONT - 0.1], haloR: 1.05,
        badgeAt: [x, 2.7, WASTE_Z],
      });
    }

    /* ---- W: Waiting (hourglass + idle worker, line stopped) ---- */
    {
      const g = new THREE.Group();
      const x = X(2);
      const hg = new THREE.Group();
      const wood = mat(0x7a4a26, { roughness: 0.6 });
      hg.add(cyl(0.38, 0.38, 0.08, wood, 24, 0, 0.04, 0));
      hg.add(cyl(0.38, 0.38, 0.08, wood, 24, 0, 1.12, 0));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        hg.add(cyl(0.025, 0.025, 1.04, wood, 8, Math.cos(a) * 0.32, 0.58, Math.sin(a) * 0.32));
      }
      // plain transparent glass: physical "transmission" would re-render the whole scene every frame
      const glass = new THREE.MeshStandardMaterial({ color: 0xdff3ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 24, 1, true), glass); top.rotation.x = Math.PI; top.position.y = 0.83;
      const bot = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 24, 1, true), glass); bot.position.y = 0.33;
      hg.add(top, bot);
      const sand = mat(0xf0b44c, { roughness: 0.8 });
      const sTop = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 20), sand); sTop.rotation.x = Math.PI; sTop.position.y = 0.67;
      const sBot = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.22, 20), sand); sBot.position.y = 0.2;
      hg.add(sTop, sBot);
      hg.add(cyl(0.008, 0.008, 0.4, sand, 6, 0, 0.42, 0));
      hg.position.set(x - 0.55, 0, FRONT + 0.1);
      g.add(hg);
      // seated worker on a crate, waiting
      const crate = box(0.5, 0.42, 0.45, mat(0x9b7446, { roughness: 0.9 }), x + 0.45, 0.21, FRONT + 0.05);
      g.add(crate);
      const w = Kit.person({ pose: "sit", arms: "knees", vest: 0xff7a1a, hat: 0xffc629, shirt: 0x46566b });
      w.position.set(x + 0.45, 0, FRONT - 0.05);
      w.rotation.y = -0.3;
      g.add(w);
      // stop light on the belt
      const post = cyl(0.03, 0.03, 0.7, metal(0x666b72), 8, x, TOP + 0.35, WASTE_Z - 0.62);
      g.add(post);
      const lamp = sphere(0.09, mat(0xff2a1a, { emissive: 0xff2a1a, emissiveIntensity: 1.2 }), x, TOP + 0.75, WASTE_Z - 0.62);
      lamp.userData.noGlow = true;
      g.add(lamp);
      const stopSign = Kit.sign([{ t: "LINE STOPPED", size: 70, weight: 800, color: "#ffffff" }], 0.7, 0.16, { w: 640, h: 150, bg: "#b3261e", glow: 0.45 });
      stopSign.position.set(x, TOP + 0.55, WASTE_Z - 0.55);
      g.add(stopSign);
      addItem(scene, items, {
        id: "w-wait", kind: "waste", key: "waiting", letter: "W", group: g,
        hit: [1.8, 1.8, 2.8, x, 0.9, WASTE_Z + 0.65], haloAt: [x, FRONT], haloR: 1.05,
        badgeAt: [x, 2.35, WASTE_Z + 0.5],
      });
    }

    /* ---- N: Non-utilized talents/resources (covered idle machine + idle worker with an idea) ---- */
    {
      const g = new THREE.Group();
      const x = X(3);
      const tarpGeo = new THREE.RoundedBoxGeometry(1.0, 1.2, 0.8, 3, 0.18);
      const pos = tarpGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const k = (y + 0.6) / 1.2;
        pos.setX(i, pos.getX(i) * (1 + 0.12 * (1 - k)) + Math.sin(pos.getY(i) * 9 + pos.getZ(i) * 5) * 0.025 * (1 - k));
        pos.setZ(i, pos.getZ(i) * (1 + 0.12 * (1 - k)) + Math.cos(pos.getY(i) * 7 + pos.getX(i) * 6) * 0.025 * (1 - k));
      }
      tarpGeo.computeVertexNormals();
      const tarp = new THREE.Mesh(tarpGeo, mat(0x6e7f8f, { roughness: 0.95 }));
      tarp.position.set(x - 0.5, 0.6, FRONT + 0.1);
      tarp.castShadow = true;
      g.add(tarp);
      const idle = Kit.sign([{ t: "IDLE", size: 110, weight: 800, color: "#1d3557" }], 0.42, 0.18, { w: 420, h: 180, bg: "#ffc629", glow: 0.3 });
      idle.position.set(x - 0.5, 0.82, FRONT + 0.56);
      g.add(idle);
      const w = Kit.person({ arms: "crossed", vest: 0xff7a1a, hat: 0xffffff, shirt: 0x34495e, skin: 0x8d5a3b });
      w.position.set(x + 0.45, 0, FRONT);
      w.rotation.y = -0.35;
      g.add(w);
      // light bulb (an unused idea) above the worker
      const bulbG = new THREE.Group();
      const bulbM = new THREE.MeshStandardMaterial({ color: 0xfff2b0, roughness: 0.1, transparent: true, opacity: 0.85, emissive: 0xffd34d });
      bulbM.userData.glowScale = 2.2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), bulbM);
      bulb.position.y = 0.13;
      bulbG.add(bulb);
      bulbG.add(cyl(0.06, 0.055, 0.1, metal(0xb8bec6, 0.3), 12, 0, -0.02, 0));
      bulbG.position.set(x + 0.45, 2.05, FRONT);
      g.add(bulbG);
      addItem(scene, items, {
        id: "w-talent", kind: "waste", key: "talent", letter: "N", group: g,
        hit: [1.9, 2.4, 1.6, x, 1.2, FRONT], haloAt: [x, FRONT], haloR: 1.05,
        badgeAt: [x - 0.45, 2.15, FRONT - 0.2],
      });
    }

    /* ---- T: Transportation (forklift circling on a looping route) ---- */
    {
      const g = new THREE.Group();
      const x = X(4);
      const f = Props.forklift();
      f.position.set(x - 0.35, 0, FRONT + 0.35);
      f.rotation.y = 0.5;
      g.add(f);
      const load = Kit.carton(0.5, 0.4, 0.5, 0);
      load.position.set(x - 0.35 + Math.cos(0.5) * 1.35, 0.32, FRONT + 0.35 - Math.sin(0.5) * 1.35);
      load.rotation.y = 0.5;
      g.add(load);
      // dashed loop route on the floor
      const dashM = new THREE.MeshStandardMaterial({ color: 0xffc629, emissive: 0xffc629, emissiveIntensity: 0.4, roughness: 0.5 });
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const d = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.06), dashM);
        d.rotation.x = -Math.PI / 2;
        d.rotation.z = a + Math.PI / 2;
        d.position.set(x + Math.cos(a) * 1.05, 0.011, FRONT + 0.35 + Math.sin(a) * 0.75);
        g.add(d);
      }
      for (const a of [0.6, 2.7, 4.8]) { // arrowheads along the loop
        const ar = new THREE.Mesh(new THREE.CircleGeometry(0.11, 3), dashM);
        ar.rotation.x = -Math.PI / 2;
        ar.rotation.z = a + Math.PI;
        ar.position.set(x + Math.cos(a) * 1.05, 0.012, FRONT + 0.35 + Math.sin(a) * 0.75);
        g.add(ar);
      }
      addItem(scene, items, {
        id: "w-transport", kind: "waste", key: "transportation", letter: "T", group: g,
        hit: [2.2, 2.4, 1.9, x, 1.2, FRONT + 0.35], haloAt: [x, FRONT + 0.35], haloR: 1.2,
        badgeAt: [x, 2.85, FRONT + 0.2],
      });
    }

    /* ---- I: Inventory (an overloaded rack, boxes spilling) ---- */
    {
      const g = new THREE.Group();
      const x = X(5);
      const r = Props.rack(1.7, 2.1, 0.7, 4);
      r.position.set(x, 0, FRONT + 0.25);
      g.add(r);
      r.userData.shelves.forEach((y, L) => {
        for (let i = 0; i < 3; i++) {
          const c = Kit.carton(0.45, 0.4 + Math.random() * 0.12, 0.55, L + i);
          c.position.set(x - 0.55 + i * 0.55 + (Math.random() - 0.5) * 0.08, y, FRONT + 0.25 + (Math.random() - 0.5) * 0.1);
          c.rotation.y = (Math.random() - 0.5) * 0.4;
          g.add(c);
        }
      });
      for (let i = 0; i < 3; i++) { // piled on top, leaning
        const c = Kit.carton(0.45, 0.38, 0.5, i);
        c.position.set(x - 0.45 + i * 0.45, 2.15 + (i === 1 ? 0.38 : 0), FRONT + 0.25);
        c.rotation.set(0, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.25);
        g.add(c);
      }
      for (const [dx, dz, ry, rz] of [[-0.75, 0.75, 0.4, 0], [0.55, 0.95, -0.7, 0], [0.05, 1.05, 0.2, Math.PI / 2]]) {
        const c = Kit.carton(0.5, 0.4, 0.5, 2);
        c.position.set(x + dx, rz ? 0.25 : 0, FRONT + 0.25 + dz);
        c.rotation.set(0, ry, rz);
        g.add(c);
      }
      addItem(scene, items, {
        id: "w-inventory", kind: "waste", key: "inventory", letter: "I", group: g,
        hit: [1.9, 2.8, 1.8, x, 1.4, FRONT + 0.5], haloAt: [x, FRONT + 0.5], haloR: 1.15,
        badgeAt: [x, 3.2, FRONT + 0.25],
      });
    }

    /* ---- M: Motion (zig-zag footprints between far-apart stations) ---- */
    {
      const g = new THREE.Group();
      const x = X(6);
      const cab = new THREE.Group();
      cab.add(box(0.7, 1.1, 0.5, mat(0xc0392b, { roughness: 0.4, metalness: 0.3 }), 0, 0.55, 0));
      for (let i = 0; i < 4; i++) cab.add(box(0.66, 0.02, 0.02, metal(0x333333), 0, 0.2 + i * 0.25, 0.26));
      cab.position.set(x + 0.7, 0, FRONT + 1.1);
      cab.rotation.y = -0.4;
      g.add(cab);
      const stepM = new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.9, transparent: true, opacity: 0.85 });
      const stepGeo = new THREE.CircleGeometry(0.06, 12);
      const pts = [[x - 0.9, WASTE_Z + 0.75], [x - 0.2, FRONT + 0.6], [x - 0.75, FRONT + 1.1], [x + 0.4, FRONT - 0.2], [x + 0.6, FRONT + 0.8]];
      for (let s = 0; s < pts.length - 1; s++) {
        const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const n = Math.floor(len / 0.22);
        const dir = Math.atan2(bz - az, bx - ax);
        for (let i = 0; i < n; i++) {
          const k = i / n;
          const side = i % 2 ? 1 : -1;
          const f = new THREE.Mesh(stepGeo, stepM);
          f.rotation.x = -Math.PI / 2;
          f.rotation.z = -dir;
          f.scale.set(1.7, 0.75, 1);
          f.position.set(ax + (bx - ax) * k - Math.sin(dir) * 0.06 * side, 0.012, az + (bz - az) * k + Math.cos(dir) * 0.06 * side);
          g.add(f);
        }
      }
      const w = Kit.person({ walk: true, vest: 0xff7a1a, hat: 0xffc629, shirt: 0x5a3e7a });
      w.position.set(x - 0.15, 0, FRONT + 0.25);
      w.rotation.y = 0.9;
      g.add(w);
      addItem(scene, items, {
        id: "w-motion", kind: "waste", key: "motion", letter: "M", group: g,
        hit: [1.9, 2.1, 2.2, x, 1.05, FRONT + 0.4], haloAt: [x, FRONT + 0.4], haloR: 1.1,
        badgeAt: [x, 2.4, FRONT + 0.1],
      });
    }

    /* ---- E: Excess processing (an over-engineered, over-packaged product) ---- */
    {
      const g = new THREE.Group();
      const x = X(7);
      const gift = [mat(0xb5179e, { roughness: 0.4 }), mat(0x7209b7, { roughness: 0.4 }), mat(0x3a0ca3, { roughness: 0.4 })];
      const ribbon = mat(0xffd166, { roughness: 0.3, metalness: 0.5 });
      let y = TOP;
      [0.72, 0.56, 0.42].forEach((s, i) => {
        g.add(box(s, s * 0.55, s, gift[i], x, y + s * 0.275, WASTE_Z));
        g.add(box(s + 0.01, s * 0.55 + 0.01, 0.06, ribbon, x, y + s * 0.275, WASTE_Z, { cast: false }));
        g.add(box(0.06, s * 0.55 + 0.01, s + 0.01, ribbon, x, y + s * 0.275, WASTE_Z, { cast: false }));
        y += s * 0.55;
      });
      const gold = mat(0xd4a62a, { metalness: 0.95, roughness: 0.18 });
      const p = new THREE.Group();
      p.add(cyl(0.15, 0.15, 0.3, gold, 24, 0, 0.15, 0));
      p.add(cyl(0.155, 0.155, 0.05, mat(0xe63946, { metalness: 0.5, roughness: 0.3 }), 24, 0, 0.08, 0));
      p.add(cyl(0.155, 0.155, 0.05, mat(0x06d6a0, { metalness: 0.5, roughness: 0.3 }), 24, 0, 0.22, 0));
      p.add(cyl(0.11, 0.13, 0.06, gold, 24, 0, 0.33, 0));
      for (const [ax, az, h] of [[0.08, 0, 0.42], [-0.06, 0.06, 0.32], [-0.04, -0.08, 0.5]]) {
        p.add(cyl(0.008, 0.008, h, metal(0xdddddd, 0.2), 6, ax, 0.36 + h / 2, az));
        p.add(sphere(0.03, mat(0xe63946, { emissive: 0xe63946, emissiveIntensity: 0.5 }), ax, 0.36 + h, az, 10));
      }
      for (const s of [-1, 1]) { // side fins nobody asked for
        const fin = box(0.18, 0.14, 0.02, mat(0x06d6a0, { metalness: 0.4 }), s * 0.22, 0.17, 0);
        fin.rotation.z = s * 0.3;
        p.add(fin);
      }
      p.position.set(x, y, WASTE_Z);
      g.add(p);
      // bow on top of the bottom box (two tori)
      for (const s of [-1, 1]) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 20), ribbon);
        t.position.set(x + s * 0.22, TOP + 0.42, WASTE_Z + 0.37);
        t.rotation.y = s * 0.5;
        g.add(t);
      }
      const spec = Kit.sign([
        { t: "SPEC: +14 FEATURES", size: 52, weight: 800, color: "#7209b7" },
        { t: "3 LAYERS OF PACKAGING", size: 44, weight: 700, color: "#3a0ca3" },
      ], 0.95, 0.34, { w: 760, h: 270, bg: "#f6f0ff", border: "#b5179e", borderWidth: 8, radius: 20, glow: 0.35 });
      spec.position.set(x + 0.1, 0.72, FRONT - 0.15);
      spec.rotation.x = -0.25;
      g.add(spec);
      g.add(box(0.04, 0.6, 0.04, mat(0x333333), x + 0.1, 0.3, FRONT - 0.2));
      for (let i = 0; i < 5; i++) {
        const sp = Kit.glowSprite(0xffe7a0, 0.25, 0.9);
        sp.position.set(x + (Math.random() - 0.5) * 0.6, y + 0.2 + Math.random() * 0.5, WASTE_Z + (Math.random() - 0.5) * 0.4);
        g.add(sp);
      }
      addItem(scene, items, {
        id: "w-process", kind: "waste", key: "processing", letter: "E", group: g,
        hit: [1.6, 2.6, 2.4, x, 1.3, WASTE_Z + 0.6], haloAt: [x, FRONT - 0.3], haloR: 1.0,
        badgeAt: [x, 3.05, WASTE_Z],
      });
    }

    /* ---- a worker inspecting the line at the far end, between belts ---- */
    const inspector = Kit.person({ arms: "clip", clipboard: true, vest: 0xff7a1a, hat: 0xffffff, shirt: 0x2c3e50 });
    inspector.position.set(-9.4, 0, WASTE_Z - 1.0);
    inspector.rotation.y = 0.9;
    scene.add(inspector);
  }

  return {
    build, addItem, HALL, WASTE_Z, EFF_Z, BELT_X0, BELT_X1, BELT_CX, BELT_L,
    COLORS: { AMBER, GREEN, CYAN, VIOLET },
  };
})();
