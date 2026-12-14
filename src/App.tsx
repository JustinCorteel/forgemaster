import { useLayoutEffect, useRef, useState } from 'react'
import { haptics } from './audio/haptics'
import { sound } from './audio/sound'
import { AchievementPanel } from './components/AchievementPanel'
import { Coach } from './components/Coach'
import { ConfirmResetDialog } from './components/ConfirmResetDialog'
import { ForgeClicker } from './components/ForgeClicker'
import { Header } from './components/Header'
import { IconDefs } from './components/Icon'
import { OfflineRewardModal } from './components/OfflineRewardModal'
import { PatchNotesDialog } from './components/PatchNotesDialog'
import { MineNav, PhoneNav, type MineNavId } from './components/PhoneNav'
import { MineView, type Place } from './components/MineView'
import { MinePanel } from './components/MinePanel'
import type { MineTab } from './components/mineTabs'
import { ProductionDialog } from './components/ProductionDialog'
import { JournalDialog } from './components/JournalDialog'
import { PurchaseConfirm } from './components/PurchaseConfirm'
import {
  getImproveTabs,
  getPhoneNav,
  getSideTabs,
  improveShown,
  phoneNavShown,
  shownSideTab,
  type ImproveTab,
  type UpgradesPart,
  type PhoneNavId,
  type PhoneView,
  type SideTab,
} from './components/sections'
import { SidePanel } from './components/SidePanel'
import { RelicPanel } from './components/RelicPanel'
import { ResourcePanel } from './components/ResourcePanel'
import { SaveDialog } from './components/SaveDialog'
import { TabLockOverlay } from './components/TabLockOverlay'
import { Toasts } from './components/Toasts'
import { UpdateBanner } from './components/UpdateBanner'
import { UpgradePanel } from './components/UpgradePanel'
import { PATCH_NOTES } from './data/patchNotes'
import { L, useLang } from './i18n'
import { isSectionOpen } from './systems/guide'
import { useGame, useHapticsSetting, useMusicSetting, usePatchNotes, useSoundSetting } from './hooks/useGame'

