import React, { useEffect, useRef } from 'react';
import { Terminal } from 'lucide-react';

const LEVEL_COLOR = {
  error: '#f85149',
  warn:  '#f0883e',
  info:  '#e6edf3',
};

const LINE_PREFIXES = {
  '✅': '#3fb950',
  '❌': '#f85149',
  '⟳': '#58a6ff',
  '[generate]': '#d2a8ff',
  '[apply]':    '#79c0ff',
  '[test]':     '#56d364',
  '[fix]':      '#f0883e',
  '[parse]':    '#e3b341',
  '[runner]':   '#7d8590',
  '═':          '#30363d',
  'BUILD':      '#ffa657',
  'Tests run':  '#56d364',
  'ERROR':      '#f85149',
};

function getLineColor(text) {
  for (const [prefix, color] of Object.entries(LINE_PREFIXES)) {
    if (text.includes(prefix)) return color;
  }
  return '#adbac7';
}

export default function TerminalPanel({ logs = [] }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  return (
    <div className="flex flex-col h-full" style={{ background: '#010409' }}>
      {/* Header bar */}
      <div
        className="flex items-center gap-2 px-4 py-1.5 flex-shrink-0"
        style={{ background: '#161b22', borderTop: '1px solid #21262d', borderBottom: '1px solid #21262d' }}
      >
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#f85149' }} />
          <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#f0883e' }} />
          <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#3fb950' }} />
        </div>
        <Terminal size={11} style={{ color: '#7d8590' }} />
        <span className="text-[10px] font-mono font-semibold" style={{ color: '#7d8590' }}>
          NPCI Execution Engine — mvn output
        </span>
        <span className="ml-auto text-[10px] font-mono" style={{ color: '#30363d' }}>
          {logs.length} lines
        </span>
      </div>

      {/* Log output */}
      <div
        className="flex-1 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed"
        style={{ background: '#010409' }}
      >
        {logs.length === 0 && (
          <span style={{ color: '#30363d' }}>$ waiting for execution to start…</span>
        )}
        {logs.map((entry, i) => {
          const text  = typeof entry === 'string' ? entry : entry.text || '';
          const level = typeof entry === 'object' ? entry.level : 'info';
          const color = level === 'error' ? LEVEL_COLOR.error : getLineColor(text);
          return (
            <div key={i} className="whitespace-pre-wrap break-all" style={{ color }}>
              {text}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
