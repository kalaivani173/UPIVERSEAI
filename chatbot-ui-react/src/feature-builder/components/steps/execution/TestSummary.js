import React from 'react';
import { CheckCircle2, XCircle, SkipForward, Clock, FlaskConical } from 'lucide-react';

export default function TestSummary({ summary }) {
  if (!summary) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-2.5"
        style={{ background: '#161b22', borderTop: '1px solid #21262d' }}
      >
        <FlaskConical size={13} style={{ color: '#484f58' }} />
        <span className="text-xs" style={{ color: '#484f58' }}>Test results will appear here after Maven run</span>
      </div>
    );
  }

  const { total = 0, passed = 0, failed = 0, skipped = 0, time = '—', failures = [] } = summary;
  const allPassed = failed === 0 && total > 0;

  return (
    <div style={{ background: '#161b22', borderTop: '1px solid #21262d' }}>
      {/* Summary bar */}
      <div className="flex items-center gap-6 px-4 py-2">
        <div className="flex items-center gap-1.5">
          <CheckCircle2 size={13} className="text-emerald-400" />
          <span className="text-xs font-bold text-emerald-400">{passed}</span>
          <span className="text-[10px]" style={{ color: '#7d8590' }}>passed</span>
        </div>
        <div className="flex items-center gap-1.5">
          <XCircle size={13} className="text-red-400" />
          <span className="text-xs font-bold text-red-400">{failed}</span>
          <span className="text-[10px]" style={{ color: '#7d8590' }}>failed</span>
        </div>
        <div className="flex items-center gap-1.5">
          <SkipForward size={13} style={{ color: '#7d8590' }} />
          <span className="text-xs font-bold" style={{ color: '#7d8590' }}>{skipped}</span>
          <span className="text-[10px]" style={{ color: '#7d8590' }}>skipped</span>
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          <Clock size={12} style={{ color: '#7d8590' }} />
          <span className="text-[10px] font-mono" style={{ color: '#7d8590' }}>{time}</span>
        </div>
        <span
          className="text-[10px] font-bold px-2.5 py-1 rounded-full"
          style={allPassed
            ? { background: '#0d2e1a', color: '#3fb950' }
            : { background: '#2d1216', color: '#f85149' }
          }
        >
          {allPassed ? '✓ BUILD SUCCESS' : '✗ BUILD FAILURE'}
        </span>
      </div>

      {/* Failure details */}
      {failures.length > 0 && (
        <div className="px-4 pb-2 space-y-1 max-h-24 overflow-y-auto">
          {failures.slice(0, 5).map((f, i) => (
            <div key={i} className="flex items-start gap-2">
              <XCircle size={11} className="text-red-400 flex-shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] font-mono font-semibold text-red-400 truncate block">{f.test}</span>
                <span className="text-[10px] font-mono" style={{ color: '#7d8590' }}>{f.message}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
