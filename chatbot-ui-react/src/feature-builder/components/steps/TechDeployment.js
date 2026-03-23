import React, { useState, useEffect } from 'react';
import {
  Server, Download, CheckSquare, RotateCcw, CheckCircle, Sparkles, Upload,
  ExternalLink, AlertCircle, Loader2, Code2, MessageSquare, Zap, RefreshCw
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { featureApi } from '../../services/api';
import StreamingText from '../ui/StreamingText';
import { AIThinkingBar } from '../ui/ProgressBar';
import { SkeletonBlock } from '../ui/Skeleton';
import { ConfettiOnMount } from '../ui/ConfettiCannon';

const PHASE_COLORS = {
  'Phase 1': 'bg-blue-100 text-blue-700 border-blue-200',
  'Phase 2': 'bg-purple-100 text-purple-700 border-purple-200',
  'Phase 3': 'bg-amber-100 text-amber-700 border-amber-200',
  'Phase 4': 'bg-green-100 text-green-700 border-green-200',
};

/* ─── Extract API names from deployment text ─────────────── */
function extractAPIs(deployment) {
  if (!deployment) return [];
  const patterns = [
    /\b(Req[A-Z][a-zA-Z]+)\b/g,
    /\b(Resp[A-Z][a-zA-Z]+)\b/g,
    /\/upi\/([A-Za-z]+)\//g,
    /API[:\s]+([A-Za-z0-9_]+)/g,
    /\bapi_name[:\s"']+([A-Za-z0-9_]+)/gi,
  ];
  const found = new Set();
  patterns.forEach(re => {
    let m;
    const txt = deployment;
    while ((m = re.exec(txt)) !== null) {
      if (m[1] && m[1].length > 3) found.add(m[1]);
    }
  });
  // Common UPI API names to always show if mentioned
  ['ReqPay', 'RespPay', 'ReqAuthDetails', 'RespAuthDetails', 'ReqMandate',
   'RespMandate', 'ReqBal', 'RespBal', 'ReqValAdd', 'RespValAdd'].forEach(api => {
    if (deployment.includes(api)) found.add(api);
  });
  return [...found].slice(0, 12);
}

/* ─── Rich markdown viewer ───────────────────────────────── */
function DeploymentViewer({ content }) {
  const [checkedItems, setCheckedItems] = useState({});
  const toggleCheck = (key) => setCheckedItems(prev => ({ ...prev, [key]: !prev[key] }));

  if (!content) return null;
  const lines = content.split('\n');
  let checklistMode = false;

  return (
    <div className="space-y-1">
      {lines.map((line, i) => {
        if (line.startsWith('### ')) {
          checklistMode = line.toLowerCase().includes('checklist');
          return (
            <h3 key={i} className="text-sm font-bold text-gray-900 mt-6 mb-2 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full flex-shrink-0" style={{ background: 'linear-gradient(180deg,#E8762C,#f59e0b)' }} />
              {line.replace('### ', '')}
            </h3>
          );
        }
        if (line.startsWith('## ')) {
          checklistMode = line.toLowerCase().includes('checklist');
          const phaseKey = Object.keys(PHASE_COLORS).find(p => line.includes(p));
          return (
            <h2 key={i} className="text-base font-bold mt-8 mb-3 pb-2 border-b border-gray-200 flex items-center gap-2">
              {phaseKey && <span className={`text-xs px-2 py-0.5 rounded-full font-semibold border ${PHASE_COLORS[phaseKey]}`}>{phaseKey}</span>}
              <span className="text-gray-900">{line.replace('## ', '').replace(phaseKey || '', '').trim()}</span>
            </h2>
          );
        }
        if (line.startsWith('# '))
          return <h1 key={i} className="text-xl font-bold text-gray-900 mb-5">{line.replace('# ', '')}</h1>;

        if (checklistMode && (line.startsWith('- ') || line.startsWith('• ') || line.match(/^\d+\.\s/))) {
          const text = line.replace(/^[-•\d.]\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1');
          const key  = `check-${i}`;
          return (
            <div key={i} onClick={() => toggleCheck(key)}
              className={`flex items-start gap-3 p-2 rounded-lg cursor-pointer transition-all
                ${checkedItems[key] ? 'bg-green-50 border border-green-100' : 'hover:bg-gray-50'}`}>
              <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-all
                ${checkedItems[key] ? 'bg-green-500 border-green-500' : 'border-gray-300 hover:border-brand-400'}`}>
                {checkedItems[key] && <CheckCircle size={11} className="text-white" strokeWidth={3} />}
              </div>
              <span className={`text-sm transition-all ${checkedItems[key] ? 'text-gray-400 line-through' : 'text-gray-700'}`}>{text}</span>
            </div>
          );
        }
        if (line.startsWith('- ') || line.startsWith('• '))
          return <div key={i} className="flex gap-2 ml-3 mb-1">
            <span className="text-brand-400 flex-shrink-0 mt-0.5 text-xs">•</span>
            <span className="text-sm text-gray-700">{line.replace(/^[-•]\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')}</span>
          </div>;
        if (line.match(/^\d+\.\s/))
          return <div key={i} className="flex gap-2 ml-3 mb-1">
            <span className="text-brand-500 text-xs font-bold mt-0.5 flex-shrink-0 w-5">{line.match(/^\d+/)[0]}.</span>
            <span className="text-sm text-gray-700">{line.replace(/^\d+\.\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')}</span>
          </div>;
        if (line.includes('|') && line.trim().startsWith('|')) {
          const cells = line.split('|').filter(c => c.trim()).filter(c => !c.match(/^[-\s]+$/));
          if (!cells.length) return <div key={i} className="h-px bg-gray-100 my-1" />;
          return <div key={i} className="flex gap-3 py-2 border-b border-gray-100 last:border-0">
            {cells.map((c, j) => <span key={j} className={`text-xs flex-1 px-2 ${j === 0 ? 'font-medium text-gray-800' : 'text-gray-600'}`}>{c.trim().replace(/\*\*(.*?)\*\*/g, '$1')}</span>)}
          </div>;
        }
        if (line.startsWith('**') && line.endsWith('**'))
          return <p key={i} className="font-semibold text-gray-800 mt-4 mb-1">{line.replace(/\*\*/g, '')}</p>;
        if (!line.trim() || line.startsWith('---')) return <div key={i} className="h-2" />;
        return <p key={i} className="text-sm text-gray-700 leading-relaxed mb-1">{line.replace(/\*\*(.*?)\*\*/g, '$1')}</p>;
      })}
    </div>
  );
}

/* ─── API + XSD Section ──────────────────────────────────── */
function ApiXsdSection({ featureName, featureDescription, canvas, deployment }) {
  const FB = useAppContext();
  const [xsdContent, setXsdContent]       = useState(FB.xsdSchema || '');
  const [xsdLoading, setXsdLoading]       = useState(false);
  const [comments, setComments]           = useState('');
  const [remodifyLoading, setRemodifyLoading] = useState(false);
  const [remodifyDone, setRemodifyDone]   = useState(false);
  const [activeTab, setActiveTab]         = useState('apis');

  const apis = extractAPIs(deployment);

  // Auto-generate XSD if not available
  useEffect(() => {
    if (!xsdContent && deployment) {
      setXsdLoading(true);
      featureApi.generateXSD(featureName, featureDescription, canvas || {}, '')
        .then(res => {
          const xsd = res.data.xsdSchema || '';
          setXsdContent(xsd);
          FB.setXsdSchema(xsd);
        })
        .catch(e => console.warn('XSD generation failed:', e.message))
        .finally(() => setXsdLoading(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deployment]);

  const handleRemodifyXSD = async () => {
    if (!comments.trim() || !xsdContent) return;
    setRemodifyLoading(true);
    setRemodifyDone(false);
    try {
      const res = await featureApi.remodifyXSD(featureName, featureDescription, canvas || {}, xsdContent, comments);
      const newXsd = res.data.xsdSchema || res.data.xsd || xsdContent;
      setXsdContent(newXsd);
      FB.setXsdSchema(newXsd);
      setRemodifyDone(true);
      setComments('');
    } catch (e) {
      console.error('XSD remodify failed:', e.message);
    } finally {
      setRemodifyLoading(false);
    }
  };

  const handleRegenerateXSD = async () => {
    setXsdLoading(true);
    try {
      const res = await featureApi.generateXSD(featureName, featureDescription, canvas || {}, '');
      const xsd = res.data.xsdSchema || '';
      setXsdContent(xsd);
      FB.setXsdSchema(xsd);
    } catch (e) {
      console.error('XSD regen failed:', e.message);
    } finally {
      setXsdLoading(false);
    }
  };

  return (
    <div className="mt-5 rounded-2xl border border-gray-200 overflow-hidden">
      {/* Section header */}
      <div className="flex items-center gap-3 px-5 py-3 border-b border-gray-100"
        style={{ background: 'linear-gradient(135deg,rgba(15,25,53,0.03),rgba(232,118,44,0.03))' }}>
        <Code2 size={16} className="text-brand-500" />
        <span className="font-bold text-gray-900 text-sm">APIs & XSD Schema</span>
        <span className="text-xs text-gray-400">— APIs required for this feature + modifiable XSD</span>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-100 px-5 pt-3 gap-2 bg-white">
        {[
          { id: 'apis', label: `APIs (${apis.length})` },
          { id: 'xsd',  label: 'XSD Schema' },
        ].map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-all px-1 mr-2
              ${activeTab === t.id ? 'border-brand-500 text-brand-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-5 bg-white">
        {activeTab === 'apis' && (
          <>
            {apis.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 mb-4">
                {apis.map((api, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-100 bg-gray-50">
                    <Zap size={12} className="text-brand-400 flex-shrink-0" />
                    <span className="text-xs font-bold text-gray-800 font-mono">{api}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 italic mb-4">APIs will be identified once deployment plan is generated.</p>
            )}
            <p className="text-xs text-gray-500">
              These are the UPI APIs required to implement <strong>{featureName}</strong>.
              Check the deployment plan below for detailed API specifications, request/response formats, and integration notes.
            </p>
          </>
        )}

        {activeTab === 'xsd' && (
          <>
            {xsdLoading ? (
              <div className="flex items-center justify-center py-10 gap-3">
                <Loader2 size={20} className="animate-spin text-brand-500" />
                <span className="text-sm text-gray-500">Generating XSD schema…</span>
              </div>
            ) : xsdContent ? (
              <>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-gray-600">XML Schema Definition for {featureName}</span>
                  <button onClick={handleRegenerateXSD} disabled={xsdLoading}
                    className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 px-2 py-1 rounded border border-gray-200 hover:bg-gray-50 transition-all">
                    <RefreshCw size={11} /> Regenerate
                  </button>
                </div>
                <pre className="bg-gray-950 text-green-300 text-xs rounded-xl p-4 overflow-auto max-h-72 leading-relaxed font-mono whitespace-pre-wrap mb-4">
                  {xsdContent}
                </pre>

                {/* Comments for XSD remodification */}
                <div className="border-t border-gray-100 pt-4">
                  <div className="flex items-center gap-2 mb-2">
                    <MessageSquare size={13} className="text-brand-500" />
                    <span className="text-xs font-bold text-gray-800">Request XSD Changes</span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2">
                    Describe changes you want to the XSD — add/remove fields, change types, etc. The AI will remodify the schema.
                  </p>
                  <textarea
                    value={comments}
                    onChange={e => setComments(e.target.value)}
                    placeholder="e.g. Add a 'merchantCategory' field of type string, make 'amount' required, add a 'currency' enum field with values INR/USD..."
                    rows={3}
                    className="w-full text-sm border border-gray-200 rounded-xl p-3 focus:outline-none
                               focus:ring-2 focus:ring-brand-200 focus:border-brand-300 resize-none mb-3"
                  />
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleRemodifyXSD}
                      disabled={remodifyLoading || !comments.trim()}
                      className="flex items-center gap-2 text-sm font-bold text-white px-5 py-2.5 rounded-xl transition-all
                                 disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-y-0.5"
                      style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)', boxShadow: '0 4px 14px rgba(232,118,44,0.3)' }}
                    >
                      {remodifyLoading
                        ? <><Loader2 size={14} className="animate-spin" /> Applying Changes…</>
                        : <><Sparkles size={14} /> Apply to XSD</>}
                    </button>
                    {remodifyDone && (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-green-600">
                        <CheckCircle size={13} /> XSD updated successfully!
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <Code2 size={32} className="text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500 mb-4">XSD schema will be generated from the deployment plan.</p>
                <button onClick={handleRegenerateXSD}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-white px-5 py-2.5 rounded-xl"
                  style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}>
                  <Code2 size={14} /> Generate XSD
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Thinking skeleton ─────────────────────────────────── */
function DeploySkeleton({ featureName }) {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10 fade-in-up">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-4 border"
          style={{ background: 'rgba(15,25,53,0.06)', borderColor: 'rgba(15,25,53,0.15)', color: '#0F1935' }}>
          <Server size={12} /> Generating Tech Plan
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-2">Building Tech Plan</h2>
        <p className="text-gray-500 text-sm max-w-md mx-auto">
          Designing architecture, APIs, XSD, and deployment phases for <strong>{featureName}</strong>.
        </p>
      </div>
      <div className="glass-card mb-5">
        <AIThinkingBar active />
        <div className="mt-4 grid grid-cols-3 gap-3 text-xs text-gray-400">
          {['Architecture Design', 'API Specifications', 'XSD Schema', 'Deployment Phases', 'Go-Live Checklist', 'Rollback Plan'].map((t, i) => (
            <div key={i} className="flex items-center gap-2 bg-gray-50 rounded-lg p-2.5 border border-gray-100">
              <div className="w-1.5 h-1.5 rounded-full bg-gray-400 typing-dot" style={{ animationDelay: `${i * 0.2}s` }} />
              <span>{t}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="glass-card"><SkeletonBlock lines={8} /></div>
    </div>
  );
}

/* ─── Main TechDeployment ────────────────────────────────── */
export default function TechDeployment({
  featureName, featureDescription, canvas, deployment, isStreaming, loading, onGenerate, onProceed
}) {
  const FB = useAppContext();

  const [exportStatus, setExportStatus]       = useState('idle');
  const [changeRequestId, setChangeRequestId] = useState(null);
  const [exportError, setExportError]         = useState(null);
  const [activeContentTab, setActiveContentTab] = useState('plan');

  const handleDownload = () => {
    const blob = new Blob([deployment], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${featureName.replace(/\s+/g, '-')}-tech-plan.txt`;
    a.click();
  };

  const handleExportToAgent = async () => {
    setExportStatus('loading');
    setExportError(null);
    try {
      const payload = {
        featureName:        FB.featureName,
        featureDescription: FB.featureDescription,
        canvas:             FB.canvas         || {},
        researchReport:     FB.researchReport || '',
        comms:              FB.comms          || {},
        guidelines:         FB.guidelines     || '',
        deployment:         deployment        || '',
        apiSpecs:           FB.apiSpecs       || '',
        messageDumps:       FB.messageDumps   || '',
        xsdSchema:          FB.xsdSchema      || '',
        exportMode:         'manual',
      };
      const res = await featureApi.exportToAgent(payload);
      if (res.data.success) {
        setChangeRequestId(res.data.changeRequestId);
        setExportStatus('success');
      }
    } catch (err) {
      setExportStatus('error');
      setExportError(err.response?.data?.detail || err.message || 'Unknown error');
    }
  };

  const isComplete = deployment && !isStreaming;

  if (loading) return <DeploySkeleton featureName={featureName} />;

  if (!deployment && !isStreaming) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center fade-in-up">
        <div className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6"
          style={{ background: 'linear-gradient(135deg,rgba(15,25,53,0.08),rgba(30,58,95,0.12))' }}>
          <Server size={36} className="text-gray-600" />
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4 border"
          style={{ background: 'rgba(15,25,53,0.06)', borderColor: 'rgba(15,25,53,0.15)', color: '#0F1935' }}>
          <Sparkles size={11} /> Tech Plan
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-3">Tech Deployment Plan</h2>
        <p className="text-gray-500 mb-8 max-w-md mx-auto">
          Architecture, APIs, XSD schema, deployment phases, and go-live checklist for <strong>{featureName}</strong>.
        </p>
        <button onClick={onGenerate}
          className="inline-flex items-center gap-2 text-white font-semibold px-8 py-4 rounded-xl text-base transition-all hover:-translate-y-0.5"
          style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)', boxShadow: '0 4px 20px rgba(15,25,53,0.4)' }}>
          <Server size={20} /> Generate Tech Plan
        </button>
      </div>
    );
  }

  if (isStreaming) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 fade-in-up">
        <div className="flex items-start justify-between mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full glow-pulse" style={{ background: '#E8762C' }} />
              <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Writing Tech Plan</span>
            </div>
            <h2 className="text-2xl font-black text-gray-900">Tech Deployment Plan</h2>
          </div>
        </div>
        <div className="glass-card mb-5"><AIThinkingBar active /></div>
        <div className="glass-card">
          <div className="flex items-center gap-3 pb-4 mb-4 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)' }}>
              <Server size={14} className="text-white" />
            </div>
            <p className="font-bold text-gray-900 text-sm">Technical Deployment Document</p>
          </div>
          <div className="max-h-[55vh] overflow-y-auto">
            <StreamingText text={deployment} isStreaming />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 fade-in-up">
      {isComplete && <ConfettiOnMount type="both" />}

      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <Server size={22} className="text-gray-700" />
            <h2 className="text-2xl font-black text-gray-900">Tech Plan</h2>
            <span className="text-xs px-2.5 py-1 rounded-full bg-green-100 text-green-700 border border-green-200 font-semibold">Complete</span>
          </div>
          <p className="text-gray-500 text-sm">
            <strong>{featureName}</strong> — Architecture, APIs, XSD & deployment phases.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={handleDownload} className="btn-secondary text-sm py-2">
            <Download size={14} /> Download
          </button>
          <button onClick={onGenerate} className="btn-secondary text-sm py-2">
            <RotateCcw size={14} /> Regenerate
          </button>
          {exportStatus === 'idle' && (
            <button onClick={handleExportToAgent}
              className="flex items-center gap-2 text-sm font-bold text-white px-4 py-2 rounded-xl transition-opacity hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}>
              <Upload size={14} /> Initiate Change Request
            </button>
          )}
          {exportStatus === 'loading' && (
            <div className="flex items-center gap-2 text-sm text-gray-500 font-medium px-4 py-2">
              <Loader2 size={14} className="animate-spin" /> Creating CR…
            </div>
          )}
          {exportStatus === 'success' && (
            <div className="flex items-center gap-2 text-sm font-semibold px-3 py-2 rounded-xl bg-green-50 border border-green-200 text-green-700">
              <CheckCircle size={14} className="text-green-600" />{changeRequestId}
            </div>
          )}
          {exportStatus === 'error' && (
            <button onClick={handleExportToAgent}
              className="flex items-center gap-2 text-sm font-bold text-white px-4 py-2 rounded-xl"
              style={{ background: '#ef4444' }}>
              <AlertCircle size={14} /> Retry CR
            </button>
          )}
          <button onClick={onProceed} className="btn-primary text-sm py-2">
            Next: Product Kit →
          </button>
        </div>
      </div>

      {/* Phase overview cards */}
      <div className="grid grid-cols-4 gap-3 mb-5">
        {[
          { phase: 'Phase 1', label: 'Development', icon: '⚙️', color: 'bg-blue-50 border-blue-200' },
          { phase: 'Phase 2', label: 'Testing',     icon: '🧪', color: 'bg-purple-50 border-purple-200' },
          { phase: 'Phase 3', label: 'Pilot',       icon: '🚀', color: 'bg-amber-50 border-amber-200' },
          { phase: 'Phase 4', label: 'Full Launch', icon: '✅', color: 'bg-green-50 border-green-200' },
        ].map(p => (
          <div key={p.phase} className={`rounded-xl border p-4 text-center card-entrance ${p.color}`}>
            <p className="text-2xl mb-1">{p.icon}</p>
            <p className="text-xs font-bold text-gray-600">{p.phase}</p>
            <p className="text-sm font-semibold text-gray-800">{p.label}</p>
          </div>
        ))}
      </div>

      {/* Content tabs */}
      <div className="flex gap-2 mb-4">
        {[
          { id: 'plan', label: 'Deployment Plan' },
          { id: 'apixsd', label: 'APIs & XSD' },
        ].map(t => (
          <button key={t.id} onClick={() => setActiveContentTab(t.id)}
            className={`tab-btn ${activeContentTab === t.id ? 'tab-active' : 'tab-inactive'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {activeContentTab === 'plan' && (
        <>
          <div className="flex items-center gap-2 mb-4 text-xs text-brand-700 bg-brand-50 border border-brand-100 rounded-xl px-3 py-2.5">
            <CheckSquare size={14} className="text-brand-500 flex-shrink-0" />
            <span>Checklist items are interactive — click to mark complete during deployment.</span>
          </div>
          <div className="glass-card">
            <div className="flex items-center gap-3 pb-4 mb-4 border-b border-gray-100">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)' }}>
                <Server size={14} className="text-white" />
              </div>
              <span className="font-bold text-gray-900 text-sm">Technical Deployment Document</span>
              <span className="text-xs text-gray-400 ml-auto">{deployment.split(' ').length} words</span>
            </div>
            <div className="max-h-[65vh] overflow-y-auto">
              <DeploymentViewer content={deployment} />
            </div>
          </div>
        </>
      )}

      {activeContentTab === 'apixsd' && (
        <ApiXsdSection
          featureName={featureName}
          featureDescription={featureDescription}
          canvas={canvas}
          deployment={deployment}
        />
      )}

      {/* CR success/error banners */}
      {exportStatus === 'success' && (
        <div className="mt-6 rounded-2xl bg-green-50 border border-green-200 p-6 card-entrance">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
              <CheckCircle size={20} className="text-green-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-green-900 mb-1">✅ Exported to NPCI Agent</h3>
              <p className="text-green-800 text-sm mb-3">
                Change Request <strong>{changeRequestId}</strong> created and awaiting Product Team approval.
              </p>
              <a href={`http://localhost:8000/cr/${changeRequestId}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-green-700 hover:text-green-900 font-semibold text-sm">
                Open in NPCI Agent <ExternalLink size={14} />
              </a>
            </div>
            <button onClick={() => setExportStatus('idle')} className="text-green-400 hover:text-green-600">✕</button>
          </div>
        </div>
      )}

      {exportStatus === 'error' && (
        <div className="mt-6 rounded-2xl bg-red-50 border border-red-200 p-6 card-entrance">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
              <AlertCircle size={20} className="text-red-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-red-900 mb-1">❌ Export Failed</h3>
              <p className="text-red-800 text-sm">{exportError}</p>
            </div>
            <button onClick={() => setExportStatus('idle')} className="text-red-400 hover:text-red-600">✕</button>
          </div>
        </div>
      )}
    </div>
  );
}
