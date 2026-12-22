// Procedural WebAudio: engine hum that tracks speed, plus pickup/boost/spin blips.
// Everything is synthesised — the game ships no audio files and makes no requests.
export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 620;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch { return false; }
  }
  function blip(freqA, freqB, seconds, type = 'square', volume = 0.12) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    const t = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + seconds + 0.02);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    engine(speedPct, racing) {
      if (!ctx || muted) return;
      engineOsc.frequency.value = 58 + speedPct * 190;
      engineGain.gain.value = racing ? 0.028 + speedPct * 0.035 : 0;
    },
    event(name) {
      if (name === 'go') blip(660, 990, 0.35, 'square', 0.16);
      else if (name.startsWith('pickup')) { blip(880, 1320, 0.16, 'sine', 0.16); }
      else if (name === 'drift-boost' || name === 'item:pepper') blip(220, 880, 0.4, 'sawtooth', 0.1);
      else if (name.startsWith('devil-hit') || name.startsWith('weed-hit')) blip(520, 90, 0.5, 'square', 0.15);
      else if (name === 'bump') blip(140, 70, 0.14, 'triangle', 0.14);
      else if (name === 'lap') { blip(784, 784, 0.14, 'sine', 0.14); setTimeout(() => blip(1046, 1046, 0.2, 'sine', 0.14), 140); }
      else if (name === 'finish') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, f, 0.3, 'triangle', 0.16), i * 170));
    },
  };
}
