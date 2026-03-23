import React, { useEffect, useRef, useState } from 'react';
import { Zap, ChevronLeft, Wifi, WifiOff, RotateCcw } from 'lucide-react';
import { useExecutionWS } from './useExecutionWS';
import PipelineSteps from './PipelineSteps';
import DiffViewer from './DiffViewer';
import TerminalPanel from './TerminalPanel';
import TestSummary from './TestSummary';

const SIM_AGENTS = [
  { id: 'payer',       label: 'Payer PSP'        },
  { id: 'payee',       label: 'Payee PSP'         },
  { id: 'remitter',    label: 'Remitter Bank'     },
  { id: 'beneficiary', label: 'Beneficiary Bank'  },
];

function AgentBar({ executionStatus }) {
  const [states, setStates] = useState(
    SIM_AGENTS.reduce((a, ag) => ({ ...a, [ag.id]: 'pending' }), {})
  );
  useEffect(() => {
    if (executionStatus !== 'success') return;
    SIM_AGENTS.forEach((ag, i) =>
      setTimeout(() => setStates(p => ({ ...p, [ag.id]: 'notified' })), 900 + i * 700)
    );
  }, [executionStatus]);

  const cfg = {
    pending:  { bg: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.25)', dot: 'rgba(255,255,255,0.2)' },
    notified: { bg: 'rgba(52,211,153,0.1)',   color: '#34d399',                dot: '#34d399' },
  };

  return (
    <div className="flex items-center gap-3 px-5 py-2 flex-shrink-0"
         style={{ background: '#050c18', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
      <span className="text-[9px] font-bold tracking-widest uppercase"
            style={{ color: 'rgba(255,255,255,0.25)' }}>Connected Agents</span>
      {SIM_AGENTS.map(ag => {
        const c = cfg[states[ag.id]];
        return (
          <div key={ag.id} className="flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[10px] font-bold"
               style={{ background: c.bg, color: c.color, border: `1px solid ${c.color}30` }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: c.dot }} />
            {ag.label}
          </div>
        );
      })}
    </div>
  );
}

export default function ChangeExecutor({ cr, onBack }) {
  const { connected, status, steps, diffs, logs, testSummary, retryCount, startExecution, reset } = useExecutionWS();
  const started = useRef(false);

  useEffect(() => {
    if (connected && !started.current && cr && status === 'idle') {
      started.current = true;
      startExecution(cr);
    }
  }, [connected, cr, status, startExecution]);

  const handleReset = async () => { started.current = false; await reset(); };

  const statusStyle = {
    running: { bg: 'rgba(45,212,191,0.12)',  color: '#2dd4bf',  label: '⟳ Running'  },
    success: { bg: 'rgba(52,211,153,0.12)',  color: '#34d399',  label: '✓ Success'  },
    failed:  { bg: 'rgba(248,113,113,0.12)', color: '#f87171',  label: '✗ Failed'   },
  };

  return (
    <div className="flex flex-col h-screen" style={{ background: '#070f1e', color: '#e2e8f0' }}>

      {/* Top bar */}
      <header className="flex items-center justify-between px-5 h-12 flex-shrink-0"
              style={{ background: '#0b1628', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <div className="flex items-center gap-3">
          <button onClick={onBack}
                  className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg"
                  style={{ color: 'rgba(255,255,255,0.45)', background: 'rgba(255,255,255,0.05)' }}>
            <ChevronLeft size={13} /> Back
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg flex items-center justify-center"
                 style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}>
              <Zap size={12} className="text-white" />
            </div>
            <span className="text-sm font-black text-white">Change Executor</span>
            <code className="text-xs px-2 py-0.5 rounded"
                  style={{ background: 'rgba(255,255,255,0.07)', color: '#2dd4bf' }}>
              {cr?.changeRequestId || 'N/A'}
            </code>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-[11px]"
               style={{ color: connected ? '#34d399' : '#f87171' }}>
            {connected ? <Wifi size={12}/> : <WifiOff size={12}/>}
            {connected ? 'Live' : 'Reconnecting…'}
          </div>
          {statusStyle[status] && (
            <div className="text-[11px] font-bold px-3 py-1 rounded-full"
                 style={{ background: statusStyle[status].bg, color: statusStyle[status].color }}>
              {statusStyle[status].label}
            </div>
          )}
          {(status === 'success' || status === 'failed') && (
            <button onClick={handleReset}
                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg"
                    style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.55)' }}>
              <RotateCcw size={11}/> Re-run
            </button>
          )}
        </div>
      </header>

      {/* Agent status bar */}
      <AgentBar executionStatus={status} />

      {/* 3-panel layout */}
      <div className="flex flex-1 min-h-0">
        {/* Left: pipeline */}
        <PipelineSteps steps={steps} status={status} retryCount={retryCount} crId={cr?.changeRequestId} />

        {/* Center + bottom */}
        <div className="flex-1 flex flex-col min-w-0">
          <DiffViewer diffs={diffs} />
          <TestSummary summary={testSummary} />
          <TerminalPanel logs={logs} />
        </div>
      </div>
    </div>
  );
}
