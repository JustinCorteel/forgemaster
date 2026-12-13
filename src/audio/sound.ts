// Procedural sound effects and ambient music (Web Audio). No audio files needed.
//
// Built to survive fast tapping on phones (v0.5.1):
// - the anvil strike is synthesised once per temperature into a short sample, so each hit
//   is one buffer player and one gain instead of nine live nodes;
// - only a few strikes ring at once: when you spam, the oldest fades out in a few ms;
// - everything (effects and music) goes through one soft clipper, so stacked hits never clip;
// - on touch screens the audio context asks for bigger buffers and the music's reverb is
//   shorter, which is what stops the crackling when the phone is busy.
//
// v0.6.1: purchases made in a quick run climb a major scale, and the music follows the combo.
// The sound button mutes the effects only; the music has its own button. The audio context
// sleeps only when both are off.

import { HEAT_LOOKAHEAD, MUSIC_LOOKAHEAD, MusicPlayer } from './music'

type Ctx = AudioContext

/** Phones and tablets: lighter audio so the device never misses an audio deadline. */
export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true
}

/** Volume of the sound effects bus (the music has its own). */
const SFX_VOLUME = 0.32

/** Strikes allowed to ring at once. Beyond that, the oldest one fades out. */
export const MAX_STRIKE_VOICES = { touch: 4, desktop: 8 }

/** Pitch of the strike sample; each hit changes it with the playback rate. */
export const STRIKE_BASE_HZ = 430
/** Cold, warm and hot iron: one sample each. */
const STRIKE_TEMPS = [0, 0.5, 1]
/** Long enough for the longest partial (0.42 s) and its release. */
const STRIKE_SECONDS = 0.46

export function makeNoise(ctx: BaseAudioContext, seconds = 0.12): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

function tone(
  ctx: BaseAudioContext,
  out: AudioNode,
  freq: number,
  start: number,
  duration: number,
  gain: number,
  type: OscillatorType = 'sine',
): void {
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(gain, start + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(g).connect(out)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

/**
 * The metallic anvil hit, built from live nodes: three partials and a burst of filtered noise.
 * Used to render the samples, and as a fallback for the very first hits before they are ready.
 * `temp` 0..1: cold iron rings less.
 */
export function synthStrike(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  freq: number,
  temp: number,
  level: number,
  noise: AudioBuffer,
): void {
  const ring = 0.45 + temp * 0.55
  tone(ctx, out, freq, t, 0.42, 0.22 * level, 'triangle')
  tone(ctx, out, freq * 2.76, t, 0.3, 0.09 * level * ring)
  tone(ctx, out, freq * 5.4, t, 0.16, 0.05 * level * ring)

  const src = ctx.createBufferSource()
  src.buffer = noise
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 3200
  bp.Q.value = 0.8
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.35 * level, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
  src.connect(bp).connect(g).connect(out)
  src.start(t)
}

/** Renders the strike once per temperature (cold, warm, hot) at the context's sample rate. */
export async function renderStrikeSamples(sampleRate: number): Promise<AudioBuffer[]> {
  const Offline: typeof OfflineAudioContext | undefined =
    globalThis.OfflineAudioContext ??
    (globalThis as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext
  if (!Offline) throw new Error('No OfflineAudioContext')
  return Promise.all(
    STRIKE_TEMPS.map((temp) => {
      const off = new Offline(1, Math.ceil(sampleRate * STRIKE_SECONDS), sampleRate)
      synthStrike(off, off.destination, 0, STRIKE_BASE_HZ, temp, 1, makeNoise(off))
      return off.startRendering()
    }),
  )
}

/** The sample closest to this temperature. */
export function strikeSampleIndex(temp: number): number {
  return Math.round(Math.min(1, Math.max(0, temp)) * (STRIKE_TEMPS.length - 1))
}

/** Pitch of one hit, as a multiple of STRIKE_BASE_HZ: a little random, higher with the combo. */
export function strikePitch(comboMultiplier: number, temp: number, random = Math.random): number {
  return (0.96 + random() * 0.08) * (1 + (comboMultiplier - 1) * 0.35) * (0.9 + temp * 0.1)
}

/** Semitones above the base for each purchase of a quick run: up a major scale, then it stays at the top. */
export const BUY_RUN_STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19]
/** A purchase within this many seconds of the previous one continues the run. */
export const BUY_RUN_GAP = 1.2

/** Position in the run of a purchase made at `now`, given the previous one. */
export function nextBuyRun(previous: number, lastAt: number, now: number): number {
  return now - lastAt <= BUY_RUN_GAP ? previous + 1 : 0
}

/** Pitch multiplier for that position in the run. */
export function buyRunPitch(run: number): number {
  return 2 ** (BUY_RUN_STEPS[Math.min(run, BUY_RUN_STEPS.length - 1)] / 12)
}

/**
 * A safety net for the whole mix: below 0.7 it changes nothing, above it rounds peaks off
 * instead of clipping. A soft clipper rather than a compressor, whose automatic make-up gain
 * would make everything louder (and small phone speakers distort sooner).
 */
export function createLimiter(ctx: BaseAudioContext): WaveShaperNode {
  const knee = 0.7
  const n = 2048
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1
    const a = Math.abs(x)
    const y = a <= knee ? a : knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee))
    curve[i] = Math.sign(x) * y
  }
  const shaper = ctx.createWaveShaper()
  shaper.curve = curve
  shaper.oversample = 'none'
  return shaper
}

