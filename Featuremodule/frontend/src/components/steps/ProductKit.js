import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import {
  Package, CheckSquare, MessageSquare, Code2, Upload,
  CheckCircle, AlertCircle, ExternalLink, RotateCcw, Loader2,
  Bot, ChevronDown, ChevronUp, FileCode2, Zap
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { featureApi } from '../../services/api';

const NPCI_AGENT = 'http://localhost:8001'; // fresh agent with kickstart endpoint

/* ─── ARIA message component ──────────────────────── */
function AriaMsg({ html, delay = 0 }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <div
      className={`flex gap-3 transition-all duration-500 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
    >
      <div
        className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
        style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)' }}
      >
        <Bot size={13} className="text-white" />
      </div>
      <div
        className="flex-1 text-sm leading-relaxed rounded-xl px-4 py-3"
        style={{ background: '#f0f4ff', color: '#0F1935', border: '1px solid #dde6ff' }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

/* ─── Code diff viewer ────────────────────────────── */
function DiffPane({ file }) {
  const [open, setOpen] = useState(true);
  const isNew = file.type === 'NEW_FILE';
  const lines = (file.newCode || file.diff || '').split('\n');
  return (
    <div className="rounded-xl border overflow-hidden" style={{ borderColor: '#e2e8f0' }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-left"
        style={{ background: '#f8fafc' }}
      >
        <div className="flex items-center gap-2">
          <FileCode2 size={13} style={{ color: '#E8762C' }} />
          <span className="text-xs font-bold" style={{ color: '#0F1935' }}>
            {file.fileName}
          </span>
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
            style={isNew
              ? { background: '#dcfce7', color: '#16a34a' }
              : { background: '#fff7ed', color: '#E8762C' }}
          >
            {isNew ? '+ NEW FILE' : '~ PATCHED'}
          </span>
        </div>
        {open ? <ChevronUp size={13} className="text-gray-400" /> : <ChevronDown size={13} className="text-gray-400" />}
      </button>
      {open && (
        <div style={{ background: '#0d1117' }}>
          <pre className="text-xs font-mono overflow-auto max-h-72 p-4 leading-relaxed"
               style={{ color: '#e6edf3' }}>
            {lines.map((line, i) => {
              const color = line.startsWith('+') ? '#3fb950'
                          : line.startsWith('-') ? '#f85149'
                          : line.startsWith('@@') ? '#79c0ff'
                          : '#e6edf3';
              return (
                <span key={i} style={{ color, display: 'block' }}>
                  {line || ' '}
                </span>
              );
            })}
          </pre>
        </div>
      )}
    </div>
  );
}

/* ─── ARIA Developer Assistant panel ─────────────── */
function ARIAPanel({ xsdSchema, featureName, featureDescription }) {
  const [phase, setPhase]       = useState('idle');   // idle|running|done|error
  const [crId, setCrId]         = useState(null);
  const [files, setFiles]       = useState([]);
  const [errMsg, setErrMsg]     = useState('');
  const [msgs, setMsgs]         = useState([]);
  const bottomRef               = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs]);

  const addMsg = (html, delay = 0) =>
    setMsgs(prev => [...prev, { html, delay, id: Date.now() + Math.random() }]);

  const handleSend = async () => {
    setPhase('running');
    setMsgs([]);

    // Step 1 — Welcome message
    const tempCrId = `CR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
    addMsg(
      `<span style="color:#E8762C;font-weight:700">👋 WELCOME</span><br/>
       Hey <strong>kalai</strong>! I'm <strong>ARIA</strong>, your NPCI AI agent.<br/><br/>
       Your session has been assigned Change Request ID:<br/>
       <strong style="font-size:14px;font-family:monospace;color:#0F1935">${tempCrId}</strong><br/><br/>
       This ID will track your request end-to-end — through spec generation, Java patch creation, and actual deployment into <strong>javacoderepo</strong>.`,
      0
    );

    addMsg(`📄 <strong>XSD received.</strong> Parsing schema and identifying API name…`, 600);
    addMsg(`⚙️ <strong>Starting New API flow.</strong> Injecting XSD into the change pipeline as <code style="background:#f0f4ff;padding:2px 5px;border-radius:4px">ADD_NEW_API</code>…`, 1400);

    try {
      const res = await axios.post(`${NPCI_AGENT}/api/xsd/kickstart`, {
        xsdSchema,
        featureName,
        featureDescription: featureDescription || featureName,
        username: 'kalai',
      }, { timeout: 120000 });

      const data = res.data;
      const realCrId = data.changeRequestId || tempCrId;
      setCrId(realCrId);

      addMsg(
        `✅ <strong>Change Request created:</strong> <code style="background:#f0f4ff;padding:2px 5px;border-radius:4px;font-weight:700">${realCrId}</code><br/>
         API Name: <strong>${data.apiName}</strong> · Status: <span style="color:#16a34a;font-weight:700">APPROVED</span>`,
        2200
      );

      if (data.error) {
        addMsg(`⚠️ Patch generation warning: <em>${data.error}</em>`, 3000);
        setPhase('done');
        return;
      }

      const fileList = data.files || [];
      setFiles(fileList);

      addMsg(
        `🔧 <strong>${fileList.length} file${fileList.length !== 1 ? 's' : ''} modified</strong> in <strong>javacoderepo</strong>.<br/>
         ${fileList.map(f => `• ${f.fileName} (${f.type === 'NEW_FILE' ? 'new file' : 'patched'})`).join('<br/>')}`,
        3000
      );

      addMsg(
        `🚀 <strong>Done!</strong> Review the code changes below. Once approved, the manifest will be broadcast to PSP & Bank agents for deployment.`,
        4000
      );

      setPhase('done');
    } catch (err) {
      const detail = err.response?.data?.detail || err.message;
      setErrMsg(detail);
      addMsg(`❌ <strong>Error:</strong> ${detail}`, 2200);
      setPhase('error');
    }
  };

  if (phase === 'idle') {
    // XSD not yet generated
    if (!xsdSchema) {
      return (
        <div
          className="rounded-xl border border-dashed p-5 flex items-center gap-4"
          style={{ borderColor: '#d1d5db', background: '#fafafa' }}
        >
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
               style={{ background: '#f3f4f6' }}>
            <Bot size={18} className="text-gray-400" />
          </div>
          <div>
            <p className="text-sm font-bold text-gray-500">Developer Assistant</p>
            <p className="text-xs text-gray-400 mt-0.5">Generate the XSD schema above first, then ARIA will appear here to create Java code changes.</p>
          </div>
        </div>
      );
    }

    return (
      <div
        className="rounded-2xl border p-5"
        style={{ background: 'linear-gradient(135deg,#0b1628,#162A4A)', borderColor: 'rgba(255,255,255,0.08)' }}
      >
        <div className="flex items-center gap-4">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg"
            style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}
          >
            <Bot size={22} className="text-white" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-black text-white">ARIA — Developer Assistant</p>
            <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.5)' }}>
              XSD ready · Click to create a Change Request and generate Java implementation code in javacoderepo
            </p>
          </div>
          <button
            onClick={handleSend}
            className="flex items-center gap-2 text-sm font-bold text-white px-5 py-2.5 rounded-xl shadow-md transition-opacity hover:opacity-90 flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}
          >
            <Zap size={15} /> Start New API Flow
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border overflow-hidden" style={{ borderColor: '#dde6ff' }}>
      {/* Chat header */}
      <div
        className="flex items-center gap-3 px-4 py-3"
        style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)' }}
      >
        <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
          <Bot size={14} className="text-white" />
        </div>
        <div>
          <span className="text-xs font-black text-white">ARIA</span>
          <span className="text-[10px] font-medium ml-2" style={{ color: 'rgba(255,255,255,0.5)' }}>
            NPCI AI Developer Agent
          </span>
        </div>
        {phase === 'running' && (
          <Loader2 size={14} className="animate-spin text-white/60 ml-auto" />
        )}
        {phase === 'done' && (
          <span className="ml-auto text-[10px] font-bold px-2 py-1 rounded-full"
                style={{ background: 'rgba(52,211,153,0.2)', color: '#34d399' }}>
            ✓ Complete
          </span>
        )}
        {crId && (
          <a
            href={`http://localhost:8000`}
            target="_blank" rel="noreferrer"
            className="text-[10px] font-bold underline ml-1"
            style={{ color: 'rgba(255,255,255,0.6)' }}
          >
            {crId} <ExternalLink size={9} className="inline" />
          </a>
        )}
      </div>

      {/* Messages */}
      <div className="px-4 py-4 flex flex-col gap-3 max-h-72 overflow-y-auto"
           style={{ background: '#fafbff' }}>
        {msgs.map(m => <AriaMsg key={m.id} html={m.html} delay={m.delay} />)}
        <div ref={bottomRef} />
      </div>

      {/* Code changes */}
      {files.length > 0 && (
        <div className="px-4 pb-4">
          <div className="flex items-center gap-2 mb-3">
            <FileCode2 size={14} style={{ color: '#E8762C' }} />
            <span className="text-xs font-black" style={{ color: '#0F1935' }}>
              Java Code Changes ({files.length} files)
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {files.map((f, i) => <DiffPane key={i} file={f} />)}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Tab definitions ──────────────────────────────── */
const TABS = [
  { id: 'cert',    label: 'Cert Cases',    icon: CheckSquare,    desc: 'NPCI certification test cases' },
  { id: 'msgs',    label: 'Msg Dumps',     icon: MessageSquare,  desc: 'UPI XML message examples'      },
  { id: 'xsd',     label: 'XSD Schema',    icon: Code2,          desc: 'XML Schema Definition'         },
];

/* ─── XML / text viewer ────────────────────────────── */
function CodeViewer({ content, lang = 'xml' }) {
  if (!content) return null;
  return (
    <pre className="bg-gray-950 text-green-300 text-xs rounded-xl p-4 overflow-auto max-h-[520px] leading-relaxed font-mono whitespace-pre-wrap">
      {content}
    </pre>
  );
}

/* ─── CR Prompt Modal ──────────────────────────────── */
function CRPromptModal({ featureName, onConfirm, onDismiss }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6 fade-in-up">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center flex-shrink-0">
            <Upload size={22} className="text-brand-600" />
          </div>
          <div>
            <h3 className="text-lg font-black text-gray-900">Create Change Request?</h3>
            <p className="text-xs text-gray-500">Send to NPCI Agent for code generation</p>
          </div>
        </div>

        <div className="bg-brand-50 border border-brand-100 rounded-xl px-4 py-3 mb-5">
          <p className="text-sm text-brand-800 font-medium">
            🎉 <strong>{featureName}</strong> is fully designed across all 8 steps!
          </p>
          <p className="text-xs text-brand-600 mt-1">
            Cert cases · Message dumps · XSD schema · Canvas · Deployment plan
          </p>
        </div>

        <p className="text-sm text-gray-600 mb-5">
          Would you like to automatically create a <strong>Change Request (CR)</strong> in
          the NPCI Agent? It will receive the complete feature spec and start generating
          implementation code across UPISim, PSPs and Bank services.
        </p>

        <div className="flex gap-3">
          <button
            onClick={onConfirm}
            className="flex-1 flex items-center justify-center gap-2
                       bg-brand-600 hover:bg-brand-700 text-white
                       font-semibold rounded-xl px-4 py-2.5 text-sm transition-all shadow-sm"
          >
            <Upload size={15} /> Yes, Create CR
          </button>
          <button
            onClick={onDismiss}
            className="flex-1 flex items-center justify-center gap-2
                       bg-gray-100 hover:bg-gray-200 text-gray-700
                       font-semibold rounded-xl px-4 py-2.5 text-sm transition-all"
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Component ───────────────────────────────── */
export default function ProductKit({ featureName }) {
  const FB = useAppContext();

  const [activeTab, setActiveTab]         = useState('cert');
  const [loadingTab, setLoadingTab]       = useState(null);   // which tab is loading
  const [certContent, setCertContent]     = useState(FB.certification || '');
  const [msgsContent, setMsgsContent]     = useState(FB.messageDumps  || '');
  const [xsdContent, setXsdContent]       = useState(FB.xsdSchema     || '');

  // CR prompt & export
  const [showCRPrompt, setShowCRPrompt]   = useState(false);
  const [exportStatus, setExportStatus]   = useState('idle'); // idle|loading|success|error
  const [changeRequestId, setCRId]        = useState(null);
  const [exportError, setExportError]     = useState(null);
  const crPromptShownRef                  = useRef(false);

  /* ── Auto-generate all 3 outputs on mount ──────────── */
  useEffect(() => {
    const canvas    = FB.canvas    || {};
    const apiSpecs  = FB.apiSpecs  || '';

    const generate = async () => {
      // Run all 3 in parallel
      setLoadingTab('all');
      try {
        // Run sequentially to avoid TPM rate-limit (each call uses ~3-4K tokens)
        const certRes = certContent
          ? { data: { certificationCases: certContent } }
          : await featureApi.generateCertification(featureName, FB.featureDescription, canvas, apiSpecs);
        const cert = certRes.data.certificationCases || certRes.data.certification || '';
        setCertContent(cert);
        FB.setCertification(cert);

        const msgsRes = msgsContent
          ? { data: { messageDumps: msgsContent } }
          : await featureApi.generateMessageDumps(featureName, FB.featureDescription, canvas, apiSpecs);
        const msgs = msgsRes.data.messageDumps || '';
        setMsgsContent(msgs);
        FB.setMessageDumps(msgs);

        const xsdRes = xsdContent
          ? { data: { xsdSchema: xsdContent } }
          : await featureApi.generateXSD(featureName, FB.featureDescription, canvas, apiSpecs);
        const xsd = xsdRes.data.xsdSchema || '';
        setXsdContent(xsd);
        FB.setXsdSchema(xsd);
      } catch (e) {
        console.error('Product Kit generation error:', e);
      } finally {
        setLoadingTab(null);
      }
    };

    if (!certContent || !msgsContent || !xsdContent) {
      generate();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Show CR prompt once all 3 outputs are ready ───── */
  useEffect(() => {
    if (certContent && msgsContent && xsdContent && !crPromptShownRef.current) {
      crPromptShownRef.current = true;
      const t = setTimeout(() => setShowCRPrompt(true), 1000);
      return () => clearTimeout(t);
    }
  }, [certContent, msgsContent, xsdContent]);

  /* ── Regenerate a single tab ────────────────────────── */
  const handleRegenerate = async (tabId) => {
    const canvas   = FB.canvas   || {};
    const apiSpecs = FB.apiSpecs || '';
    setLoadingTab(tabId);
    try {
      if (tabId === 'cert') {
        const res = await featureApi.generateCertification(featureName, FB.featureDescription, canvas, apiSpecs);
        const v = res.data.certificationCases || res.data.certification || '';
        setCertContent(v); FB.setCertification(v);
      } else if (tabId === 'msgs') {
        const res = await featureApi.generateMessageDumps(featureName, FB.featureDescription, canvas, apiSpecs);
        const v = res.data.messageDumps || '';
        setMsgsContent(v); FB.setMessageDumps(v);
      } else {
        const res = await featureApi.generateXSD(featureName, FB.featureDescription, canvas, apiSpecs);
        const v = res.data.xsdSchema || '';
        setXsdContent(v); FB.setXsdSchema(v);
      }
    } catch (e) {
      console.error('Regenerate error:', e);
    } finally {
      setLoadingTab(null);
    }
  };

  /* ── Export to NPCI Agent ───────────────────────────── */
  const handleCreateCR = async () => {
    setShowCRPrompt(false);
    setExportStatus('loading');
    setExportError(null);
    try {
      const payload = {
        featureName:        FB.featureName,
        featureDescription: FB.featureDescription,
        canvas:             FB.canvas      || {},
        researchReport:     FB.researchReport || '',
        comms:              FB.comms       || {},
        guidelines:         FB.guidelines  || '',
        deployment:         FB.deployment  || '',
        apiSpecs:           FB.apiSpecs    || '',
        messageDumps:       msgsContent,
        xsdSchema:          xsdContent,
        certification:      certContent,
        exportMode:         'auto',
      };
      const res = await featureApi.exportToAgent(payload);
      if (res.data.success) {
        const crId = res.data.changeRequestId;
        setCRId(crId);
        setExportStatus('success');
        FB.setExecutionCR({
          changeRequestId:    crId,
          featureName:        FB.featureName,
          featureDescription: FB.featureDescription,
          xsdSchema:          xsdContent       || '',
          apiSpecs:           FB.apiSpecs      || '',
          canvas:             FB.canvas        || {},
        });
        setTimeout(() => FB.setCurrentView('executor'), 800);
      }
    } catch (err) {
      setExportStatus('error');
      setExportError(err.response?.data?.detail || err.message || 'Unknown error');
    }
  };

  /* ── Content for active tab ─────────────────────────── */
  const tabContent = { cert: certContent, msgs: msgsContent, xsd: xsdContent };
  const isAllLoading = loadingTab === 'all';

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 fade-in-up">

      {/* CR Prompt Modal */}
      {showCRPrompt && (
        <CRPromptModal
          featureName={featureName}
          onConfirm={handleCreateCR}
          onDismiss={() => setShowCRPrompt(false)}
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <Package size={22} className="text-gray-700" />
            <h2 className="text-2xl font-black text-gray-900">Product Kit</h2>
            <span className="text-xs px-2.5 py-1 rounded-full bg-teal-100 text-teal-700 border border-teal-200 font-semibold">
              Step 8 of 8
            </span>
          </div>
          <p className="text-gray-500 text-sm">
            <strong>{featureName}</strong> — Certification cases, UPI message dumps & XSD schema.
          </p>
        </div>

        {/* Export / CR status */}
        {exportStatus === 'idle' && (
          <button
            onClick={() => setShowCRPrompt(true)}
            className="btn-primary text-sm py-2"
          >
            <Upload size={14} /> Create Change Request
          </button>
        )}
        {exportStatus === 'loading' && (
          <div className="flex items-center gap-2 text-sm text-gray-500 font-medium px-4 py-2">
            <Loader2 size={15} className="animate-spin text-brand-500" /> Creating CR…
          </div>
        )}
        {exportStatus === 'success' && (
          <div className="flex items-center gap-2 text-sm text-green-700 font-semibold px-4 py-2
                          bg-green-50 border border-green-200 rounded-xl">
            <CheckCircle size={15} className="text-green-600" />
            {changeRequestId}
            <a
              href={`http://localhost:8000/cr/${changeRequestId}`}
              target="_blank" rel="noreferrer"
              className="underline flex items-center gap-1 text-xs ml-1"
            >
              <ExternalLink size={11} /> Open
            </a>
          </div>
        )}
      </div>

      {/* CR Success / Error banners */}
      {exportStatus === 'success' && changeRequestId && (
        <div className="flex items-center gap-3 mb-5 px-4 py-3 rounded-xl bg-green-50 border border-green-200">
          <CheckCircle size={18} className="text-green-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-green-800">
              Change Request created: <span className="font-black">{changeRequestId}</span>
            </p>
            <p className="text-xs text-green-600 mt-0.5">
              NPCI Agent is now generating implementation code across UPISim, PSPs and Bank services.
            </p>
          </div>
        </div>
      )}
      {exportStatus === 'error' && exportError && (
        <div className="flex items-center gap-3 mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200">
          <AlertCircle size={18} className="text-red-500 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-red-800">Export failed</p>
            <p className="text-xs text-red-600 mt-0.5">{exportError}</p>
            <button
              onClick={() => setShowCRPrompt(true)}
              className="text-xs underline text-red-700 mt-1"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {/* Loading all tabs */}
      {isAllLoading && (
        <div className="glass-card flex flex-col items-center justify-center py-16 gap-4 mb-6">
          <Loader2 size={32} className="animate-spin text-brand-500" />
          <p className="text-sm font-semibold text-gray-600">Generating certification cases, message dumps & XSD…</p>
          <p className="text-xs text-gray-400">Running 3 AI calls in parallel — usually 15–25 seconds</p>
        </div>
      )}

      {/* Tabs */}
      {!isAllLoading && (
        <>
          <div className="flex gap-1 mb-4 bg-gray-100 rounded-xl p-1">
            {TABS.map(tab => {
              const Icon    = tab.icon;
              const hasData = !!tabContent[tab.id];
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                    activeTab === tab.id
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Icon size={14} />
                  {tab.label}
                  {hasData && (
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab panel */}
          <div className="glass-card">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
              <div>
                <p className="text-sm font-bold text-gray-900">
                  {TABS.find(t => t.id === activeTab)?.label}
                </p>
                <p className="text-xs text-gray-400">
                  {TABS.find(t => t.id === activeTab)?.desc}
                </p>
              </div>
              <button
                onClick={() => handleRegenerate(activeTab)}
                disabled={loadingTab === activeTab}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700
                           px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50
                           transition-all disabled:opacity-50"
              >
                {loadingTab === activeTab
                  ? <Loader2 size={12} className="animate-spin" />
                  : <RotateCcw size={12} />}
                Regenerate
              </button>
            </div>

            {loadingTab === activeTab ? (
              <div className="flex items-center justify-center py-16 gap-3">
                <Loader2 size={24} className="animate-spin text-brand-500" />
                <span className="text-sm text-gray-500 font-medium">Regenerating…</span>
              </div>
            ) : tabContent[activeTab] ? (
              <CodeViewer content={tabContent[activeTab]} />
            ) : (
              <div className="text-center py-12 text-gray-400 text-sm">
                No content yet — click Regenerate to generate this section.
              </div>
            )}
          </div>

          {/* ── ARIA Developer Assistant — full-width section below tabs, XSD tab only ── */}
          {activeTab === 'xsd' && (
            <div className="mt-6">
              <div className="flex items-center gap-2 mb-3">
                <div
                  className="h-px flex-1"
                  style={{ background: 'linear-gradient(90deg,#E8762C33,transparent)' }}
                />
                <span className="text-[11px] font-bold tracking-widest uppercase px-3"
                      style={{ color: '#E8762C' }}>
                  Developer Assistant
                </span>
                <div
                  className="h-px flex-1"
                  style={{ background: 'linear-gradient(270deg,#E8762C33,transparent)' }}
                />
              </div>
              <ARIAPanel
                xsdSchema={xsdContent}
                featureName={featureName}
                featureDescription={FB.featureDescription}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
