/**
 * Warm, soft Web Audio API ambient lo-fi vinyl soundtrack synthesized entirely
 * in-browser so entering the site has real gentle music without relying on
 * fragile external audio URLs.
 */

const CHORD_PROGRESSION_HZ: number[][] = [
  [220.0, 277.18, 329.63, 415.3], // Amaj7
  [185.0, 220.0, 277.18, 329.63], // F#m7
  [146.83, 220.0, 277.18, 329.63], // Dmaj7
  [164.81, 207.65, 246.94, 329.63], // E6/maj
];

const MELODY_NOTES_HZ: (number | null)[] = [
  440.0, null, 554.37, 493.88,
  415.3, null, 329.63, null,
  369.99, 440.0, null, 554.37,
  493.88, null, 415.3, null,
];

const CHORD_DURATION_SEC = 3.2;
const MASTER_VOLUME = 0.13;

class AmbientVinylPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private schedulerId: number | null = null;
  private stepIndex = 0;
  private running = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;

      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 1450;
      this.filterNode.Q.value = 0.7;

      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private startVinylWarmth() {
    if (!this.ctx || !this.masterGain || this.noiseSource) return;
    try {
      const length = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        // Ultra-soft vinyl hiss + occasional tiny dust tick
        const dust = Math.random() > 0.9994 ? (Math.random() - 0.5) * 0.12 : 0;
        data[i] = (Math.random() - 0.5) * 0.008 + dust;
      }
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 900;

      const crackleGain = this.ctx.createGain();
      crackleGain.gain.value = 0.25;

      source.connect(hp);
      hp.connect(crackleGain);
      crackleGain.connect(this.masterGain);
      source.start();
      this.noiseSource = source;
    } catch {
      // Ignore warmth failure
    }
  }

  private stopVinylWarmth() {
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {
        // Ignore
      }
      this.noiseSource = null;
    }
  }

  private playPadChord(freqs: number[], startTime: number, duration: number) {
    if (!this.ctx || !this.filterNode) return;
    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.filterNode) return;
      const osc = this.ctx.createOscillator();
      const voiceGain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      // Tiny analog vinyl pitch drift
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime((idx - 1.5) * 3.5, startTime);

      const peak = idx === 0 ? 0.18 : 0.09;
      voiceGain.gain.setValueAtTime(0.0001, startTime);
      voiceGain.gain.linearRampToValueAtTime(peak, startTime + 0.35);
      voiceGain.gain.exponentialRampToValueAtTime(peak * 0.55, startTime + duration * 0.65);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.4);

      osc.connect(voiceGain);
      voiceGain.connect(this.filterNode);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.5);
    });
  }

  private playSoftKey(freq: number, startTime: number) {
    if (!this.ctx || !this.filterNode) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(0.065, startTime + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + 1.35);
    osc.connect(g);
    g.connect(this.filterNode);
    osc.start(startTime);
    osc.stop(startTime + 1.45);
  }

  private scheduleBar() {
    if (!this.ctx || !this.running) return;
    const now = this.ctx.currentTime + 0.04;
    const chord = CHORD_PROGRESSION_HZ[this.stepIndex % CHORD_PROGRESSION_HZ.length];
    this.playPadChord(chord, now, CHORD_DURATION_SEC);

    // 4 gentle electric-piano bell notes across each chord bar
    for (let beat = 0; beat < 4; beat++) {
      const noteIdx = (this.stepIndex * 4 + beat) % MELODY_NOTES_HZ.length;
      const noteFreq = MELODY_NOTES_HZ[noteIdx];
      if (noteFreq) {
        this.playSoftKey(noteFreq, now + beat * (CHORD_DURATION_SEC / 4));
      }
    }
    this.stepIndex = (this.stepIndex + 1) % 64;
  }

  async play(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state !== 'running') return false;
    } catch {
      return false;
    }

    if (this.running) return true;
    this.running = true;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(MASTER_VOLUME, now + 0.45);

    this.startVinylWarmth();
    this.scheduleBar();
    this.schedulerId = window.setInterval(() => {
      if (this.running) this.scheduleBar();
    }, CHORD_DURATION_SEC * 1000);
    return true;
  }

  pause() {
    this.running = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.ctx && this.masterGain) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      } catch {
        // Ignore
      }
    }
    this.stopVinylWarmth();
  }

  isPlaying(): boolean {
    return this.running;
  }

  destroy() {
    this.pause();
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // Ignore
      }
      this.ctx = null;
      this.masterGain = null;
      this.filterNode = null;
    }
  }
}

export const ambientVinylPlayer = new AmbientVinylPlayer();
