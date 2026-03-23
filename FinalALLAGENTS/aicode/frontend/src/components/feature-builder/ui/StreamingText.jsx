import React from 'react'

function parseLine(line, i) {
  if (line.startsWith('### '))
    return <h3 key={i} className="text-sm font-bold text-gray-900 mt-5 mb-2 uppercase tracking-wide border-b border-gray-100 pb-1">{line.replace('### ','')}</h3>
  if (line.startsWith('## '))
    return <h2 key={i} className="text-base font-bold text-gray-900 mt-6 mb-2 pb-1" style={{borderBottom:'2px solid #fed7aa'}}>{line.replace('## ','')}</h2>
  if (line.startsWith('# '))
    return <h1 key={i} className="text-lg font-bold text-gray-900 mb-4">{line.replace('# ','')}</h1>
  if (line.startsWith('- ') || line.startsWith('• '))
    return (
      <div key={i} className="flex gap-2 ml-2 mb-1">
        <span className="text-brand-400 mt-0.5 flex-shrink-0 text-xs">•</span>
        <span className="text-sm text-gray-700 leading-relaxed">{line.replace(/^[-•]\s*/,'').replace(/\*\*(.*?)\*\*/g,'$1')}</span>
      </div>
    )
  if (!line.trim() || line.startsWith('---')) return <div key={i} className="h-2" />
  return <p key={i} className="text-sm text-gray-700 mb-1 leading-relaxed">{line.replace(/\*\*(.*?)\*\*/g,'$1')}</p>
}

export default function StreamingText({ text, isStreaming }) {
  if (!text) return null
  const lines = text.split('\n')
  return (
    <div className="space-y-0.5">
      {lines.map((line, i) => {
        const isLast = i === lines.length - 1
        return (
          <React.Fragment key={i}>
            {parseLine(line, i)}
            {isLast && isStreaming && (
              <span className="inline-block w-0.5 h-4 align-middle ml-0.5 cursor-blink" style={{background:'#E8762C'}} />
            )}
          </React.Fragment>
        )
      })}
    </div>
  )
}
