import { useLayoutEffect, useRef, useState } from 'react'
import { haptics } from './audio/haptics'
import { sound } from './audio/sound'
import { AchievementPanel } from './components/AchievementPanel'
import { ConfirmResetDialog } from './components/ConfirmResetDialog'
import { ForgeClicker } from './components/ForgeClicker'
import { Header } from './components/Header'
import { IconDefs } from './components/Icon'
import { OfflineRewardModal } from './components/OfflineRewardModal'
import { PatchNotesDialog } from './components/PatchNotesDialog'
import { PhoneNav } from './components/PhoneNav'
import { getSideTabs, shownSideTab, viewOf, type PhoneNavId, type PhoneView, type SideTab } from './components/sections'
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
import { useGame, useHapticsSetting, useMusicSetting, usePatchNotes, useSoundSetting } from './hooks/useGame'

export default function App() {
  // v0.8.5: the whole game redraws in the other language at once.
  useLang()
  const { snapshot, engine, takeOver } = useGame()
  const [soundOn, toggleSound] = useSoundSetting()
  const [musicOn, toggleMusic] = useMusicSetting()
  const hapticsSetting = useHapticsSetting()
  const [dialog, setDialog] = useState<'none' | 'saves' | 'reset' | 'notes'>('none')
  const notes = usePatchNotes(snapshot.state.totalProduced > 0)
  // The right column's tab, shared with the phone's bottom bar, and what a phone shows under the forge.
  const [sideTab, setSideTab] = useState<SideTab>('workers')
  const [phoneView, setPhoneView] = useState<PhoneView>('side')
  const resetSideScroll = useRef(false)

  const pickPhoneSection = (id: PhoneNavId) => {
    const view = viewOf(id)
    const current = phoneView === 'side' ? shownSideTab(sideTab, getSideTabs(snapshot)) : phoneView
    if (id === current) {
      // Tapping the section you are in takes you back to its top.
      document.querySelector(`[data-view="${view}"]`)?.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setPhoneView(view)
    if (view === 'side') {
      // Another tab of the column starts at its top; coming back to the same tab keeps your place.
      if (id !== shownSideTab(sideTab, getSideTabs(snapshot))) resetSideScroll.current = true
      setSideTab(id as SideTab)
    }
  }

  useLayoutEffect(() => {
    if (!resetSideScroll.current) return
    resetSideScroll.current = false
    const side = document.querySelector('[data-view="side"]')
    if (side) side.scrollTop = 0
  })

  return (
    <>
      <IconDefs />
      <div className="app" data-phone-view={phoneView}>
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
        />
        <main className="columns">
          <div className="column column--left" data-view="stock">
            <ResourcePanel state={snapshot.state} materialRates={snapshot.materialRates} />
            <RelicPanel state={snapshot.state} armoryOpen={snapshot.armory.unlocked} />
            <AchievementPanel state={snapshot.state} />
          </div>
          <ForgeClicker snapshot={snapshot} engine={engine} />
          <SidePanel snapshot={snapshot} engine={engine} tab={sideTab} onTab={setSideTab} />
        </main>
        <UpgradePanel snapshot={snapshot} engine={engine} />
        <PhoneNav snapshot={snapshot} tab={sideTab} view={phoneView} onPick={pickPhoneSection} />
      </div>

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
