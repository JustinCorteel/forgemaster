import { L } from '../i18n'
import type { GameEngine, GameSnapshot } from '../systems/engine'
import { AnvilPanel } from './AnvilPanel'
import { LegacyPanel } from './LegacyPanel'
import { ArmoryPanel } from './ArmoryPanel'
import { ProducerPanel } from './ProducerPanel'
import { ToolsPanel } from './ToolsPanel'
import { ImproveTabs, type ImproveNav } from './ImproveTabs'
import { getSideTabs, shownSideTab, type SideTab } from './sections'

interface Props {
  snapshot: GameSnapshot
  engine: GameEngine
  tab: SideTab
  onTab: (tab: SideTab) => void
  /** On a phone, the top of Upgrades when the tools or the anvil are shown (v0.8.6). */
  improve?: ImproveNav | null
}

/**
 * Right column: workers, armory orders, the tool workshop, the anvil and the legacy. The forge stays visible.
 * On a phone held upright its tab strip is hidden and the bottom bar picks the tab instead.
 */
export function SidePanel({ snapshot, engine, tab, onTab, improve }: Props) {
  const tabs = getSideTabs(snapshot)
  const shown = shownSideTab(tab, tabs)

  return (
    <section className="panel producers side-panel" aria-label={L('Workers, armory, tools, anvil and legacy', 'Ouvriers, armurerie, outils, enclume et héritage')} data-view="side">
      <div className={`side-panel__tabs${tabs.length > 4 ? ' side-panel__tabs--five' : ''}`} role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-button-${t.id}`}
            aria-selected={shown === t.id}
            aria-controls={`tab-${t.id}`}
            className={`side-tab side-tab--${t.id}${shown === t.id ? ' side-tab--on' : ''}`}
            onClick={() => onTab(t.id)}
            data-testid={`tab-${t.id}`}
          >
            {t.label}
            {t.ready && shown !== t.id && <span className="side-tab__dot" title={t.hint} aria-label={t.hint} />}
            {t.id === 'armory' && snapshot.armory.unlocked && (
              <span className="side-tab__bar" aria-hidden="true">
                <span style={{ width: `${snapshot.armory.progress * 100}%` }} />
              </span>
            )}
          </button>
        ))}
      </div>
      {improve && (shown === 'tools' || shown === 'anvil') && <ImproveTabs {...improve} />}
      {shown === 'workers' && <ProducerPanel snapshot={snapshot} engine={engine} />}
      {shown === 'armory' && <ArmoryPanel snapshot={snapshot} engine={engine} />}
      {shown === 'tools' && <ToolsPanel snapshot={snapshot} engine={engine} />}
      {shown === 'anvil' && <AnvilPanel snapshot={snapshot} engine={engine} />}
      {shown === 'legacy' && <LegacyPanel snapshot={snapshot} engine={engine} />}
    </section>
  )
}
