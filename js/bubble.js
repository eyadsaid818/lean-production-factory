/* =========================================================================
   CURSOR BUBBLE: vanilla WebGL2 port of "Canvas UI: Bubble" (Bubble.tsx).

   Kept 1:1 with the reference: the same props and defaults, the same
   fragment shader (ray-marched metaball trail, IOR 1.33 refraction with
   chromatic dispersion, rim, specular, liquid sheen), the same trail
   history, presence, wobble, drift, "pop" spray and settle logic.

   The single adaptation: the reference refracts the page through the
   experimental html-in-canvas API, which ordinary browsers do not ship.
   Here the "page beneath" is the site's 3D WebGL canvas, so that canvas is
   uploaded as the content texture and the shader's refraction branch runs
   on it. Over HTML UI (panels, buttons) the reference's own fallback, the
   translucent soap film, is used, so text under the cursor stays readable.

   Site tuning (SITE_CONFIGURATION): a small, tight droplet that sticks to
   the cursor. Two options were added on top of the reference props:
     trailStep – seconds between trail beads (reference: 1/60). Shorter =
                 a tighter tail that never drags behind the cursor.
     blendRef  – normalises the metaball blend to the viewport. In the
                 reference the pooled size grows with the canvas (the blend
                 works in viewport units), so a full-screen overlay pools far
                 bigger than `size`. With blendRef > 0 the swell is constant
                 in CSS pixels on every screen. 0 = reference behaviour.
   Performance: with `external: true` the bubble does not run its own
   requestAnimationFrame loop; the site's single loop calls tick() right
   after the 3D frame is drawn, so the scene canvas is read in the same
   frame (no preserveDrawingBuffer needed) and both stay in vsync together.
   ========================================================================= */
