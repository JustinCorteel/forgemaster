import type { EventDef, EventKind } from '../types/game'

// Random events: a collectible appears over the forge for a few seconds.
// Clicking it triggers its outcome.
export const EVENTS: Readonly<Record<EventKind, EventDef>> = {
  blessedIngot: {
    kind: 'blessedIngot',
    name: 'Blessed Ingot',
    description: 'Collect it for a burst of ingots.',
    weight: 50,
    icon: 'blessedIngot',
  },
  hammerOfDestiny: {
    kind: 'hammerOfDestiny',
    name: 'Hammer of Destiny',
    description: 'Strikes ×10 for 15 seconds.',
    weight: 25,
    icon: 'hammerOfDestiny',
    effect: { kind: 'clickFrenzy', multiplier: 10, durationMs: 15_000 },
  },
  overheatedFurnace: {
    kind: 'overheatedFurnace',
    name: 'Overheated Furnace',
    description: 'Passive production ×2 for 30 seconds.',
    weight: 25,
    icon: 'flame',
    effect: { kind: 'productionFrenzy', multiplier: 2, durationMs: 30_000 },
  },
}

export const EVENT_LIST: readonly EventDef[] = Object.values(EVENTS)
