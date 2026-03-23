import { useEffect, useRef, useState, useCallback } from 'react';

const WS_URL  = 'ws://localhost:7000/ws';
const API_URL = 'http://localhost:7000';

export function useExecutionWS() {
  const wsRef    = useRef(null);
  const pingRef  = useRef(null);

  const [connected,    setConnected]    = useState(false);
  const [status,       setStatus]       = useState('idle');
  const [steps,        setSteps]        = useState([]);
  const [diffs,        setDiffs]        = useState([]);
  const [logs,         setLogs]         = useState([]);
  const [testSummary,  setTestSummary]  = useState(null);
  const [retryCount,   setRetryCount]   = useState(0);

  const applyState = useCallback((data) => {
    if (data.status      !== undefined) setStatus(data.status);
    if (data.steps       !== undefined) setSteps(data.steps);
    if (data.diffs       !== undefined) setDiffs(data.diffs);
    if (data.testSummary !== undefined) setTestSummary(data.testSummary);
    if (data.retryCount  !== undefined) setRetryCount(data.retryCount);
    if (data.logs        !== undefined) setLogs(data.logs.filter(Boolean));
  }, []);

  useEffect(() => {
    let alive = true;

    function connect() {
      if (!alive) return;
      const socket = new WebSocket(WS_URL);
      wsRef.current = socket;

      socket.onopen = () => {
        setConnected(true);
        pingRef.current = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) socket.send('ping');
        }, 20000);
      };

      socket.onclose = () => {
        setConnected(false);
        clearInterval(pingRef.current);
        if (alive) setTimeout(connect, 2000);
      };

      socket.onerror = () => socket.close();

      socket.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'ping') return;
          switch (msg.type) {
            case 'state':
              applyState(msg.data);
              break;
            case 'log':
              if (msg.text !== undefined)
                setLogs(prev => [...prev, msg.text]);
              break;
            case 'step':
              setSteps(prev => {
                const idx = prev.findIndex(s => s.id === msg.step);
                const entry = { id: msg.step, label: msg.label || msg.step, status: msg.status };
                if (idx >= 0) { const n = [...prev]; n[idx] = entry; return n; }
                return [...prev, entry];
              });
              break;
            case 'diff':
              setDiffs(prev => {
                const idx = prev.findIndex(d => d.fileName === msg.fileName);
                const entry = { fileName: msg.fileName, subpkg: msg.subpkg,
                                oldCode: msg.oldCode, newCode: msg.newCode,
                                diff: msg.diff, isNew: msg.isNew };
                if (idx >= 0) { const n = [...prev]; n[idx] = entry; return n; }
                return [...prev, entry];
              });
              break;
            case 'test':
              setTestSummary({ ...msg });
              break;
            case 'status':
              setStatus(msg.status);
              break;
            default: break;
          }
        } catch (_) {}
      };
    }

    connect();
    return () => {
      alive = false;
      clearInterval(pingRef.current);
      wsRef.current?.close();
    };
  }, [applyState]);

  const startExecution = useCallback(async (cr) => {
    setLogs([]); setDiffs([]); setSteps([]); setTestSummary(null);
    setRetryCount(0); setStatus('running');
    await fetch(`${API_URL}/apply-change`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cr),
    });
  }, []);

  const reset = useCallback(async () => {
    await fetch(`${API_URL}/reset`, { method: 'POST' });
    setLogs([]); setDiffs([]); setSteps([]); setTestSummary(null);
    setRetryCount(0); setStatus('idle');
  }, []);

  return { connected, status, steps, diffs, logs, testSummary, retryCount, startExecution, reset };
}
