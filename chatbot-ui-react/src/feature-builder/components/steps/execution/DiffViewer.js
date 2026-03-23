import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FileCode2, FilePlus, Pencil } from 'lucide-react';

/* Simple unified-diff renderer — avoids Monaco bundle size issues */
function DiffLines({ diff, newCode, isNew }) {
  if (!diff && !newCode) return null;

  if (isNew && newCode) {
    // Render new file with all lines as additions
    return (
      <div className="overflow-auto max-h-64 font-mono text-xs leading-relaxed">
        {newCode.split('\n').map((line, i) => (
          <div key={i} className="flex hover:bg-emerald-900/10">
            <span className="w-8 text-right pr-2 flex-shrink-0 select-none" style={{ color: '#3fb950', borderRight: '1px solid #21262d' }}>+</span>
            <span className="pl-3 text-emerald-300">{line || ' '}</span>
          </div>
        ))}
      </div>
    );
  }

  if (!diff) return null;
  const lines = diff.split('\n');
  return (
    <div className="overflow-auto max-h-64 font-mono text-xs leading-relaxed">
      {lines.map((line, i) => {
        let cls = '', prefix = null;
        if (line.startsWith('+++') || line.startsWith('---')) {
          cls = 'text-slate-400'; prefix = null;
        } else if (line.startsWith('@@')) {
          cls = 'text-sky-400 bg-sky-950/30'; prefix = null;
        } else if (line.startsWith('+')) {
          cls = 'text-emerald-300 bg-emerald-900/20'; prefix = '+';
        } else if (line.startsWith('-')) {
          cls = 'text-red-300 bg-red-900/20 line-through opacity-60'; prefix = '-';
        } else {
          cls = 'text-slate-400'; prefix = ' ';
        }
        return (
          <div key={i} className={`flex ${cls}`}>
            <span className="w-4 flex-shrink-0 select-none" style={{ color: prefix === '+' ? '#3fb950' : prefix === '-' ? '#f85149' : '#484f58' }}>
              {prefix}
            </span>
            <span className="pl-2 whitespace-pre">{line.substring(1) || ' '}</span>
          </div>
        );
      })}
    </div>
  );
}

function DiffCard({ file, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const isNew = file.isNew;

  return (
    <div className="rounded-lg overflow-hidden mb-2" style={{ border: '1px solid #21262d', background: '#0d1117' }}>
      <button
        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-white/5 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        {isNew
          ? <FilePlus size={13} className="text-emerald-400 flex-shrink-0" />
          : <Pencil   size={13} className="text-amber-400 flex-shrink-0" />
        }
        <span className="flex-1 text-xs font-mono font-semibold" style={{ color: '#e6edf3' }}>
          {file.subpkg}/{file.fileName}
        </span>
        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full mr-2 flex-shrink-0"
          style={isNew
            ? { background: '#0d2e1a', color: '#3fb950' }
            : { background: '#2d1b00', color: '#f0883e' }
          }
        >
          {isNew ? '+ NEW' : '~ MODIFIED'}
        </span>
        {open
          ? <ChevronUp  size={13} style={{ color: '#7d8590' }} />
          : <ChevronDown size={13} style={{ color: '#7d8590' }} />
        }
      </button>
      {open && (
        <div style={{ borderTop: '1px solid #21262d' }}>
          <DiffLines diff={file.diff} newCode={file.newCode} isNew={isNew} />
        </div>
      )}
    </div>
  );
}

export default function DiffViewer({ diffs = [] }) {
  if (diffs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full" style={{ background: '#0d1117' }}>
        <FileCode2 size={40} style={{ color: '#21262d' }} />
        <p className="text-sm mt-3" style={{ color: '#484f58' }}>Code changes will appear here</p>
        <p className="text-xs mt-1" style={{ color: '#30363d' }}>Waiting for code generation…</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col" style={{ background: '#0d1117' }}>
      <div className="px-4 pt-3 pb-2 flex-shrink-0 flex items-center justify-between" style={{ borderBottom: '1px solid #21262d' }}>
        <p className="text-[10px] font-bold tracking-widest uppercase" style={{ color: '#7d8590' }}>Code Changes</p>
        <span className="text-[10px] font-mono" style={{ color: '#7d8590' }}>
          {diffs.filter(d => d.isNew).length} new · {diffs.filter(d => !d.isNew).length} modified
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {diffs.map((d, i) => (
          <DiffCard key={i} file={d} defaultOpen={i === 0} />
        ))}
      </div>
    </div>
  );
}
