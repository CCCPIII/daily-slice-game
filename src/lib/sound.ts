let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function playSliceSound(accuracy: number, muted: boolean): void {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    // Crisp whoosh
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // Accuracy chime
    const chime = ctx.createOscillator();
    const cg = ctx.createGain();
    chime.type = 'sine';
    const baseFreq = accuracy >= 98 ? 880 : accuracy >= 92 ? 660 : 440;
    chime.frequency.setValueAtTime(baseFreq, now + 0.06);
    if (accuracy >= 98) {
      chime.frequency.setValueAtTime(1174.66, now + 0.14);
    }
    cg.gain.setValueAtTime(0.11, now + 0.06);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    chime.connect(cg);
    cg.connect(ctx.destination);
    chime.start(now + 0.06);
    chime.stop(now + 0.3);
  } catch {
    // ignore audio errors
  }
}
