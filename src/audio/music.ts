// Generative ambient music for the forge. No audio files: everything is synthesised with
// Web Audio, so it never loops the same way twice and adds nothing to the download.
//
// D Dorian, 66 BPM. Layers: a warm pad, a lute-like arpeggio, a recorder melody now and then,
// a soft frame drum in the busier sections and a distant anvil bell. Sections of four bars
// rise and fall in intensity so the music breathes over a long session.
//
// v0.6.1: the music follows your combo. As the forge heats up, a drum layer comes in on the
// beat, then a low pulse, then off-beat skin taps, and the pad opens up. When the combo drains,
// it eases back over a couple of seconds.
//
// It works on any BaseAudioContext, so the same code renders an offline preview.

const BPM = 66
const BEAT = 60 / BPM
const BAR = BEAT * 4
/** How far ahead notes are scheduled (seconds). */
export const MUSIC_LOOKAHEAD = 2.5
/** The combo layer looks only this far ahead, so it answers the combo within a beat. */
export const HEAT_LOOKAHEAD = 0.35
/** Pad filter cutoff when cold, and how far the combo opens it. */
const PAD_CUTOFF = 650
const PAD_HEAT_OPEN = 900
/** Loudness of the combo layer at full heat (it has to cut through the strikes). */
const HEAT_LEVEL = 1.3

const mtof = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/** Chords as MIDI notes, low voicing for the pad (root, fifth, octave, third). */
const CHORDS: Record<string, number[]> = {
  Dm: [38, 45, 50, 53],
  C: [36, 43, 48, 52],
  G: [43, 50, 55, 59],
  F: [41, 48, 53, 57],
  Am: [45, 52, 57, 60],
  Em: [40, 47, 52, 55],
}

const PROGRESSIONS = [
  ['Dm', 'C', 'G', 'Dm'],
  ['Dm', 'C', 'F', 'G'],
  ['F', 'C', 'Am', 'Dm'],
  ['Dm', 'Am', 'C', 'Dm'],
  ['Dm', 'G', 'Dm', 'C'],
  ['Am', 'G', 'F', 'Em'],
]

/** D Dorian from A4 to D6, for the melody. */
const MELODY_SCALE = [69, 71, 72, 74, 76, 77, 79, 81, 83, 84, 86]

/** Intensity of successive sections: 0 calm, 1 with melody, 2 with drum. */
const INTENSITY_CURVE = [0, 1, 1, 2, 2, 1, 0, 1, 2, 1]

/** Lute patterns: index into the chord's upper notes, one per eighth note (-1 = rest). */
const ARPEGGIOS = [
  [0, 1, 2, 1, 3, 1, 2, 1],
  [0, 2, 1, 2, 0, 2, 1, 3],
  [0, -1, 1, 2, -1, 2, 1, -1],
  [0, 1, 2, 3, 2, 1, -1, 1],
]

/** Melody rhythms in beats: [start, length]. */
const RHYTHMS = [
  [[0, 1.5], [1.5, 0.5], [2, 2]],
  [[0, 1], [1, 1], [2, 0.5], [2.5, 0.5], [3, 1]],
  [[0.5, 0.5], [1, 1], [2, 2]],
  [[0, 2], [2, 1], [3, 1]],
]

export type HeatVoice = 'drum' | 'pulse' | 'tap'

/**
 * What the combo layer plays on one eighth note of the bar (step 0..7) at this heat (0..1).
 * From 0.2: a drum on beats one and three. From 0.45: a drum on every beat and a low pulse.
 * From 0.75: off-beat skin taps (not on phones, `light`, to keep the audio thread relaxed).
 */
export function heatPattern(heat: number, step: number, light = false): { voice: HeatVoice; level: number }[] {
  const hits: { voice: HeatVoice; level: number }[] = []
  if (heat < 0.2) return hits
  const onBeat = step % 2 === 0
  const strong = step === 0 || step === 4
  if (strong || (heat >= 0.45 && onBeat)) hits.push({ voice: 'drum', level: (step === 0 ? 1 : strong ? 0.8 : 0.6) * (0.6 + heat * 0.4) })
  if (heat >= 0.45 && onBeat && (!light || strong)) hits.push({ voice: 'pulse', level: 0.5 + heat * 0.5 })
  if (heat >= 0.75 && !onBeat && !light) hits.push({ voice: 'tap', level: 0.4 + (heat - 0.75) * 2 })
  return hits
}

