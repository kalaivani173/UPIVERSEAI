import React from 'react';
import { CheckCircle2, XCircle, Loader2, Circle, RefreshCw } from 'lucide-react';

const ICONS = {
  done:   <CheckCircle2 size={15} style={{ color: '#34d399', flexShrink: 0 }} />,
  failed: <XCircle      size={15} style={{ color: '#f87171', flexShrink: 0 }} />,
  active: <Loader2      size={15} className="animate-spin" style={{ color: '#2dd4bf', flexShrink: 0 }} />,
  idle:   <Circle       size={15} style={{ color: 'rgba(255,255,255,0.18)', flexShrink: 0 }} />,
};

export default function PipelineSteps({ steps, status, retryCount, crId }) {
  return (
    <div className="flex flex-col h-full overflow-y-auto"
         style={{ width: 230, background: '#080f1c', borderRight: '1px solid rgba(255,255,255,0.07)', flexShrink: 0 }}>

      {/* Header */}
      <div className="px-4 py-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <div className="text-[9px] font-bold tracking-widest uppercase mb-1"
             style={{ color: 'rgba(255,255,255,0.3)' }}>Execution Pipeline</div>
        <div className="text-xs font-black text-white truncate">{crId || '—'}</div>
        {retryCount > 0 && (
          <div className="flex items-center gap-1 mt-1 text-[10px]" style={{ color: '#fbbf24' }}>
            <RefreshCw size={9} /> Retry {retryCount}
          </div>
        )}
      </div>

      {/* Steps list */}
      <div className="flex-1 py-2 px-2">
        {steps.length === 0 && (
          <div className="text-[11px] text-center py-10" style={{ color: 'rgba(255,255,255,0.2)' }}>
            Waiting for pipeline…
          </div>
        )}
        {steps.map((step, i) => (
          <div key={step.id}
               className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl mb-0.5"
               style={{
                 background: step.status === 'active'  ? 'rgba(45,212,191,0.09)'
                           : step.status === 'done'    ? 'rgba(52,211,153,0.05)'
                           : step.status === 'failed'  ? 'rgba(248,113,113,0.07)'
                           : 'transparent',
                 border: step.status === 'active'
                   ? '1px solid rgba(45,212,191,0.2)' : '1px solid transparent',
               }}>
            <div className="flex flex-col items-center" style={{ marginTop: 2 }}>
              {ICONS[step.status] || ICONS.idle}
              {i < steps.length - 1 && (
                <div className="w-px mt-1" style={{ flex: 1, background: 'rgba(255,255,255,0.08)', minHeight: 10 }} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold leading-tight truncate"
                   style={{ color: step.status === 'active' ? '#2dd4bf'
                                 : step.status === 'done'   ? '#34d399'
                                 : step.status === 'failed' ? '#f87171'
                                 : 'rgba(255,255,255,0.45)' }}>
                {step.label}
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: 'rgba(255,255,255,0.2)' }}>
                {step.status === 'active' ? 'In progress…'
               : step.status === 'done'   ? 'Complete'
               : step.status === 'failed' ? 'Failed'
               : 'Queued'}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Final badge */}
      {(status === 'success' || status === 'failed') && (
        <div className="px-3 py-3" style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
          <div className="rounded-xl px-3 py-2 text-center text-xs font-bold"
               style={status === 'success'
                 ? { background: 'rgba(52,211,153,0.12)', color: '#34d399', border: '1px solid rgba(52,211,153,0.2)' }
                 : { background: 'rgba(248,113,113,0.12)', color: '#f87171', border: '1px solid rgba(248,113,113,0.2)' }}>
            {status === 'success' ? '✓ Success' : '✗ Failed'}
          </div>
        </div>
      )}
    </div>
  );
}
