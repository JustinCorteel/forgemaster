import { afterEach, describe, expect, it, vi } from 'vitest'
import { CloudSync, CLOUD_MIN_INTERVAL_MS, type RemoteSaveStore } from '../src/systems/cloudSave'
import { GameEngine } from '../src/systems/engine'
import {
  SAVE_CODE_PREFIX,
  createInitialState,
  createMemoryStorage,
  decodeSaveText,
  encodeSaveCode,
  serializeState,
} from '../src/systems/saveSystem'

const T0 = 1_700_000_000_000

function makeEngine(start = T0, storage = createMemoryStorage()) {
  const clock = { t: start }
  const engine = new GameEngine({ storage, now: () => clock.t, random: () => 0.5, attachToDocument: false })
  return { engine, clock, storage }
}

function play(engine: GameEngine, clock: { t: number }, clicks: number) {
  for (let i = 0; i < clicks; i++) {
    clock.t += 50
    engine.click()
  }
}

function fakeStore(initial: string | null = null) {
  const store = {
    data: initial,
    writes: [] as string[],
    failLoad: false,
    async load() {
      if (store.failLoad) throw new Error('offline')
      return store.data
    },
    async save(json: string) {
      store.writes.push(json)
      store.data = json
    },
  }
  return store
}

const settle = () => new Promise((r) => setTimeout(r, 0))

afterEach(() => {
  vi.useRealTimers()
})

describe('save codes', () => {
  const json = serializeState({ ...createInitialState(T0), ingots: 5, totalProduced: 12, totalClicks: 12 }, T0)!

  it('round-trips through a code', () => {
    const code = encodeSaveCode(json)
    expect(code.startsWith(SAVE_CODE_PREFIX)).toBe(true)
    expect(decodeSaveText(code).state?.totalClicks).toBe(12)
  })

  it('accepts codes with line breaks, without prefix, or raw JSON', () => {
    const code = encodeSaveCode(json)
    const wrapped = code.replace(/(.{20})/g, '$1\n')
    expect(decodeSaveText(`  ${wrapped}  `).state?.ingots).toBe(5)
    expect(decodeSaveText(code.slice(SAVE_CODE_PREFIX.length)).state?.ingots).toBe(5)
    expect(decodeSaveText(json).state?.ingots).toBe(5)
  })

  it('finds the code inside a message sent from another device (v0.7.5)', () => {
    const code = encodeSaveCode(json)
    const message = `My FORGEMASTER save (Dec 8). On your other device: Save & load, then Paste.\n\n${code}`
    expect(decodeSaveText(message).state?.ingots).toBe(5)
    // A messaging app's line breaks inside the code, and words after it.
    const wrapped = code.replace(/(.{40})/g, '$1\n')
    expect(decodeSaveText(`Here it is:\n${wrapped}\nSent from my phone`).state?.ingots).toBe(5)
    expect(decodeSaveText(`${code} thanks`).state?.ingots).toBe(5)
  })

  it('rejects garbage and tampered saves', () => {
    expect(decodeSaveText('').state).toBeNull()
    expect(decodeSaveText('hello there').state).toBeNull()
    const cheated = json.replace('"ingots":5', '"ingots":999999')
    expect(decodeSaveText(encodeSaveCode(cheated)).state).toBeNull() // more ingots than ever produced
  })
})

describe('export / import', () => {
  it('moves a forge from one engine to another', () => {
    const a = makeEngine()
    play(a.engine, a.clock, 120)
    a.engine.buyProducer('apprentice', 'max')
    const exported = a.engine.exportSave()!
    const b = makeEngine(a.clock.t)
    const preview = b.engine.previewImport(exported.code)
    expect(preview.ok).toBe(true)
    if (preview.ok) b.engine.importSave(preview.state)
    expect(b.engine.debugState.producers).toEqual(a.engine.debugState.producers)
    expect(b.engine.debugState.totalClicks).toBe(120)
    expect(b.engine.debugState.ingots).toBeCloseTo(a.engine.debugState.ingots)
  })

  it('explains an invalid code without changing anything', () => {
    const { engine, clock } = makeEngine()
    play(engine, clock, 10)
    const preview = engine.previewImport('FORGEMASTER-1:not-really')
    expect(preview.ok).toBe(false)
    expect(engine.debugState.totalClicks).toBe(10)
  })
})

