import { useEffect, useState } from 'react'

const HINTS = [
  'Analysing market demand signals…',
  'Reviewing competitor landscape…',
  'Checking RBI & NPCI regulations…',
  'Assessing ecosystem impact…',
  'Evaluating risk factors…',
  'Synthesising research findings…',
  'Building strategic recommendations…',
]

export function ProgressBar({ label, indeterminate = true, value = 0 }) {
  return (
    <div className="w-full">
      {label && <p className="text-xs text-gray-500 mb-2 font-medium">{label}</p>}
      <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden relative">
        {indeterminate ? (
          <div className="h-full rounded-full indeterminate-bar" />
        ) : (
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${value}%`, background: 'linear-gradient(90deg,#E8762C,#f59e0b)' }}
          />
        )}
      </div>
    </div>
  )
}

export function AIThinkingBar({ active = true }) {
  const [hintIdx, setHintIdx] = useState(0)

  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setHintIdx(i => (i + 1) % HINTS.length), 3000)
    return () => clearInterval(t)
  }, [active])

  return (
    <div className="space-y-3">
      <ProgressBar indeterminate />
      <div className="flex items-center gap-2">
        <div className="flex gap-1">
          <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-400" />
          <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-400" />
          <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-400" />
        </div>
        <p className="text-xs text-gray-400 transition-all duration-500">{HINTS[hintIdx]}</p>
      </div>
    </div>
  )
}