export default function App() {
  // v0.8.5: the whole game redraws in the other language at once.
  useLang()
  const { snapshot, engine, takeOver } = useGame()
  const [soundOn, toggleSound] = useSoundSetting()
  const [musicOn, toggleMusic] = useMusicSetting()
  const hapticsSetting = useHapticsSetting()
  const [dialog, setDialog] = useState<'none' | 'saves' | 'reset' | 'notes' | 'production' | 'journal'>('none')
  const notes = usePatchNotes(snapshot.state.totalProduced > 0)
  // The right column's tab, shared with the phone's bottom bar, and what a phone shows under the forge.
  const [sideTab, setSideTab] = useState<SideTab>('workers')
  const [phoneView, setPhoneView] = useState<PhoneView>('side')
  // The part of Upgrades last opened on a phone: its button comes back to it (v0.8.6).
  const [improveTab, setImproveTab] = useState<ImproveTab>('forge')
  // v0.9.1: the Upgrades panel shows the forge's upgrades or the hammer (tabs on wide screens).
  const [upgradesPart, setUpgradesPart] = useState<UpgradesPart>('forge')
  // v0.12: the forge or grandfather's mine, and the mine's tab.
  const [place, setPlace] = useState<Place>('forge')
  const [mineTab, setMineTab] = useState<MineTab>('galleries')
  const resetSideScroll = useRef(false)
  const sideTabs = getSideTabs(snapshot)
  const sideShown = shownSideTab(sideTab, sideTabs)

  /** Show a tab of the right column under the forge; another tab starts at its top. */
  const showSide = (tab: SideTab) => {
    if (tab !== sideShown) resetSideScroll.current = true
    setPhoneView('side')
    setSideTab(tab)
  }

  const showImprove = (wanted: ImproveTab) => {
    // The part last opened, or the first one open (v0.9: the forge's upgrades may not be there yet).
    const open = getImproveTabs(snapshot, sideTabs)
    const part = open.some((t) => t.id === wanted) ? wanted : (open[0]?.id ?? 'forge')
    setImproveTab(part)
    if (part === 'forge' || part === 'hammer') {
      setUpgradesPart(part)
      setPhoneView('upgrades')
    } else showSide(part)
  }

  const inMine = place === 'mine' && snapshot.state.mine.open
  const goTo = (to: Place) => {
    resetSideScroll.current = true
    setPhoneView('side')
    setPlace(to)
  }
  /** The phone's bottom bar in the mine: its tabs, the Legacy (in the forge) and the stock. */
  const pickMineSection = (id: MineNavId) => {
    if (id === 'stock') setPhoneView('stock')
    else if (id === 'legacy') {
      setPlace('forge')
      showSide('legacy')
    } else {
      if (id !== mineTab) resetSideScroll.current = true
      setPhoneView('side')
      setMineTab(id)
    }
  }

  const pickPhoneSection = (id: PhoneNavId) => {
    if (id === phoneNavShown(phoneView, sideShown)) {
      // Tapping the section you are in takes you back to its top.
      const view = phoneView === 'side' ? 'side' : phoneView
      document.querySelector(`[data-view="${view}"]`)?.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    if (id === 'stock') setPhoneView('stock')
    else if (id === 'improve') showImprove(improveTab)
    else showSide(id)
  }

  // The hammer part needs its section open (an heir, a reset: back to the forge's upgrades).
  const partShown: UpgradesPart = upgradesPart === 'hammer' && isSectionOpen(snapshot.state, 'hammer') ? 'hammer' : 'forge'
  const improvePart = improveShown(phoneView, sideShown, partShown)
  const improve = improvePart ? { tabs: getImproveTabs(snapshot, sideTabs), current: improvePart, onPick: showImprove } : null
  // v0.9: panels appear as their sections open (systems/guide.ts).
  const { state } = snapshot
  const upgradesOpen = isSectionOpen(state, 'upgrades')
  const phoneNavOn = (place === 'mine' && snapshot.state.mine.open) || getPhoneNav(snapshot, sideTabs).length > 1

  useLayoutEffect(() => {
    if (!resetSideScroll.current) return
    resetSideScroll.current = false
    const side = document.querySelector('[data-view="side"]')
    if (side) side.scrollTop = 0
  })

  return (
    <>
      <IconDefs />
      <div
        className="app"
        data-phone-view={phoneView}
        data-phone-nav={phoneNavOn ? 'on' : 'off'}
        data-place={inMine ? 'mine' : 'forge'}
        data-upgrades={upgradesOpen ? 'on' : 'off'}
      >
        <Header
          snapshot={snapshot}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          musicOn={musicOn}
          onToggleMusic={toggleMusic}
          haptics={hapticsSetting}
          onHapticsBlocked={() =>
            engine.notify(
              L('Vibration is blocked here', 'Les vibrations sont bloquées ici'),
              L(
                'Phones only let a game vibrate when it is opened on its own page, not shown inside Claude. Open FORGEMASTER.html in Chrome to feel it. Silent mode turns it off too.',
                'Les téléphones ne laissent un jeu vibrer que s’il est ouvert sur sa propre page, pas affiché dans Claude. Ouvrez FORGEMASTER.html dans Chrome pour le sentir. Le mode silencieux les coupe aussi.',
              ),
              'lock',
            )
          }
          onOpenSaves={() => setDialog('saves')}
          onOpenNotes={() => setDialog('notes')}
          onOpenProduction={() => setDialog('production')}
          onOpenJournal={() => setDialog('journal')}
        />
        <main className="columns">
          <div className="column column--left" data-view="stock">
            {isSectionOpen(state, 'stock') && <ResourcePanel state={state} materialRates={snapshot.materialRates} />}
            {isSectionOpen(state, 'relics') && <RelicPanel state={state} />}
            <AchievementPanel state={state} />
          </div>
          {inMine ? (
            <MineView snapshot={snapshot} engine={engine} place="mine" onPlace={goTo} />
          ) : (
            <ForgeClicker snapshot={snapshot} engine={engine} onPlace={goTo} />
          )}
          {inMine && phoneView !== 'upgrades' ? (
            <MinePanel snapshot={snapshot} engine={engine} tab={mineTab} onTab={setMineTab} />
          ) : (
            <SidePanel
              snapshot={snapshot}
              engine={engine}
              tab={sideTab}
              onTab={setSideTab}
              improve={improvePart === 'tools' || improvePart === 'anvil' ? improve : null}
            />
          )}
        </main>
        {upgradesOpen && (
          <UpgradePanel
            snapshot={snapshot}
            engine={engine}
            part={partShown}
            onPart={setUpgradesPart}
            improve={improvePart === 'forge' || improvePart === 'hammer' ? improve : null}
          />
        )}
        {inMine ? (
          <MineNav snapshot={snapshot} tab={mineTab} view={phoneView} onPick={pickMineSection} />
        ) : (
          <PhoneNav snapshot={snapshot} tab={sideTab} view={phoneView} onPick={pickPhoneSection} />
        )}
      </div>

      <Coach
        snapshot={snapshot}
        engine={engine}
        hidden={!snapshot.active || dialog !== 'none' || snapshot.offlineReport != null || notes.unread.length > 0}
      />
      <Toasts toasts={snapshot.toasts} onDismiss={engine.dismissToast} />
      <UpdateBanner />

      {!snapshot.active && <TabLockOverlay onTakeOver={takeOver} />}

      {snapshot.active && snapshot.offlineReport && dialog === 'none' && (
        <OfflineRewardModal
          report={snapshot.offlineReport}
          onCollect={() => {
            engine.collectOfflineReward()
            sound.collect()
            haptics.play('collect')
          }}
        />
      )}

      {snapshot.active && dialog === 'saves' && (
        <SaveDialog
          snapshot={snapshot}
          engine={engine}
          onClose={() => setDialog('none')}
          onRequestReset={() => setDialog('reset')}
          onOpenNotes={() => setDialog('notes')}
        />
      )}

      {/* What's new: once after an update, after the offline report (v0.7.8)… */}
      {snapshot.active && dialog === 'none' && !snapshot.offlineReport && notes.unread.length > 0 && (
        <PatchNotesDialog notes={notes.unread} onClose={notes.markRead} />
      )}

      {/* …and every release, from the version in the header or from Save & load. */}
      {dialog === 'notes' && (
        <PatchNotesDialog
          notes={PATCH_NOTES}
          onClose={() => {
            notes.markRead()
            setDialog('none')
          }}
        />
      )}

      {dialog === 'production' && <ProductionDialog snapshot={snapshot} onClose={() => setDialog('none')} />}
      {dialog === 'journal' && <JournalDialog snapshot={snapshot} onClose={() => setDialog('none')} />}
      {/* v0.10.2: asks before a purchase outside the Workers tab */}
      <PurchaseConfirm />

      {dialog === 'reset' && (
        <ConfirmResetDialog
          onCancel={() => setDialog('saves')}
          onConfirm={() => {
            engine.reset()
            setDialog('none')
          }}
        />
      )}
    </>
  )
}
