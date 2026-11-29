// audio.js — every sound in TIMBERFALL is synthesized live with WebAudio:
// no audio files, no network, just oscillators and noise.

export function makeAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || !enabled) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, lowpass) {
    const ac = ensure();
    if (!ac || !enabled) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain || 0.2, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    click() { tone(700, 0.06, 'square', 0.06); },
    place() { tone(320, 0.09, 'triangle', 0.12, 520); },
    snap() { noise(0.12, 0.25, 900); tone(180, 0.12, 'sawtooth', 0.1, 60); },
    thud() { noise(0.1, 0.16, 500); },
    boom() { noise(0.7, 0.5, 300); tone(70, 0.6, 'sine', 0.3, 28); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.14), i * 110));
    },
    lose() { tone(220, 0.5, 'sawtooth', 0.1, 55); },
    toggle(on) { enabled = on; },
  };
}
