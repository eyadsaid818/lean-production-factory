/* =========================================================================
   FACTORY · STAGE 2
   Feature 2: the efficiency conveyor (clean, orderly) beside the waste belt,
   with 4 measuring machines and the efficiency board.
   Methods: the managers' balcony (Kaizen + JIT managers), the JIT delivery
   truck arriving at the belt and the messy just-in-case stockpile.
   Plugs into Factory.build() through Factory.stage2(scene, items).
   ========================================================================= */
(function () {
  const { mat, metal, box, cyl, sphere, canvasTex } = Kit;
  const F = Factory;
  const { EFF_Z, BELT_X0, BELT_CX, BELT_L } = F;
  const { CYAN, VIOLET, AMBER } = F.COLORS;

  F.stage2 = function (scene, items) {
    buildEfficiency(scene, items);
    buildBalcony(scene, items);
    buildDelivery(scene, items);
  };

  /* =====================================================================
     FEATURE 2: EFFICIENCY CONVEYOR
     ===================================================================== */
  function buildEfficiency(scene, items) {
    const belt = Props.conveyor({ length: BELT_L, width: 1.1, guard: 0x2ecc71, frameColor: 0xdfe5ea, motorColor: 0x1f8fbf });
    belt.position.set(BELT_CX, 0, EFF_Z);
    scene.add(belt);
    const TOP = belt.userData.topY;
    const MX = [-7, -3, 1, 5];

    // products: evenly spaced, identical orientation (flow runs right → left)
    for (let x = BELT_X0 + 0.5; x < BELT_X0 + BELT_L - 0.3; x += 0.85) {
      if (MX.some((m) => Math.abs(x - m) < 1.2)) continue;
      const p = Kit.product();
      p.position.set(x, TOP, EFF_Z);
      scene.add(p);
    }

    // clean, marked zone around the belt (white tape) + green worker boxes
    const tapeW = new THREE.MeshStandardMaterial({ color: 0xf2f4f5, roughness: 0.5 });
    const tapeG = new THREE.MeshStandardMaterial({ color: 0x2ecc71, roughness: 0.5, emissive: 0x2ecc71, emissiveIntensity: 0.2 });
    function tape(x, z, w, d, m) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
      s.rotation.x = -Math.PI / 2;
      s.position.set(x, 0.007, z);
      s.receiveShadow = true;
      scene.add(s);
    }
    const zx0 = BELT_X0 - 0.4, zx1 = BELT_X0 + BELT_L + 0.4, zz0 = EFF_Z - 2.0, zz1 = EFF_Z + 1.25;
    tape((zx0 + zx1) / 2, zz0, zx1 - zx0, 0.08, tapeW);
    tape(zx0, (zz0 + zz1) / 2, 0.08, zz1 - zz0, tapeW);
    tape(zx1, (zz0 + zz1) / 2, 0.08, zz1 - zz0, tapeW);

    for (const x of [-5, -1, 3]) {
      const z = EFF_Z - 1.15;
      tape(x, z - 0.45, 0.9, 0.05, tapeG); tape(x, z + 0.45, 0.9, 0.05, tapeG);
      tape(x - 0.45, z, 0.05, 0.9, tapeG); tape(x + 0.45, z, 0.05, 0.9, tapeG);
      const w = Kit.person({ arms: "work", vest: 0x9be15d, hat: 0xffffff, shirt: 0x2c3e50, skin: [0xd9a37c, 0x8d5a3b, 0xf1c9a5][(x + 5) / 4] });
      w.position.set(x, 0, z);
      scene.add(w);
    }
    // tidy tool shadow board behind the line
    const toolBoard = Kit.sign([{ t: "5S · A PLACE FOR EVERYTHING", size: 44, weight: 800, color: "#1d3557" }], 2.2, 1.1, {
      w: 1000, h: 500, bg: "#f4f6f7", border: "#2ecc71", borderWidth: 10, radius: 18, glow: 0.3, top: 30,
      after(g) { // tool outlines with tools in place
        g.strokeStyle = "#1d3557"; g.lineWidth = 5; g.fillStyle = "#3d4b5c";
        const xs = [150, 330, 510, 690, 850];
        xs.forEach((x, i) => {
          g.strokeRect(x - 60, 150, 120, 300);
          g.fillRect(x - (i % 2 ? 14 : 22), 180, i % 2 ? 28 : 44, 240);
          g.beginPath(); g.arc(x, 180, i % 2 ? 26 : 34, 0, 7); g.fill();
        });
      },
    });
    toolBoard.position.set(-9.2, 1.6, EFF_Z - 2.3);
    scene.add(toolBoard);
    scene.add(box(2.3, 1.2, 0.06, mat(0x2a2e34), -9.2, 1.6, EFF_Z - 2.34));
    for (const s of [-1, 1]) scene.add(box(0.06, 1.6, 0.06, mat(0x2a2e34), -9.2 + s * 1.05, 0.8, EFF_Z - 2.34));

    /* ---- the 4 efficiency machines ---- */
    CONTENT.machines.forEach((m, i) => {
      const x = MX[i];
      const g = new THREE.Group();
      const body = mat(0xe9eef2, { roughness: 0.32, metalness: 0.35, unique: true });
      const dark = mat(0x26303b, { roughness: 0.4, metalness: 0.5 });
      const W = 1.8, H = 2.05;
      for (const s of [-1, 1]) g.add(box(W, H, 0.45, body, x, H / 2, EFF_Z + s * 0.88, { round: 0.06 }));
      g.add(box(W, 0.7, 2.2, body, x, H - 0.35, EFF_Z, { round: 0.06 }));
      g.add(box(W - 0.2, 0.06, 1.3, dark, x, TOP + 0.62, EFF_Z, { cast: false })); // tunnel lip
      const accent = mat(0x38c6ff, { emissive: 0x38c6ff, emissiveIntensity: 0.8, roughness: 0.3 });
      accent.userData.glowScale = 2;
      g.add(box(W + 0.01, 0.07, 0.03, accent, x, 0.32, EFF_Z + 1.11, { cast: false }));
      g.add(box(W + 0.01, 0.07, 0.03, accent, x, H - 0.05, EFF_Z + 1.11, { cast: false }));
      // screen on the camera-facing side
      g.add(box(1.56, 1.06, 0.04, dark, x, 1.22, EFF_Z + 1.11));
      const up = m.key !== "cost";
      const screen = Kit.sign([
        { t: m.name, size: 66, weight: 800, color: "#eaf8ff" },
        { t: m.unit, size: 44, weight: 600, color: "#38c6ff" },
      ], 1.46, 0.96, {
        w: 900, h: 590, bg: "#0c1a26", glow: 0.9, top: 40,
        after(gg) {
          const base = 520, bw = 70;
          for (let k = 0; k < 5; k++) {
            const hgt = up ? 60 + k * 50 : 260 - k * 50;
            gg.fillStyle = k === 4 ? "#38c6ff" : "rgba(56,198,255,0.35)";
            gg.fillRect(230 + k * 95, base - hgt, bw, hgt);
          }
          gg.fillStyle = up ? "#37d67a" : "#37d67a";
          gg.font = `800 40px ${Kit.FONT}`; gg.textAlign = "left";
          gg.fillText(up ? "▲ higher = more efficient" : "▼ lower = more efficient", 230, 300 - 20 + (up ? 0 : 0));
        },
      });
      screen.position.set(x, 1.22, EFF_Z + 1.135);
      g.add(screen);
      // stack light: green lit, amber + red off (running normally)
      const sx = x + 0.62, sz = EFF_Z + 0.6;
      g.add(cyl(0.02, 0.02, 0.16, metal(0x9aa3ad, 0.3), 8, sx, H + 0.08, sz));
      [[0x37d67a, 1.6], [0xffb21f, 0.05], [0xff3b30, 0.05]].forEach(([c, e], k) => {
        const seg = cyl(0.055, 0.055, 0.09, mat(c, { emissive: c, emissiveIntensity: e, roughness: 0.3 }), 14, sx, H + 0.21 + k * 0.095, sz);
        seg.userData.noGlow = true;
        g.add(seg);
      });
      g.add(cyl(0.058, 0.058, 0.02, dark, 14, sx, H + 0.47, sz));
      const lg = Kit.glowSprite(0x37d67a, 0.55, 0.75); lg.position.set(sx, H + 0.21, sz); g.add(lg);
      // side control panel with buttons and an e-stop
      const pnl = box(0.34, 0.5, 0.16, mat(0xd5dbe1, { roughness: 0.4, metalness: 0.3 }), x + W / 2 + 0.17, 1.05, EFF_Z + 0.95, { round: 0.03 });
      g.add(pnl);
      g.add(box(0.04, 0.6, 0.04, dark, x + W / 2 + 0.17, 0.5, EFF_Z + 0.95));
      [[0x37d67a, 0.06], [0xffb21f, -0.06]].forEach(([c, dy]) => {
        const b = cyl(0.03, 0.03, 0.03, mat(c, { emissive: c, emissiveIntensity: 0.5 }), 12, x + W / 2 + 0.11, 1.12 + dy, EFF_Z + 1.04);
        b.rotation.x = Math.PI / 2; b.userData.noGlow = true; g.add(b);
      });
      const es = cyl(0.045, 0.04, 0.045, mat(0xd62828, { roughness: 0.35 }), 16, x + W / 2 + 0.23, 1.06, EFF_Z + 1.05);
      es.rotation.x = Math.PI / 2;
      g.add(es);
      g.add(box(0.12, 0.12, 0.01, mat(0xffc629), x + W / 2 + 0.23, 1.06, EFF_Z + 1.032, { cast: false }));
      // panel seams, plinth, nameplate, cable conduit
      for (const sx2 of [-W / 2 + 0.12, W / 2 - 0.12]) g.add(box(0.012, H - 0.3, 0.01, dark, x + sx2, H / 2 + 0.05, EFF_Z + 1.112, { cast: false }));
      g.add(box(W + 0.08, 0.08, 2.28, dark, x, 0.04, EFF_Z, { cast: false }));
      g.add(box(0.5, 0.09, 0.01, metal(0xb8bec6, 0.25), x, 1.86, EFF_Z + 1.113, { cast: false }));
      const conduit = cyl(0.035, 0.035, H + 0.1, mat(0x2a2e34, { roughness: 0.6 }), 8, x - W / 2 + 0.2, (H + 0.1) / 2, EFF_Z - 1.15);
      g.add(conduit);
      // vents on top
      for (let k = 0; k < 4; k++) g.add(box(0.9, 0.03, 0.06, dark, x - 0.2, H + 0.01, EFF_Z - 0.5 + k * 0.18, { cast: false }));

      F.addItem(scene, items, {
        id: "m-" + m.key, kind: "machine", key: m.key, label: m.name, group: g, color: CYAN,
        letter: String(i + 1), badgeFill: "#38c6ff", badgeAt: [x, 2.65, EFF_Z + 0.6], badgeSize: 0.5,
        hit: [2.0, 2.3, 2.4, x, 1.15, EFF_Z], haloAt: [x, EFF_Z + 1.55], haloR: 1.1,
        phase: i * 1.3, period: 5.6, flashGain: 0.55, foundColor: 0x37d67a,
      });
    });

    /* ---- the efficiency board (at the start of the belt, like the waste sign) ---- */
    const g = new THREE.Group();
    const board = Kit.sign([
      { t: "FEATURE 2", size: 46, weight: 700, color: "#1f8fbf", spacing: 8 },
      { t: "GREATER EFFICIENCY", size: 92, weight: 800, color: "#0f2236" },
      { t: "More output from the same or fewer inputs", size: 40, weight: 600, color: "#3d4b5c", lh: 1.7 },
      { t: "IMPROVED THROUGH", size: 34, weight: 800, color: "#1f8fbf", spacing: 6, lh: 1.6 },
      { t: "①  Motivation in the workplace", size: 46, weight: 700, color: "#0f2236", lh: 1.45 },
      { t: "②  Technology & capital equipment", size: 46, weight: 700, color: "#0f2236", lh: 1.45 },
      { t: "③  Training & development", size: 46, weight: 700, color: "#0f2236", lh: 1.45 },
    ], 2.9, 1.95, { w: 1400, h: 940, bg: "#f7fafc", border: "#38c6ff", borderWidth: 12, radius: 26, glow: 0.4 });
    board.position.y = 2.0;
    g.add(board);
    const frame = mat(0x2a2e34, { metalness: 0.5, roughness: 0.4 });
    g.add(box(3.0, 2.05, 0.05, frame, 0, 2.0, -0.04));
    for (const s of [-1, 1]) {
      g.add(box(0.07, 3.0, 0.07, frame, s * 1.35, 1.5, -0.05));
      g.add(box(0.07, 0.07, 0.7, frame, s * 1.35, 0.04, -0.05));
    }
    g.position.set(BELT_X0 - 0.55, 0, EFF_Z + 0.75);
    g.rotation.y = 0.55;
    F.addItem(scene, items, {
      id: "eff-board", kind: "board", key: "efficiency", label: "Efficiency board", group: g, color: CYAN,
      hit: [3.0, 3.0, 0.5, 0, 1.6, 0], haloAt: [BELT_X0 - 0.3, EFF_Z + 1.35], haloR: 1.4,
      phase: 2.2, period: 6.5, flashGain: 0.35, foundColor: CYAN,
    });
  }

  /* =====================================================================
     MANAGERS' BALCONY (elevated walkway along the back wall)
     ===================================================================== */
  const BY = 4.2, BX0 = -8, BX1 = 5.5, BZ0 = -11, BZ1 = -8;

  function buildBalcony(scene, items) {
    const W = BX1 - BX0, D = BZ1 - BZ0, cx = (BX0 + BX1) / 2, cz = (BZ0 + BZ1) / 2;
    const steel = mat(0x4a5562, { metalness: 0.6, roughness: 0.4 });
    const yellow = mat(0xe0a91a, { metalness: 0.35, roughness: 0.45 });

    // deck with anti-slip plate texture
    const plateTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#5c6672"; g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,0.12)";
      for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) { g.save(); g.translate(x + 8, y + 8); g.rotate(((x + y) / 32) % 2 ? 0.8 : -0.8); g.fillRect(-7, -2, 14, 4); g.restore(); }
    }, { repeat: [W / 1.2, D / 1.2] });
    scene.add(box(W, 0.25, D, mat(0xffffff, { map: plateTex, metalness: 0.5, roughness: 0.55 }), cx, BY - 0.125, cz));
    scene.add(box(W, 0.4, 0.22, steel, cx, BY - 0.45, BZ1 - 0.1));
    for (const x of [BX0 + 0.3, -3, 1.5, BX1 - 0.3]) scene.add(box(0.3, BY - 0.25, 0.3, yellow, x, (BY - 0.25) / 2, BZ1 - 0.2));

    // glass railing with steel top rail
    const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.3, depthWrite: false });
    scene.add(box(W, 1.0, 0.04, glass, cx, BY + 0.55, BZ1, { cast: false }));
    scene.add(box(W, 0.06, 0.08, metal(0xc5ccd3, 0.25), cx, BY + 1.07, BZ1));
    for (let x = BX0; x <= BX1 + 0.01; x += W / 8) scene.add(box(0.05, 1.05, 0.05, metal(0xc5ccd3, 0.25), x, BY + 0.53, BZ1));
    // side railing at the right end
    scene.add(box(0.04, 1.0, D, glass, BX1, BY + 0.55, cz, { cast: false }));
    scene.add(box(0.08, 0.06, D, metal(0xc5ccd3, 0.25), BX1, BY + 1.07, cz));
    // railing sign
    const rs = Kit.sign([
      { t: "MANAGERS' BALCONY", size: 70, weight: 800, color: "#ffffff", spacing: 6 },
      { t: "Methods of lean production: Kaizen · JIT", size: 40, weight: 600, color: "#d6c8ff" },
    ], 3.6, 0.62, { w: 1300, h: 225, bg: "#3b2a6b", glow: 0.5, radius: 18 });
    rs.position.set(cx - 0.4, BY + 0.5, BZ1 + 0.04);
    scene.add(rs);

    // stairs up from the floor on the left
    const SZ = -9.55, steps = 14, rise = BY / steps, run = 0.32, sx0 = BX0 - steps * run;
    for (let i = 0; i < steps; i++) {
      scene.add(box(run + 0.02, 0.06, 1.2, steel, sx0 + run / 2 + i * run, (i + 1) * rise - 0.03, SZ));
    }
    const len = Math.hypot(steps * run, BY), ang = Math.atan2(BY, steps * run);
    for (const s of [-1, 1]) {
      const str = box(len, 0.22, 0.06, yellow, sx0 + (steps * run) / 2, BY / 2 - 0.05, SZ + s * 0.62);
      str.rotation.z = ang;
      scene.add(str);
      const rail = box(len, 0.05, 0.05, metal(0xc5ccd3, 0.25), sx0 + (steps * run) / 2, BY / 2 + 1.0, SZ + s * 0.62);
      rail.rotation.z = ang;
      scene.add(rail);
    }

    // under the balcony: lockers + office door
    for (let i = 0; i < 8; i++) {
      scene.add(box(0.5, 1.9, 0.5, mat(i % 2 ? 0x3d6fa8 : 0x356196, { metalness: 0.4, roughness: 0.4 }), -6.5 + i * 0.52, 0.95, BZ0 + 0.3));
    }
    const officeDoor = Kit.sign([{ t: "OFFICE", size: 90, weight: 800, color: "#ffffff" }], 1.2, 2.2, { w: 400, h: 740, bg: "#2a3442", glow: 0.25 });
    officeDoor.position.set(0.8, 1.1, BZ0 + 0.02);
    scene.add(officeDoor);

    /* ---- Kaizen corner: improvement board + suggestion box ---- */
    const kb = Kit.sign([
      { t: "KAIZEN  改善", size: 80, weight: 800, color: "#3b2a6b" },
      { t: "'change for the better'", size: 42, weight: 600, color: "#6b5aa6", italic: true },
    ], 2.6, 1.5, {
      w: 1040, h: 600, bg: "#f7f4ff", border: "#b18cff", borderWidth: 12, radius: 24, glow: 0.35, top: 34,
      after(g) { // small incremental steps
        g.fillStyle = "#b18cff";
        for (let k = 0; k < 8; k++) g.fillRect(170 + k * 88, 540 - (k + 1) * 34, 88, (k + 1) * 34);
        g.strokeStyle = "#3b2a6b"; g.lineWidth = 6;
        g.beginPath(); g.moveTo(170, 520); g.lineTo(880, 255); g.stroke();
        g.fillStyle = "#3b2a6b"; g.font = `700 34px ${Kit.FONT}`; g.textAlign = "left";
        g.fillText("small, incremental steps", 200, 300);
      },
    });
    kb.position.set(-6.4, BY + 1.75, BZ0 + 0.03);
    scene.add(kb);
    const ideas = new THREE.Group();
    ideas.add(box(0.5, 0.45, 0.4, mat(0xb18cff, { roughness: 0.4 }), 0, 1.0, 0));
    ideas.add(box(0.3, 0.03, 0.06, mat(0x1b1630), 0, 1.225, 0.05, { cast: false }));
    ideas.add(box(0.06, 0.78, 0.06, steel, 0, 0.39, 0));
    const ideasLabel = Kit.sign([{ t: "IDEAS", size: 90, weight: 800, color: "#ffffff" }], 0.4, 0.14, { w: 400, h: 140, bg: "#3b2a6b", glow: 0.3 });
    ideasLabel.position.set(0, 1.05, 0.205);
    ideas.add(ideasLabel);
    ideas.position.set(-3.0, BY, -8.75);
    scene.add(ideas);

    /* ---- JIT corner: delivery schedule screen ---- */
    const js = Kit.sign([
      { t: "JIT DELIVERY SCHEDULE", size: 54, weight: 800, color: "#eae2ff", spacing: 2 },
      { t: "Materials arrive exactly when needed", size: 36, weight: 600, color: "#b18cff" },
    ], 2.4, 1.3, {
      w: 1000, h: 540, bg: "#17122b", glow: 0.8, top: 40,
      after(g) {
        g.strokeStyle = "rgba(177,140,255,0.5)"; g.lineWidth = 4;
        g.beginPath(); g.moveTo(90, 380); g.lineTo(910, 380); g.stroke();
        for (let k = 0; k < 6; k++) {
          const x = 130 + k * 150;
          g.fillStyle = k < 3 ? "#37d67a" : "#b18cff";
          g.beginPath(); g.arc(x, 380, 16, 0, 7); g.fill();
          g.fillStyle = "#cfc4f2"; g.font = `600 28px ${Kit.FONT}`; g.textAlign = "center";
          g.fillText(["08:00", "10:00", "12:00", "14:00", "16:00", "18:00"][k], x, 440);
        }
        g.fillStyle = "#37d67a"; g.font = `700 30px ${Kit.FONT}`;
        g.fillText("small, regular orders · no buffer stock", 500, 490);
      },
    });
    js.position.set(4.0, BY + 1.75, BZ0 + 0.03);
    scene.add(js);

    /* ---- the two managers ---- */
    const managers = [
      { key: "kaizen", label: "Kaizen Manager", x: -4.6, suit: 0x2b2f5a, tie: 0xb18cff, skin: 0xc68a5e, hair: 0x1d1410, arms: "point" },
      { key: "jit", label: "JIT Manager", x: 2.4, suit: 0x33363d, tie: 0x7b5cff, skin: 0xf1c9a5, hair: 0x6b4a2b, arms: "clip", clipboard: true },
    ];
    managers.forEach((m, i) => {
      const g = new THREE.Group();
      const p = Kit.person({ shirt: m.suit, pants: m.suit, tie: m.tie, skin: m.skin, hair: m.hair, arms: m.arms, clipboard: m.clipboard });
      p.scale.setScalar(1.08);
      g.add(p);
      g.position.set(m.x, BY, -8.75);
      g.rotation.y = i === 0 ? 0.25 : -0.15;
      F.addItem(scene, items, {
        id: "mgr-" + m.key, kind: "manager", key: m.key, label: m.label, group: g, color: VIOLET,
        labelAt: [m.x, BY + 2.35, -8.75], labelColor: "violet",
        hit: [1.2, 2.3, 1.2, 0, 1.05, 0], haloAt: [m.x, -8.75], haloY: BY + 0.02, haloR: 0.85,
        phase: i * 2.1, period: 5.0, flashGain: 0.5, foundColor: VIOLET,
      });
    });
  }

  /* =====================================================================
     JIT DELIVERY TRUCK (arriving at the belt) + JUST-IN-CASE STOCKPILE
     ===================================================================== */
  function buildDelivery(scene, items) {
    const back = F.HALL.z0;
    const DX = 9.2; // loading door centre

    // loading door in the back wall: frame, hazard posts, daylight beyond
    const day = canvasTex(256, 256, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, "#bcd8f2"); grd.addColorStop(0.62, "#f3dcc0"); grd.addColorStop(0.63, "#8a8478"); grd.addColorStop(1, "#6f6a60");
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
    });
    const opening = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 4.6), new THREE.MeshBasicMaterial({ map: day }));
    opening.position.set(DX, 2.3, back + 0.03);
    scene.add(opening);
    const frameM = mat(0x2a2e34, { metalness: 0.5, roughness: 0.4 });
    scene.add(box(4.2, 0.3, 0.25, frameM, DX, 4.75, back + 0.12));
    const roll = cyl(0.32, 0.32, 4.0, metal(0x8d949c, 0.4), 18, DX, 4.45, back + 0.4); // rolled-up door
    roll.rotation.z = Math.PI / 2;
    scene.add(roll);
    const hazard = canvasTex(64, 256, (g, w, h) => {
      g.fillStyle = "#ffc629"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#151515";
      for (let y = -64; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 32); g.lineTo(w, y + 64); g.lineTo(0, y + 32); g.fill(); }
    }, { repeat: [1, 3] });
    for (const s of [-1, 1]) scene.add(box(0.25, 4.6, 0.25, mat(0xffffff, { map: hazard, roughness: 0.5 }), DX + s * 2.0, 2.3, back + 0.12));

    // the truck has reversed in: rear at z = -6, cab outside the hall
    const truck = Props.truck({ open: true, title: "JIT SUPPLY", sub: "Right parts · Right time", cab: 0xd8372f, stripe: "#b18cff" });
    const rearZ = -6.0;
    truck.position.set(DX, 0, rearZ - truck.userData.rearZ);
    const fy = truck.userData.floorY + 0.06;
    for (let i = 0; i < 4; i++) { // neat load at the rear of the trailer
      const c = Kit.carton(0.55, 0.45, 0.55, i);
      c.position.set(-0.45 + (i % 2) * 0.9, fy + (i > 1 ? 0.45 : 0), truck.userData.rearZ - 0.6);
      truck.add(c);
    }
    // roller conveyor from the truck to the start of the efficiency belt
    const roller = new THREE.Group();
    const RL = 3.7;
    for (const s of [-1, 1]) roller.add(box(0.05, 0.1, RL, metal(0x9aa3ad, 0.3), s * 0.38, 0, RL / 2));
    for (let i = 0; i < 16; i++) {
      const r = cyl(0.04, 0.04, 0.74, metal(0xc5ccd3, 0.25), 10, 0, 0.02, 0.15 + i * (RL - 0.3) / 15);
      r.rotation.z = Math.PI / 2;
      roller.add(r);
    }
    for (const z of [0.3, RL - 0.3]) for (const s of [-1, 1]) roller.add(box(0.05, 1.0, 0.05, metal(0x3b424c, 0.5), s * 0.38, -0.5, z));
    const tilt = Math.atan2(fy - 0.08 - 0.95, RL); // slopes down from the truck floor to belt height
    roller.position.set(DX - 0.6, fy - 0.08, rearZ + 0.05);
    roller.rotation.x = tilt;
    scene.add(roller);
    const onRoller = Kit.carton(0.5, 0.4, 0.5, 1);
    onRoller.position.set(DX - 0.6, fy - 0.08 - 1.8 * Math.sin(tilt) + 0.06, rearZ + 0.05 + 1.8 * Math.cos(tilt));
    onRoller.rotation.x = tilt;
    scene.add(onRoller);

    // painted JIT arrow on the floor beside the roller
    const arrowTex = canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = "#b18cff";
      for (let k = 0; k < 4; k++) { const x = 40 + k * 115; g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 70, h / 2); g.lineTo(x, h - 20); g.lineTo(x + 30, h / 2); g.fill(); }
    });
    const arrow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshStandardMaterial({ map: arrowTex, transparent: true, roughness: 0.6, emissive: 0xb18cff, emissiveIntensity: 0.3, emissiveMap: arrowTex }));
    arrow.rotation.x = -Math.PI / 2; arrow.rotation.z = Math.PI / 2;
    arrow.position.set(DX + 1.0, 0.012, rearZ + 2.0);
    scene.add(arrow);

    // JIT sign
    const sg = new THREE.Group();
    const jitSign = Kit.sign([
      { t: "JUST-IN-TIME", size: 84, weight: 800, color: "#ffffff" },
      { t: "Delivered exactly when needed", size: 44, weight: 600, color: "#e3d8ff" },
      { t: "no buffer stock", size: 40, weight: 700, color: "#37d67a" },
    ], 1.7, 0.85, { w: 1000, h: 500, bg: "#3b2a6b", radius: 24, glow: 0.5 });
    jitSign.position.y = 1.6;
    sg.add(jitSign);
    sg.add(box(0.06, 1.6, 0.06, frameM, 0, 0.8, -0.04));
    sg.position.set(DX + 2.1, 0, -4.0);
    sg.rotation.y = -0.35;
    scene.add(sg);

    const truckGroup = new THREE.Group();
    truckGroup.add(truck);
    F.addItem(scene, items, {
      id: "truck", kind: "truck", key: "truck", label: "JIT delivery", group: truckGroup, color: VIOLET,
      labelAt: [DX, 4.6, rearZ - 1.2], labelColor: "violet",
      hit: [2.9, 4.2, 5.2, DX, 2.1, rearZ - 2.6], haloAt: [DX, rearZ + 0.3], haloR: 1.7,
      phase: 1.1, period: 6.0, flashGain: 0.35, foundColor: VIOLET,
    });

    /* ---- the just-in-case stockpile: big, messy, beside the truck ---- */
    const pile = new THREE.Group();
    const PX = 14.0, PZ = -6.6;
    let shade = 0;
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (const [ox, oz] of [[-1.1, -1.8], [0.4, -1.6], [-0.9, 0.0], [0.6, 0.2], [-0.4, 1.8], [1.0, 1.9]]) {
      const pal = Kit.pallet(1.2, 1.0);
      pal.position.set(PX + ox, 0, PZ + oz);
      pal.rotation.y = rnd(-0.25, 0.25);
      pile.add(pal);
      const col = new THREE.Group();
      const n = 3 + Math.floor(Math.random() * 4);
      let y = 0.155;
      for (let k = 0; k < n; k++) {
        const h = rnd(0.35, 0.5);
        for (const [cx, cz] of [[-0.28, -0.24], [0.28, 0.24], [0.28, -0.24], [-0.28, 0.24]]) {
          if (k > 2 && Math.random() < 0.35) continue;
          const c = Kit.carton(0.52, h, 0.46, shade++);
          c.position.set(cx + rnd(-0.05, 0.05), y, cz + rnd(-0.05, 0.05));
          c.rotation.y = rnd(-0.18, 0.18);
          col.add(c);
        }
        y += h;
      }
      col.position.set(PX + ox, 0, PZ + oz);
      col.rotation.set(rnd(-0.05, 0.05), rnd(-0.3, 0.3), rnd(-0.06, 0.06));
      pile.add(col);
    }
    for (let k = 0; k < 6; k++) { // fallen boxes
      const c = Kit.carton(0.5, 0.42, 0.46, k);
      const tip = Math.random() < 0.6;
      c.position.set(PX + rnd(-2, 1.6), tip ? 0.23 : 0, PZ + rnd(-2.6, 3.2));
      c.rotation.set(tip ? Math.PI / 2 : 0, rnd(0, 3), 0);
      pile.add(c);
    }
    // dusty tarp half-covering one stack
    const tarpGeo = new THREE.PlaneGeometry(1.9, 1.7, 12, 12);
    const tp = tarpGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) tp.setZ(i, Math.sin(tp.getX(i) * 4) * 0.06 + Math.cos(tp.getY(i) * 5) * 0.05);
    tarpGeo.computeVertexNormals();
    const tarp = new THREE.Mesh(tarpGeo, mat(0x55708a, { side: THREE.DoubleSide, roughness: 0.95 }));
    tarp.rotation.set(-Math.PI / 2 + 0.35, 0, 0.3);
    tarp.position.set(PX - 0.9, 1.85, PZ + 0.1);
    tarp.castShadow = true;
    pile.add(tarp);
    // "out of date" stickers
    for (const [ox, oy, oz] of [[-1.1, 1.0, -1.5], [0.6, 0.7, 0.45], [-0.4, 1.3, 2.05]]) {
      const st = Kit.sign([{ t: "OUT OF DATE", size: 60, weight: 800, color: "#fff" }], 0.4, 0.12, { w: 480, h: 140, bg: "#d62828", glow: 0.3 });
      st.position.set(PX + ox, oy, PZ + oz + 0.26);
      st.rotation.z = rnd(-0.2, 0.2);
      pile.add(st);
    }
    // crooked sign
    const jic = new THREE.Group();
    const jicSign = Kit.sign([
      { t: "JUST-IN-CASE", size: 80, weight: 800, color: "#1d1503" },
      { t: "STOCKPILE", size: 80, weight: 800, color: "#1d1503" },
      { t: "Not lean: storage costs · tied-up cash", size: 34, weight: 700, color: "#5b3a00" },
    ], 1.7, 0.95, { w: 900, h: 500, bg: "#ffb21f", stripe: true, stripeH: 34, glow: 0.45, top: 70 });
    jicSign.position.y = 1.75;
    jicSign.rotation.z = -0.07;
    jic.add(jicSign);
    jic.add(box(0.06, 1.7, 0.06, frameM, -0.5, 0.85, -0.04));
    jic.add(box(0.06, 1.6, 0.06, frameM, 0.5, 0.8, -0.04));
    jic.position.set(PX - 1.4, 0, PZ + 3.6);
    jic.rotation.y = -0.45;
    pile.add(jic);

    F.addItem(scene, items, {
      id: "stockpile", kind: "stockpile", key: "stockpile", label: "Just-in-case stockpile", group: pile, color: AMBER,
      labelAt: [PX, 3.7, PZ], labelColor: "amber",
      hit: [4.0, 3.4, 6.6, PX, 1.7, PZ + 0.4], haloAt: [PX, PZ + 0.3], haloR: 2.6,
      phase: 3.4, period: 6.0, flashGain: 0.3, foundColor: AMBER,
    });
  }
})();
