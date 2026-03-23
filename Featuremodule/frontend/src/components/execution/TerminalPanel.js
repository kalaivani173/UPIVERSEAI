import React, { useEffect, useRef } from 'react';
import { Terminal } from 'lucide-react';

function lineColor(line) {
  if (!line) return '#475569';
  if (line.includes('❌') || line.includes('✗') || line.includes('ERROR') || line.includes('FAILURE'))
    return '#f87171';
  if (line.includes('✅') || line.includes('✓') || line.includes('BUILD SUCCESS') || line.includes('PASSED'))
    return '#34d399';
  if (line.includes('⚠') || line.includes('WARN') || line.includes('[fix]'))
    return '#fbbf24';
  if (line.startsWith('═'))  return '#3b82f6';
  if (line.includes('[generate]')) return '#a78bfa';
  if (line.includes('[apply]'))    return '#34d399';
  if (line.includes('[test]'))     return '#fbbf24';
  if (line.includes('[parse]'))    return '#38bdf8';
  if (line.includes('[runner]'))   return '#64748b';
  return '#cbd5e1';
}

export default function TerminalPanel({ logs }) {
  const bottomRef = useRef(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [logs]);

  return (
    <div className="flex flex-col" style={{ height: 220, background: '#020817',
         borderTop: '1px solid rgba(255,255,255,0.07)', flexShrink: 0 }}>
      <div className="flex items-center gap-2 px-4 py-1.5 flex-shrink-0"
           style={{ background: '#080f1c', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <Terminal size={11} style={{ color: '#2dd4bf' }} />
        <span className="text-[10px] font-bold tracking-widest uppercase"
              style={{ color: 'rgba(255,255,255,0.4)' }}>TERMINAL</span>
        <span className="ml-auto text-[10px]" style={{ color: 'rgba(255,255,255,0.2)' }}>
          {logs.length} lines
        </span>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-2 font-mono text-[11px] leading-[18px]">
        {logs.length === 0 && (
          <span style={{ color: '#334155' }}>$ Waiting for execution…</span>
        )}
        {logs.map((line, i) => (
          <div key={i} style={{ color: lineColor(line), whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            {line || '\u00a0'}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
