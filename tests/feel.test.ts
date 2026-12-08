import { describe, expect, it } from 'vitest'
import { HAPTIC_PATTERNS, mayVibrate, patternLength } from '../src/audio/haptics'
import { heatGain, heatPattern } from '../src/audio/music'
import { BUY_RUN_GAP, BUY_RUN_STEPS, buyRunPitch, nextBuyRun } from '../src/audio/sound'
import { formatNumber, formatSteadyNumber, formatSteadyRate, formatSteadyShort } from '../src/utils/format'
import { easeOutCubic, ROLL, rollDuration, rollValue } from '../src/utils/rolling'

describe('rolling counters', () => {
  it('small changes jump straight to the new value', () => {
    expect(rollDuration(200_000, 200_005.9)).toBe(0) // a production tick
    expect(rollDuration(1_000, 1_015)).toBe(0) // 1.5%
    expect(rollDuration(5, 5)).toBe(0)
  })

  it('big gains count up, bigger gains take longer', () => {
    const spark = rollDuration(10_000, 14_000)
    const starfall = rollDuration(10_000, 200_000)
    expect(spark).toBeGreaterThan(ROLL.upMs[0] - 1)
    expect(starfall).toBeGreaterThan(spark)
    expect(starfall).toBeLessThanOrEqual(ROLL.upMs[1])
  })

  it('purchases count down faster than gains count up', () => {
    expect(rollDuration(1_000, 200)).toBeLessThan(rollDuration(200, 1_000))
    expect(rollDuration(1_000, 0)).toBeLessThanOrEqual(ROLL.downMs[1])
  })

  it('eases out and lands exactly on the target', () => {
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
    expect(rollValue(0, 100, 0, 500)).toBe(0)
    expect(rollValue(0, 100, 250, 500)).toBeGreaterThan(50) // fast first, slow at the end
    expect(rollValue(0, 100, 500, 500)).toBe(100)
    expect(rollValue(0, 100, 900, 500)).toBe(100)
    expect(rollValue(0, 100, 10, 0)).toBe(100)
  })
})

describe('steady counters', () => {
  it('keep four figures past a million, so the text keeps its width', () => {
    expect(formatSteadyNumber(1_200_000)).toBe('1.200 million')
    expect(formatSteadyNumber(1_205_000)).toBe('1.205 million')
    expect(formatSteadyNumber(12_050_000)).toBe('12.05 million')
    expect(formatSteadyNumber(999_900_000)).toBe('999.9 million')
    expect(formatSteadyNumber(1e9)).toBe('1.000 billion')
    // The ordinary format still trims, for prices and texts.
    expect(formatNumber(1_200_000)).toBe('1.2 million')
    const widths = [1.2e6, 1.205e6, 1.21e6, 3e6, 9.999e6].map((v) => formatSteadyNumber(v).length)
    expect(new Set(widths).size).toBe(1)
  })

  it('never shows more than you own', () => {
    expect(formatSteadyNumber(1_209_999)).toBe('1.209 million')
    expect(formatSteadyNumber(999_999.9)).toBe('999,999')
  })

  it('the phone header uses the short form, steady too', () => {
    expect(formatSteadyShort(5_006_000)).toBe('5.00M')
    expect(formatSteadyShort(12_050_000_000)).toBe('12.05B')
    expect(formatSteadyShort(999_999)).toBe('999,999')
  })

  it('rates keep their decimals too', () => {
    expect(formatSteadyRate(0)).toBe('0')
    expect(formatSteadyRate(0.5)).toBe('0.50')
    expect(formatSteadyRate(0.04)).toBe('0.04')
    expect(formatSteadyRate(58)).toBe('58.0')
    expect(formatSteadyRate(1234.5)).toBe('1,234')
    expect(formatSteadyRate(2.5e6)).toBe('2.500 million')
  })
})