const Bubble = (function () {
  const DEFAULTS = {
    size: 30, trail: 24, follow: 0.5, blend: 14, speed: 2,
    refraction: 80, dispersion: 1, frost: 0, shine: 0.5, rim: 1,
    iridescence: 1, intensity: 0.9, tint: [1, 1, 1], tintStrength: 0,
    colorA: [0.2902, 0.4549, 0.7216], colorB: [0.4118, 0.4118, 0.4157],
    fallbackOpacity: 1, click: "none", wobble: 0, drift: 0,
    trailStep: 1 / 60, blendRef: 0, uploadEvery: 1, box: 0,
  };

  /* The props from the reference's current configuration (kept for reference) */
  const CURRENT_CONFIGURATION = {
    size: 30, trail: 24, follow: 0.5, blend: 14, click: "none", wobble: 0,
    drift: 0, refraction: 80, dispersion: 1, frost: 0, shine: 0.5,
    iridescence: 1, rim: 1, speed: 2, intensity: 0.9, tintStrength: 0,
    tint: [1, 1, 1], colorA: [0.29, 0.455, 0.722], colorB: [0.412, 0.412, 0.416],
  };

  /* What this site uses: same look (colours, shine, rim, sheen), but a small
     droplet (~32px across) that follows the cursor with no easing lag. */
  const SITE_CONFIGURATION = Object.assign({}, CURRENT_CONFIGURATION, {
    size: 10,          // head radius in CSS px
    trail: 6,          // 6 beads instead of 24: a short, tight tail
    trailStep: 1 / 120,// 6 beads × 8 ms ≈ 50 ms of trail (was 24 × 16 ms ≈ 400 ms)
    follow: 1,         // head sticks to the cursor (was 0.5: eased, laggy)
    blend: 40,         // tighter metaballs (less gooey melt)
    blendRef: 200,     // constant pooled size on any screen
    refraction: 22,    // scaled to the smaller droplet
    dispersion: 0.7,
    uploadEvery: 2,    // re-copy the 3D scene every 2nd frame (the droplet itself still moves every frame)
    box: 384,          // draw into a 384px square that follows the cursor, not a full-screen layer
  });

  const MAX_TRAIL = 24;
  const SPRAY = 10;
  const MAX_BLOBS = MAX_TRAIL + SPRAY;
  const HISTORY = 256;

  const VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
void main () {
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uContent;
uniform vec2 uResolution;
uniform float uMaxX;
uniform float uDpr;
uniform float uTime;
uniform float uHasContent;
uniform int uCount;
uniform vec3 uBlobs[${MAX_BLOBS}];
uniform vec3 uDeform;
uniform float uBlend;
uniform float uRefraction;
uniform float uDispersion;
uniform float uFrost;
uniform float uShine;
uniform float uRim;
uniform float uIridescence;
uniform float uIntensity;
uniform vec3 uTint;
uniform float uTintStrength;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uFallbackAlpha;
uniform vec2 uOrigin; // device-px offset of this canvas inside the viewport (box mode)
const float EPS = 1e-4;
const int ITR = 16;

vec3 cubic (vec2 uv, float level) {
  vec2 size = max(floor(vec2(textureSize(uContent, 0)) / exp2(level)), vec2(1.0));
  vec2 st = uv * size - 0.5;
  vec2 f = fract(st);
  vec2 corner = st - f + 0.5;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (3.0 * f * f * f - 6.0 * f * f + 4.0) / 6.0;
  vec2 w3 = f * f * f / 6.0;
  vec2 g0 = w0 + w1;
  vec2 g1 = 1.0 - g0;
  vec2 p0 = (corner + w1 / g0 - 1.0) / size;
  vec2 p1 = (corner + w3 / g1 + 1.0) / size;
  return g0.y * (g0.x * textureLod(uContent, vec2(p0.x, p0.y), level).rgb +
      g1.x * textureLod(uContent, vec2(p1.x, p0.y), level).rgb) +
    g1.y * (g0.x * textureLod(uContent, vec2(p0.x, p1.y), level).rgb +
      g1.x * textureLod(uContent, vec2(p1.x, p1.y), level).rgb);
}

vec3 page (vec2 px, float lod) {
  vec2 uv = px / uResolution;
  uv.x = clamp(uv.x, 0.0005, uMaxX - 0.0005);
  uv.y = clamp(uv.y, 0.0005, 0.9995);
  uv.y = 1.0 - uv.y;
  vec3 color = textureLod(uContent, uv, lod).rgb;
  if (lod > 0.01) {
    float lower = floor(lod);
    vec3 soft = mix(cubic(uv, lower), cubic(uv, lower + 1.0), lod - lower);
    color = mix(color, soft, min(lod, 1.0));
  }
  return pow(color, vec3(2.2));
}

float rnd3D (vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453123);
}

float noise3D (vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float a000 = rnd3D(i);
  float a100 = rnd3D(i + vec3(1.0, 0.0, 0.0));
  float a010 = rnd3D(i + vec3(0.0, 1.0, 0.0));
  float a110 = rnd3D(i + vec3(1.0, 1.0, 0.0));
  float a001 = rnd3D(i + vec3(0.0, 0.0, 1.0));
  float a101 = rnd3D(i + vec3(1.0, 0.0, 1.0));
  float a011 = rnd3D(i + vec3(0.0, 1.0, 1.0));
  float a111 = rnd3D(i + vec3(1.0, 1.0, 1.0));
  vec3 u = f * f * (3.0 - 2.0 * f);
  float k0 = a000;
  float k1 = a100 - a000;
  float k2 = a010 - a000;
  float k3 = a001 - a000;
  float k4 = a000 - a100 - a010 + a110;
  float k5 = a000 - a010 - a001 + a011;
  float k6 = a000 - a100 - a001 + a101;
  float k7 = -a000 + a100 + a010 - a110 + a001 - a101 - a011 + a111;
  return k0 + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y +
    k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z;
}

float smoothMin (float d1, float d2, float k) {
  float h = exp(-k * d1) + exp(-k * d2);
  return -log(max(h, 1e-12)) / k;
}

float map (vec3 p) {
  float d = 1e5;
  for (int i = 0; i < ${MAX_BLOBS}; i++) {
    if (i >= uCount) break;
    vec2 o = p.xy - uBlobs[i].xy;
    vec2 q = vec2(uDeform.x * o.x + uDeform.y * o.y, uDeform.y * o.x + uDeform.z * o.y);
    float sphere = length(vec3(q, p.z)) - uBlobs[i].z;
    d = smoothMin(d, sphere, uBlend);
  }
  return d;
}

vec3 generateNormal (vec3 p) {
  return normalize(vec3(
    map(p + vec3(EPS, 0.0, 0.0)) - map(p + vec3(-EPS, 0.0, 0.0)),
    map(p + vec3(0.0, EPS, 0.0)) - map(p + vec3(0.0, -EPS, 0.0)),
    map(p + vec3(0.0, 0.0, EPS)) - map(p + vec3(0.0, 0.0, -EPS))));
}

vec3 dropletColor (vec3 normal, vec3 rayDir) {
  vec3 reflectDir = reflect(rayDir, normal);
  float noisePosTime = noise3D(reflectDir * 2.0 + uTime);
  float noiseNegTime = noise3D(reflectDir * 2.0 - uTime);
  vec3 color0 = uColorA * noisePosTime;
  vec3 color1 = uColorB * noiseNegTime;
  return (color0 + color1) * uIntensity;
}

void main () {
  vec2 frag = gl_FragCoord.xy + uOrigin;
  float minRes = min(uResolution.x, uResolution.y);
  vec2 p = (frag * 2.0 - uResolution) / minRes;

  vec3 ray = vec3(p, 1.0);
  vec3 rayDir = vec3(0.0, 0.0, -1.0);
  float dist = 0.0;

  for (int i = 0; i < ITR; ++i) {
    dist = map(ray);
    ray += rayDir * dist;
    if (dist < EPS || dist > 8.0) break;
  }

  float cov = 1.0 - smoothstep(0.0, 3.0 / minRes, dist);
  if (!(cov > 0.001)) {
    outColor = vec4(0.0);
    return;
  }

  vec3 n = generateNormal(ray);
  vec3 glints = pow(max(dropletColor(n, rayDir), 0.0), vec3(7.0));
  vec3 L = normalize(vec3(-0.5, 0.7, 0.6));
  float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 60.0);

  vec3 color;
  float alpha = cov;
  if (uHasContent > 0.5) {
    float depth = uRefraction * uDpr;
    float ca = uDispersion * 0.03;
    vec3 rvR = refract(rayDir, n, 1.0 / (1.33 - ca));
    vec3 rvG = refract(rayDir, n, 1.0 / 1.33);
    vec3 rvB = refract(rayDir, n, 1.0 / (1.33 + ca));
    vec2 offR = rvR.xy * (depth / max(abs(rvR.z), 0.35));
    vec2 offG = rvG.xy * (depth / max(abs(rvG.z), 0.35));
    vec2 offB = rvB.xy * (depth / max(abs(rvB.z), 0.35));
    float lod = max(uFrost * 5.0, log2(1.0 + length(offG) * 0.05 / uDpr));
    vec3 refr = vec3(
      page(frag + offR, lod).r,
      page(frag + offG, lod).g,
      page(frag + offB, lod).b);
    refr *= mix(vec3(1.0), uTint, clamp(uTintStrength, 0.0, 1.0));
    float edge = pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0);
    refr *= max(1.0 - 0.9 * uRim * edge, 0.0);
    color = pow(max(refr, 0.0), vec3(1.0 / 2.2));
    color += glints * uIridescence;
    color += vec3(spec * uShine * 0.9);
  } else {
    float edge = pow(1.0 - clamp(n.z, 0.0, 1.0), 1.5);
    vec3 filmTint = mix(vec3(0.9), uTint, clamp(uTintStrength, 0.0, 1.0));
    float fade = cov * clamp(uFallbackAlpha, 0.0, 1.0);
    vec3 light = glints * uIridescence * 0.65 + vec3(spec * uShine * 1.5) +
      filmTint * (0.55 * max(uRim, 0.4) * edge + 0.03);
    float a = fade * clamp(0.08 + 0.4 * edge, 0.0, 1.0);
    outColor = vec4(light * fade, a);
    return;
  }
  outColor = vec4(color * alpha, alpha);
}`;

  /* ---- helpers from the reference ---- */
  const canvasDimensionLimits = new WeakMap();
  function getCanvasPixelRatio(element, context) {
    const scale = (window.visualViewport && window.visualViewport.scale) || 1;
    const requested = Math.min(window.devicePixelRatio || 1, 2) * scale;
    const width = Math.max(element.clientWidth, 1);
    const height = Math.max(element.clientHeight, 1);
    let maxDimension = 8192;
    if (context) {
      let limit = canvasDimensionLimits.get(context);
      if (limit === undefined) {
        limit = Math.min(maxDimension, context.getParameter(context.MAX_TEXTURE_SIZE),
          context.getParameter(context.MAX_RENDERBUFFER_SIZE));
        canvasDimensionLimits.set(context, limit);
      }
      maxDimension = limit;
    }
    return Math.min(requested, maxDimension / Math.max(width, height),
      Math.sqrt(16777216 / (width * height)));
  }

  function createCanvasResizeObserver(onResize) {
    const viewport = window.visualViewport;
    let frame = 0;
    let disconnected = false;
    const schedule = () => {
      if (frame || disconnected) return;
      frame = requestAnimationFrame(() => { frame = 0; onResize(); });
    };
    const observer = new ResizeObserver(schedule);
    window.addEventListener("resize", schedule, { passive: true });
    if (viewport) viewport.addEventListener("resize", schedule, { passive: true });
    return {
      observe(el, o) { observer.observe(el, o); },
      disconnect() {
        disconnected = true; observer.disconnect(); cancelAnimationFrame(frame);
        window.removeEventListener("resize", schedule);
        if (viewport) viewport.removeEventListener("resize", schedule);
      },
    };
  }

  function resolveOptions(defaults, options) {
    const resolved = {};
    for (const key of Object.keys(options)) {
      const value = options[key];
      resolved[key] = value === undefined ? defaults[key] : value;
    }
    return resolved;
  }

  /**
   * createBubble({ output, source, refractTarget }, options)
   *   output        – fixed, full-viewport overlay canvas (pointer-events: none)
   *   source        – canvas whose pixels are refracted (the 3D scene canvas)
   *   refractTarget – (event) => boolean: refract when true, soap film when false
   */
  function createBubble(elements, options) {
    const config = Object.assign({}, DEFAULTS, resolveOptions(DEFAULTS, options || {}));
    const output = elements.output;
    const source = elements.source || null;
    const refractTarget = elements.refractTarget || (() => true);
    const external = Boolean(elements.external); // driven by the host loop via tick()

    const gl = output.getContext("webgl2", {
      alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: true,
    });
    if (!gl || gl.isContextLost()) return null;

    /* The droplet lives in viewport coordinates. In box mode the canvas is a
       small square that follows the head (transform only), so the browser
       clears and blends ~150k pixels per frame instead of the whole screen. */
    const viewW = () => window.innerWidth, viewH = () => window.innerHeight;
    const box = Math.max(0, config.box | 0);
    let boxLeft = NaN, boxTop = NaN, shownCanvas = true;
    if (box) Object.assign(output.style, { left: "0px", top: "0px", width: box + "px", height: box + "px", willChange: "transform" });
    function showCanvas(on) {
      if (!box || on === shownCanvas) return;
      shownCanvas = on;
      output.style.visibility = on ? "visible" : "hidden"; // hidden layers cost nothing to composite
    }
    showCanvas(false);
    let hasContent = false;
    let uploadTick = 0;   // refraction branch active for the current pointer target
    let contentDirty = false;

    function compile(type, text) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error("Bubble shader error:", gl.getShaderInfoLog(shader));
      }
      return shader;
    }
    const vertexShader = compile(gl.VERTEX_SHADER, VERT);
    const fragmentShader = compile(gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    const uniforms = {};
    const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < uniformCount; i++) {
      const info = gl.getActiveUniform(program, i);
      uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const contentTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, contentTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.generateMipmap(gl.TEXTURE_2D);

    const contentMaxX = 1;

    function syncCanvasSize() {
      const dpr = getCanvasPixelRatio(output, gl);
      const width = Math.max(1, Math.round(output.clientWidth * dpr));
      const height = Math.max(1, Math.round(output.clientHeight * dpr));
      if (output.width !== width || output.height !== height) {
        output.width = width;
        output.height = height;
      }
    }
    syncCanvasSize();

    /* The 3D canvas redraws every frame, so it is re-uploaded every frame
       while the droplet refracts it (equivalent of the reference's onpaint). */
    function uploadContent() {
      if (!source || !hasContent || !contentDirty) return;
      contentDirty = false;
      try {
        gl.bindTexture(gl.TEXTURE_2D, contentTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
      } catch (e) {
        hasContent = false;
      }
    }

    const historyX = new Float32Array(HISTORY);
    const historyY = new Float32Array(HISTORY);
    const historyTime = new Float64Array(HISTORY);
    let historyHead = 0;
    let historyLength = 0;
    let clock = 0;

    function pushHistory(x, y) {
      historyHead = (historyHead + 1) % HISTORY;
      historyX[historyHead] = x;
      historyY[historyHead] = y;
      historyTime[historyHead] = clock;
      historyLength = Math.min(historyLength + 1, HISTORY);
    }
    function resetHistory(x, y) { historyLength = 0; pushHistory(x, y); }

    const sampled = { x: 0, y: 0 };
    function sampleHistory(at) {
      let newer = historyHead;
      for (let step = 1; step < historyLength; step++) {
        const older = (historyHead - step + HISTORY) % HISTORY;
        if (historyTime[older] <= at) {
          const span = historyTime[newer] - historyTime[older];
          const k = span > 0 ? (at - historyTime[older]) / span : 0;
          sampled.x = historyX[older] + (historyX[newer] - historyX[older]) * k;
          sampled.y = historyY[older] + (historyY[newer] - historyY[older]) * k;
          return;
        }
        newer = older;
      }
      sampled.x = historyX[newer];
      sampled.y = historyY[newer];
    }

    let headX = viewW() / 2;
    let headY = viewH() / 2;
    let targetX = headX;
    let targetY = headY;
    resetHistory(headX, headY);
    let presence = 0;
    let presenceVelocity = 0;
    let pointerInside = false;
    let shown = false;
    let mass = 1;
    let massVelocity = 0;
    let time = 0;
    let driftTime = 0;
    let lastMove = 0;

    let stretchX = 0, stretchY = 0, stretchVelocityX = 0, stretchVelocityY = 0;

    const sprayX = new Float32Array(SPRAY);
    const sprayY = new Float32Array(SPRAY);
    const sprayVelocityX = new Float32Array(SPRAY);
    const sprayVelocityY = new Float32Array(SPRAY);
    const sprayRadius = new Float32Array(SPRAY);
    const sprayAge = new Float32Array(SPRAY);
    const sprayTurn = new Float32Array(SPRAY);
    const sprayAlive = new Uint8Array(SPRAY);
    const sprayMerge = new Float32Array(SPRAY);
    const sprayKeep = new Float32Array(SPRAY);
    let spraying = false;

    function activeCount() {
      return Math.min(Math.max(Math.round(config.trail), 1), MAX_TRAIL);
    }

    /* Metaball sharpness in the shader's units (half the shorter side = 1).
       With blendRef, it is scaled so the smooth-min swell (≈ ln(beads)/blend
       units) is a constant number of CSS pixels regardless of viewport size. */
    function effectiveBlend() {
      const b = Math.max(config.blend, 0.5);
      if (!(config.blendRef > 0)) return b;
      const unit = Math.min(viewW(), viewH()) / 2;
      return b * Math.max(unit, 1) / config.blendRef;
    }

    function pooledRadius() {
      const beads = activeCount();
      const blend = effectiveBlend();
      const unit = Math.min(viewW(), viewH()) / 2;
      const base = Math.max(config.size, 4) / (unit * beads);
      let swell = 0;
      for (let i = 0; i < beads; i++) swell += Math.exp(blend * base * (beads - i));
      return (Math.log(swell) / blend) * unit;
    }

    function driftAmount() {
      return reducedMotion ? 0 : Math.min(Math.max(config.drift, 0), 1);
    }

    const blobData = new Float32Array(MAX_BLOBS * 3);

    function render() {
      uploadContent();
      const dpr = output.width / Math.max(output.clientWidth, 1);
      const RW = Math.round(viewW() * dpr), RH = Math.round(viewH() * dpr); // viewport in device px
      let ox = 0, oy = 0;
      if (box) {
        const left = Math.round(headX - box / 2), top = Math.round(headY - box / 2);
        if (left !== boxLeft || top !== boxTop) {
          boxLeft = left; boxTop = top;
          output.style.transform = "translate3d(" + left + "px," + top + "px,0)";
        }
        ox = left * dpr;
        oy = RH - (top * dpr + output.height);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, output.width, output.height);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const fullW = box ? RW : output.width, fullH = box ? RH : output.height;
      const minRes = Math.min(fullW, fullH);
      const blend = effectiveBlend();
      let count = 0;
      let headRadius = 0;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

      const push = (x, y, radius) => {
        const dx = x * dpr;
        const dy = fullH - y * dpr;
        blobData[count * 3] = (dx * 2 - fullW) / minRes;
        blobData[count * 3 + 1] = (dy * 2 - fullH) / minRes;
        blobData[count * 3 + 2] = radius;
        count++;
        minX = Math.min(minX, dx); maxX = Math.max(maxX, dx);
        minY = Math.min(minY, dy); maxY = Math.max(maxY, dy);
      };

      if (presence > 0.004 && mass > 0.001) {
        const beads = activeCount();
        headRadius = Math.max(config.size, 4) * dpr * presence;
        const baseRadius = (headRadius * 2) / (minRes * beads);
        let shrink = 0;
        if (mass < 1) {
          let swell = 0;
          for (let i = 0; i < beads; i++) swell += Math.exp(blend * baseRadius * (beads - i));
          shrink = ((1 - mass) * Math.log(swell)) / blend;
        }
        for (let i = 0; i < beads; i++) {
          sampleHistory(clock - i * config.trailStep);
          push(sampled.x, sampled.y, baseRadius * (beads - i) - shrink);
        }
      }
      if (spraying && presence > 0.004) {
        for (let i = 0; i < SPRAY; i++) {
          if (!sprayAlive[i]) continue;
          let overlap = 1;
          for (let j = 0; j < SPRAY; j++) {
            if (j === i || !sprayAlive[j]) continue;
            const gap = Math.hypot(sprayX[i] - sprayX[j], sprayY[i] - sprayY[j]);
            overlap += sprayKeep[j] * Math.exp((-blend * gap * dpr * 2) / minRes);
          }
          push(sprayX[i], sprayY[i],
            ((sprayRadius[i] * dpr * 2) / minRes) * presence * sprayKeep[i] +
              Math.log(Math.max(sprayKeep[i], 1e-4) / overlap) / blend);
        }
      }
      if (count === 0) return;

      const pad = headRadius + ((Math.log(count + 1) / blend) * minRes) / 2 +
        Math.abs(config.refraction) * dpr * 0.5 + 32 * dpr;
      // scissor box in this canvas's own pixels (clamped: the droplet may be partly off-canvas)
      const x0 = Math.max(0, Math.floor(minX - pad - ox)), y0 = Math.max(0, Math.floor(minY - pad - oy));
      const x1 = Math.min(output.width, Math.ceil(maxX + pad - ox)), y1 = Math.min(output.height, Math.ceil(maxY + pad - oy));
      if (x1 <= x0 || y1 <= y0) return;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, y0, x1 - x0, y1 - y0);

      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, contentTexture);
      gl.uniform1i(uniforms.uContent, 0);
      gl.uniform2f(uniforms.uResolution, fullW, fullH);
      gl.uniform2f(uniforms.uOrigin, ox, oy);
      gl.uniform1f(uniforms.uMaxX, contentMaxX);
      gl.uniform1f(uniforms.uDpr, dpr);
      gl.uniform1f(uniforms.uTime, time);
      gl.uniform1f(uniforms.uHasContent, hasContent ? 1 : 0);
      gl.uniform1i(uniforms.uCount, count);
      const amount = Math.min(Math.hypot(stretchX, stretchY), 0.35);
      const angle = Math.atan2(stretchY, stretchX) / 2;
      const stretch = Math.exp(amount);
      const axisX = Math.cos(angle);
      const axisY = Math.sin(angle);
      const deform00 = (axisX * axisX) / stretch + stretch * axisY * axisY;
      const deform01 = axisX * axisY * (1 / stretch - stretch);
      const deform11 = (axisY * axisY) / stretch + stretch * axisX * axisX;
      gl.uniform3fv(uniforms["uBlobs[0]"], blobData);
      gl.uniform3f(uniforms.uDeform, deform00, deform01, deform11);
      gl.uniform1f(uniforms.uBlend, blend);
      gl.uniform1f(uniforms.uRefraction, config.refraction);
      gl.uniform1f(uniforms.uDispersion, Math.max(config.dispersion, 0));
      gl.uniform1f(uniforms.uFrost, Math.min(Math.max(config.frost, 0), 1));
      gl.uniform1f(uniforms.uShine, Math.max(config.shine, 0));
      gl.uniform1f(uniforms.uRim, Math.min(Math.max(config.rim, 0), 2));
      gl.uniform1f(uniforms.uIridescence, Math.max(config.iridescence, 0));
      gl.uniform1f(uniforms.uIntensity, Math.max(config.intensity, 0));
      gl.uniform3f(uniforms.uTint, config.tint[0], config.tint[1], config.tint[2]);
      gl.uniform1f(uniforms.uTintStrength, Math.min(Math.max(config.tintStrength, 0), 1));
      gl.uniform3f(uniforms.uColorA, config.colorA[0], config.colorA[1], config.colorA[2]);
      gl.uniform3f(uniforms.uColorB, config.colorB[0], config.colorB[1], config.colorB[2]);
      gl.uniform1f(uniforms.uFallbackAlpha, Math.min(Math.max(config.fallbackOpacity, 0), 1));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.SCISSOR_TEST);
    }

    let raf = 0;
    let lastTime = performance.now();
    let destroyed = false;
    let running = false;
    let visible = true;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;

    function frame(now) {
      if (destroyed) return;
      if (!visible) { running = false; return; }
      const delta = Math.min(Math.max((now - lastTime) / 1000, 0), 1 / 30);
      lastTime = now;
      clock += delta;
      if (!reducedMotion) time += delta * Math.max(config.speed, 0);
      if (source && hasContent && ++uploadTick % Math.max(1, config.uploadEvery | 0) === 0) contentDirty = true;

      const drifting = !pointerInside && driftAmount() > 0;
      if (drifting) {
        driftTime += delta * (0.25 + driftAmount() * 1.1);
        const width = viewW();
        const height = viewH();
        targetX = width * (0.5 + 0.3 * Math.sin(driftTime * 0.9 + 1.3) + 0.08 * Math.sin(driftTime * 2.3));
        targetY = height * (0.5 + 0.26 * Math.cos(driftTime * 0.7) + 0.08 * Math.sin(driftTime * 1.9 + 0.5));
        if (!shown) {
          headX = targetX; headY = targetY;
          resetHistory(headX, headY);
          shown = true;
        }
      }

      const follow = Math.min(Math.max(config.follow, 0.02), 1);
      const kHead = reducedMotion || follow >= 1
        ? 1
        : 1 - Math.exp(-delta * (drifting ? 2.5 : 3 + follow * 30));
      const previousX = headX;
      const previousY = headY;
      headX += (targetX - headX) * kHead;
      headY += (targetY - headY) * kHead;
      pushHistory(headX, headY);
      if (Math.abs(headX - previousX) + Math.abs(headY - previousY) > 0.05) lastMove = clock;

      const wobble = reducedMotion ? 0 : Math.min(Math.max(config.wobble, 0), 1);
      const presenceTarget = pointerInside || drifting ? 1 : 0;
      if (wobble > 0) {
        const stiffness = 13;
        const damping = 1 - 0.55 * wobble;
        presenceVelocity += (stiffness * stiffness * (presenceTarget - presence) -
          2 * damping * stiffness * presenceVelocity) * delta;
        presence += presenceVelocity * delta;
        if (presence < 0 || (presenceTarget === 0 && presence < 0.003)) {
          presence = 0;
          presenceVelocity = Math.max(presenceVelocity, 0);
        }
      } else {
        const kScale = reducedMotion ? 1 : 1 - Math.exp(-delta * 10);
        presence += (presenceTarget - presence) * kScale;
        presenceVelocity = 0;
      }
      if (presence < 0.004 && presenceTarget === 0 && !pointerInside) shown = false;

      if (wobble > 0 && delta > 0) {
        const velocityX = (headX - previousX) / delta;
        const velocityY = (headY - previousY) / delta;
        const speed = Math.hypot(velocityX, velocityY);
        const pull = wobble * 0.3 * Math.tanh(speed / 1100);
        const doubled = 2 * Math.atan2(velocityY, velocityX);
        const goalX = speed > 1 ? pull * Math.cos(doubled) : 0;
        const goalY = speed > 1 ? pull * Math.sin(doubled) : 0;
        const stiffness = 20;
        const damping = 0.22;
        stretchVelocityX += (stiffness * stiffness * (goalX - stretchX) - 2 * damping * stiffness * stretchVelocityX) * delta;
        stretchVelocityY += (stiffness * stiffness * (goalY - stretchY) - 2 * damping * stiffness * stretchVelocityY) * delta;
        stretchX += stretchVelocityX * delta;
        stretchY += stretchVelocityY * delta;
      } else {
        stretchX = stretchY = stretchVelocityX = stretchVelocityY = 0;
      }

      if (spraying) {
        spraying = false;
        const drag = Math.exp(-delta * 3.4);
        const pooled = pooledRadius();
        const touch = Math.max(pooled * 0.5, mass * pooled * 0.9);
        const cover = Math.min(Math.max((mass - 0.45) / 0.55, 0), 1);
        const swallowed = cover * cover * (3 - 2 * cover);
        for (let i = 0; i < SPRAY; i++) {
          if (!sprayAlive[i]) continue;
          sprayAge[i] += delta;
          sprayVelocityX[i] *= drag;
          sprayVelocityY[i] *= drag;
          sprayX[i] += sprayVelocityX[i] * delta;
          sprayY[i] += sprayVelocityY[i] * delta;
          const homing = sprayAge[i] - sprayTurn[i];
          if (homing > 0) {
            const pull = Math.min(homing / 0.45, 1);
            const k = 1 - Math.exp(-delta * (1 + 15 * pull * pull));
            sprayX[i] += (headX - sprayX[i]) * k;
            sprayY[i] += (headY - sprayY[i]) * k;
            const gap = Math.hypot(headX - sprayX[i], headY - sprayY[i]);
            if (sprayMerge[i] > 0 || gap < touch || homing > 2) {
              sprayMerge[i] = Math.min(sprayMerge[i] + delta * 4, 1);
            }
            sprayKeep[i] = 1 - swallowed * sprayMerge[i];
            if (sprayKeep[i] < 0.002 || homing > 4) {
              sprayAlive[i] = 0;
              sprayMerge[i] = 1;
              continue;
            }
          }
          spraying = true;
        }
      }
      let merged = 0;
      for (let i = 0; i < SPRAY; i++) merged += sprayMerge[i];
      const massTarget = spraying ? Math.sqrt(merged / SPRAY) : 1;
      if (mass !== massTarget || massVelocity !== 0) {
        const stiffness = 10;
        const damping = 1 - 0.55 * wobble;
        massVelocity += (stiffness * stiffness * (massTarget - mass) - 2 * damping * stiffness * massVelocity) * delta;
        mass = Math.max(mass + massVelocity * delta, 0);
      }
      if (!spraying && Math.abs(1 - mass) < 0.002 && Math.abs(massVelocity) < 0.01) {
        mass = 1;
        massVelocity = 0;
      }

      render();

      const settled = reducedMotion
        ? clock - lastMove > activeCount() * config.trailStep && Math.abs(presenceTarget - presence) < 0.002 && !contentDirty
        : presence < 0.004 && presenceTarget === 0 && !contentDirty;
      if (settled) {
        presence = presenceTarget;
        presenceVelocity = 0;
        mass = 1;
        massVelocity = 0;
        spraying = false;
        sprayAlive.fill(0);
        running = false;
        showCanvas(false);
        return;
      }
      if (!external) raf = requestAnimationFrame(frame);
    }

    function start() {
      if (destroyed || running || !visible) return;
      running = true;
      showCanvas(true);
      lastTime = performance.now();
      if (!external) raf = requestAnimationFrame(frame);
    }
    start();


    function locate(event) {
      const x = event.clientX, y = event.clientY;
      const inside = x >= 0 && y >= 0 && x <= viewW() && y <= viewH();
      return { x, y, inside };
    }

    function leave() {
      if (!pointerInside) return;
      pointerInside = false;
      start();
    }

    function onPointerMove(event) {
      const { x, y, inside } = locate(event);
      if (!inside) { leave(); return; }
      const refract = Boolean(source) && refractTarget(event);
      if (refract && !hasContent) contentDirty = true; // fresh copy the moment refraction switches on
      hasContent = refract;
      targetX = x;
      targetY = y;
      if (!pointerInside && !(shown && driftAmount() > 0)) {
        headX = x; headY = y;
        resetHistory(x, y);
      }
      shown = true;
      pointerInside = true;
      start();
    }

    function onPointerDown(event) {
      onPointerMove(event);
      if (!pointerInside || event.pointerType === "touch" || config.click !== "pop" ||
          reducedMotion || presence < 0.5 || mass < 0.9) return;
      const pooled = pooledRadius();
      const spin = Math.random() * Math.PI * 2;
      for (let i = 0; i < SPRAY; i++) {
        const angle = spin + ((i + Math.random() * 0.7) / SPRAY) * Math.PI * 2;
        const speed = pooled * (4.5 + Math.random() * 5);
        sprayX[i] = headX + Math.cos(angle) * pooled * 0.55;
        sprayY[i] = headY + Math.sin(angle) * pooled * 0.55;
        sprayVelocityX[i] = Math.cos(angle) * speed;
        sprayVelocityY[i] = Math.sin(angle) * speed;
        sprayRadius[i] = pooled * (0.14 + Math.random() * 0.14);
        sprayAge[i] = 0;
        sprayTurn[i] = 0.2 + (i / SPRAY) * 0.3 + Math.random() * 0.08;
        sprayAlive[i] = 1;
        sprayMerge[i] = 0;
        sprayKeep[i] = 1;
      }
      spraying = true;
      mass = 0;
      massVelocity = 0;
      resetHistory(headX, headY);
      start();
    }

    function onPointerEnd(event) { if (event.pointerType !== "mouse") leave(); }
    function onPointerLeave(event) {
      if (event.target === document.documentElement || !locate(event).inside) leave();
    }

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    // pointerrawupdate delivers the newest position without waiting for the
    // next coalesced pointermove, trimming input latency where supported
    const rawEvent = "onpointerrawupdate" in window ? "pointerrawupdate" : null;
    if (rawEvent) window.addEventListener(rawEvent, onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerEnd, { passive: true });
    window.addEventListener("pointercancel", onPointerEnd, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { capture: true, passive: true });
    document.documentElement.addEventListener("mouseleave", leave);

    function onMotionChange() { reducedMotion = motionQuery.matches; start(); }
    motionQuery.addEventListener("change", onMotionChange);

    const observer = createCanvasResizeObserver(() => { syncCanvasSize(); start(); });
    observer.observe(output);

    function syncVisibility() {
      visible = document.visibilityState !== "hidden";
      if (visible) start();
      else if (running) { cancelAnimationFrame(raf); running = false; }
    }
    document.addEventListener("visibilitychange", syncVisibility);

    return {
      setOptions(next) {
        next = resolveOptions(DEFAULTS, next);
        if (!Object.entries(next).some(([k, v]) => config[k] !== v)) return;
        Object.assign(config, next);
        start();
      },
      resize() { syncCanvasSize(); start(); },
      /* external mode: call once per frame, right after the scene is drawn */
      tick(now) { if (running && !destroyed && visible) frame(now); },
      get active() { return running; },
      destroy() {
        destroyed = true;
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", onPointerMove);
        if (rawEvent) window.removeEventListener(rawEvent, onPointerMove);
        window.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointerup", onPointerEnd);
        window.removeEventListener("pointercancel", onPointerEnd);
        window.removeEventListener("pointerleave", onPointerLeave, true);
        document.documentElement.removeEventListener("mouseleave", leave);
        observer.disconnect();
        document.removeEventListener("visibilitychange", syncVisibility);
        motionQuery.removeEventListener("change", onMotionChange);
        gl.deleteTexture(contentTexture);
        gl.deleteProgram(program);
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        gl.deleteBuffer(quad);
      },
    };
  }

  return { createBubble, CURRENT_CONFIGURATION, SITE_CONFIGURATION, DEFAULTS };
})();
