/**
 * ExecutionEngine — Step 9
 * Real-time code change execution for UPISim via WebSocket + Maven
 * VS Code + terminal + CI pipeline feel
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import {
  Cpu, RotateCcw, ExternalLink, CheckCircle2, XCircle,
  Loader2, AlertCircle, Play, Terminal, Code2, TestTube2,
  Zap, ArrowRight, Globe
} from 'lucide-react';
import LifecyclePanel from './execution/LifecyclePanel';
import DiffViewer     from './execution/DiffViewer';
import TerminalPanel  from './execution/TerminalPanel';
import TestSummary    from './execution/TestSummary';

const ENGINE_WS  = 'ws://localhost:7000/ws';
const ENGINE_API = 'http://localhost:7000';

/* ─── Agent badges (simulated) ───────────────────────────────── */
const OTHER_AGENTS = [
  { id: 'psp',    label: 'PSP Bank Agent',    color: '#58a6ff', status: 'standby' },
  { id: 'cert',   label: 'Certification Agent', color: '#d2a8ff', status: 'standby' },
  { id: 'deploy', label: 'Deploy Agent',       color: '#ffa657', status: 'standby' },
];

function AgentBadge({ agent }) {
  const [st, setSt] = useState(agent.status);
  const simulate = useCallback(() => {
    setSt('running');
    setTimeout(() => setSt('done'), 2500 + Math.random() * 2000);
  }, []);

  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer select-none transition-all hover:scale-105"
      style={{ background: '#161b22', border: `1px solid ${st === 'done' ? '#3fb950' : st === 'running' ? agent.color : '#21262d'}` }}
      onClick={simulate}
      title="Click to simulate agent"
    >
      {st === 'running' ? (
        <Loader2 size={11} style={{ color: agent.color }} className="animate-spin" />
      ) : st === 'done' ? (
        <CheckCircle2 size={11} className="text-emerald-400" />
      ) : (
        <div className="w-2 h-2 rounded-full" style={{ background: '#30363d' }} />
      )}
      <span className="text-[10px] font-semibold" style={{ color: st === 'done' ? '#3fb950' : st === 'running' ? agent.color : '#7d8590' }}>
        {agent.label}
      </span>
      {st === 'standby' && <span className="text-[9px]" style={{ color: '#484f58' }}>click to simulate</span>}
    </div>
  );
}

/* ─── Tab bar ─────────────────────────────────────────────────── */
const TABS = [
  { id: 'diff',     label: 'Code Changes', Icon: Code2     },
  { id: 'terminal', label: 'Terminal',     Icon: Terminal  },
  { id: 'test',     label: 'Test Results', Icon: TestTube2 },
];