describe('cloud save', () => {
  it('adopts a newer cloud save on a fresh browser', async () => {
    const other = makeEngine()
    play(other.engine, other.clock, 80)
    const cloudJson = serializeState(other.engine.debugState as never, other.clock.t)!
    const store = fakeStore(cloudJson)
    const { engine } = makeEngine(other.clock.t + 1000)
    await engine.attachRemote(store)
    await settle()
    expect(engine.debugState.totalClicks).toBe(80)
    expect(engine.getSnapshot().saveStatus.cloud.state).toBe('ready')
    expect(store.writes.length).toBe(1) // pushes the adopted state back, stamped now
  })

  it('keeps the local forge when it is newer, and uploads it', async () => {
    const storage = createMemoryStorage()
    const old = serializeState({ ...createInitialState(T0), totalClicks: 3, ingots: 3, totalProduced: 3 }, T0)!
    const first = makeEngine(T0 + 5000, storage)
    play(first.engine, first.clock, 40)
    first.engine.save(first.clock.t)
    const { engine } = makeEngine(first.clock.t + 1000, storage)
    const store = fakeStore(old)
    await engine.attachRemote(store)
    await settle()
    expect(engine.debugState.totalClicks).toBe(40)
    expect(JSON.parse(store.data!).totalClicks).toBe(40)
  })

  it('never overwrites a cloud save it cannot read', async () => {
    const store = fakeStore('{"version":99,"ingots":1}')
    const { engine } = makeEngine()
    await engine.attachRemote(store)
    await settle()
    engine.save()
    await settle()
    expect(store.writes).toHaveLength(0)
    expect(engine.getSnapshot().saveStatus.cloud.state).toBe('error')
  })

  it('stays local when the cloud cannot be reached', async () => {
    const store = fakeStore(null)
    store.failLoad = true
    const { engine } = makeEngine()
    await engine.attachRemote(store)
    engine.save()
    await settle()
    expect(store.writes).toHaveLength(0)
    expect(engine.getSnapshot().saveStatus.cloud.state).toBe('error')
  })
})

describe('cloud write pacing', () => {
  it('writes at most once per interval, newest state wins, forced writes skip the wait', async () => {
    vi.useFakeTimers()
    const clock = { t: T0 }
    const writes: string[] = []
    const store: RemoteSaveStore = { load: async () => null, save: async (j) => void writes.push(j) }
    const sync = new CloudSync(store, () => clock.t, { state: 'ready', lastSyncedAt: null }, () => undefined)

    sync.request('a', 1)
    await vi.advanceTimersByTimeAsync(0)
    expect(writes).toEqual(['a'])

    clock.t += 1000
    sync.request('b', 2)
    sync.request('c', 3)
    await vi.advanceTimersByTimeAsync(5000)
    expect(writes).toEqual(['a']) // throttled

    clock.t += CLOUD_MIN_INTERVAL_MS
    await vi.advanceTimersByTimeAsync(CLOUD_MIN_INTERVAL_MS)
    expect(writes).toEqual(['a', 'c']) // only the newest

    clock.t += 100
    sync.request('d', 4, true)
    await vi.advanceTimersByTimeAsync(0)
    expect(writes).toEqual(['a', 'c', 'd'])
  })

  it('treats a refused write as view-only access, not an error, and stops trying', async () => {
    let attempts = 0
    const store: RemoteSaveStore = {
      load: async () => null,
      save: async () => {
        attempts++
        throw { code: 'invalid_argument', message: 'below minimum level' }
      },
    }
    let status = { state: 'ready' } as { state: string; message?: string }
    const sync = new CloudSync(store, () => Date.now(), { state: 'ready', lastSyncedAt: null }, (s) => (status = s))
    sync.request('a', 1, true)
    await settle()
    expect(status.state).toBe('off')
    expect(status.message).toContain('saved in this browser')
    sync.request('b', 2, true)
    await settle()
    expect(attempts).toBe(1)
  })

  it('never runs two writes at once', async () => {
    let release: () => void = () => undefined
    let active = 0
    let maxActive = 0
    const store: RemoteSaveStore = {
      load: async () => null,
      save: () =>
        new Promise<void>((resolve) => {
          active++
          maxActive = Math.max(maxActive, active)
          release = () => {
            active--
            resolve()
          }
        }),
    }
    const sync = new CloudSync(store, () => Date.now(), { state: 'ready', lastSyncedAt: null }, () => undefined)
    sync.request('a', 1, true)
    sync.request('b', 2, true)
    sync.request('c', 3, true)
    await settle()
    release()
    await settle()
    await settle()
    release()
    await settle()
    expect(maxActive).toBe(1)
  })
})
