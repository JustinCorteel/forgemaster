import { useState } from 'react'
import { L, useLang } from '../i18n'
import { getGuideTopics, getLineage, getLineageStats, getRunStats, unrecordedGenerations, type StatRow } from '../i18n/journal'
import type { GameSnapshot } from '../systems/engine'
import { formatDuration, formatInteger, formatNumber } from '../utils/format'
import { Modal } from './Modal'

// v0.10: the smith's journal, from the book in the header. The guide (only what is open, with the
// player's own numbers), the stats of this run and of the lineage, and the generations before.

type Page = 'guide' | 'stats' | 'lineage'

function Stats({ rows }: { rows: StatRow[] }) {
  return (
    <ul className="sheet__list">
      {rows.map((row) => (
        <li key={row.id} className="sheet__row" data-testid={`stat-${row.id}`}>
          <span className="sheet__name">{row.label}</span>
          <span className="sheet__value">{row.value}</span>
        </li>
      ))}
    </ul>
  )
}

export function JournalDialog({ snapshot, onClose }: { snapshot: GameSnapshot; onClose: () => void }) {
  useLang()
  const [page, setPage] = useState<Page>('guide')
  const hasLineage = snapshot.legacy.revealed || snapshot.state.legacy.retirements > 0
  const pages: { id: Page; label: string }[] = [
    { id: 'guide', label: L('Guide', 'Guide') },
    { id: 'stats', label: L('Stats', 'Statistiques') },
    ...(hasLineage ? [{ id: 'lineage' as const, label: L('Lineage', 'Lignée') }] : []),
  ]
  const shown = pages.some((p) => p.id === page) ? page : 'guide'

  return (
    <Modal
      title={L('The smith’s journal', 'Le journal du forgeron')}
      onEscape={onClose}
      wide
      actions={
        <button type="button" className="button button--primary" onClick={onClose} data-autofocus data-testid="close-journal">
          {L('Back to the forge', 'Retour à la forge')}
        </button>
      }
    >
      <div className="journal" data-testid="journal">
        <div className="journal__tabs" role="tablist" aria-label={L('Journal', 'Journal')}>
          {pages.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              id={`journal-tab-${p.id}`}
              aria-selected={p.id === shown}
              aria-controls="journal-page"
              className={`journal__tab${p.id === shown ? ' journal__tab--on' : ''}`}
              onClick={() => setPage(p.id)}
              data-testid={`journal-tab-${p.id}`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="journal__page" id="journal-page" role="tabpanel" aria-labelledby={`journal-tab-${shown}`}>
          {shown === 'guide' && <Guide snapshot={snapshot} />}
          {shown === 'stats' && <StatsPage snapshot={snapshot} />}
          {shown === 'lineage' && <Lineage snapshot={snapshot} />}
        </div>
      </div>
    </Modal>
  )
}

function Guide({ snapshot }: { snapshot: GameSnapshot }) {
  const topics = getGuideTopics(snapshot)
  return (
    <div className="journal__guide">
      <p className="journal__intro">
        {L(
          'What each part of the forge does, with your numbers. New parts appear here as they open.',
          'Ce que fait chaque partie de la forge, avec vos chiffres. Les nouvelles parties apparaissent ici à mesure qu’elles s’ouvrent.',
        )}
      </p>
      {topics.map((topic) => (
        <details key={topic.id} className="journal__topic" data-testid={`journal-topic-${topic.id}`}>
          <summary>{topic.title}</summary>
          {topic.lines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </details>
      ))}
    </div>
  )
}

function StatsPage({ snapshot }: { snapshot: GameSnapshot }) {
  return (
    <div className="sheet">
      <section className="sheet__part" aria-labelledby="journal-run">
        <h3 className="sheet__title" id="journal-run">
          <span>{L('This generation', 'Cette génération')}</span>
        </h3>
        <Stats rows={getRunStats(snapshot)} />
      </section>
      <section className="sheet__part" aria-labelledby="journal-all">
        <h3 className="sheet__title" id="journal-all">
          <span>{L('The whole lineage', 'Toute la lignée')}</span>
        </h3>
        <Stats rows={getLineageStats(snapshot)} />
        <p className="sheet__now">
          {L(
            'Time at the forge, best strike, orders and events are counted since version 0.10.',
            'Le temps à la forge, le meilleur coup, les commandes et les événements sont comptés depuis la version 0.10.',
          )}
        </p>
      </section>
    </div>
  )
}

function Lineage({ snapshot }: { snapshot: GameSnapshot }) {
  const rows = getLineage(snapshot)
  const missing = unrecordedGenerations(snapshot)
  return (
    <div className="journal__lineage">
      <table className="lineage" data-testid="lineage-table">
        <thead>
          <tr>
            <th scope="col">{L('Gen.', 'Gén.')}</th>
            <th scope="col">{L('At the forge', 'À la forge')}</th>
            <th scope="col">{L('Ingots', 'Lingots')}</th>
            <th scope="col">{L('Embers', 'Braises')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.generation}
              className={row.current ? 'lineage__now' : undefined}
              data-testid={row.current ? 'lineage-now' : 'lineage-row'}
            >
              <th scope="row">
                {formatInteger(row.generation)}
                {row.current && <span className="lineage__tag">{L('now', 'en cours')}</span>}
              </th>
              <td>{row.played > 0 ? formatDuration(row.played) : '—'}</td>
              <td>{formatNumber(row.produced)}</td>
              <td>{row.current ? (row.embers > 0 ? `+${formatInteger(row.embers)}` : '—') : formatInteger(row.embers)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 1 && (
        <p className="sheet__now">
          {L(
            'You are the first smith of the line. When you pass the forge on, your run is written here.',
            'Vous êtes le premier forgeron de la lignée. Quand vous transmettrez la forge, votre partie sera écrite ici.',
          )}
        </p>
      )}
      {missing > 0 && (
        <p className="sheet__now" data-testid="lineage-missing">
          {missing === 1
            ? L('1 earlier generation was not written down.', '1 génération plus ancienne n’a pas été notée.')
            : L(`${missing} earlier generations were not written down.`, `${missing} générations plus anciennes n’ont pas été notées.`)}
        </p>
      )}
      {rows[0].embers > 0 && (
        <p className="sheet__now">
          {L(
            'For the run in progress, Embers are those passing the forge on now would give.',
            'Pour la partie en cours, les Braises sont celles que donnerait une transmission maintenant.',
          )}
        </p>
      )}
    </div>
  )
}