/**
 * Eases a parameter towards a value from where it is now. Earlier automation is cleared first, so
 * the timeline doesn't grow with every strike and an old curve never overrides the new one.
 */
function glide(param: AudioParam, target: number, t: number, timeConstant: number): void {
  param.cancelScheduledValues(0)
  param.setValueAtTime(param.value, t)
  param.setTargetAtTime(target, t, timeConstant)
}

/** Volume of the combo layer: silent until the combo gets going, full near the top. */
export function heatGain(heat: number): number {
  return Math.max(0, Math.min(1, (heat - 0.12) / 0.6))
}

/** Deterministic random numbers (mulberry32), so a preview can be reproduced. */
function seeded(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Section {
  chords: string[]
  intensity: number
  arpeggio: number[]
  melodyBars: Set<number>
  drum: boolean
  bell: boolean
}

export class MusicPlayer {
  private readonly ctx: BaseAudioContext
  private readonly out: GainNode
  private readonly dry: GainNode
  private readonly wet: GainNode
  private readonly padBus: GainNode
  private readonly padFilter: BiquadFilterNode
  private readonly heatBus: GainNode
  private readonly light: boolean
  private readonly noise: AudioBuffer
  private readonly lfo: OscillatorNode
  private readonly random: () => number
  private nextBarAt = 0
  private bar = 0
  private section: Section | null = null
  private sectionIndex = 0
  private melodyNote = 4
  private stopped = false
  /** Combo heat 0..1, and the combo layer's own eighth-note clock. */
  private heat = 0
  private nextHeatStepAt = 0
  private heatStep = 0
  /** Recent bars and their chords, so the combo pulse plays the right note. */
  private bars: { at: number; chord: number[] }[] = []

  /**
   * `light`: for phones. Half-length reverb (convolution is the heaviest part of the mix),
   * so a busy phone keeps up and the sound doesn't crackle.
   */
  constructor(
    ctx: BaseAudioContext,
    destination: AudioNode,
    options: { volume?: number; seed?: number; light?: boolean } = {},
  ) {
    this.ctx = ctx
    this.random = seeded(options.seed ?? Math.floor(Math.random() * 2 ** 31))

    this.out = ctx.createGain()
    this.out.gain.value = 0
    // Gentle safety net so stacked notes never clip.
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.knee.value = 10
    limiter.ratio.value = 4
    limiter.attack.value = 0.01
    limiter.release.value = 0.4
    // Keep the low end clean under the forge sounds.
    const lowCut = ctx.createBiquadFilter()
    lowCut.type = 'highpass'
    lowCut.frequency.value = 55
    lowCut.Q.value = 0.6
    this.out.connect(lowCut).connect(limiter).connect(destination)
    this.volume = options.volume ?? 0.55

    this.dry = ctx.createGain()
    this.dry.gain.value = 0.75
    this.dry.connect(this.out)
    const reverb = ctx.createConvolver()
    reverb.buffer = options.light ? this.impulse(1.6, 0.5) : this.impulse(3.2, 0.7)
    this.wet = ctx.createGain()
    this.wet.gain.value = 0.5
    this.wet.connect(reverb).connect(this.out)

    // The pad goes through one slowly breathing low-pass filter.
    this.light = options.light ?? false
    this.padBus = ctx.createGain()
    const padFilter = ctx.createBiquadFilter()
    padFilter.type = 'lowpass'
    padFilter.frequency.value = PAD_CUTOFF
    padFilter.Q.value = 0.4
    this.padFilter = padFilter
    this.lfo = ctx.createOscillator()
    this.lfo.frequency.value = 0.045
    const lfoDepth = ctx.createGain()
    lfoDepth.gain.value = 260
    this.lfo.connect(lfoDepth).connect(padFilter.frequency)
    this.padBus.connect(padFilter)
    padFilter.connect(this.dry)
    padFilter.connect(this.wet)

    // The combo layer: its own bus, so it can swell and fade as a whole.
    this.heatBus = ctx.createGain()
    this.heatBus.gain.value = 0
    this.heatBus.connect(this.dry)
    const heatSend = ctx.createGain()
    heatSend.gain.value = 0.35
    this.heatBus.connect(heatSend).connect(this.wet)

    const len = Math.floor(ctx.sampleRate * 0.25)
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = this.random() * 2 - 1
  }

  private targetVolume = 0.55

  set volume(value: number) {
    this.targetVolume = Math.max(0, Math.min(1, value))
  }

  /** Fades in and schedules the first bars. */
  start(at = this.ctx.currentTime + 0.1): void {
    this.nextBarAt = at
    this.nextHeatStepAt = at
    this.lfo.start(at)
    this.out.gain.setValueAtTime(0, at)
    this.out.gain.linearRampToValueAtTime(this.targetVolume, at + 4)
    this.scheduleUntil(at + MUSIC_LOOKAHEAD)
  }

  /** Schedules every bar that starts before `time`. Call it regularly while playing. */
  scheduleUntil(time: number): void {
    if (this.stopped) return
    while (this.nextBarAt < time) {
      this.scheduleBar(this.nextBarAt)
      this.nextBarAt += BAR
      this.bar += 1
    }
  }

  /**
   * The combo's heat, 0..1. The layer swells quickly when it rises and eases out over a couple of
   * seconds when it falls; the pad opens with it.
   */
  setHeat(value: number): void {
    const heat = Math.max(0, Math.min(1, value))
    if (Math.abs(heat - this.heat) < 0.02 && !(heat === 0 && this.heat > 0)) return
    const rising = heat > this.heat
    this.heat = heat
    if (this.stopped) return
    const t = this.ctx.currentTime
    glide(this.heatBus.gain, heatGain(heat) * HEAT_LEVEL, t, rising ? 0.2 : 0.7)
    glide(this.padFilter.frequency, PAD_CUTOFF + heat * PAD_HEAT_OPEN, t, rising ? 0.5 : 1.2)
  }

  /** Schedules the combo layer's eighth notes up to `time`. Call it often (every 200 ms). */
  scheduleHeat(time: number): void {
    if (this.stopped) return
    const step = BEAT / 2
    // Back from a pause: skip the notes that are already late instead of playing them all at once.
    const now = this.ctx.currentTime
    while (this.nextHeatStepAt < now - 0.02) {
      this.nextHeatStepAt += step
      this.heatStep += 1
    }
    while (this.nextHeatStepAt < time) {
      const t = this.nextHeatStepAt
      for (const hit of heatPattern(this.heat, this.heatStep % 8, this.light)) {
        if (hit.voice === 'drum') this.drum(t, hit.level, this.heatBus)
        else if (hit.voice === 'pulse') this.pluck(this.chordAt(t)[0] + 12, t, 0.07 * hit.level, 0.6, 700, this.heatBus)
        else this.tap(t, hit.level)
      }
      this.nextHeatStepAt += step
      this.heatStep += 1
    }
  }

  private chordAt(t: number): number[] {
    for (let i = this.bars.length - 1; i >= 0; i--) if (this.bars[i].at <= t + 1e-6) return this.bars[i].chord
    return CHORDS.Dm
  }

  /** Fades out, then frees every node. */
  stop(fadeSeconds = 1.5): void {
    if (this.stopped) return
    this.stopped = true
    const t = this.ctx.currentTime
    this.out.gain.cancelScheduledValues(t)
    this.out.gain.setValueAtTime(this.out.gain.value, t)
    this.out.gain.linearRampToValueAtTime(0, t + fadeSeconds)
    try {
      this.lfo.stop(t + fadeSeconds + 0.1)
    } catch {
      /* already stopped */
    }
    setTimeout(() => this.out.disconnect(), (fadeSeconds + 4) * 1000)
  }

  // ---------------------------------------------------------------------------
  // Composition
  // ---------------------------------------------------------------------------

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.random() * list.length)]
  }

  private newSection(): Section {
    // The very first section is always calm, so the music eases in.
    const intensity = this.sectionIndex === 0 ? 0 : INTENSITY_CURVE[this.sectionIndex % INTENSITY_CURVE.length]
    this.sectionIndex += 1
    const melodyBars = new Set<number>()
    if (intensity >= 1) {
      for (const b of [0, 1, 2, 3]) if (this.random() < (intensity === 2 ? 0.7 : 0.45)) melodyBars.add(b)
    }
    return {
      chords: this.sectionIndex === 1 ? PROGRESSIONS[0] : this.pick(PROGRESSIONS),
      intensity,
      arpeggio: this.pick(ARPEGGIOS),
      melodyBars,
      drum: intensity === 2,
      bell: intensity === 0 ? this.random() < 0.6 : this.random() < 0.2,
    }
  }

  private scheduleBar(t: number): void {
    const inSection = this.bar % 4
    if (inSection === 0 || !this.section) this.section = this.newSection()
    const section = this.section
    const chord = CHORDS[section.chords[inSection]]
    this.bars.push({ at: t, chord })
    if (this.bars.length > 6) this.bars.shift()

    // Pad: the whole bar, overlapping the next one through its release.
    // The low root stays softer than the upper voices so the pad never gets muddy.
    chord.forEach((midi, i) => this.pad(midi, t, BAR, (inSection === 0 ? 0.016 : 0.014) * (i === 0 ? 0.5 : 1)))
    // Bass pluck on the downbeat.
    this.pluck(chord[0], t, 0.075, 2.6, 1100)

    // Lute arpeggio on the upper notes of the chord, an octave up.
    const upper = chord.slice(1).map((m) => m + 12)
    upper.push(chord[0] + 24)
    const density = section.intensity === 0 ? 0.55 : section.intensity === 1 ? 0.8 : 0.9
    section.arpeggio.forEach((index, step) => {
      if (index < 0 || this.random() > density) return
      const accent = step === 0 ? 1.3 : step % 2 === 0 ? 1 : 0.8
      const humanise = this.random() * 0.015 // only late, never before the bar starts
      this.pluck(upper[index], t + step * (BEAT / 2) + humanise, 0.055 * accent * (0.85 + this.random() * 0.3), 1.6, 4200)
    })

    if (section.melodyBars.has(inSection)) this.melodyPhrase(t, chord)
    if (section.drum) this.drumBar(t)
    if (section.bell && inSection === 0) this.bell(t + BEAT * 2 + this.random() * BEAT)
  }

  private melodyPhrase(t: number, chord: number[]): void {
    const rhythm = this.pick(RHYTHMS)
    const chordPitches = new Set(chord.map((m) => m % 12))
    rhythm.forEach(([start, length], i) => {
      // Random walk on the scale, mostly by step.
      const step = this.pick([-2, -1, -1, 0, 1, 1, 2])
      this.melodyNote = Math.max(0, Math.min(MELODY_SCALE.length - 1, this.melodyNote + step))
      // Strong beats and the last note land on a chord tone.
      if (start % 2 === 0 || i === rhythm.length - 1) {
        for (let d = 0; d < MELODY_SCALE.length; d++) {
          const up = this.melodyNote + d
          const down = this.melodyNote - d
          if (up < MELODY_SCALE.length && chordPitches.has(MELODY_SCALE[up] % 12)) {
            this.melodyNote = up
            break
          }
          if (down >= 0 && chordPitches.has(MELODY_SCALE[down] % 12)) {
            this.melodyNote = down
            break
          }
        }
      }
      this.recorder(MELODY_SCALE[this.melodyNote], t + start * BEAT, length * BEAT * 0.92, 0.05)
    })
  }

  private drumBar(t: number): void {
    const hits: [number, number][] = [
      [0, 1],
      [1.5, 0.45],
      [2, 0.75],
      [3.5, 0.4],
    ]
    for (const [beat, level] of hits) {
      if (beat > 0 && this.random() < 0.2) continue
      this.drum(t + beat * BEAT, level)
    }
  }

  // ---------------------------------------------------------------------------
  // Instruments
  // ---------------------------------------------------------------------------

  /** Two detuned saws through the shared breathing filter. */
  private pad(midi: number, t: number, length: number, level: number): void {
    const ctx = this.ctx
    const g = ctx.createGain()
    const attack = 1.4
    const release = 2.4
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(level, t + attack)
    g.gain.setValueAtTime(level, t + length)
    g.gain.linearRampToValueAtTime(0, t + length + release)
    g.connect(this.padBus)
    for (const detune of [-7, 7]) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = mtof(midi)
      osc.detune.value = detune
      osc.connect(g)
      osc.start(t)
      osc.stop(t + length + release + 0.05)
    }
  }

  /** Plucked string: bright attack that darkens quickly, like a lute or a harp. */
  private pluck(midi: number, t: number, level: number, decay: number, brightness: number, out?: AudioNode): void {
    const ctx = this.ctx
    const f = mtof(midi)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 0.7
    filter.frequency.setValueAtTime(brightness, t)
    filter.frequency.exponentialRampToValueAtTime(Math.max(200, brightness * 0.3), t + 0.5)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(level, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    filter.connect(g)
    if (out) g.connect(out)
    else {
      g.connect(this.dry)
      g.connect(this.wet)
    }
    const body = ctx.createOscillator()
    body.type = 'triangle'
    body.frequency.value = f
    const overtone = ctx.createOscillator()
    overtone.type = 'sine'
    overtone.frequency.value = f * 2.003
    const overtoneGain = ctx.createGain()
    overtoneGain.gain.value = 0.4
    body.connect(filter)
    overtone.connect(overtoneGain).connect(filter)
    for (const osc of [body, overtone]) {
      osc.start(t)
      osc.stop(t + decay + 0.05)
    }
  }

  /** Breathy recorder: soft attack, gentle vibrato that comes in after the attack. */
  private recorder(midi: number, t: number, length: number, level: number): void {
    const ctx = this.ctx
    const f = mtof(midi)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(level, t + 0.07)
    g.gain.setValueAtTime(level * 0.85, t + Math.max(0.08, length - 0.05))
    g.gain.linearRampToValueAtTime(0, t + length + 0.25)
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = 3400
    tone.connect(g)
    g.connect(this.dry)
    g.connect(this.wet)
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = f
    const reed = ctx.createOscillator()
    reed.type = 'triangle'
    reed.frequency.value = f
    const reedGain = ctx.createGain()
    reedGain.gain.value = 0.18
    const vibrato = ctx.createOscillator()
    vibrato.frequency.value = 5.2
    const depth = ctx.createGain()
    depth.gain.setValueAtTime(0, t)
    depth.gain.linearRampToValueAtTime(9, t + Math.min(0.5, length))
    vibrato.connect(depth)
    depth.connect(osc.detune)
    depth.connect(reed.detune)
    osc.connect(tone)
    reed.connect(reedGain).connect(tone)
    // A breath of noise at the start of the note.
    const breath = ctx.createBufferSource()
    breath.buffer = this.noise
    const breathFilter = ctx.createBiquadFilter()
    breathFilter.type = 'bandpass'
    breathFilter.frequency.value = f * 2
    breathFilter.Q.value = 1.2
    const breathGain = ctx.createGain()
    breathGain.gain.setValueAtTime(level * 0.5, t)
    breathGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
    breath.connect(breathFilter).connect(breathGain).connect(g)
    const end = t + length + 0.3
    for (const node of [osc, reed, vibrato]) {
      node.start(t)
      node.stop(end)
    }
    breath.start(t)
  }

  /** Frame drum: a short pitch drop and a touch of skin noise. */
  private drum(t: number, level: number, out?: AudioNode): void {
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(115, t)
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.14)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(0.22 * level, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
    osc.connect(g)
    g.connect(out ?? this.dry)
    const skin = ctx.createBufferSource()
    skin.buffer = this.noise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 900
    bp.Q.value = 0.9
    const sg = ctx.createGain()
    sg.gain.setValueAtTime(0.05 * level, t)
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07)
    skin.connect(bp).connect(sg)
    if (out) sg.connect(out)
    else {
      sg.connect(this.dry)
      sg.connect(this.wet)
    }
    osc.start(t)
    osc.stop(t + 0.5)
    skin.start(t)
  }

  /** Off-beat tap on the drum's skin: a short, bright breath of noise. */
  private tap(t: number, level: number): void {
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2400
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(0.035 * level, t + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
    src.connect(hp).connect(g).connect(this.heatBus)
    src.start(t)
    src.stop(t + 0.07)
  }

  /** A distant anvil ringing: inharmonic partials, long tail, mostly reverb. */
  private bell(t: number): void {
    const ctx = this.ctx
    const base = mtof(this.pick([74, 77, 81]))
    const partials: [number, number, number][] = [
      [1, 0.03, 3.5],
      [2.76, 0.012, 2.2],
      [5.4, 0.006, 1.2],
      [8.93, 0.003, 0.7],
    ]
    for (const [ratio, level, decay] of partials) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = base * ratio
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(level, t + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
      osc.connect(g)
      g.connect(this.wet)
      const dryLevel = ctx.createGain()
      dryLevel.gain.value = 0.35
      g.connect(dryLevel).connect(this.dry)
      osc.start(t)
      osc.stop(t + decay + 0.05)
    }
  }

  /** Stereo reverb tail: decaying noise, a little darker at the end. */
  private impulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx
    const len = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch)
      let smooth = 0
      for (let i = 0; i < len; i++) {
        const x = i / len
        const white = this.random() * 2 - 1
        // One-pole low-pass that closes over time: the tail gets darker.
        const k = 0.5 + 0.45 * x
        smooth = smooth * k + white * (1 - k)
        data[i] = smooth * Math.exp(-x * seconds / decay) * (1.6 - x)
      }
    }
    return buffer
  }
}
