import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PRODUCER_MAP } from '../data/producers'
import { useLang } from '../i18n'
import { COACH_WORDS, SECTION_TEXT, TIP_TEXT } from '../i18n/guide'
import { getUnitPrice } from '../systems/economy'
import { MINE_LAYER_MAP } from '../data/mine'
import { getMinerCost } from '../systems/mine'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { ALL_TIPS, isSectionOpen } from '../systems/guide'
import type { Section } from '../types/game'

// v0.9: the tutorial. One bubble at a time points at what to do next: strike, hire, open a
// section that just appeared, catch an event, meet the merchant. A bubble leaves when the player
// does the thing (or opens the section), or with "Got it"; "I know the game" turns them all off.

interface TipDef {
  id: string
  /** Worth showing now. */
  when: (s: GameSnapshot) => boolean
  /** The player did it: the bubble leaves and counts as read. */
  done?: (s: GameSnapshot) => boolean
  /**
   * Buttons that lead to the thing, most specific first (a side tab, a tab at the top of
   * Upgrades, a button of the phone's bar). The bubble points at the first one on screen;
   * once one was pointed at, reaching `target` counts as read.
   */
  doors?: readonly string[]
  /** The thing itself, pointed at when no door is on screen. */
  target: string
  /** Tapping the target reads the bubble (an event to catch, the merchant). */
  readOnTap?: boolean
  /** Once shown, stays until read even if `when` turns false (a combo fades fast). */
  sticky?: boolean
  /** The target breathes a golden outline (not the anvil: a box around it would look wrong). */
  glow?: boolean
  /** Sits over the bottom of the target, pointing up at it (the anvil: the goal line below stays readable). */
  over?: boolean
  words: () => { title: string; text: string }
}

const tip = (id: string) => () => ({ title: TIP_TEXT[id].title(), text: TIP_TEXT[id].text() })

function section(id: Section, doors: readonly string[], target: string, done?: TipDef['done']): TipDef {
  return {
    id,
    when: (s) => isSectionOpen(s.state, id),
    done,
    doors,
    target,
    words: () => ({ title: SECTION_TEXT[id].title(), text: SECTION_TEXT[id].text() }),
  }
}

const apprentices = (s: GameSnapshot) => s.state.producers.apprentice ?? 0

/** In order of importance: the first one worth showing is shown. */
const TIPS: readonly TipDef[] = [
  // Gone in a few seconds: first.
  { id: 'event', when: (s) => s.spawnedEvent != null, readOnTap: true, target: '.collectible', words: tip('event') },
  {
    id: 'strike',
    when: (s) => s.state.totalClicks < 5,
    done: (s) => s.state.totalClicks >= 5,
    target: '.anvil-art',
    glow: false,
    over: true,
    words: tip('strike'),
  },
  {
    id: 'hire',
    when: (s) => apprentices(s) === 0 && s.state.ingots >= getUnitPrice(PRODUCER_MAP.apprentice.baseCost, 0),
    done: (s) => apprentices(s) > 0,
    target: '[data-testid="buy-apprentice"]',
    words: tip('hire'),
  },
  { id: 'merchant', when: (s) => s.merchant.offer != null, readOnTap: true, target: '[data-testid="merchant-badge"]', words: tip('merchant') },
  { id: 'combo', when: (s) => s.combo.tierName != null, sticky: true, target: '.combo', words: tip('combo') },
  section('upgrades', ['[data-testid="improve-forge"]', '[data-testid="nav-improve"]'], '.upgrades', (s) => s.state.purchasedUpgrades.length > 0),
  section('stock', ['[data-testid="nav-stock"]'], '.resources'),
  section('armory', ['[data-testid="tab-armory"]', '[data-testid="nav-armory"]'], '#tab-armory', (s) => s.state.armory.delivered > 0),
  // v0.9.1: the hammer, in Upgrades (a tab of the panel on wide screens, of the section on a phone).
  section(
    'hammer',
    ['[data-testid="upgrades-part-hammer"]', '[data-testid="improve-hammer"]', '[data-testid="nav-improve"]'],
    '#hammer-panel',
    (s) => (s.state.tools.hammer ?? 0) > 0 || s.state.hammer.weight > 0,
  ),
  section('tools', ['[data-testid="tab-tools"]', '[data-testid="improve-tools"]', '[data-testid="nav-improve"]'], '#tab-tools', (s) =>
    Object.values(s.state.tools).some((level) => level > 0),
  ),
  section('anvil', ['[data-testid="tab-anvil"]', '[data-testid="improve-anvil"]', '[data-testid="nav-improve"]'], '#tab-anvil', (s) => s.state.anvil > 0),
  // v0.12: grandfather's mine: the switch, then the first visit (dig, hire, see the iron arrive).
  section('mine', [], '[data-testid="place-mine"]', (s) => s.state.mine.open),
  {
    id: 'mineStrike',
    when: (s) => s.state.mine.open && s.state.mine.strikes < 3,
    done: (s) => s.state.mine.strikes >= 3,
    target: '[data-testid="mine-stage"]',
    glow: false,
    over: true,
    words: tip('mineStrike'),
  },
  {
    id: 'mineHire',
    when: (s) => s.state.mine.open && (s.state.mine.miners.raw_iron ?? 0) <= 1 && s.state.ingots >= getMinerCost(MINE_LAYER_MAP.raw_iron, 1),
    done: (s) => (s.state.mine.miners.raw_iron ?? 0) > 1,
    doors: ['[data-testid="mine-tab-galleries"]', '[data-testid="nav-galleries"]'],
    target: '[data-testid="hire-miner-raw_iron"]',
    words: tip('mineHire'),
  },
  { id: 'mineIron', when: (s) => s.state.mine.open && (s.state.mine.miners.raw_iron ?? 0) > 1, target: '[data-testid="header-iron"]', words: tip('mineIron') },
]

