import { useEffect, useRef, useState } from 'react'
import { haptics } from '../audio/haptics'
import { sound } from '../audio/sound'
import { L } from '../i18n'
import { formatRate } from '../utils/format'

interface Record {
  id: number
  step: number
  major: boolean
}

/**
 * "New record" stamped over the forge when production reaches a new step (1, 2.5, 5, 10…/s).
 * A new power of ten gets the big gold stamp. Shown once per record, for a couple of seconds.
 */
export function RecordStamp({ record }: { record: Record | null }) {
  const [shown, setShown] = useState<Record | null>(null)
  const seen = useRef(record?.id ?? 0)

  useEffect(() => {
    if (!record || record.id === seen.current) return
    seen.current = record.id
    setShown(record)
    sound.record(record.major)
    haptics.play('record')
    const id = window.setTimeout(() => setShown(null), record.major ? 2600 : 2000)
    return () => window.clearTimeout(id)
  }, [record])

  if (!shown) return null
  return (
    <div
      key={shown.id}
      className={`record-stamp${shown.major ? ' record-stamp--major' : ''}`}
      role="status"
      data-testid="record-stamp"
    >
      <span className="record-stamp__label">{L('New record', 'Nouveau record')}</span>
      <span className="record-stamp__value">{L(`${formatRate(shown.step)} per second`, `${formatRate(shown.step)} par seconde`)}</span>
    </div>
  )
}
