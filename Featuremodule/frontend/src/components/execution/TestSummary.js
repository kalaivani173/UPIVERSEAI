import React from 'react';
import { CheckCircle2, XCircle, Clock, SkipForward } from 'lucide-react';

export default function TestSummary({ summary }) {
  if (!summary) return null;
  const { total = 0, passed = 0, failed = 0, skipped = 0, time = '0s', failures = [], success } = summary;

  return (
    <div className="px-4 py-3 flex-shrink-0"
         style={{ background: '#080f1c', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[9px] font-bold tracking-widest uppercase"
              style={{ color: 'rgba(255,255,255,0.3)' }}>Test Results</span>
        <div className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.05)' }} />
        <span className="text-[10px] font-bold"
              style={{ color: success ? '#34d399' : '#f87171' }}>
          {success ? '✓ PASSED' : '✗ FAILED'}
        </span>
      </div>
      <div className="flex gap-2">
        {[
          { label: 'Total',   val: total,   color: '#94a3b8', icon: null },
          { label: 'Passed',  val: passed,  color: '#34d399', icon: <CheckCircle2 size={11}/> },
          { label: 'Failed',  val: failed,  color: '#f87171', icon: <XCircle size={11}/> },
          { label: 'Skipped', val: skipped, color: '#fbbf24', icon: <SkipForward size={11}/> },
          { label: 'Time',    val: time,    color: '#60a5fa', icon: <Clock size={11}/> },
        ].map(({ label, val, color, icon }) => (
          <div key={label} className="flex-1 rounded-lg px-2 py-1.5 text-center"
               style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="flex items-center justify-center gap-1" style={{ color }}>
              {icon}<span className="text-sm font-black">{val}</span>
            </div>
            <div className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.25)' }}>{label}</div>
          </div>
        ))}
      </div>
      {failures.length > 0 && (
        <div className="mt-2 rounded-lg p-2 text-[11px]"
             style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
          {failures.slice(0, 3).map((f, i) => (
            <div key={i} className="mb-0.5 last:mb-0 truncate">
              <span style={{ color: '#f87171', fontWeight: 700 }}>✗ {f.test}</span>
              {f.message && <span style={{ color: 'rgba(255,255,255,0.4)' }}> — {f.message}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
