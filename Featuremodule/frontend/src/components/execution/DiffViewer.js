import React, { useState } from 'react';
import { FileCode2, ChevronDown, ChevronUp } from 'lucide-react';

function DiffLine({ line }) {
  const s = line.startsWith('+') && !line.startsWith('+++')
    ? { bg: 'rgba(52,211,153,0.08)', color: '#4ade80' }
    : line.startsWith('-') && !line.startsWith('---')
    ? { bg: 'rgba(248,113,113,0.08)', color: '#f87171' }
    : line.startsWith('@@')
    ? { bg: 'rgba(96,165,250,0.08)', color: '#60a5fa' }
    : line.startsWith('+++') || line.startsWith('---')
    ? { bg: 'rgba(255,255,255,0.03)', color: 'rgba(255,255,255,0.4)' }
    : { bg: 'transparent', color: '#cbd5e1' };

  return (
    <div className="font-mono text-xs leading-5 px-4 whitespace-pre-wrap break-all"
         style={{ background: s.bg, color: s.color }}>
      {line || '\u00a0'}
    </div>
  );
}

function FileDiff({ d, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const lines = (d.diff || '').split('\n');
  return (
    <div className="rounded-xl overflow-hidden mb-3"
         style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
      <button onClick={() => setOpen(o => !o)}
              className="w-full flex items-center justify-between px-4 py-2.5 text-left"
              style={{ background: '#1a2235' }}>
        <div className="flex items-center gap-2">
          <FileCode2 size={13} style={{ color: '#E8762C' }} />
          <span className="text-xs font-bold text-white">{d.subpkg}/{d.fileName}</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={d.isNew
                  ? { background: 'rgba(52,211,153,0.2)', color: '#34d399' }
                  : { background: 'rgba(232,118,44,0.2)',  color: '#E8762C' }}>
            {d.isNew ? '+ NEW' : '~ MOD'}
          </span>
          <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.25)' }}>
            {(d.newCode || '').split('\n').length} lines
          </span>
        </div>
        {open ? <ChevronUp size={13} style={{ color: 'rgba(255,255,255,0.4)' }} />
              : <ChevronDown size={13} style={{ color: 'rgba(255,255,255,0.4)' }} />}
      </button>
      {open && (
        <div className="overflow-auto" style={{ background: '#0d1117', maxHeight: 380 }}>
          {lines.length > 1
            ? lines.map((l, i) => <DiffLine key={i} line={l} />)
            : <pre className="font-mono text-xs p-4 leading-5" style={{ color: '#4ade80' }}>{d.newCode}</pre>
          }
        </div>
      )}
    </div>
  );
}

export default function DiffViewer({ diffs }) {
  if (!diffs || diffs.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center" style={{ background: '#0d1117' }}>
        <div className="text-center">
          <FileCode2 size={36} style={{ color: 'rgba(255,255,255,0.08)', margin: '0 auto 10px' }} />
          <p className="text-xs" style={{ color: 'rgba(255,255,255,0.25)' }}>Code changes will appear here</p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex-1 overflow-auto p-4" style={{ background: '#0d1117' }}>
      <div className="flex items-center gap-2 mb-4">
        <FileCode2 size={13} style={{ color: '#E8762C' }} />
        <span className="text-xs font-bold" style={{ color: 'rgba(255,255,255,0.6)' }}>
          {diffs.length} file{diffs.length !== 1 ? 's' : ''} changed
        </span>
      </div>
      {diffs.map((d, i) => <FileDiff key={i} d={d} defaultOpen={i === 0} />)}
    </div>
  );
}
