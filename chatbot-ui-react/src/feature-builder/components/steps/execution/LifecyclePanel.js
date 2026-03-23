import React from 'react';
import {
  FileSearch, Code2, GitBranch, FlaskConical, Wrench, CheckCircle2,
  XCircle, Loader2, Circle, Zap
} from 'lucide-react';

const STEP_ICONS = {
  parse:    FileSearch,
  generate: Code2,
  apply:    GitBranch,
  test:     FlaskConical,
  fix:      Wrench,
};

function getIcon(id) {
  const base = id.replace(/_\d+$/, '');
  const Ic = STEP_ICONS[base] || Zap;
  return Ic;
}

function StatusIcon({ status }) {
  if (status === 'done')   return <CheckCircle2 size={14} className="text-emerald-400 flex-shrink-0" />;
  if (status === 'failed') return <XCircle      size={14} className="text-red-400 flex-shrink-0" />;
  if (status === 'active') return <Loader2      size={14} className="text-sky-400 flex-shrink-0 animate-spin" />;
  return <Circle size={14} className="text-slate-600 flex-shrink-0" />;
}

export default function LifecyclePanel({ steps = [], currentStep, overallStatus, retryCount }) {
  return (
    <div className="flex flex-col h-full" style={{ background: '#0d1117', borderRight: '1px solid #21262d' }}>
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex-shrink-0" style={{ borderBottom: '1px solid #21262d' }}>
        <p className="text-[10px] font-bold tracking-widest uppercase" style={{ color: '#7d8590' }}>Pipeline</p>
        <div className="flex items-center gap-2 mt-2">
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
            style={
              overallStatus === 'success' ? { background: '#0d2e1a', color: '#3fb950' } :
              overallStatus === 'failed'  ? { background: '#2d1216', color: '#f85149' } :
              overallStatus === 'running' ? { background: '#0c2d6b', color: '#58a6ff' } :
                                            { background: '#161b22', color: '#7d8590' }
            }
          >
            {overallStatus === 'success' ? '✓ SUCCESS' :
             overallStatus === 'failed'  ? '✗ FAILED'  :
             overallStatus === 'running' ? '⟳ RUNNING' : '○ IDLE'}
          </span>
          {retryCount > 0 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: '#2d1b00', color: '#f0883e' }}>
              {retryCount} retry{retryCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Steps list */}
      <div className="flex-1 overflow-y-auto py-3 space-y-0.5">
        {steps.length === 0 && (
          <div className="px-4 py-8 text-center">
            <p className="text-xs" style={{ color: '#7d8590' }}>Waiting for pipeline…</p>
          </div>
        )}
        {steps.map((step, i) => {
          const Icon = getIcon(step.id);
          const isActive = step.status === 'active';
          return (
            <div
              key={step.id}
              className="flex items-center gap-2.5 px-4 py-2 mx-2 rounded-lg transition-all"
              style={isActive ? { background: '#0c2d6b22' } : {}}
            >
              <div className="relative flex-shrink-0">
                <Icon size={13} style={{ color: isActive ? '#58a6ff' : step.status === 'done' ? '#3fb950' : step.status === 'failed' ? '#f85149' : '#484f58' }} />
              </div>
              <span
                className="text-xs font-medium flex-1 truncate"
                style={{ color: isActive ? '#e6edf3' : step.status === 'done' ? '#adbac7' : step.status === 'failed' ? '#f85149' : '#484f58' }}
              >
                {step.label}
              </span>
              <StatusIcon status={step.status} />
            </div>
          );
        })}
      </div>

      {/* UPISim path indicator */}
      <div className="px-4 py-3 flex-shrink-0" style={{ borderTop: '1px solid #21262d' }}>
        <p className="text-[9px] font-mono truncate" style={{ color: '#484f58' }}>
          UPISim/src/main/java
        </p>
      </div>
    </div>
  );
}
