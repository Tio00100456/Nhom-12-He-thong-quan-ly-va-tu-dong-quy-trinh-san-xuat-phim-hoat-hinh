"use client";

export type OfficeSfxType =
  | "payday_cha_ching"
  | "keyboard_typing"
  | "footsteps"
  | "chat_pop"
  | "task_ding"
  | "vending_sfx";

type SoundListener = (state: { muted: boolean; volume: number }) => void;

class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.55;
  private listeners = new Set<SoundListener>();
  private lastPlayed: Record<string, number> = {};
  private unlockBound = false;

  constructor() {
    if (typeof window !== "undefined") {
      this.bindUnlock();
    }
  }

  private bindUnlock() {
    if (this.unlockBound) return;
    this.unlockBound = true;
    const unlock = () => {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private notify() {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  getState() {
    return { muted: this.muted, volume: this.volume };
  }

  subscribe(fn: SoundListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.notify();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.notify();
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.volume > 0 && this.muted) this.muted = false;
    this.notify();
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  play(sfx: OfficeSfxType, gainScale = 1.0) {
    if (this.muted || this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running") return;

    // Gentle per-effect throttle so 13 staff never clip the audio bus
    const nowMs = performance.now();
    const minGap: Record<OfficeSfxType, number> = {
      payday_cha_ching: 120,
      keyboard_typing: 110,
      footsteps: 240,
      chat_pop: 260,
      task_ding: 300,
      vending_sfx: 1400,
    };
    if (nowMs - (this.lastPlayed[sfx] || 0) < minGap[sfx]) return;
    this.lastPlayed[sfx] = nowMs;

    const master = this.volume * Math.max(0.05, Math.min(1.2, gainScale));
    const t = ctx.currentTime;

    switch (sfx) {
      case "payday_cha_ching":
        this.synthPayday(ctx, t, master);
        break;
      case "keyboard_typing":
        this.synthKeyboard(ctx, t, master);
        break;
      case "footsteps":
        this.synthFootstep(ctx, t, master);
        break;
      case "chat_pop":
        this.synthChatPop(ctx, t, master);
        break;
      case "task_ding":
        this.synthTaskDing(ctx, t, master);
        break;
      case "vending_sfx":
        this.synthVending(ctx, t, master);
        break;
    }
  }

  /** Cash register "Cha-ching!" + 8-bit retro coin arpeggio */
  private synthPayday(ctx: AudioContext, t: number, vol: number) {
    // 1. Crisp metallic "Cha-" drawer click
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.07);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(2400, t);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28 * vol, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    noise.connect(hp).connect(nGain).connect(ctx.destination);
    noise.start(t);

    // 2. Register bell "-ching!" (shimmering partials)
    [2200, 3320, 4450].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime((0.22 / (i + 1)) * vol, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.58);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + 0.05);
      osc.stop(t + 0.6);
    });

    // 3. 8-bit retro coin arpeggio (B5 -> E6 -> G#6 -> B6)
    const notes = [987.77, 1318.51, 1661.22, 1975.53];
    notes.forEach((freq, idx) => {
      const start = t + 0.14 + idx * 0.065;
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, start);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09 * vol, start);
      g.gain.exponentialRampToValueAtTime(0.0008, start + 0.18);
      osc.connect(g).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }

  /** Soft mechanical keyboard click */
  private synthKeyboard(ctx: AudioContext, t: number, vol: number) {
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.022);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1900 + Math.random() * 900, t);
    bp.Q.setValueAtTime(2.6, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
    noise.connect(bp).connect(g).connect(ctx.destination);
    noise.start(t);
  }

  /** Soft wood-floor footstep tap */
  private synthFootstep(ctx: AudioContext, t: number, vol: number) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    const base = 135 + Math.random() * 35;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.055);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  /** Cute dialogue bubble pop */
  private synthChatPop(ctx: AudioContext, t: number, vol: number) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(840, t + 0.065);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.13 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  /** Cheerful "Ding!" chime on scene / video completion */
  private synthTaskDing(ctx: AudioContext, t: number, vol: number) {
    [1046.5, 1318.5, 1567.98].forEach((freq, idx) => {
      const st = t + idx * 0.06;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14 * vol, st);
      g.gain.exponentialRampToValueAtTime(0.0008, st + 0.36);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.38);
    });
  }

  /** Pantry vending machine can drop + drink pour fizz */
  private synthVending(ctx: AudioContext, t: number, vol: number) {
    // Can drop thud
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);

    // Fizz / pour burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.28);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(3200, t + 0.12);
    bp.Q.setValueAtTime(1.2, t + 0.12);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, t + 0.12);
    ng.gain.linearRampToValueAtTime(0.08 * vol, t + 0.18);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    noise.connect(bp).connect(ng).connect(ctx.destination);
    noise.start(t + 0.12);
  }
}

export const soundEngine = new ProceduralSoundEngine();
