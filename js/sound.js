/* =========================================================================
   SOUND: a short synthesized click (Web Audio, no audio files).
   ========================================================================= */
const Sound = (function () {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function click() {
    if (!enabled) return;
    const a = ensure();
    if (!a) return;
    const t = a.currentTime;
    // tick: a short filtered noise burst
    const len = Math.floor(a.sampleRate * 0.03);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const noise = a.createBufferSource();
    noise.buffer = buf;
    const bp = a.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 3200; bp.Q.value = 0.9;
    const ng = a.createGain(); ng.gain.value = 0.35;
    noise.connect(bp).connect(ng).connect(a.destination);
    noise.start(t);
    // body: a quick pitched blip
    const osc = a.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1150, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.05);
    const og = a.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.16, t + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    osc.connect(og).connect(a.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  return {
    click,
    get enabled() { return enabled; },
    toggle() { enabled = !enabled; if (enabled) click(); return enabled; },
  };
})();
