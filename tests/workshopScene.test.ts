import { describe, expect, it } from 'vitest'
import { PRODUCERS } from '../src/data/producers'
import { GEARS, WORKSHOP_PROPS, workshopBox, workshopFor, workshopImage } from '../src/components/workshopProps'

describe('the workshop fills up as you hire (v0.8)', () => {
  it('an empty forge has nothing new in it', () => {
    expect(workshopFor({ producers: {} })).toEqual([])
    expect(workshopImage([])).toBeNull()
  })

  it('each kind of worker brings its prop with the first one hired', () => {
    expect(workshopFor({ producers: { striker: 1 } })).toEqual(['sledge'])
    expect(workshopFor({ producers: { striker: 3, apprentice: 1, blacksmith: 2, improved_furnace: 1, mechanical_hammer: 1 } })).toEqual([
      'sledge',
      'bellows',
      'second_anvil',
      'hood',
      'gears',
    ])
  })

  it('props belong to real workers and know where they stand', () => {
    const ids = new Set(PRODUCERS.map((p) => p.id))
    for (const p of WORKSHOP_PROPS) {
      expect(ids.has(p.producer)).toBe(true)
      expect(workshopBox(p.id)).toEqual(p.box)
    }
    expect(ids.has(GEARS.producer)).toBe(true)
    expect(workshopBox('gears')).toEqual(GEARS.box)
  })

  it('draws the props it is given as one image', () => {
    const image = workshopImage(['sledge', 'hood'])!
    expect(image.startsWith('url("data:image/svg+xml,')).toBe(true)
    expect(decodeURIComponent(image)).toContain('viewBox="0 0 1000 600"')
  })
})
