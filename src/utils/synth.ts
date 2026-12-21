/**
 * Tiny Web Audio synthesizer used only as a fallback for short feedback
 * sounds (jump / collect / land / game-over) when no audio asset has been
 * loaded for that key yet. Keeps the game audibly responsive out of the
 * box without shipping binary audio, and disappears automatically the
 * moment a real file is dropped into public/assets/audio.
 */

type SynthKind = 'jump' | 'collect' | 'land' | 'gameOver';

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

function tone(
  audioCtx: AudioContext,
  startTime: number,
  freqFrom: number,
  freqTo: number,
  duration: number,
  type: OscillatorType,
  peakGain: number,
): void {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), startTime + duration);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peakGain, startTime + duration * 0.15);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playSynth(kind: SynthKind, volume = 0.5): void {
  const audioCtx = getContext();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  const now = audioCtx.currentTime;

  switch (kind) {
    case 'jump':
      tone(audioCtx, now, 420, 820, 0.16, 'square', 0.18 * volume);
      break;
    case 'collect':
      tone(audioCtx, now, 700, 1300, 0.09, 'sine', 0.22 * volume);
      tone(audioCtx, now + 0.06, 1100, 1700, 0.12, 'sine', 0.16 * volume);
      break;
    case 'land':
      tone(audioCtx, now, 180, 70, 0.1, 'sine', 0.2 * volume);
      break;
    case 'gameOver':
      tone(audioCtx, now, 520, 220, 0.22, 'sawtooth', 0.16 * volume);
      tone(audioCtx, now + 0.16, 360, 140, 0.3, 'sawtooth', 0.14 * volume);
      break;
  }
}
