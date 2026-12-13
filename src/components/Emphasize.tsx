import { Fragment, type ReactNode } from 'react'

// v0.10.3: the numbers that matter in a sentence (+25 %, ×5, 10e, 3 %…) stand out, so a power reads
// at a glance. Sentences come from the game's own descriptions; only their figures are wrapped.

const FIGURE = /([+×]?\d+(?:[.,]\d+)?(?:[   ]?%|(?:e|th)(?=[\s  ]))?)/g

export function Emphasize({ text }: { text: string }) {
  const parts = text.split(FIGURE)
  const out: ReactNode[] = parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="figure">
        {part}
      </strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
  return <>{out}</>
}
