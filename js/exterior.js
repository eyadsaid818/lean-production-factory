/* =========================================================================
   EXTERIOR: the factory building at golden hour (front page).
   Hall front faces +Z; the entrance is at (0, 0, 9).
   ========================================================================= */
const Exterior = (function () {
  const { mat, metal, box, cyl, canvasTex } = Kit;

  function build(renderer) {
    const scene = new THREE.Scene();
    const horizon = new THREE.Color(0xf3c8a0);
    scene.fog = new THREE.Fog(horizon, 70, 260);

    /* ---- sky dome ---- */
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(400, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: {
          top: { value: new THREE.Color(0x3d6fb0) },
          mid: { value: new THREE.Color(0x9cc0e4) },
          bottom: { value: horizon },
          sunDir: { value: new THREE.Vector3(0.75, 0.18, -0.55).normalize() },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; varying vec3 vDir;
          void main(){ float h = vDir.y; vec3 c = mix(bottom, mid, smoothstep(0.0, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.7, h));
          float s = max(dot(normalize(vDir), sunDir), 0.0); c += vec3(1.0,0.75,0.45) * pow(s, 12.0) * 0.55 + vec3(1.0,0.9,0.7) * pow(s, 400.0);
          gl_FragColor = vec4(c, 1.0); }`,
      }));
    scene.add(sky);

    /* ---- lights ---- */
    scene.add(new THREE.HemisphereLight(0xb9d4ff, 0x6b5a45, 0.75));
    const sun = new THREE.DirectionalLight(0xffd2a1, 2.0);
    sun.position.set(45, 26, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, near: 1, far: 140 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);

    /* ---- ground ---- */
    const grassTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = "#6f8752"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = `rgba(${70 + Math.random() * 50},${100 + Math.random() * 50},${50 + Math.random() * 30},0.35)`;
        g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
    }, { repeat: [40, 40] });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat(0xffffff, { map: grassTex, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const paveTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = "#9d978c"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(90,80,70,0.25)"; g.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }
      Kit.noise(g, w, h, 18);
    }, { repeat: [14, 6] });
    const plaza = box(60, 0.08, 22, mat(0xffffff, { map: paveTex, roughness: 0.9 }), -2, 0.04, 20, { cast: false });
    scene.add(plaza);

    const roadTex = canvasTex(1024, 256, (g, w, h) => {
      g.fillStyle = "#3a3d42"; g.fillRect(0, 0, w, h);
      Kit.noise(g, w, h, 22);
      g.fillStyle = "#e9e4d2";
      for (let x = 0; x < w; x += 128) g.fillRect(x, h / 2 - 5, 70, 10);
    }, { repeat: [12, 1] });
    const road = box(300, 0.06, 10, mat(0xffffff, { map: roadTex, roughness: 0.85 }), 0, 0.03, 36, { cast: false });
    scene.add(road);

    /* ---- main hall ---- */
    const hall = new THREE.Group();
    scene.add(hall);
    const HW = 32, HH = 9, HD = 22, FZ = 9; // front face at z = 9
    const cz = FZ - HD / 2;

    const cladTex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = "#e7eaec"; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        const grd = g.createLinearGradient(x, 0, x + 16, 0);
        grd.addColorStop(0, "rgba(0,0,0,0.10)"); grd.addColorStop(0.5, "rgba(255,255,255,0.10)"); grd.addColorStop(1, "rgba(0,0,0,0.12)");
        g.fillStyle = grd; g.fillRect(x, 0, 16, h);
      }
      Kit.noise(g, w, h, 8);
    }, { repeat: [10, 1] });
    const clad = mat(0xffffff, { map: cladTex, roughness: 0.55, metalness: 0.25 });
    const cladSide = clad.clone();
    cladSide.map = cladTex.clone(); cladSide.map.needsUpdate = true;
    cladSide.map.repeat.set(7, 1);

    const navy = mat(0x1d3557, { roughness: 0.5, metalness: 0.2 });
    const concrete = mat(0x9c9890, { roughness: 0.95 });

    // walls
    hall.add(box(HW, HH, 0.3, clad, 0, HH / 2, FZ - 0.15));            // front
    hall.add(box(HW, HH, 0.3, clad, 0, HH / 2, FZ - HD + 0.15));       // back
    hall.add(box(0.3, HH, HD, cladSide, -HW / 2 + 0.15, HH / 2, cz));  // left
    hall.add(box(0.3, HH, HD, cladSide, HW / 2 - 0.15, HH / 2, cz));   // right
    // plinth + navy band + parapet cap
    hall.add(box(HW + 0.2, 0.9, HD + 0.2, concrete, 0, 0.45, cz));
    hall.add(box(HW + 0.12, 1.1, 0.34, navy, 0, HH - 0.55, FZ - 0.13));
    hall.add(box(0.34, 1.1, HD + 0.12, navy, HW / 2 - 0.13, HH - 0.55, cz));
    hall.add(box(0.34, 1.1, HD + 0.12, navy, -HW / 2 + 0.13, HH - 0.55, cz));
    hall.add(box(HW, 0.3, HD, mat(0x5a5f66), 0, HH - 0.1, cz)); // roof deck

    // ribbon windows (front + right)
    const winTex = canvasTex(1024, 128, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, "#9fc3e6"); grd.addColorStop(1, "#38597e");
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.fillStyle = "#1e2a36";
      for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 5, h);
      g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
    });
    const winM = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.08, metalness: 0.6, emissive: 0xffb36b, emissiveIntensity: 0.12 });
    for (const x of [-10.5, 10.5]) {
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), winM);
      wm.position.set(x, 6.1, FZ + 0.02);
      hall.add(wm);
    }
    const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.3), winM);
    sideWin.position.set(HW / 2 + 0.02, 6.1, cz);
    sideWin.rotation.y = Math.PI / 2;
    hall.add(sideWin);

    // sawtooth roof: 5 teeth, glazing faces the front
    const glazing = new THREE.MeshStandardMaterial({ color: 0x8fb4d6, roughness: 0.05, metalness: 0.85, emissive: 0xffc58a, emissiveIntensity: 0.08 });
    const roofM = mat(0x4e555e, { roughness: 0.6, metalness: 0.4 });
    const T = 5, TD = HD / T, TH = 2.1;
    const slopeLen = Math.hypot(TD, TH), ang = Math.atan2(TH, TD);
    const tri = new THREE.Shape();
    tri.moveTo(0, 0); tri.lineTo(0, TH); tri.lineTo(TD, 0); tri.lineTo(0, 0);
    const triGeo = new THREE.ShapeGeometry(tri);
    for (let i = 0; i < T; i++) {
      const zf = FZ - i * TD;
      const slope = box(HW + 0.3, 0.18, slopeLen, roofM, 0, HH + TH / 2, zf - TD / 2);
      slope.rotation.x = -ang;
      hall.add(slope);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(HW - 0.4, TH - 0.15), glazing);
      gl.position.set(0, HH + TH / 2, zf - 0.12);
      hall.add(gl);
      for (let x = -HW / 2 + 2; x < HW / 2; x += 2) hall.add(box(0.08, TH, 0.1, navy, x, HH + TH / 2, zf - 0.1, { cast: false }));
      for (const s of [-1, 1]) {
        const t = new THREE.Mesh(triGeo, navy);
        t.rotation.y = Math.PI / 2;
        t.position.set(s * (HW / 2 + 0.16), HH, zf - 0.12);
        t.material = mat(0x1d3557, { side: THREE.DoubleSide, roughness: 0.5 });
        hall.add(t);
      }
    }

    /* ---- company sign ---- */
    const brand = Kit.sign([
      { t: "LEAN CO.", size: 210, weight: 800, color: "#ffffff", spacing: 18 },
      { t: "MANUFACTURING", size: 54, weight: 600, color: "#ffc629", spacing: 10 },
    ], 10.4, 2.4, { w: 1600, h: 370, bg: "#1d3557", glow: 0.5 });
    brand.userData.noGlow = true;
    brand.position.set(0, 6.75, FZ + 0.03);
    hall.add(brand);

    /* ---- entrance ---- */
    const entrance = new THREE.Group();
    entrance.position.set(0, 0.9, FZ);
    hall.add(entrance);
    const frameM = mat(0x22262c, { metalness: 0.6, roughness: 0.35 });
    entrance.add(box(4.2, 0.22, 0.4, frameM, 0, 3.4, 0.05));
    entrance.add(box(0.22, 3.4, 0.4, frameM, -2.0, 1.7, 0.05));
    entrance.add(box(0.22, 3.4, 0.4, frameM, 2.0, 1.7, 0.05));
    // warm interior light seen through the doors
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.3), new THREE.MeshBasicMaterial({ color: 0xffe2b0 }));
    inside.position.set(0, 1.65, -0.2);
    entrance.add(inside);
    const doorGlass = new THREE.MeshStandardMaterial({ color: 0x9ec2dd, roughness: 0.05, metalness: 0.7, transparent: true, opacity: 0.55, emissive: 0x6fa8d8, emissiveIntensity: 0.15 });
    const doors = [];
    for (const s of [-1, 1]) {
      const d = new THREE.Group();
      d.add(box(1.9, 3.3, 0.06, doorGlass, 0, 0, 0, { cast: false }));
      d.add(box(1.9, 0.1, 0.09, frameM, 0, 1.6, 0));
      d.add(box(1.9, 0.1, 0.09, frameM, 0, -1.6, 0));
      d.add(box(0.1, 3.3, 0.09, frameM, s * -0.9, 0, 0));
      d.add(box(0.05, 0.9, 0.12, metal(0xd2d7dd, 0.2), s * -0.75, 0, 0.08));
      d.position.set(s * 0.95, 1.65, 0.02);
      d.userData.home = d.position.x;
      d.userData.moving = true; // animated: excluded from static batching
      d.userData.side = s;
      entrance.add(d);
      doors.push(d);
    }
    // canopy
    const canopy = box(7, 0.3, 3.2, navy, 0, 4.3, 1.5);
    entrance.add(canopy);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.12), new THREE.MeshBasicMaterial({ color: 0xffc629 }));
    strip.rotation.x = Math.PI / 2;
    strip.position.set(0, 4.14, 3.0);
    entrance.add(strip);
    for (const s of [-1, 1]) entrance.add(cyl(0.09, 0.09, 4.3, frameM, 12, s * 3.2, 2.15 - 0.45, 2.9));
    // steps
    entrance.add(box(6, 0.15, 1.4, concrete, 0, -0.1, 0.9));
    entrance.add(box(6.6, 0.15, 1.4, concrete, 0, -0.45, 1.6));
    // glow: ring on the ground + soft halo around the doors (pulses)
    const ring = Kit.floorRing(0xffc629, 3.2, 0.9);
    ring.position.set(0, 0.12, FZ + 3.4);
    scene.add(ring);
    const halo = Kit.glowSprite(0xffd27a, 8, 0.45);
    halo.position.set(0, 2.6, FZ + 0.6);
    scene.add(halo);

    /* ---- office block (left) ---- */
    const office = new THREE.Group();
    office.position.set(-21.5, 0, 3.5);
    scene.add(office);
    const curtainTex = canvasTex(512, 1024, (g, w, h) => {
      const cols = 8, rows = 12;
      g.fillStyle = "#24364d"; g.fillRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const lit = Math.random() < 0.42;
        const grd = g.createLinearGradient(0, r * h / rows, 0, (r + 1) * h / rows);
        if (lit) { grd.addColorStop(0, "#ffe0a8"); grd.addColorStop(1, "#f2b56c"); }
        else { grd.addColorStop(0, "#6f93b8"); grd.addColorStop(1, "#2c4666"); }
        g.fillStyle = grd;
        g.fillRect(c * w / cols + 4, r * h / rows + 6, w / cols - 8, h / rows - 12);
      }
    });
    const curtainEm = curtainTex;
    const curtain = new THREE.MeshStandardMaterial({ map: curtainTex, emissiveMap: curtainEm, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.5 });
    const OW = 9, OH = 13, OD = 11;
    const obody = box(OW, OH, OD, mat(0xdfe2e4, { roughness: 0.6 }), 0, OH / 2, 0);
    office.add(obody);
    for (const [x, z, ry, w] of [[0, OD / 2 + 0.02, 0, OW - 1.2], [-OW / 2 - 0.02, 0, -Math.PI / 2, OD - 1.2]]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, OH - 2), curtain);
      p.position.set(x, OH / 2 + 0.3, z);
      p.rotation.y = ry;
      office.add(p);
    }
    office.add(box(OW + 0.3, 0.5, OD + 0.3, navy, 0, OH + 0.25, 0));
    office.add(box(3, 1.4, 2, mat(0x8a9099, { metalness: 0.5 }), 1.5, OH + 1.2, -2)); // rooftop unit

    /* ---- chimney / stack ---- */
    const stackTex = canvasTex(64, 512, (g, w, h) => {
      g.fillStyle = "#e8e6e1"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#c8372d";
      for (let i = 0; i < 3; i++) g.fillRect(0, i * 70, w, 35);
    });
    const stack = cyl(0.8, 1.1, 22, mat(0xffffff, { map: stackTex, roughness: 0.7 }), 24, 11.5, 11, -9.5);
    scene.add(stack);
    const beacon = Kit.glowSprite(0xff4a3a, 1.6, 0.9);
    beacon.position.set(11.5, 22.3, -9.5);
    scene.add(beacon);

    /* ---- loading dock (right side) with parked truck ---- */
    const dockTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#8d949c"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 3;
      for (let y = 0; y < h; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    });
    for (const z of [2, -5]) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 4.2), mat(0xffffff, { map: dockTex, metalness: 0.4, roughness: 0.5 }));
      d.position.set(HW / 2 + 0.03, 2.1 + 0.9, z);
      d.rotation.y = Math.PI / 2;
      hall.add(d);
      hall.add(box(0.5, 0.9, 4.4, concrete, HW / 2 + 0.25, 0.45, z));
      for (const s of [-1, 1]) hall.add(box(0.2, 0.5, 0.3, mat(0x111111), HW / 2 + 0.55, 1.1, z + s * 1.6));
    }
    const parked = Props.truck({ open: false, title: "LEAN CO.", sub: "Logistics", cab: 0x1d3557, stripe: "#ffc629" });
    parked.rotation.y = -Math.PI / 2;
    parked.position.set(HW / 2 + 4.2, 0, -5);
    scene.add(parked);

    /* ---- landscaping: trees, lamp posts, bollards, flags ---- */
    const leaf = [0x4f7a3a, 0x5e8a45, 0x3f6a33, 0x6b9a4e].map((c) => mat(c, { flatShading: true, roughness: 0.85 }));
    const pine = [0x2f5a36, 0x3a6b40].map((c) => mat(c, { flatShading: true, roughness: 0.85 }));
    const trunk = mat(0x6b4a33, { roughness: 0.95 });
    // lumpy, faceted foliage blobs: a subdivided icosahedron with a stable
    // per-vertex jitter (hash of position, so shared corners stay closed)
    function lumpy(geo, amount, seed) {
      const p = geo.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + seed) * 43758.5453;
        v.multiplyScalar(1 + (h - Math.floor(h) - 0.5) * amount);
        p.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      return geo;
    }
    const blobGeos = [1, 2, 3].map((s) => lumpy(new THREE.IcosahedronGeometry(1, 2), 0.22, s));
    const coneGeos = [1, 2].map((s) => lumpy(new THREE.ConeGeometry(1, 1.4, 9, 2), 0.12, s));
    const rnd = (a, b) => a + Math.random() * (b - a);

    function broadleaf(x, z, s = 1) {
      const t = new THREE.Group();
      t.add(cyl(0.15, 0.27, 2.7, trunk, 9, 0, 1.35, 0));
      t.add(cyl(0.27, 0.42, 0.3, trunk, 9, 0, 0.15, 0)); // root flare
      for (const [ang, tilt] of [[0.4, 0.55], [2.6, 0.6], [4.4, 0.5]]) { // branches into the canopy
        const b = cyl(0.05, 0.1, 1.2, trunk, 6, Math.cos(ang) * 0.32, 2.65, Math.sin(ang) * 0.32);
        b.rotation.set(Math.sin(ang) * tilt, 0, -Math.cos(ang) * tilt);
        t.add(b);
      }
      const blobs = [[0, 3.45, 0, 1.45], [0.95, 3.05, 0.25, 1.05], [-0.85, 3.1, 0.45, 1.0], [0.2, 3.0, -0.95, 1.05], [-0.35, 3.15, 0.95, 0.95], [0.15, 4.35, 0.1, 0.95], [-0.7, 3.9, -0.5, 0.85]];
      blobs.forEach(([bx, by, bz, r], k) => {
        const f = new THREE.Mesh(blobGeos[k % 3], leaf[(k + Math.floor(x)) & 3]);
        f.position.set(bx, by, bz);
        f.scale.set(r * rnd(0.95, 1.08), r * rnd(0.85, 0.98), r * rnd(0.95, 1.08));
        f.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
        f.castShadow = true;
        t.add(f);
      });
      t.position.set(x, 0, z);
      t.scale.setScalar(s);
      t.rotation.y = rnd(0, 6.28);
      scene.add(t);
    }
    function conifer(x, z, s = 1) {
      const t = new THREE.Group();
      t.add(cyl(0.12, 0.2, 1.4, trunk, 8, 0, 0.7, 0));
      for (let k = 0; k < 4; k++) {
        const c = new THREE.Mesh(coneGeos[k & 1], pine[k & 1]);
        const r = 1.55 - k * 0.32;
        c.scale.set(r, 1.25 - k * 0.12, r);
        c.position.y = 1.7 + k * 0.95;
        c.rotation.y = k * 0.7;
        c.castShadow = true;
        t.add(c);
      }
      t.position.set(x, 0, z);
      t.scale.setScalar(s);
      scene.add(t);
    }
    [[-30, 14, 1.2], [-29, -8, 1.3], [24, 18, 1.1], [-12, 27, 0.8], [12, 27, 0.85], [-40, 22, 1.4], [-18, -20, 1.5]]
      .forEach(([x, z, s]) => broadleaf(x, z, s));
    [[-34, 2, 1.0], [30, 12, 0.95], [40, -12, 1.3], [6, -22, 1.2], [-36, -4, 1.1], [33, 20, 0.9]]
      .forEach(([x, z, s]) => conifer(x, z, s));

    // trimmed hedges in concrete planters, flanking the entrance
    const hedgeGeo = lumpy(new THREE.RoundedBoxGeometry(1, 1, 1, 3, 0.3), 0.08, 7);
    const hedgeM = mat(0x4a7a3c, { flatShading: true, roughness: 0.85 });
    for (const [x, w] of [[-7.6, 6.2], [7.6, 6.2]]) {
      scene.add(box(w + 0.3, 0.45, 1.2, concrete, x, 0.225, FZ + 1.2));
      const h = new THREE.Mesh(hedgeGeo, hedgeM);
      h.scale.set(w, 0.8, 0.95);
      h.position.set(x, 0.8, FZ + 1.2);
      h.castShadow = true;
      h.receiveShadow = true;
      scene.add(h);
    }

    const postM = mat(0x2a2e34, { metalness: 0.6, roughness: 0.4 });
    for (const x of [-14, -7, 7, 14]) {
      const p = new THREE.Group();
      p.add(cyl(0.07, 0.09, 4.2, postM, 10, 0, 2.1, 0));
      p.add(box(0.7, 0.12, 0.25, postM, 0.3, 4.2, 0));
      const lamp = Kit.glowSprite(0xffd9a0, 1.0, 0.55);
      lamp.position.set(0.55, 4.1, 0);
      p.add(lamp);
      p.position.set(x, 0, 25);
      scene.add(p);
    }
    for (let x = -5; x <= 5; x += 2.5) if (Math.abs(x) > 1) scene.add(cyl(0.12, 0.12, 0.8, mat(0xffc629, { roughness: 0.5 }), 12, x, 0.4, 16.5));
    for (const [x, c] of [[-6.5, 0x1d3557], [-5.3, 0xffc629], [-4.1, 0xe63946]]) {
      scene.add(cyl(0.05, 0.05, 8, metal(0xd5d9de, 0.3), 8, x, 4, 13.5));
      const flag = box(1.1, 0.7, 0.02, mat(c, { side: THREE.DoubleSide }), x + 0.58, 7.5, 13.5);
      scene.add(flag);
    }
    // parked cars: sculpted body + glasshouse, wheels with rims, lights, trim
    const carGeo = (() => {
      const s = new THREE.Shape();
      s.moveTo(-2.02, 0.3); s.lineTo(1.98, 0.3);
      s.quadraticCurveTo(2.16, 0.32, 2.16, 0.56);
      s.lineTo(2.1, 0.78); s.quadraticCurveTo(1.7, 0.88, 1.0, 0.93);
      s.lineTo(-1.55, 0.95); s.quadraticCurveTo(-2.04, 0.96, -2.1, 0.76);
      s.lineTo(-2.12, 0.46); s.quadraticCurveTo(-2.12, 0.3, -2.02, 0.3);
      const body = new THREE.ExtrudeGeometry(s, { depth: 1.62, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3, curveSegments: 10 });
      body.translate(0, 0, -0.81);
      const c = new THREE.Shape();
      c.moveTo(-1.32, 0.92); c.quadraticCurveTo(-1.05, 1.3, -0.85, 1.37);
      c.lineTo(0.25, 1.4); c.quadraticCurveTo(0.55, 1.36, 0.98, 0.92); c.lineTo(-1.32, 0.92);
      const cabin = new THREE.ExtrudeGeometry(c, { depth: 1.4, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3, curveSegments: 8 });
      cabin.translate(0, 0, -0.7);
      return { body, cabin };
    })();
    const glassCar = mat(0x16212c, { roughness: 0.06, metalness: 0.9 });
    const tyreM = mat(0x141414, { roughness: 0.85 });
    const rimM = metal(0xcfd5dc, 0.2);
    const trimM = mat(0x17191d, { roughness: 0.6 });
    const headM = mat(0xfff5dc, { emissive: 0xfff1c4, emissiveIntensity: 0.6, roughness: 0.2 });
    const tailM = mat(0xb3121b, { emissive: 0xff2a1a, emissiveIntensity: 0.5, roughness: 0.3 });
    const plateM = mat(0xf4f4f0, { roughness: 0.6 });
    function car(color) {
      const c = new THREE.Group();
      const paint = mat(color, { roughness: 0.2, metalness: 0.55 });
      const body = new THREE.Mesh(carGeo.body, paint); body.castShadow = true; body.receiveShadow = true; c.add(body);
      const cab = new THREE.Mesh(carGeo.cabin, glassCar); cab.castShadow = true; c.add(cab);
      c.add(box(1.18, 0.05, 1.5, paint, -0.3, 1.43, 0, { round: 0.02 }));           // roof skin
      c.add(box(0.09, 0.46, 1.52, paint, -0.27, 1.16, 0));                          // B-pillar
      c.add(box(3.1, 0.09, 1.79, trimM, 0, 0.33, 0, { cast: false }));              // sill trim
      for (const z of [-1, 1]) {
        for (const x of [-0.27, 0.78]) c.add(box(0.015, 0.5, 0.01, trimM, x, 0.62, z * 0.885, { cast: false })); // door seams
        for (const x of [0.12, -0.68]) c.add(box(0.14, 0.03, 0.025, rimM, x, 0.83, z * 0.89, { cast: false }));   // handles
        c.add(box(0.14, 0.09, 0.16, paint, 0.82, 1.0, z * 0.95));                   // mirrors
        c.add(box(0.07, 0.11, 0.36, headM, 2.13, 0.68, z * 0.56, { round: 0.02 })); // headlights
        c.add(box(0.06, 0.1, 0.32, tailM, -2.13, 0.72, z * 0.6, { round: 0.02 }));  // tail lights
        for (const x of [1.32, -1.32]) {                                            // wheels
          const tyre = cyl(0.34, 0.34, 0.24, tyreM, 22, x, 0.34, z * 0.78);
          tyre.rotation.x = Math.PI / 2; c.add(tyre);
          const rim = cyl(0.22, 0.22, 0.02, rimM, 18, x, 0.34, z * 0.905);
          rim.rotation.x = Math.PI / 2; c.add(rim);
          const hub = cyl(0.07, 0.07, 0.03, trimM, 10, x, 0.34, z * 0.915);
          hub.rotation.x = Math.PI / 2; c.add(hub);
          for (let k = 0; k < 5; k++) {                                             // spokes
            const sp = box(0.035, 0.32, 0.015, rimM, x, 0.34, z * 0.912, { cast: false });
            sp.rotation.z = (k / 5) * Math.PI;
            c.add(sp);
          }
        }
      }
      c.add(box(0.04, 0.16, 0.8, trimM, 2.15, 0.52, 0, { cast: false }));            // grille
      for (const x of [2.18, -2.18]) c.add(box(0.02, 0.12, 0.42, plateM, x, 0.44, 0, { cast: false })); // plates
      return c;
    }
    const carCols = [0xe63946, 0xf1faee, 0x457b9d, 0x2b2d42, 0xa8dadc];
    const lineM = mat(0xf2f0e8, { roughness: 0.6 });
    for (let i = 0; i < 6; i++) scene.add(box(0.1, 0.01, 4.8, lineM, -23.4 + i * 2.8, 0.085, 20, { cast: false })); // bay lines
    for (let i = 0; i < 5; i++) {
      const c = car(carCols[i]);
      c.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2;
      c.position.set(-22 + i * 2.8, 0.08, 20);
      scene.add(c);
    }

    /* ---- environment map for reflections ---- */
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;

    /* ---- clickable building (generous proxy) ---- */
    const proxy = Kit.hitBox(HW + 2, HH + 4, HD + 2, 0, (HH + 4) / 2, cz);
    proxy.userData.kind = "building";
    scene.add(proxy);
    const officeProxy = Kit.hitBox(OW + 1, OH + 1, OD + 1, -21.5, OH / 2, 3.5);
    officeProxy.userData.kind = "building";
    scene.add(officeProxy);

    /* ---- camera poses ---- */
    const view = {
      pos: new THREE.Vector3(24, 8.5, 43),
      target: new THREE.Vector3(-5.5, 5.2, 2),
    };
    const path = [
      view.pos.clone(),
      new THREE.Vector3(9, 4.2, 26),
      new THREE.Vector3(0.6, 2.6, 15.5),
      new THREE.Vector3(0, 2.55, 9.6),
    ];
    const pathTargets = [view.target.clone(), new THREE.Vector3(0, 2.6, 0)];

    let glowBoost = 0;
    function update(t) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
      ring.material.opacity = 0.45 + 0.5 * pulse + glowBoost * 0.3;
      ring.scale.setScalar(1 + 0.06 * pulse);
      halo.material.opacity = 0.28 + 0.25 * pulse + glowBoost * 0.3;
      beacon.material.opacity = 0.5 + 0.5 * (Math.sin(t * 3.1) > 0.6 ? 1 : 0.2);
    }
    function setDoors(k) { // 0 closed .. 1 open
      for (const d of doors) d.position.x = d.userData.home + d.userData.side * 1.85 * k;
    }
    function setHover(on) { glowBoost = on ? 1 : 0; }

    return { scene, view, path, pathTargets, update, setDoors, setHover, clickables: [proxy, officeProxy] };
  }

  return { build };
})();
