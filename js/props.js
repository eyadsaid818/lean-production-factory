/* =========================================================================
   PROPS: larger reusable models (conveyor, truck, forklift, racks, lamps).
   ========================================================================= */
const Props = (function () {
  const { mat, metal, box, cyl, canvasTex } = Kit;

  /* ---------- conveyor belt running along local X ---------- */
  function conveyor(o) {
    const L = o.length, W = o.width || 1.1, H = o.height || 0.85;
    const g = new THREE.Group();
    const frameM = o.frameColor ? mat(o.frameColor, { metalness: 0.55, roughness: 0.4 }) : metal(0x59626e, 0.45);
    const legM = metal(0x3b424c, 0.5);

    // belt surface (rubber texture with cleats)
    const tex = canvasTex(1024, 256, (gg, w, h) => {
      gg.fillStyle = o.dirty ? "#2a2826" : "#22262c";
      gg.fillRect(0, 0, w, h);
      gg.strokeStyle = o.dirty ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.08)";
      gg.lineWidth = 6;
      for (let x = 0; x < w; x += 64) { gg.beginPath(); gg.moveTo(x, 0); gg.lineTo(x, h); gg.stroke(); }
      if (o.dirty) { // smudges and oil
        for (let i = 0; i < 40; i++) {
          gg.fillStyle = `rgba(${60 + Math.random() * 40},${50 + Math.random() * 30},${30},${0.15 + Math.random() * 0.25})`;
          gg.beginPath(); gg.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 40, 6 + Math.random() * 20, Math.random() * 3, 0, 7); gg.fill();
        }
      }
      Kit.noise(gg, w, h, 16);
    }, { repeat: [L / 2, 1] });
    const belt = box(L, 0.06, W, mat(0x2a2e34, { map: tex, roughness: 0.85, unique: true }), 0, H, 0, { cast: false });
    g.add(belt);

    // side rails
    for (const s of [-1, 1]) {
      g.add(box(L + 0.1, 0.16, 0.08, frameM, 0, H - 0.02, s * (W / 2 + 0.04)));
      if (o.guard) { // tidy guard rail on the efficient belt
        const gm = mat(o.guard, { roughness: 0.45, metalness: 0.2 });
        g.add(box(L, 0.04, 0.04, gm, 0, H + 0.3, s * (W / 2 + 0.06)));
        for (let x = -L / 2 + 0.3; x <= L / 2 - 0.2; x += 1.2) g.add(box(0.04, 0.3, 0.04, gm, x, H + 0.15, s * (W / 2 + 0.06)));
      }
    }
    // end rollers
    for (const s of [-1, 1]) {
      const r = cyl(0.09, 0.09, W + 0.06, metal(0x9aa3ad, 0.25), 18, s * L / 2, H - 0.02, 0);
      r.rotation.x = Math.PI / 2;
      g.add(r);
    }
    // legs + cross bars
    const n = Math.max(2, Math.round(L / 2.2));
    for (let i = 0; i <= n; i++) {
      const x = -L / 2 + 0.2 + (i * (L - 0.4)) / n;
      for (const s of [-1, 1]) g.add(box(0.07, H - 0.08, 0.07, legM, x, (H - 0.08) / 2, s * (W / 2 - 0.02)));
      g.add(box(0.05, 0.05, W, legM, x, 0.22, 0));
    }
    // underside drive box with motor and guard
    const motorM = mat(o.motorColor || 0x2f6db5, { roughness: 0.45, metalness: 0.3 });
    g.add(box(0.7, 0.4, W * 0.7, motorM, L / 2 - 0.8, H - 0.36, 0, { round: 0.04 }));
    const motor = cyl(0.13, 0.13, 0.32, metal(0x6c747e, 0.35), 18, L / 2 - 0.8, H - 0.42, W * 0.35 + 0.16);
    motor.rotation.x = Math.PI / 2;
    g.add(motor);
    for (let k = 0; k < 6; k++) { // cooling fins
      const fin = cyl(0.14, 0.14, 0.012, metal(0x59616b, 0.4), 18, L / 2 - 0.8, H - 0.42, W * 0.35 + 0.04 + k * 0.045);
      fin.rotation.x = Math.PI / 2;
      g.add(fin);
    }
    // return belt underneath + side skirts
    g.add(box(L - 0.3, 0.025, W * 0.86, mat(o.dirty ? 0x1f1d1b : 0x1b1f24, { roughness: 0.9 }), 0, H - 0.2, 0, { cast: false }));
    for (const s of [-1, 1]) g.add(box(L, 0.07, 0.015, frameM, 0, H - 0.14, s * (W / 2 + 0.085), { cast: false }));
    // cable tray along the back
    const trayM = metal(0x8d949c, 0.45);
    g.add(box(L - 0.4, 0.05, 0.14, trayM, 0, 0.42, -W / 2 + 0.1, { cast: false }));
    g.add(box(L - 0.4, 0.03, 0.06, mat(o.dirty ? 0x2b2b2b : 0x1f5f8b, { roughness: 0.6 }), 0, 0.46, -W / 2 + 0.1, { cast: false }));
    // emergency-stop stations at both ends (front side)
    const yel = mat(0xffc629, { roughness: 0.45 });
    const red = mat(0xd62828, { roughness: 0.35, emissive: 0xd62828, emissiveIntensity: 0.15 });
    for (const s of [-1, 1]) {
      const x = s * (L / 2 - 0.25);
      g.add(box(0.05, H + 0.1, 0.05, legM, x, (H + 0.1) / 2, W / 2 + 0.22));
      g.add(box(0.16, 0.16, 0.12, yel, x, H + 0.15, W / 2 + 0.22, { round: 0.02 }));
      g.add(cyl(0.045, 0.05, 0.04, red, 16, x, H + 0.15, W / 2 + 0.3).rotateX(Math.PI / 2));
    }
    g.userData.topY = H + 0.03;
    return g;
  }

  /* ---------- delivery truck: cab toward -Z, rear toward +Z ---------- */
  function truck(o = {}) {
    const g = new THREE.Group();
    const TL = 6.4, TW = 2.5, TH = 2.7, floorY = 1.15;
    const cabColor = o.cab || 0xd8372f;
    const paint = mat(cabColor, { roughness: 0.35, metalness: 0.35 });
    const chassis = mat(0x24272c, { roughness: 0.7, metalness: 0.4 });
    const trailerM = mat(0xf1f2f0, { roughness: 0.5, metalness: 0.1 });

    // trailer box: built from panels so the rear can be open
    const z0 = 0; // rear at z = +TL/2
    g.add(box(TW, 0.12, TL, chassis, 0, floorY, z0));
    g.add(box(TW, 0.08, TL, trailerM, 0, floorY + TH, z0));
    g.add(box(0.07, TH, TL, trailerM, -TW / 2, floorY + TH / 2, z0));
    g.add(box(0.07, TH, TL, trailerM, TW / 2, floorY + TH / 2, z0));
    g.add(box(TW, TH, 0.07, trailerM, 0, floorY + TH / 2, z0 - TL / 2));
    // interior darker
    const inner = box(TW - 0.16, TH - 0.1, 0.02, mat(0x6b6f74), 0, floorY + TH / 2, z0 - TL / 2 + 0.06, { cast: false });
    g.add(inner);

    // livery on both sides
    const logo = canvasTex(1024, 384, (gg, w, h) => {
      gg.fillStyle = "#f1f2f0"; gg.fillRect(0, 0, w, h);
      gg.fillStyle = o.stripe || "#d8372f"; gg.fillRect(0, h - 70, w, 34);
      gg.fillStyle = "#1a2433";
      gg.font = `800 112px ${Kit.FONT}`; gg.textAlign = "center"; gg.textBaseline = "middle";
      gg.fillText(o.title || "JIT SUPPLY", w / 2, h / 2 - 34);
      gg.font = `600 46px ${Kit.FONT}`; gg.fillStyle = "#4a5568";
      gg.fillText(o.sub || "Right parts · Right time", w / 2, h / 2 + 52);
    });
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(TL * 0.92, TH * 0.86),
        new THREE.MeshStandardMaterial({ map: logo, roughness: 0.5 }));
      p.position.set(s * (TW / 2 + 0.04), floorY + TH / 2, z0);
      p.rotation.y = s * Math.PI / 2 * (s === 1 ? 1 : 1);
      if (s === -1) p.rotation.y = -Math.PI / 2;
      g.add(p);
    }
    // rear doors (open, swung against the sides) or closed
    if (o.open) {
      for (const s of [-1, 1]) {
        const d = box(0.05, TH, TW / 2, trailerM, s * (TW / 2 + 0.06), floorY + TH / 2, TL / 2 + TW / 4);
        g.add(d);
      }
    } else {
      g.add(box(TW, TH, 0.05, mat(0xe4e6e3, { roughness: 0.5 }), 0, floorY + TH / 2, TL / 2));
      g.add(box(0.04, TH, 0.06, chassis, 0, floorY + TH / 2, TL / 2 + 0.02));
    }
    // rear bumper + lights
    g.add(box(TW, 0.14, 0.14, chassis, 0, floorY - 0.25, TL / 2 - 0.05));
    for (const s of [-1, 1]) {
      g.add(box(0.22, 0.12, 0.04, mat(0xff2a1a, { emissive: 0xff2a1a, emissiveIntensity: 0.8 }), s * (TW / 2 - 0.18), floorY - 0.25, TL / 2 + 0.03));
    }

    // cab
    const cz = -TL / 2 - 1.25;
    g.add(box(TW, 1.6, 2.2, paint, 0, 1.7, cz, { round: 0.18 }));
    g.add(box(TW - 0.05, 1.0, 1.7, paint, 0, 2.9, cz + 0.22, { round: 0.2 }));
    const glass = mat(0x1b2a3a, { roughness: 0.08, metalness: 0.9 });
    const ws = box(TW - 0.3, 0.8, 0.05, glass, 0, 2.95, cz - 0.66);
    ws.rotation.x = -0.12;
    g.add(ws);
    for (const s of [-1, 1]) g.add(box(0.05, 0.62, 0.9, glass, s * (TW / 2 + 0.01), 2.95, cz - 0.1));
    g.add(box(TW - 0.4, 0.35, 0.06, metal(0xbfc5cc, 0.3), 0, 1.25, cz - 1.12)); // grille
    for (const s of [-1, 1]) g.add(box(0.36, 0.18, 0.06, mat(0xfff6d8, { emissive: 0xfff1c4, emissiveIntensity: 1.2 }), s * 0.86, 1.25, cz - 1.13));
    g.add(box(TW + 0.1, 0.2, 0.2, chassis, 0, 0.82, cz - 1.08)); // bumper
    g.add(box(1.2, 0.3, TL + 2.2, chassis, 0, 0.75, -1.1)); // chassis rail

    // wheels
    const tyre = mat(0x161616, { roughness: 0.9 });
    const hub = metal(0xb8bec6, 0.3);
    const wheelZ = [cz + 0.1, TL / 2 - 1.0, TL / 2 - 2.1];
    for (const z of wheelZ) for (const s of [-1, 1]) {
      const w = cyl(0.5, 0.5, 0.36, tyre, 24, s * (TW / 2 - 0.12), 0.5, z);
      w.rotation.z = Math.PI / 2;
      g.add(w);
      const h = cyl(0.25, 0.25, 0.38, hub, 16, s * (TW / 2 - 0.12), 0.5, z);
      h.rotation.z = Math.PI / 2;
      g.add(h);
    }
    g.userData.rearZ = TL / 2;
    g.userData.floorY = floorY;
    return g;
  }

  /* ---------- forklift: forks toward +X ---------- */
  function forklift() {
    const g = new THREE.Group();
    const yellow = mat(0xf2b01e, { roughness: 0.4, metalness: 0.25 });
    const dark = mat(0x23262b, { roughness: 0.7, metalness: 0.4 });
    g.add(box(1.5, 0.75, 1.05, yellow, 0, 0.62, 0, { round: 0.08 }));
    g.add(box(0.5, 0.9, 1.0, dark, -0.68, 0.75, 0, { round: 0.08 })); // counterweight
    g.add(box(0.5, 0.15, 0.45, dark, -0.15, 1.08, 0)); // seat
    g.add(box(0.1, 0.5, 0.45, dark, -0.4, 1.3, 0));
    // overhead guard
    for (const [x, z] of [[-0.45, -0.45], [-0.45, 0.45], [0.4, -0.45], [0.4, 0.45]]) g.add(box(0.06, 1.3, 0.06, dark, x, 1.6, z));
    g.add(box(0.95, 0.06, 1.0, dark, -0.02, 2.26, 0));
    // mast + forks
    for (const z of [-0.35, 0.35]) g.add(box(0.08, 2.3, 0.1, dark, 0.82, 1.2, z));
    g.add(box(0.08, 0.5, 0.8, dark, 0.86, 0.5, 0));
    for (const z of [-0.22, 0.22]) g.add(box(1.0, 0.05, 0.12, metal(0x8e959e, 0.35), 1.36, 0.28, z));
    // wheels
    const tyre = mat(0x161616, { roughness: 0.9 });
    for (const [x, r] of [[0.45, 0.32], [-0.5, 0.27]]) for (const z of [-0.5, 0.5]) {
      const w = cyl(r, r, 0.22, tyre, 20, x, r, z);
      w.rotation.x = Math.PI / 2;
      g.add(w);
    }
    // beacon
    g.add(cyl(0.06, 0.07, 0.1, mat(0xff8a00, { emissive: 0xff8a00, emissiveIntensity: 1.5 }), 12, -0.02, 2.34, 0));
    // steering wheel + column, headlights, hub caps, step
    const col = cyl(0.025, 0.025, 0.45, dark, 8, 0.2, 1.15, 0);
    col.rotation.z = 0.5;
    g.add(col);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 20), dark);
    wheel.position.set(0.08, 1.38, 0);
    wheel.rotation.y = Math.PI / 2;
    wheel.rotation.x = 0.5;
    wheel.castShadow = true;
    g.add(wheel);
    const lampM = mat(0xfff4d6, { emissive: 0xfff1c4, emissiveIntensity: 1.0 });
    for (const z of [-0.42, 0.42]) g.add(box(0.05, 0.1, 0.12, lampM, 0.77, 1.05, z));
    for (const [x, r] of [[0.45, 0.32], [-0.5, 0.27]]) for (const z of [-0.62, 0.62]) {
      const hub = cyl(r * 0.5, r * 0.5, 0.02, metal(0xc5ccd3, 0.3), 14, x, r, z);
      hub.rotation.x = Math.PI / 2;
      g.add(hub);
    }
    g.add(box(0.3, 0.05, 0.25, metal(0x8e959e, 0.4), 0.15, 0.3, 0.6));
    g.add(box(0.9, 0.04, 0.02, mat(0x151515), -0.05, 0.62, 0.53, { cast: false })); // body trim line
    return g;
  }

  /* ---------- steel shelving rack along local X ---------- */
  function rack(w = 2.4, h = 2.4, d = 0.8, levels = 4) {
    const g = new THREE.Group();
    const upright = mat(0x2d5fa8, { roughness: 0.45, metalness: 0.35 });
    const beam = mat(0xf28c28, { roughness: 0.45, metalness: 0.3 });
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) g.add(box(0.06, h, 0.06, upright, x, h / 2, z));
    const shelves = [];
    for (let i = 0; i < levels; i++) {
      const y = 0.12 + (i * (h - 0.25)) / (levels - 1);
      for (const z of [-d / 2, d / 2]) g.add(box(w, 0.08, 0.05, beam, 0, y, z));
      g.add(box(w - 0.04, 0.025, d, metal(0x9aa1a9, 0.5), 0, y + 0.03, 0, { cast: false }));
      shelves.push(y + 0.045);
    }
    g.userData.shelves = shelves;
    return g;
  }

  /* ---------- industrial pendant lamp ---------- */
  function pendant(len = 2) {
    const g = new THREE.Group();
    g.add(cyl(0.012, 0.012, len, mat(0x222222), 6, 0, -len / 2, 0));
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.32, 24, 1, true), mat(0x2b3138, { side: THREE.DoubleSide, metalness: 0.5, roughness: 0.4 }));
    shade.position.y = -len - 0.1;
    g.add(shade);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24), new THREE.MeshBasicMaterial({ color: 0xfff3da }));
    bulb.rotation.x = Math.PI / 2;
    bulb.position.y = -len - 0.25;
    g.add(bulb);
    const glow = Kit.glowSprite(0xffe3b0, 1.4, 0.32); // compact halo: less blended overdraw
    glow.position.y = -len - 0.35;
    g.add(glow);
    return g;
  }

  return { conveyor, truck, forklift, rack, pendant };
})();