/** On screen and not hidden: its box, or null. */
function onScreen(selector: string): { el: Element; rect: DOMRect } | null {
  const el = document.querySelector(selector)
  if (!el) return null
  const rect = el.getBoundingClientRect()
  if (rect.width < 1 || rect.height < 1) return null
  if (rect.bottom < 0 || rect.right < 0 || rect.top > window.innerHeight || rect.left > window.innerWidth) return null
  return { el, rect }
}

/** Where the bubble points: a door if one is on screen, else the thing itself. */
function locate(def: TipDef): { el: Element; rect: DOMRect; door: boolean } | null {
  for (const door of def.doors ?? []) {
    const hit = onScreen(door)
    if (hit) return { ...hit, door: true }
  }
  const hit = onScreen(def.target)
  return hit ? { ...hit, door: false } : null
}

interface Props {
  snapshot: GameSnapshot
  engine: GameEngine
  /** A dialog is open: the bubbles wait. */
  hidden: boolean
}

export function Coach({ snapshot, engine, hidden }: Props) {
  useLang()
  const seen = snapshot.state.guide.tips
  const off = hidden || seen.includes(ALL_TIPS) || TIPS.every((t) => seen.includes(t.id))
  const [tipId, setTipId] = useState<string | null>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const latest = useRef(snapshot)
  useLayoutEffect(() => {
    latest.current = snapshot
  })
  const current = useRef<{ id: string | null; el: Element | null; over: boolean }>({ id: null, el: null, over: false })
  // Bubbles whose door was pointed at: reaching the place reads them.
  const usedDoor = useRef(new Set<string>())
  const asked = useRef(new Set<string>())

  // "Show the tutorial again" (Save & load) starts over.
  useEffect(() => {
    if (seen.length === 0) {
      asked.current.clear()
      usedDoor.current.clear()
    }
  }, [seen.length])

  const read = (id: string) => {
    if (asked.current.has(id)) return
    asked.current.add(id)
    engine.seeTip(id)
  }

  useEffect(() => {
    // Off: nothing to render (see below); the loop starts again when the bubbles come back.
    if (off) return
    let frame = 0
    let lastPick = 0
    let lastBox = ''
    let lastBubble: HTMLDivElement | null = null

    const pick = () => {
      const s = latest.current
      const tips = s.state.guide.tips
      const now = current.current.id ? TIPS.find((t) => t.id === current.current.id) : undefined
      // The one on screen leaves when done, or when its place is reached through a door.
      if (now && !tips.includes(now.id)) {
        if (now.done?.(s)) read(now.id)
        else if (usedDoor.current.has(now.id) && onScreen(now.target)) read(now.id)
      }
      let next: { def: TipDef; el: Element } | null = null
      for (const def of TIPS) {
        if (tips.includes(def.id) || asked.current.has(def.id)) continue
        if (def.done?.(s)) continue
        if (!def.when(s) && !(def.sticky && now?.id === def.id)) continue
        const at = locate(def)
        if (!at) continue
        next = { def, el: at.el }
        if (at.door) usedDoor.current.add(def.id)
        break
      }
      const id = next?.def.id ?? null
      const el = next?.el ?? null
      const before = current.current.el
      if (before && before !== el) before.classList.remove('coach-target')
      if (el && next?.def.glow !== false && !el.classList.contains('coach-target')) el.classList.add('coach-target')
      current.current = { id, el, over: next?.def.over === true }
      setTipId(id)
    }

    const place = () => {
      const bubble = bubbleRef.current
      const el = current.current.el
      if (!bubble || !el || !el.isConnected) return
      const r = el.getBoundingClientRect()
      const w = bubble.offsetWidth
      const h = bubble.offsetHeight
      const vw = window.innerWidth
      const vh = window.innerHeight
      const gap = 14
      let side: 'below' | 'above' | 'inside'
      let top: number
      if (current.current.over && r.height > h * 2) {
        // Over the bottom of the target (the stump under the anvil), the arrow up at it.
        side = 'below'
        top = Math.min(r.bottom, vh) - h - 10
      } else if (r.bottom + gap + h <= vh - 8) {
        side = 'below'
        top = r.bottom + gap
      } else if (r.top - gap - h >= 8) {
        side = 'above'
        top = r.top - gap - h
      } else {
        // A target as tall as the screen: the bubble sits inside it, near its bottom.
        side = 'inside'
        top = Math.max(8, Math.min(r.bottom, vh) - h - 16)
      }
      const cx = r.left + r.width / 2
      const left = Math.round(Math.max(8, Math.min(vw - w - 8, cx - w / 2)))
      const arrow = Math.round(Math.max(18, Math.min(w - 18, cx - left)))
      const box = `${left}|${Math.round(top)}|${arrow}|${side}`
      if (box === lastBox && bubble === lastBubble) return
      lastBox = box
      lastBubble = bubble
      bubble.style.left = `${left}px`
      bubble.style.top = `${Math.round(top)}px`
      bubble.style.setProperty('--arrow', `${arrow}px`)
      bubble.dataset.side = side
    }

    const loop = (t: number) => {
      if (t - lastPick > 150) {
        lastPick = t
        pick()
      }
      place()
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)

    // Catching the event, opening the merchant: tapping the target reads the bubble.
    const onTap = (e: Event) => {
      const { id, el } = current.current
      const def = TIPS.find((t) => t.id === id)
      if (def?.readOnTap && el && e.target instanceof Node && el.contains(e.target)) read(def.id)
    }
    document.addEventListener('pointerdown', onTap, true)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('pointerdown', onTap, true)
      current.current.el?.classList.remove('coach-target')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off, engine])

  const def = tipId ? TIPS.find((t) => t.id === tipId) : undefined
  if (off || !def) return null
  const words = def.words()
  return (
    <div key={def.id} className="coach" ref={bubbleRef} role="dialog" aria-live="polite" aria-labelledby="coach-title" data-testid="coach" data-tip={def.id}>
      <p className="coach__title" id="coach-title">
        {words.title}
      </p>
      <p className="coach__text">{words.text}</p>
      <div className="coach__actions">
        <button type="button" className="coach__skip" onClick={() => read(ALL_TIPS)} data-testid="coach-skip">
          {COACH_WORDS.skip()}
        </button>
        <button type="button" className="coach__ok" onClick={() => read(def.id)} data-testid="coach-ok">
          {COACH_WORDS.ok()}
        </button>
      </div>
    </div>
  )
}