describe('purchase runs', () => {
  it('climbs a step with each quick purchase and starts over after a pause', () => {
    let run = nextBuyRun(0, -Infinity, 10)
    expect(run).toBe(0)
    run = nextBuyRun(run, 10, 10.5)
    expect(run).toBe(1)
    run = nextBuyRun(run, 10.5, 10.5 + BUY_RUN_GAP)
    expect(run).toBe(2)
    expect(nextBuyRun(run, 12, 12 + BUY_RUN_GAP + 0.01)).toBe(0)
  })

  it('goes up a major scale, an octave at the eighth purchase, and holds at the top', () => {
    expect(buyRunPitch(0)).toBe(1)
    expect(buyRunPitch(1)).toBeCloseTo(2 ** (2 / 12))
    expect(buyRunPitch(7)).toBeCloseTo(2)
    const top = buyRunPitch(BUY_RUN_STEPS.length - 1)
    expect(buyRunPitch(50)).toBe(top)
    for (let i = 1; i < BUY_RUN_STEPS.length; i++) expect(buyRunPitch(i)).toBeGreaterThan(buyRunPitch(i - 1))
  })
})

describe('music following the combo', () => {
  const bar = (heat: number, light = false) =>
    Array.from({ length: 8 }, (_, step) => heatPattern(heat, step, light)).flat()

  it('is silent while the combo is cold', () => {
    expect(bar(0)).toEqual([])
    expect(bar(0.15)).toEqual([])
    expect(heatGain(0)).toBe(0)
    expect(heatGain(0.1)).toBe(0)
  })

  it('adds layers as the heat rises', () => {
    const count = (heat: number, voice: string) => bar(heat).filter((h) => h.voice === voice).length
    expect(count(0.3, 'drum')).toBe(2) // beats one and three
    expect(count(0.3, 'pulse')).toBe(0)
    expect(count(0.5, 'drum')).toBe(4) // every beat
    expect(count(0.5, 'pulse')).toBe(4)
    expect(count(0.5, 'tap')).toBe(0)
    expect(count(0.9, 'tap')).toBe(4) // off-beats
    expect(heatGain(1)).toBe(1)
    expect(heatGain(0.5)).toBeGreaterThan(heatGain(0.3))
  })

  it('stays lighter on phones', () => {
    const phone = bar(1, true)
    expect(phone.filter((h) => h.voice === 'tap')).toHaveLength(0)
    expect(phone.filter((h) => h.voice === 'pulse')).toHaveLength(2)
    expect(phone.length).toBeLessThan(bar(1).length)
  })

  it('keeps every level within range', () => {
    for (const heat of [0.2, 0.45, 0.75, 1]) {
      for (const hit of bar(heat)) {
        expect(hit.level).toBeGreaterThan(0)
        expect(hit.level).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('vibration', () => {
  it('a strike tick never cuts off a longer pattern', () => {
    const jackpot = patternLength(HAPTIC_PATTERNS.jackpot)
    expect(jackpot).toBeGreaterThan(100)
    const busyUntil = 1_000 + jackpot
    expect(mayVibrate(patternLength(HAPTIC_PATTERNS.strike), 1_050, busyUntil)).toBe(false)
    expect(mayVibrate(patternLength(HAPTIC_PATTERNS.strike), busyUntil, busyUntil)).toBe(true)
    // A bigger moment still takes over.
    expect(mayVibrate(patternLength(HAPTIC_PATTERNS.starfall), 1_050, busyUntil)).toBe(true)
  })

  it('makes every pulse long enough for a phone motor to be felt, the strike tick still short', () => {
    for (const pattern of Object.values(HAPTIC_PATTERNS)) {
      const pulses = Array.isArray(pattern) ? pattern.filter((_, i) => i % 2 === 0) : [pattern]
      for (const ms of pulses) expect(ms).toBeGreaterThanOrEqual(30)
    }
    expect(patternLength(HAPTIC_PATTERNS.strike)).toBeLessThanOrEqual(40)
    expect(patternLength(HAPTIC_PATTERNS.buy)).toBeLessThanOrEqual(40)
  })
})
