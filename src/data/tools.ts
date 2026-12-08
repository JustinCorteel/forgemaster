import type { ToolDef } from '../types/game'

// Tool workshop: bought with Gold Coins. Each tool has its own role, so no two
// tools multiply the same thing (no redundant stacking with the ingot upgrades
// either: hammers multiply the base strike only). Since 0.5.2, three tools work on
// the armory side: more customers (Shop Sign), more room for them (Display Rack) and
// coins straight from the anvil (Coin Mold).
// Names avoid the ingot upgrades already in the game (Steel Hammer, Striking Runes).
export const TOOLS: readonly ToolDef[] = [
  {
    id: 'hammer',
    name: 'Hammer',
    role: 'Makes every strike stronger',
    icon: 'steelHammer',
    levels: [
      {
        name: 'Reinforced Hammer',
        description: 'Iron bands around the head keep it from cracking.',
        cost: 3,
        effect: { type: 'clickMultiplier', value: 1.5 },
      },
      {
        name: 'Tempered Hammer',
        description: 'Quenched in oil, hard as a mountain.',
        cost: 12,
        effect: { type: 'clickMultiplier', value: 1.5 },
      },
      {
        name: "Master's Hammer",
        description: 'Perfectly balanced. It almost swings itself.',
        cost: 40,
        effect: { type: 'clickMultiplier', value: 2 },
      },
      {
        name: 'Enchanted Hammer',
        description: 'Each blow lands with the weight of three.',
        cost: 120,
        effect: { type: 'clickMultiplier', value: 2 },
      },
      {
        name: 'Rune-Etched Hammer',
        description: 'The runes glow brighter with every blow.',
        cost: 350,
        effect: { type: 'clickMultiplier', value: 2 },
      },
      {
        name: 'Dragonbone Hammer',
        description: 'Light as a feather, hard as a promise.',
        cost: 900,
        effect: { type: 'clickMultiplier', value: 2.5 },
      },
    ],
  },
  {
    id: 'bellows',
    name: 'Bellows',
    role: 'Longer, stronger combos',
    icon: 'bellows',
    levels: [
      {
        name: 'Perfected Bellows',
        description: 'Steady air, steady heat: the iron stays hot longer.',
        cost: 4,
        effect: { type: 'combo', graceMs: 1000, bonus: 0 },
      },
      {
        name: 'Twin Bellows',
        description: 'Two bellows, one rhythm.',
        cost: 15,
        effect: { type: 'combo', graceMs: 0, bonus: 0.15 },
      },
      {
        name: "Dragon's Breath Bellows",
        description: 'Some say the leather came from a real dragon.',
        cost: 50,
        effect: { type: 'combo', graceMs: 500, bonus: 0.25 },
      },
      {
        name: 'Storm Bellows',
        description: 'A gust strong enough to keep white heat on its own.',
        cost: 200,
        effect: { type: 'combo', graceMs: 500, bonus: 0.1 },
      },
      {
        name: 'Phoenix Bellows',
        description: 'The fire flares up again every time it should die.',
        cost: 520,
        effect: { type: 'combo', graceMs: 500, bonus: 0.15 },
      },
    ],
  },
  {
    id: 'tongs',
    name: 'Tongs',
    role: 'Better random events',
    icon: 'tongs',
    levels: [
      {
        name: 'Precision Tongs',
        description: 'Catch a Blessed Ingot without dropping half of it.',
        cost: 6,
        effect: { type: 'events', rewardMultiplier: 1.5, frequency: 1, duration: 1 },
      },
      {
        name: "Master's Tongs",
        description: 'Lucky finds seem to come to them.',
        cost: 20,
        effect: { type: 'events', rewardMultiplier: 1, frequency: 1.25, duration: 1 },
      },
      {
        name: 'Starmetal Tongs',
        description: 'Blessings linger when you hold them.',
        cost: 55,
        effect: { type: 'events', rewardMultiplier: 1, frequency: 1, duration: 1.5 },
      },
      {
        name: 'Moonsilver Tongs',
        description: 'They never let a blessing slip.',
        cost: 240,
        effect: { type: 'events', rewardMultiplier: 2, frequency: 1, duration: 1 },
      },
      {
        name: 'Fate-Touched Tongs',
        description: 'Luck seems to follow whoever holds them.',
        cost: 560,
        effect: { type: 'events', rewardMultiplier: 1, frequency: 1.25, duration: 1 },
      },
    ],
  },
  // v0.5.2: the armory side of the workshop
  {
    id: 'shop_sign',
    name: 'Shop Sign',
    role: 'Customers come more often',
    icon: 'shopSign',
    levels: [
      {
        name: 'Painted Board',
        description: 'A hammer and an anvil, roughly painted. People notice.',
        cost: 8,
        effect: { type: 'reputation', value: 0.15 },
      },
      {
        name: 'Wrought-Iron Sign',
        description: 'It creaks in the wind and draws every eye in the street.',
        cost: 30,
        effect: { type: 'reputation', value: 0.15 },
      },
      {
        name: 'Gilded Sign',
        description: 'The gold leaf catches the sun from across the market.',
        cost: 90,
        effect: { type: 'reputation', value: 0.15 },
      },
      {
        name: "Herald's Banner",
        description: 'A herald cries your name at every crossroads.',
        cost: 250,
        effect: { type: 'reputation', value: 0.15 },
      },
      {
        name: 'Royal Arms',
        description: 'By appointment to the crown. Everyone wants what the king has.',
        cost: 600,
        effect: { type: 'reputation', value: 0.15 },
      },
    ],
  },
  {
    id: 'display_rack',
    name: 'Display Rack',
    role: 'More orders can wait at once',
    icon: 'displayRack',
    levels: [
      {
        name: 'Weapon Rack',
        description: 'Your best blades by the door. One more customer can wait inside.',
        cost: 40,
        effect: { type: 'capacity', value: 1 },
      },
      {
        name: 'Showroom',
        description: 'A whole wall of steel, and benches for the patient.',
        cost: 300,
        effect: { type: 'capacity', value: 1 },
      },
    ],
  },
  {
    id: 'coin_mold',
    name: 'Coin Mold',
    role: 'Strikes sometimes drop Gold Coins',
    icon: 'coinMold',
    levels: [
      {
        name: 'Clay Coin Mold',
        description: 'Now and then a drop of gold lands in just the right place.',
        cost: 15,
        effect: { type: 'coinChance', value: 0.002 },
      },
      {
        name: 'Bronze Coin Mold',
        description: 'Twelve cavities, and the gold seems to find them.',
        cost: 80,
        effect: { type: 'coinChance', value: 0.002 },
      },
      {
        name: "Mint-Master's Mold",
        description: "Stolen from the royal mint, or so the story goes.",
        cost: 300,
        effect: { type: 'coinChance', value: 0.002 },
      },
    ],
  },
]

export const TOOL_MAP: Readonly<Record<string, ToolDef>> = Object.fromEntries(TOOLS.map((t) => [t.id, t]))