/* ─── Main component ──────────────────────────────────────────── */
export default function ExecutionEngine({ crData, featureName, onDone }) {
  const [status,      setStatus]      = useState('idle');  // idle|connecting|running|success|failed
  const [steps,       setSteps]       = useState([]);
  const [diffs,       setDiffs]       = useState([]);
  const [logs,        setLogs]        = useState([]);
  const [testSummary, setTestSummary] = useState(null);
  const [retryCount,  setRetryCount]  = useState(0);
  const [currentStep, setCurrentStep] = useState(null);
  const [error,       setError]       = useState(null);
  const [activeTab,   setActiveTab]   = useState('terminal');
  const [wsConnected, setWsConnected] = useState(false);

  const wsRef      = useRef(null);
  const startedRef = useRef(false);

  /* ── WebSocket setup ── */
  const connectWS = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState <= 1) return;
    setStatus('connecting');
    const ws = new WebSocket(ENGINE_WS);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      setStatus('connected');
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        handleWsMessage(msg);
      } catch (_) {}
    };

    ws.onerror = () => {
      setWsConnected(false);
      setError('WebSocket connection failed. Is the Execution Engine running on port 7000?');
      setStatus('failed');
    };

    ws.onclose = () => {
      setWsConnected(false);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleWsMessage(msg) {
    switch (msg.type) {
      case 'state':
        // Full state sync on connect
        if (msg.data) {
          setSteps(msg.data.steps || []);
          setDiffs(msg.data.diffs || []);
          setLogs((msg.data.logs || []).map(t => ({ text: t, level: 'info' })));
          setTestSummary(msg.data.testSummary || null);
          setRetryCount(msg.data.retryCount || 0);
          setCurrentStep(msg.data.currentStep);
          if (msg.data.status && msg.data.status !== 'idle') {
            setStatus(msg.data.status === 'running' ? 'running' : msg.data.status);
          }
        }
        break;

      case 'log':
        setLogs(prev => [...prev, { text: msg.text, level: msg.level || 'info' }]);
        break;

      case 'step':
        setCurrentStep(msg.step);
        setSteps(prev => {
          const existing = prev.find(s => s.id === msg.step);
          const entry = { id: msg.step, label: msg.label || msg.step, status: msg.status };
          if (existing) return prev.map(s => s.id === msg.step ? { ...s, ...entry } : s);
          return [...prev, entry];
        });
        break;

      case 'diff':
        setDiffs(prev => {
          const existing = prev.find(d => d.fileName === msg.fileName);
          if (existing) return prev.map(d => d.fileName === msg.fileName ? { ...d, ...msg } : d);
          return [...prev, msg];
        });
        setActiveTab('diff');
        break;

      case 'test':
        setTestSummary(msg);
        setRetryCount(msg.retryCount || 0);
        setActiveTab('test');
        break;

      case 'status':
        setStatus(msg.status);
        if (msg.status === 'success') {
          setActiveTab('test');
        }
        break;

      case 'ping':
        break;

      default:
        break;
    }
  }

  /* ── Trigger execution ── */
  const triggerExecution = useCallback(async () => {
    if (!crData) { setError('No Change Request data found'); return; }
    setError(null);
    setLogs([]);
    setDiffs([]);
    setSteps([]);
    setTestSummary(null);
    setRetryCount(0);
    setStatus('running');
    try {
      await axios.post(`${ENGINE_API}/apply-change`, crData, { timeout: 5000 });
    } catch (err) {
      setError(`Failed to start pipeline: ${err.message}. Make sure Execution Engine is running on port 7000.`);
      setStatus('failed');
    }
  }, [crData]);

  /* ── Auto-connect and auto-start ── */
  useEffect(() => {
    connectWS();
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, [connectWS]);

  useEffect(() => {
    if (wsConnected && !startedRef.current && crData) {
      startedRef.current = true;
      // Small delay so WS state sync arrives first
      setTimeout(triggerExecution, 600);
    }
  }, [wsConnected, crData, triggerExecution]);

  /* ── Reset & retry ── */
  const handleReset = async () => {
    startedRef.current = false;
    try { await axios.post(`${ENGINE_API}/reset`); } catch (_) {}
    setSteps([]); setDiffs([]); setLogs([]);
    setTestSummary(null); setRetryCount(0);
    setCurrentStep(null); setError(null);
    setStatus('idle');
  };

  const isRunning = status === 'running' || status === 'connecting';
  const crId = crData?.changeRequestId || '—';

  return (
    <div className="flex flex-col h-full" style={{ background: '#010409', color: '#e6edf3' }}>

      {/* ── Top bar ── */}
      <div
        className="flex items-center gap-4 px-5 h-11 flex-shrink-0"
        style={{ background: '#161b22', borderBottom: '1px solid #21262d' }}
      >
        <div className="flex items-center gap-2">
          <Cpu size={14} style={{ color: '#58a6ff' }} />
          <span className="text-xs font-bold" style={{ color: '#e6edf3' }}>Change Execution Engine</span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded" style={{ background: '#0c2d6b', color: '#58a6ff' }}>
            {crId}
          </span>
        </div>

        <div className="flex items-center gap-1.5 ml-4">
          <div className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-red-500'}`} />
          <span className="text-[10px]" style={{ color: '#7d8590' }}>
            {wsConnected ? 'Engine connected' : 'Engine disconnected'}
          </span>
        </div>

        <span className="text-xs font-semibold ml-2 truncate max-w-xs" style={{ color: '#7d8590' }}>
          {featureName}
        </span>

        <div className="flex items-center gap-2 ml-auto">
          {/* Other agent badges */}
          {OTHER_AGENTS.map(a => <AgentBadge key={a.id} agent={a} />)}

          {/* Status badge */}
          <span
            className="text-[10px] font-bold px-3 py-1 rounded-full"
            style={
              status === 'success'    ? { background: '#0d2e1a', color: '#3fb950' } :
              status === 'failed'     ? { background: '#2d1216', color: '#f85149' } :
              status === 'running'    ? { background: '#0c2d6b', color: '#58a6ff' } :
              status === 'connecting' ? { background: '#0c2d6b', color: '#79c0ff' } :
                                        { background: '#21262d', color: '#7d8590' }
            }
          >
            {isRunning && <Loader2 size={10} className="inline mr-1 animate-spin" />}
            {status === 'success'    ? '✓ Deployed' :
             status === 'failed'     ? '✗ Failed'   :
             status === 'running'    ? 'Running…'   :
             status === 'connecting' ? 'Connecting…': 'Idle'}
          </span>

          <button
            onClick={handleReset}
            disabled={isRunning}
            title="Reset and re-run"
            className="p-1.5 rounded-lg transition-colors hover:bg-white/10 disabled:opacity-40"
          >
            <RotateCcw size={13} style={{ color: '#7d8590' }} />
          </button>
        </div>
      </div>

      {/* ── Error banner ── */}
      {error && (
        <div className="flex items-center gap-3 px-5 py-2 flex-shrink-0" style={{ background: '#2d1216', borderBottom: '1px solid #3d1a1e' }}>
          <AlertCircle size={14} className="text-red-400 flex-shrink-0" />
          <p className="text-xs text-red-300 flex-1">{error}</p>
          <button onClick={() => { startedRef.current = false; connectWS(); }} className="text-[10px] text-red-400 hover:text-red-300 underline">
            Retry
          </button>
        </div>
      )}

      {/* ── Body: left panel + center tabs ── */}
      <div className="flex flex-1 min-h-0">

        {/* Left: Lifecycle */}
        <div className="w-48 flex-shrink-0">
          <LifecyclePanel
            steps={steps}
            currentStep={currentStep}
            overallStatus={status === 'connecting' ? 'running' : status}
            retryCount={retryCount}
          />
        </div>

        {/* Center: tabbed diff/terminal/test */}
        <div className="flex flex-col flex-1 min-w-0">

          {/* Tab bar */}
          <div
            className="flex items-center gap-0 flex-shrink-0"
            style={{ background: '#161b22', borderBottom: '1px solid #21262d' }}
          >
            {TABS.map(tab => {
              const active = activeTab === tab.id;
              const hasData = (tab.id === 'diff' && diffs.length > 0)
                           || (tab.id === 'terminal' && logs.length > 0)
                           || (tab.id === 'test' && testSummary);
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-colors relative"
                  style={{
                    color:  active ? '#e6edf3' : '#7d8590',
                    background: active ? '#0d1117' : 'transparent',
                    borderBottom: active ? '2px solid #58a6ff' : '2px solid transparent',
                  }}
                >
                  <tab.Icon size={12} />
                  {tab.label}
                  {hasData && !active && (
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400 ml-0.5" />
                  )}
                </button>
              );
            })}

            {/* Diff count indicator */}
            {diffs.length > 0 && (
              <span className="ml-auto mr-4 text-[10px] font-mono" style={{ color: '#7d8590' }}>
                {diffs.length} file{diffs.length !== 1 ? 's' : ''} changed
              </span>
            )}
          </div>

          {/* Tab content */}
          <div className="flex-1 min-h-0 flex flex-col">
            {activeTab === 'diff'     && <DiffViewer diffs={diffs} />}
            {activeTab === 'terminal' && <TerminalPanel logs={logs} />}
            {activeTab === 'test'     && (
              <div className="flex-1 overflow-y-auto" style={{ background: '#0d1117' }}>
                {testSummary ? (
                  <div className="p-4">
                    <TestSummary summary={testSummary} />
                    {testSummary.success && (
                      <div className="mt-4 p-4 rounded-lg" style={{ background: '#0d2e1a', border: '1px solid #1a4731' }}>
                        <p className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                          <CheckCircle2 size={16} /> All tests passed — changes applied to UPISim
                        </p>
                        <p className="text-xs mt-1" style={{ color: '#56d364' }}>
                          Feature "{featureName}" is now active in the UPI switch simulator.
                        </p>
                        <div className="flex gap-3 mt-3">
                          <a
                            href="http://localhost:8080/dashboard"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg"
                            style={{ background: '#1a4731', color: '#3fb950' }}
                          >
                            <Globe size={12} /> Open UPISim Dashboard
                          </a>
                          {onDone && (
                            <button
                              onClick={onDone}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg"
                              style={{ background: '#0c2d6b', color: '#58a6ff' }}
                            >
                              <ArrowRight size={12} /> Continue
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    {!testSummary.success && testSummary.failures?.length > 0 && (
                      <div className="mt-4 space-y-2">
                        <p className="text-xs font-bold text-red-400 flex items-center gap-2">
                          <XCircle size={14} /> Failure Details
                        </p>
                        {testSummary.failures.map((f, i) => (
                          <div key={i} className="p-3 rounded-lg text-xs font-mono" style={{ background: '#2d1216', border: '1px solid #3d1a1e' }}>
                            <p className="font-bold text-red-400">{f.test}</p>
                            <p className="mt-1" style={{ color: '#f0a3a3' }}>{f.message}</p>
                            {f.detail && <p className="mt-1 opacity-60 text-red-300 whitespace-pre-wrap">{f.detail}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full">
                    <TestTube2 size={40} style={{ color: '#21262d' }} />
                    <p className="text-sm mt-3" style={{ color: '#484f58' }}>Test results will appear here</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom test summary strip */}
          <div className="flex-shrink-0">
            <TestSummary summary={testSummary} />
          </div>
        </div>
      </div>

      {/* ── Bottom action bar ── */}
      {status === 'success' && (
        <div
          className="flex items-center gap-4 px-5 py-3 flex-shrink-0"
          style={{ background: '#0d2e1a', borderTop: '1px solid #1a4731' }}
        >
          <CheckCircle2 size={16} className="text-emerald-400" />
          <div className="flex-1">
            <p className="text-sm font-bold text-emerald-400">Deployment Successful</p>
            <p className="text-xs" style={{ color: '#56d364' }}>
              {crId} applied to UPISim. Ready for transaction demo.
            </p>
          </div>
          <a
            href="http://localhost:8080"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm font-bold px-5 py-2 rounded-xl transition-all hover:-translate-y-0.5"
            style={{ background: '#1a4731', color: '#3fb950', border: '1px solid #3fb950' }}
          >
            <Zap size={14} /> Run Transaction Demo
          </a>
        </div>
      )}

      {status === 'idle' && !error && (
        <div
          className="flex items-center gap-4 px-5 py-3 flex-shrink-0"
          style={{ background: '#161b22', borderTop: '1px solid #21262d' }}
        >
          <p className="text-xs flex-1" style={{ color: '#7d8590' }}>
            Connecting to Execution Engine on port 7000…
          </p>
          <button
            onClick={() => { startedRef.current = false; connectWS(); }}
            className="flex items-center gap-2 text-xs font-bold px-4 py-1.5 rounded-lg"
            style={{ background: '#0c2d6b', color: '#58a6ff' }}
          >
            <Play size={12} /> Start Manually
          </button>
        </div>
      )}
    </div>
  );
}
