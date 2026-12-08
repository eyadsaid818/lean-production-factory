/* =========================================================================
   KIT: shared 3D building blocks (materials, canvas textures, signs,
   glow sprites, worker figures, products). Used by the exterior and the
   factory interior.
   ========================================================================= */
const Kit = (function () {
  const FONT = '"Inter Var", "Segoe UI", system-ui, sans-serif';
  const SERIF = '"Instrument Serif", Georgia, serif';

  /* ---------- materials (cached by key) ---------- */
  const matCache = new Map();
  function mat(color, opts = {}) {
    const key = color + JSON.stringify(opts);
    if (matCache.has(key) && !opts.unique) return matCache.get(key);
    const params = Object.assign({ color, roughness: 0.7, metalness: 0.05 }, opts);
    delete params.unique;
    const m = new THREE.MeshStandardMaterial(params);
    if (!opts.unique) matCache.set(key, m);
    return m;
  }
  const metal = (c = 0x8a93a0, r = 0.38) => mat(c, { metalness: 0.75, roughness: r });

  /* ---------- geometry helpers ---------- */
  function box(w, h, d, material, x = 0, y = 0, z = 0, opts = {}) {
    const g = opts.round
      ? new THREE.RoundedBoxGeometry(w, h, d, 2, Math.min(opts.round, w / 2, h / 2, d / 2))
      : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(g, material);
    m.position.set(x, y, z);
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.receive !== false;
    return m;
  }
  function cyl(rt, rb, h, material, seg = 20, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function sphere(r, material, x = 0, y = 0, z = 0, seg = 20) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  }
  function capsule(r, len, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  }

  /* ---------- canvas textures ---------- */
  function canvasTex(w, h, draw, opts = {}) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    if (opts.repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(opts.repeat[0], opts.repeat[1]);
    }
    return t;
  }

  function noise(g, w, h, amount, alpha) {
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amount;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
      if (alpha) d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /* Sign: flat panel with text lines.
     lines: [{t, size, weight, color, font}] drawn top to bottom, centred. */
  function signTexture(lines, o = {}) {
    const W = o.w || 1024, H = o.h || 512;
    return canvasTex(W, H, (g) => {
      g.fillStyle = o.bg || "#10161f";
      if (o.radius) { roundRect(g, 0, 0, W, H, o.radius); g.fill(); } else g.fillRect(0, 0, W, H);
      if (o.border) {
        g.strokeStyle = o.border; g.lineWidth = o.borderWidth || 14;
        roundRect(g, 10, 10, W - 20, H - 20, Math.max((o.radius || 0) - 8, 4)); g.stroke();
      }
      if (o.stripe) { // hazard stripe along the top
        const sh = o.stripeH || 34;
        g.save(); g.beginPath(); g.rect(0, 0, W, sh); g.clip();
        g.fillStyle = "#ffc629"; g.fillRect(0, 0, W, sh);
        g.fillStyle = "#151515";
        for (let x = -sh; x < W + sh; x += sh * 1.4) {
          g.beginPath(); g.moveTo(x, sh); g.lineTo(x + sh * 0.7, 0); g.lineTo(x + sh * 1.4, 0); g.lineTo(x + sh * 0.7, sh); g.fill();
        }
        g.restore();
      }
      g.textAlign = o.align || "center";
      g.textBaseline = "middle";
      const total = lines.reduce((s, l) => s + (l.size || 60) * (l.lh || 1.25), 0);
      let y = (o.top != null ? o.top : (H - total) / 2);
      const x = o.align === "left" ? (o.padX || 60) : W / 2;
      for (const l of lines) {
        const size = l.size || 60;
        const lh = size * (l.lh || 1.25);
        g.font = `${l.italic ? "italic " : ""}${l.weight || 700} ${size}px ${l.font || FONT}`;
        g.fillStyle = l.color || "#fff";
        if (l.spacing) g.letterSpacing = l.spacing + "px";
        g.fillText(l.t, x, y + lh / 2);
        if (l.spacing) g.letterSpacing = "0px";
        y += lh;
      }
      if (o.after) o.after(g, W, H);
    });
  }

  function sign(lines, wM, hM, o = {}) {
    const tex = signTexture(lines, o);
    const material = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.55, metalness: 0.0,
      emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: o.glow != null ? o.glow : 0.35,
      transparent: Boolean(o.radius), side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), material);
    m.userData.noGlow = true; // signs keep their own lighting so text stays legible
    return m;
  }

  /* ---------- glow sprites (additive radial gradients) ---------- */
  const glowTexCache = {};
  function glowTexture(kind = "soft") {
    if (glowTexCache[kind]) return glowTexCache[kind];
    const t = canvasTex(256, 256, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      if (kind === "ring") {
        r.addColorStop(0.0, "rgba(255,255,255,0)");
        r.addColorStop(0.62, "rgba(255,255,255,0)");
        r.addColorStop(0.78, "rgba(255,255,255,1)");
        r.addColorStop(1.0, "rgba(255,255,255,0)");
      } else {
        r.addColorStop(0, "rgba(255,255,255,1)");
        r.addColorStop(0.25, "rgba(255,255,255,0.55)");
        r.addColorStop(0.6, "rgba(255,255,255,0.12)");
        r.addColorStop(1, "rgba(255,255,255,0)");
      }
      g.fillStyle = r; g.fillRect(0, 0, w, w);
    });
    t.encoding = THREE.LinearEncoding;
    glowTexCache[kind] = t;
    return t;
  }
  function glowSprite(color, size, opacity = 0.8) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture("soft"), color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    s.scale.set(size, size, 1);
    s.renderOrder = 5;
    return s;
  }
  /* flat glowing ring on the floor */
  function floorRing(color, radius, opacity = 0.7) {
    const m = new THREE.Mesh(
      // only the glowing band is drawn: the texture is empty inside 0.62R, so an annulus
      // (same planar UVs as the old square) skips ~45% of the blended pixels
      new THREE.RingGeometry(radius * 0.6, radius, 64, 1),
      new THREE.MeshBasicMaterial({
        map: glowTexture("ring"), color, transparent: true, opacity,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 4;
    return m;
  }

  /* ---------- people (static figures) ---------- */
  // shared parts so merged figures batch into few draw calls
  const handGeo = new THREE.SphereGeometry(0.062, 12, 9);
  const cuffGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12);
  const eyeGeo = new THREE.SphereGeometry(0.019, 10, 8);
  const earGeo = new THREE.SphereGeometry(0.035, 10, 8);
  const noseGeo = new THREE.SphereGeometry(0.022, 10, 8);
  const eyeM = mat(0x1b1c20, { roughness: 0.25 });
  const browM = mat(0x2a1d16, { roughness: 0.9 });
  const gloveM = mat(0x2f3338, { roughness: 0.85 });
  const soleM = mat(0x0e0e10, { roughness: 0.9 });
  const beltM = mat(0x1d1f24, { roughness: 0.55, metalness: 0.2 });

  function person(o = {}) {
    const g = new THREE.Group();
    const skin = mat(o.skin || 0xd9a37c, { roughness: 0.6 });
    const pants = mat(o.pants || 0x2b3442, { roughness: 0.85 });
    const shirt = mat(o.shirt || 0x3a5a8c, { roughness: 0.85 });
    const shoes = mat(0x1c1c1f, { roughness: 0.6 });
    const sit = o.pose === "sit";

    // legs
    if (sit) {
      for (const s of [-1, 1]) {
        const thigh = capsule(0.085, 0.36, pants, s * 0.11, 0.5, 0.17);
        thigh.rotation.x = Math.PI / 2;
        g.add(thigh);
        g.add(capsule(0.08, 0.36, pants, s * 0.11, 0.25, 0.38));
        g.add(box(0.13, 0.1, 0.26, shoes, s * 0.11, 0.05, 0.45, { round: 0.035 }));
        g.add(box(0.135, 0.025, 0.27, soleM, s * 0.11, 0.0125, 0.45, { cast: false }));
      }
    } else {
      for (const s of [-1, 1]) {
        const leg = capsule(0.085, 0.62, pants, s * 0.11, 0.46, 0);
        if (o.walk) leg.rotation.x = s * 0.32;
        g.add(leg);
        const fz = 0.04 + (o.walk ? s * 0.22 : 0);
        g.add(box(0.14, 0.11, 0.28, shoes, s * 0.11, 0.055, fz, { round: 0.04 })); // boot
        g.add(box(0.145, 0.025, 0.29, soleM, s * 0.11, 0.0125, fz, { cast: false })); // sole
      }
    }
    const hipY = sit ? 0.52 : 0.86;
    // belt
    const belt = cyl(0.205, 0.205, 0.06, beltM, 18, 0, hipY + 0.06, 0);
    belt.scale.z = 0.74;
    g.add(belt);
    g.add(box(0.07, 0.05, 0.02, metal(0xc9ced4, 0.25), 0, hipY + 0.06, 0.15, { cast: false })); // buckle
    // torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 6, 16), shirt);
    torso.scale.set(1, 1, 0.72);
    torso.position.y = hipY + 0.33;
    torso.castShadow = true;
    g.add(torso);
    // vest / jacket
    if (o.vest) {
      const v = new THREE.Mesh(new THREE.CapsuleGeometry(0.207, 0.26, 6, 16), mat(o.vest, { roughness: 0.6, emissive: o.vest, emissiveIntensity: 0.12 }));
      v.scale.set(1, 1, 0.74);
      v.position.y = hipY + 0.36;
      v.castShadow = true;
      g.add(v);
      const stripeM = mat(0xdfe6ea, { metalness: 0.6, roughness: 0.3 });
      // two reflective bands + shoulder straps
      for (const y of [0.22, 0.34]) {
        const st = cyl(0.212, 0.212, 0.035, stripeM, 18, 0, hipY + y, 0);
        st.scale.z = 0.76;
        st.castShadow = false;
        g.add(st);
      }
      for (const s of [-1, 1]) g.add(box(0.035, 0.3, 0.012, stripeM, s * 0.09, hipY + 0.5, 0.156, { cast: false }));
    }
    if (o.tie) {
      g.add(box(0.06, 0.26, 0.02, mat(o.tie), 0, hipY + 0.46, 0.155, { cast: false }));
      g.add(box(0.15, 0.06, 0.03, mat(0xf2f2f2), 0, hipY + 0.6, 0.14, { cast: false }));
    }
    // arms
    const armY = hipY + 0.42;
    const arms = o.arms || "down";
    for (const s of [-1, 1]) {
      const arm = capsule(0.065, 0.46, shirt, s * 0.27, armY, 0);
      if (arms === "work") { arm.rotation.x = -1.0; arm.position.z = 0.18; arm.position.y = armY + 0.02; }
      else if (arms === "crossed") { arm.rotation.x = -1.35; arm.rotation.z = s * 0.9; arm.position.set(s * 0.12, armY + 0.04, 0.16); }
      else if (arms === "clip" && s === -1) { arm.rotation.x = -1.1; arm.position.z = 0.17; }
      else if (arms === "point" && s === 1) { arm.rotation.z = 1.25; arm.rotation.x = -0.5; arm.position.set(0.36, armY + 0.12, 0.1); }
      else if (arms === "knees") { arm.rotation.x = -0.9; arm.position.z = 0.17; arm.position.y = armY - 0.06; }
      else if (o.walk) { arm.rotation.x = -s * 0.35; }
      else arm.rotation.z = s * 0.08;
      // hand (gloved for floor workers)
      const hand = new THREE.Mesh(handGeo, o.vest ? gloveM : skin);
      hand.position.y = -0.3;
      hand.scale.set(1, 1.15, 0.8);
      hand.castShadow = true;
      arm.add(hand);
      // cuff
      const cuff = new THREE.Mesh(cuffGeo, o.vest ? gloveM : mat(0xf2f2f2));
      cuff.position.y = -0.23;
      arm.add(cuff);
      g.add(arm);
    }
    // head + neck
    g.add(cyl(0.065, 0.075, 0.12, skin, 12, 0, hipY + 0.69, 0));
    const head = sphere(0.15, skin, 0, hipY + 0.86, 0, 24);
    head.scale.set(1, 1.08, 1);
    g.add(head);
    // face: eyes, brows, nose, ears
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeM);
      eye.position.set(s * 0.052, hipY + 0.885, 0.138);
      g.add(eye);
      g.add(box(0.045, 0.012, 0.01, browM, s * 0.052, hipY + 0.925, 0.13, { cast: false }));
      const ear = new THREE.Mesh(earGeo, skin);
      ear.position.set(s * 0.148, hipY + 0.86, 0);
      ear.scale.set(0.6, 1, 1);
      g.add(ear);
    }
    const nose = new THREE.Mesh(noseGeo, skin);
    nose.position.set(0, hipY + 0.85, 0.15);
    g.add(nose);
    // hair or hard hat
    if (o.hat) {
      const hatM = mat(o.hat, { roughness: 0.35 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hatM);
      dome.position.y = hipY + 0.9;
      dome.castShadow = true;
      g.add(dome);
      const brim = cyl(0.2, 0.2, 0.02, hatM, 24, 0, hipY + 0.9, 0.03);
      brim.scale.z = 1.15;
      g.add(brim);
      const ridge = box(0.035, 0.03, 0.2, hatM, 0, hipY + 1.05, 0, { round: 0.012 }); // crown ridge
      g.add(ridge);
    } else {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.158, 24, 12, 0, Math.PI * 2, 0, Math.PI / 1.9), mat(o.hair || 0x2a1d16, { roughness: 0.9 }));
      hair.position.y = hipY + 0.88;
      hair.rotation.x = -0.25;
      g.add(hair);
    }
    if (o.clipboard) {
      const cb = box(0.24, 0.32, 0.02, mat(0x8b5a2b), -0.2, hipY + 0.42, 0.33);
      cb.rotation.x = -0.6;
      g.add(cb);
      const paper = box(0.2, 0.26, 0.005, mat(0xf4f4f0), -0.2, hipY + 0.425, 0.343, { cast: false });
      paper.rotation.x = -0.6;
      g.add(paper);
    }
    if (sit) g.position.y = 0;
    return g;
  }

  /* ---------- the factory's product: a canister ---------- */
  const productMats = {
    body: mat(0x2f7fd8, { roughness: 0.35, metalness: 0.2 }),
    cap: mat(0xe9edf2, { roughness: 0.3, metalness: 0.6 }),
    band: mat(0xffc629, { roughness: 0.5 }),
  };
  function product(scale = 1) {
    const g = new THREE.Group();
    g.add(cyl(0.15, 0.15, 0.3, productMats.body, 24, 0, 0.15, 0));
    g.add(cyl(0.153, 0.153, 0.07, productMats.band, 24, 0, 0.15, 0));
    g.add(cyl(0.11, 0.13, 0.06, productMats.cap, 24, 0, 0.33, 0));
    g.scale.setScalar(scale);
    return g;
  }

  /* cardboard box */
  const cardboard = [mat(0xc29a63, { roughness: 0.9 }), mat(0xb68b55, { roughness: 0.9 }), mat(0xcfa974, { roughness: 0.9 })];
  const tapeM = mat(0xd9c49a, { roughness: 0.5 });
  const labelM = mat(0xf3f1ea, { roughness: 0.8 });
  const barcodeM = mat(0x2a2a2a, { roughness: 0.8 });
  function carton(w = 0.5, h = 0.4, d = 0.5, shade = 0) {
    const g = new THREE.Group();
    g.add(box(w, h, d, cardboard[shade % 3], 0, h / 2, 0, { round: Math.min(0.012, h / 10) }));
    // tape across the top and down the front/back flaps
    g.add(box(w * 0.18, 0.006, d + 0.006, tapeM, 0, h + 0.002, 0, { cast: false }));
    for (const s of [-1, 1]) g.add(box(w * 0.18, h * 0.3, 0.006, tapeM, 0, h * 0.85, s * (d / 2 + 0.002), { cast: false }));
    // shipping label with barcode on the front
    g.add(box(w * 0.34, h * 0.26, 0.004, labelM, w * 0.22, h * 0.42, d / 2 + 0.003, { cast: false }));
    g.add(box(w * 0.24, h * 0.07, 0.003, barcodeM, w * 0.22, h * 0.37, d / 2 + 0.006, { cast: false }));
    return g;
  }
  function pallet(w = 1.2, d = 1.0) {
    const g = new THREE.Group();
    const wood = mat(0xa07a4c, { roughness: 0.95 });
    for (let i = 0; i < 5; i++) g.add(box(w, 0.025, d / 7, wood, 0, 0.13, -d / 2 + d / 14 + i * (d - d / 7) / 4));
    for (const x of [-w / 2 + 0.06, 0, w / 2 - 0.06]) g.add(box(0.1, 0.1, d, wood, x, 0.06, 0));
    return g;
  }

  /* ---------- clickable hit proxy (invisible, generous) ---------- */
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  function hitBox(w, h, d, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), proxyMat);
    m.position.set(x, y, z);
    m.userData.proxy = true;
    return m;
  }

  /* collect materials of a group so they can glow. Each distinct material is
     cloned once per object (not once per mesh), so the object can still be
     merged into a handful of draw calls. */
  let glowGroupId = 0;
  function glowable(group, color, base = 0) {
    const clones = new Map();
    const gid = ++glowGroupId;
    group.traverse((o) => {
      if (o.isMesh && o.material && o.material.isMeshStandardMaterial && !o.userData.noGlow) {
        let c = clones.get(o.material);
        if (!c) {
          c = o.material.clone();
          c.emissive = new THREE.Color(color);
          c.emissiveIntensity = base;
          c.userData = Object.assign({}, o.material.userData, { glow: true, glowGroup: gid });
          clones.set(o.material, c);
        }
        o.material = c;
      }
    });
    return [...clones.values()];
  }
  /* after merging, an object's glow materials are the merged ones */
  function glowMaterialsOf(group) {
    const set = new Set();
    group.traverse((o) => { if (o.isMesh && o.material && o.material.userData && o.material.userData.glow) set.add(o.material); });
    return [...set];
  }

  /* ---------- static batching ----------
     Merges every static mesh under `root` that shares a material (and shadow
     flags) into one mesh, which cuts draw calls by an order of magnitude.
     Skips: hit proxies, transparent materials, meshes flagged keep, and any
     subtree for which skip(node) returns true (moving or interactive parts). */
  /* Plain (untextured) standard materials that differ only in base colour
     share a bucket: their colour is baked into vertex colours. Textured or
     special materials keep their own bucket (keyed by identity). */
  function isPlain(mat) {
    return mat.isMeshStandardMaterial && !mat.isMeshPhysicalMaterial && !mat.vertexColors &&
      !mat.map && !mat.emissiveMap && !mat.normalMap && !mat.roughnessMap && !mat.metalnessMap &&
      !mat.alphaMap && !mat.aoMap && !mat.lightMap && !mat.envMap && mat.visible;
  }
  function surfaceKey(mat) {
    if (!isPlain(mat)) return "id:" + mat.uuid;
    return ["plain", mat.roughness.toFixed(3), mat.metalness.toFixed(3), mat.emissive.getHexString(),
      mat.emissiveIntensity.toFixed(3), mat.flatShading, mat.side, mat.envMapIntensity,
      mat.userData.glow ? mat.userData.glowGroup : "-", mat.userData.glowScale || 1].join("|");
  }

  function mergeStatic(root, skip) {
    root.updateMatrixWorld(true);
    const toLocal = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map();
    (function walk(node) {
      for (const child of node.children) {
        if (skip && skip(child)) continue;
        if (child.isMesh && !child.isInstancedMesh && !child.userData.proxy && !child.userData.keep &&
            child.material && !Array.isArray(child.material) && !child.material.transparent &&
            child.geometry.attributes.normal && child.geometry.attributes.uv) {
          const key = surfaceKey(child.material) + "|" + child.castShadow + "|" + child.receiveShadow;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(child);
        }
        walk(child);
      }
    })(root);

    const m = new THREE.Matrix4();
    let removed = 0, added = 0;
    for (const list of buckets.values()) {
      if (list.length < 2) continue;
      let vCount = 0, iCount = 0;
      const parts = list.map((mesh) => {
        let geo = mesh.geometry;
        if (geo.morphAttributes && Object.keys(geo.morphAttributes).length) return null;
        geo = geo.index ? geo : geo.clone();
        if (!geo.index) {
          const n = geo.attributes.position.count, idx = new Uint32Array(n);
          for (let i = 0; i < n; i++) idx[i] = i;
          geo.setIndex(new THREE.BufferAttribute(idx, 1));
        }
        vCount += geo.attributes.position.count;
        iCount += geo.index.count;
        return { mesh, geo };
      }).filter(Boolean);
      const first = parts[0].mesh;
      const plain = isPlain(first.material);
      const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2);
      const col = plain ? new Float32Array(vCount * 3) : null;
      const index = new Uint32Array(iCount);
      const v3 = new THREE.Vector3(), nm = new THREE.Matrix3();
      let vo = 0, io = 0;
      for (const { mesh, geo } of parts) {
        m.multiplyMatrices(toLocal, mesh.matrixWorld);
        nm.getNormalMatrix(m);
        const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
        const c = mesh.material.color; // linear-space colour (ColorManagement on)
        for (let i = 0; i < P.count; i++) {
          v3.fromBufferAttribute(P, i).applyMatrix4(m);
          pos[(vo + i) * 3] = v3.x; pos[(vo + i) * 3 + 1] = v3.y; pos[(vo + i) * 3 + 2] = v3.z;
          v3.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
          nor[(vo + i) * 3] = v3.x; nor[(vo + i) * 3 + 1] = v3.y; nor[(vo + i) * 3 + 2] = v3.z;
          uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i);
          if (col) { col[(vo + i) * 3] = c.r; col[(vo + i) * 3 + 1] = c.g; col[(vo + i) * 3 + 2] = c.b; }
        }
        const I = geo.index;
        for (let i = 0; i < I.count; i++) index[io + i] = I.getX(i) + vo;
        vo += P.count; io += I.count;
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      merged.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      if (col) merged.setAttribute("color", new THREE.BufferAttribute(col, 3));
      merged.setIndex(new THREE.BufferAttribute(index, 1));
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      let material = first.material;
      if (plain) { // one shared material; base colour now comes from the vertices
        material = first.material.clone();
        material.vertexColors = true;
        material.color.setRGB(1, 1, 1);
        material.userData = Object.assign({}, first.material.userData);
      }
      const out = new THREE.Mesh(merged, material);
      out.castShadow = first.castShadow;
      out.receiveShadow = first.receiveShadow;
      out.renderOrder = first.renderOrder;
      out.matrixAutoUpdate = false; // static: never recompute its matrix
      root.add(out);
      added++;
      for (const { mesh } of parts) { mesh.parent.remove(mesh); removed++; }
    }
    return { removed, added };
  }

  return {
    FONT, SERIF, mat, metal, box, cyl, sphere, capsule, canvasTex, noise, roundRect,
    signTexture, sign, glowTexture, glowSprite, floorRing, person, product, carton,
    pallet, hitBox, glowable, glowMaterialsOf, mergeStatic,
  };
})();