interface Voice {
  src: AudioBufferSourceNode | null
  gain: GainNode
  endsAt: number
}

class SoundBoard {
  private ctx: Ctx | null = null
  /** Sound effects bus (volume), into the limiter. */
  private sfx: GainNode | null = null
  private limiter: WaveShaperNode | null = null
  private noise: AudioBuffer | null = null
  private samples: AudioBuffer[] | null = null
  private voices: Voice[] = []
  private touch = false
  private lastStrikeAt = 0
  /** Browsers refuse audio before the first user gesture; wait for one. */
  private unlocked = false
  private music: MusicPlayer | null = null
  private musicTimer: ReturnType<typeof setInterval> | null = null
  /** Combo heat 0..1, kept so the music picks it up when it starts. */
  private heat = 0
  private buyRun = 0
  private lastBuyAt = -Infinity
  /** Sound effects on (the speaker button). */
  enabled = true
  /** Music on (its own button, independent from the effects). */
  musicEnabled = true

  constructor() {
    if (typeof window === 'undefined') return
    const unlock = () => {
      this.unlocked = true
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
      this.startMusic()
    }
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('keydown', unlock, true)
    // Hidden tab: the forge pauses, so does the music.
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return
      if (document.visibilityState === 'hidden') void this.ctx.suspend().catch(() => undefined)
      else if (this.enabled || this.musicEnabled) void this.ctx.resume().catch(() => undefined)
    })
  }

  /** The context for a sound effect: none while the effects are muted. */
  private ensure(): Ctx | null {
    if (!this.enabled) return null
    return this.context()
  }

  /** The audio context, created on first use, as long as the effects or the music are on. */
  private context(): Ctx | null {
    if (!this.unlocked || (!this.enabled && !this.musicEnabled)) return null
    if (!this.ctx) {
      try {
        const AC: typeof AudioContext | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!AC) return null
        this.touch = isTouchDevice()
        // Phones: bigger buffers (a few ms more latency) so a busy phone never runs dry,
        // which is what makes the sound crackle.
        let ctx: Ctx
        try {
          ctx = new AC({ latencyHint: this.touch ? 'balanced' : 'interactive' })
        } catch {
          ctx = new AC()
        }
        this.ctx = ctx
        this.limiter = createLimiter(ctx)
        this.limiter.connect(ctx.destination)
        this.sfx = ctx.createGain()
        this.sfx.gain.value = this.enabled ? SFX_VOLUME : 0
        this.sfx.connect(this.limiter)
        this.noise = makeNoise(ctx)
        renderStrikeSamples(ctx.sampleRate)
          .then((samples) => {
            this.samples = samples
          })
          .catch(() => undefined) // keeps the live synthesis
      } catch {
        this.ctx = null
        return null
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined)
    return this.ctx
  }

  /** Sound effects on or off. The music keeps playing either way. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (this.ctx && this.sfx) {
      // A short fade, so a strike or a chime still ringing stops without a click. Every earlier
      // automation is cleared first: an older fade left in the timeline would keep the bus at 0.
      const t = this.ctx.currentTime
      const gain = this.sfx.gain
      gain.cancelScheduledValues(0)
      gain.setValueAtTime(gain.value, t)
      gain.linearRampToValueAtTime(enabled ? SFX_VOLUME : 0, t + 0.06)
    }
    if (!enabled) this.voices = []
    this.sleepOrWake()
  }

  /** Ambient music on or off, whatever the effects are doing. */
  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled
    if (enabled) this.startMusic()
    else this.stopMusic()
    this.sleepOrWake()
  }

  /** The context sleeps once nothing can sound (after the music's fade-out), and wakes for either. */
  private sleepOrWake(): void {
    if (!this.ctx) return
    if (this.enabled || this.musicEnabled) {
      if (this.ctx.state === 'suspended' && document.visibilityState !== 'hidden') void this.ctx.resume().catch(() => undefined)
      return
    }
    window.setTimeout(() => {
      if (!this.enabled && !this.musicEnabled && this.ctx?.state === 'running') void this.ctx.suspend().catch(() => undefined)
    }, 1800)
  }

  private startMusic(): void {
    if (this.music || !this.musicEnabled) return
    const ctx = this.context()
    if (!ctx || !this.limiter) return
    const player = new MusicPlayer(ctx, this.limiter, { light: this.touch })
    player.start()
    player.setHeat(this.heat)
    this.music = player
    // Every 200 ms: the music a few seconds ahead, the combo layer only a third of a second ahead.
    this.musicTimer = setInterval(() => {
      player.scheduleUntil(ctx.currentTime + MUSIC_LOOKAHEAD)
      player.scheduleHeat(ctx.currentTime + HEAT_LOOKAHEAD)
    }, 200)
  }

  private stopMusic(): void {
    if (this.musicTimer !== null) clearInterval(this.musicTimer)
    this.musicTimer = null
    this.music?.stop()
    this.music = null
  }

  /** The combo's heat (0..1): the music swells with it. */
  setHeat(heat: number): void {
    this.heat = heat
    this.music?.setHeat(heat)
  }

  /** Pitch for this purchase: higher with each purchase of a quick run. */
  private buyPitch(): number {
    const now = performance.now() / 1000
    this.buyRun = nextBuyRun(this.buyRun, this.lastBuyAt, now)
    this.lastBuyAt = now
    return buyRunPitch(this.buyRun)
  }

  /** Forgets finished strikes and fades out the oldest ones until there is room for one more. */
  private makeRoom(t: number): void {
    this.voices = this.voices.filter((v) => v.endsAt > t)
    const max = this.touch ? MAX_STRIKE_VOICES.touch : MAX_STRIKE_VOICES.desktop
    while (this.voices.length >= max) {
      const oldest = this.voices.shift()
      if (!oldest) break
      // A few milliseconds of fade: cutting it dead would click.
      oldest.gain.gain.cancelScheduledValues(t)
      oldest.gain.gain.setTargetAtTime(0, t, 0.006)
      try {
        oldest.src?.stop(t + 0.04)
      } catch {
        // already stopped
      }
    }
  }

  /** Metallic anvil hit. Brighter as the combo grows, duller on cold iron (temp 0..1). */
  strike(comboMultiplier = 1, temp = 1): void {
    const ctx = this.ensure()
    if (!ctx || !this.sfx || !this.noise) return
    const t = ctx.currentTime
    // Very fast clicking: keep the mix clean by playing the extra hits softer.
    const level = t - this.lastStrikeAt < 0.045 ? 0.5 : 1
    this.lastStrikeAt = t
    const pitch = strikePitch(comboMultiplier, temp)
    this.makeRoom(t)
    const gain = ctx.createGain()
    gain.gain.value = level
    gain.connect(this.sfx)
    if (this.samples) {
      const buffer = this.samples[strikeSampleIndex(temp)]
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.playbackRate.value = pitch
      src.connect(gain)
      src.start(t)
      this.voices.push({ src, gain, endsAt: t + buffer.duration / pitch })
    } else {
      synthStrike(ctx, gain, t, STRIKE_BASE_HZ * pitch, temp, 1, this.noise)
      this.voices.push({ src: null, gain, endsAt: t + STRIKE_SECONDS })
    }
  }

  /** Hot iron going cold: a soft hiss. */
  hiss(): void {
    const ctx = this.ensure()
    if (!ctx || !this.sfx || !this.noise) return
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2500
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(0.05, t + 0.08)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
    src.connect(hp).connect(g).connect(this.sfx)
    src.start(t)
    src.stop(t + 0.95)
  }

  /** v0.12: a pickaxe on rock: a dull knock and a spray of grit. */
  pick(): void {
    const ctx = this.ensure()
    if (!ctx || !this.sfx || !this.noise) return
    const t = ctx.currentTime
    tone(ctx, this.sfx, 130 + Math.random() * 30, t, 0.12, 0.22, 'triangle')
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1700
    bp.Q.value = 0.8
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.12, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
    src.connect(bp).connect(g).connect(this.sfx)
    src.start(t)
    src.stop(t + 0.2)
  }

  /** Hiring a worker. Each purchase of a quick run plays one step higher. */
  purchase(): void {
    const k = this.buyPitch()
    const ctx = this.ensure()
    if (!ctx || !this.sfx) return
    const t = ctx.currentTime
    tone(ctx, this.sfx, 660 * k, t, 0.12, 0.12, 'triangle')
    tone(ctx, this.sfx, 990 * k, t + 0.06, 0.18, 0.1, 'triangle')
  }

  /** A bright arpeggio. `purchase`: an upgrade bought, which climbs with the run like `purchase()`. */
  chime(purchase = false): void {
    const k = purchase ? this.buyPitch() : 1
    const ctx = this.ensure()
    if (!ctx || !this.sfx) return
    const t = ctx.currentTime
    const out = this.sfx
    ;[523, 659, 784, 1046].forEach((f, i) => tone(ctx, out, f * k, t + i * 0.07, 0.5, 0.08))
  }

  /** Golden Spark: a bright rising run. Starfall: a longer shimmer that falls, then rings. */
  jackpot(starfall = false): void {
    const ctx = this.ensure()
    if (!ctx || !this.sfx) return
    const t = ctx.currentTime
    const out = this.sfx
    const run = starfall ? [2637, 2349, 2093, 1760, 1568, 1319, 1568, 2093, 2637] : [1047, 1319, 1568, 2093, 2637]
    run.forEach((f, i) => tone(ctx, out, f, t + i * (starfall ? 0.06 : 0.045), starfall ? 0.7 : 0.45, starfall ? 0.07 : 0.08, 'triangle'))
  }

  /** A production record: a stamp thud, and a small fanfare for a new power of ten. */
  record(major = false): void {
    const ctx = this.ensure()
    if (!ctx || !this.sfx) return
    const t = ctx.currentTime
    const out = this.sfx
    tone(ctx, out, 110, t, 0.18, 0.25, 'triangle')
    tone(ctx, out, 220, t, 0.12, 0.08)
    if (major) [784, 988, 1175, 1568].forEach((f, i) => tone(ctx, out, f, t + 0.12 + i * 0.08, 0.5, 0.07, 'triangle'))
  }

  /** Steel anvil (v0.7): the rhythm's tenth strike rings like a bell. */
  ring(): void {
    const ctx = this.ensure()
    if (!ctx || !this.sfx) return
    const t = ctx.currentTime
    const out = this.sfx
    tone(ctx, out, 1175, t, 0.9, 0.09, 'triangle')
    tone(ctx, out, 1175 * 2.76, t, 0.5, 0.035)
    tone(ctx, out, 1760, t + 0.03, 0.7, 0.05)
  }

  /** Crystal anvil (v0.7.4): the crystal is full and starts to sing. */
  crystalSong(): void {
    const ctx = this.ensure()
    if (!ctx || !this.sfx) return
    const t = ctx.currentTime
    const out = this.sfx
    // A low hum under a slow, ringing climb: the crystal starts to sing (v0.7.4).
    tone(ctx, out, 220, t, 1.6, 0.07, 'sine')
    tone(ctx, out, 330, t + 0.05, 1.4, 0.04, 'sine')
    ;[1319, 1568, 1976, 2637].forEach((f, i) => tone(ctx, out, f, t + i * 0.09, 1.3 - i * 0.1, 0.045, 'sine'))
  }

  /** Coin Mold: a small, bright clink. */
  coin(): void {
    const ctx = this.ensure()
    if (!ctx || !this.sfx) return
    const t = ctx.currentTime
    tone(ctx, this.sfx, 1976, t, 0.18, 0.07, 'triangle')
    tone(ctx, this.sfx, 2637, t + 0.05, 0.28, 0.06, 'triangle')
  }

  collect(): void {
    const ctx = this.ensure()
    if (!ctx || !this.sfx) return
    const t = ctx.currentTime
    const out = this.sfx
    ;[880, 1175, 1568, 2093, 2637].forEach((f, i) => tone(ctx, out, f, t + i * 0.035, 0.35, 0.05))
  }
}

export const sound = new SoundBoard()

if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as unknown as Record<string, unknown>).__forgemasterSound = sound
}
