import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import JSZip from 'jszip';
import {
  Package, CheckSquare, Code2, Upload,
  CheckCircle, AlertCircle, ExternalLink, RotateCcw, Loader2,
  Bot, ChevronDown, ChevronUp, FileCode2, Zap, FileText, Video, Send,
  Download, ArrowRight
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { featureApi } from '../../services/api';

const NPCI_AGENT = 'http://localhost:8001';

/* ─── Tab definitions (landscape, horizontal) ──────────── */
const TABS = [
  { id: 'circular',   label: 'NPCI Circular',  icon: Send,        desc: 'NPCI product circular document' },
  { id: 'productDoc', label: 'Product Doc',     icon: FileText,    desc: 'Product specification document' },
  { id: 'testCases',  label: 'Test Cases',      icon: CheckSquare, desc: 'NPCI certification test cases'  },
  { id: 'video',      label: 'Product Video',   icon: Video,       desc: 'Upload product demo video'      },
  { id: 'xsd',        label: 'XSD Schema',      icon: Code2,       desc: 'XML Schema Definition'          },
];

/* ─── ARIA message ─────────────────────────────────── */
function AriaMsg({ html, delay = 0 }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <div className={`flex gap-3 transition-all duration-500 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
      <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
        style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)' }}>
        <Bot size={13} className="text-white" />
      </div>
      <div className="flex-1 text-sm leading-relaxed rounded-xl px-4 py-3"
        style={{ background: '#f0f4ff', color: '#0F1935', border: '1px solid #dde6ff' }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

/* ─── Code diff viewer ─────────────────────────────── */
function DiffPane({ file }) {
  const [open, setOpen] = useState(true);
  const isNew = file.type === 'NEW_FILE';
  const lines = (file.newCode || file.diff || '').split('\n');
  return (
    <div className="rounded-xl border overflow-hidden" style={{ borderColor: '#e2e8f0' }}>
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-left"
        style={{ background: '#f8fafc' }}>
        <div className="flex items-center gap-2">
          <FileCode2 size={13} style={{ color: '#E8762C' }} />
          <span className="text-xs font-bold" style={{ color: '#0F1935' }}>{file.fileName}</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
            style={isNew ? { background: '#dcfce7', color: '#16a34a' } : { background: '#fff7ed', color: '#E8762C' }}>
            {isNew ? '+ NEW FILE' : '~ PATCHED'}
          </span>
        </div>
        {open ? <ChevronUp size={13} className="text-gray-400" /> : <ChevronDown size={13} className="text-gray-400" />}
      </button>
      {open && (
        <div style={{ background: '#0d1117' }}>
          <pre className="text-xs font-mono overflow-auto max-h-72 p-4 leading-relaxed" style={{ color: '#e6edf3' }}>
            {lines.map((line, i) => {
              const color = line.startsWith('+') ? '#3fb950' : line.startsWith('-') ? '#f85149' : line.startsWith('@@') ? '#79c0ff' : '#e6edf3';
              return <span key={i} style={{ color, display: 'block' }}>{line || ' '}</span>;
            })}
          </pre>
        </div>
      )}
    </div>
  );
}

/* ─── ARIA Panel ───────────────────────────────────── */
function ARIAPanel({ xsdSchema, featureName, featureDescription }) {
  const [phase, setPhase]   = useState('idle');
  const [crId, setCrId]     = useState(null);
  const [files, setFiles]   = useState([]);
  const [msgs, setMsgs]     = useState([]);
  const bottomRef           = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);

  const addMsg = (html, delay = 0) =>
    setMsgs(prev => [...prev, { html, delay, id: Date.now() + Math.random() }]);

  const handleSend = async () => {
    setPhase('running'); setMsgs([]);
    const tempCrId = `CR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
    addMsg(`<span style="color:#E8762C;font-weight:700">👋 WELCOME</span><br/>
      I'm <strong>ARIA</strong>. Your session: <strong style="font-family:monospace">${tempCrId}</strong>`, 0);
    addMsg(`📄 <strong>XSD received.</strong> Parsing schema…`, 600);
    addMsg(`⚙️ <strong>Starting New API flow.</strong> Injecting XSD…`, 1400);

    try {
      const res = await axios.post(`${NPCI_AGENT}/api/xsd/kickstart`, {
        xsdSchema, featureName,
        featureDescription: featureDescription || featureName,
        username: 'kalai',
      }, { timeout: 120000 });

      const data = res.data;
      const realCrId = data.changeRequestId || tempCrId;
      setCrId(realCrId);
      addMsg(`✅ <strong>CR created:</strong> <code>${realCrId}</code> · API: <strong>${data.apiName}</strong>`, 2200);

      const fileList = data.files || [];
      setFiles(fileList);
      if (fileList.length > 0) {
        addMsg(`🔧 <strong>${fileList.length} file${fileList.length !== 1 ? 's' : ''} modified</strong> in javacoderepo.<br/>
          ${fileList.map(f => `• ${f.fileName}`).join('<br/>')}`, 3000);
      }
      addMsg(`🚀 <strong>Done!</strong> Review the code changes below.`, 4000);
      setPhase('done');
    } catch (err) {
      const detail = err.response?.data?.detail || err.message;
      addMsg(`❌ <strong>Error:</strong> ${detail}`, 2200);
      setPhase('error');
    }
  };

  if (phase === 'idle') {
    if (!xsdSchema) return (
      <div className="rounded-xl border border-dashed p-5 flex items-center gap-4"
        style={{ borderColor: '#d1d5db', background: '#fafafa' }}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: '#f3f4f6' }}><Bot size={18} className="text-gray-400" /></div>
        <div>
          <p className="text-sm font-bold text-gray-500">Developer Assistant</p>
          <p className="text-xs text-gray-400 mt-0.5">XSD schema not yet available.</p>
        </div>
      </div>
    );
    return (
      <div className="rounded-2xl border p-5"
        style={{ background: 'linear-gradient(135deg,#0b1628,#162A4A)', borderColor: 'rgba(255,255,255,0.08)' }}>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg"
            style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}>
            <Bot size={22} className="text-white" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-black text-white">ARIA — Developer Assistant</p>
            <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.5)' }}>
              XSD ready · Click to create a Change Request and generate Java code
            </p>
          </div>
          <button onClick={handleSend}
            className="flex items-center gap-2 text-sm font-bold text-white px-5 py-2.5 rounded-xl shadow-md transition-opacity hover:opacity-90 flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}>
            <Zap size={15} /> Start New API Flow
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border overflow-hidden" style={{ borderColor: '#dde6ff' }}>
      <div className="flex items-center gap-3 px-4 py-3"
        style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)' }}>
        <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
          <Bot size={14} className="text-white" />
        </div>
        <div>
          <span className="text-xs font-black text-white">ARIA</span>
          <span className="text-[10px] font-medium ml-2" style={{ color: 'rgba(255,255,255,0.5)' }}>NPCI AI Developer Agent</span>
        </div>
        {phase === 'running' && <Loader2 size={14} className="animate-spin text-white/60 ml-auto" />}
        {phase === 'done' && (
          <span className="ml-auto text-[10px] font-bold px-2 py-1 rounded-full"
            style={{ background: 'rgba(52,211,153,0.2)', color: '#34d399' }}>✓ Complete</span>
        )}
        {crId && (
          <a href={`http://localhost:8000`} target="_blank" rel="noreferrer"
            className="text-[10px] font-bold underline ml-1" style={{ color: 'rgba(255,255,255,0.6)' }}>
            {crId} <ExternalLink size={9} className="inline" />
          </a>
        )}
      </div>
      <div className="px-4 py-4 flex flex-col gap-3 max-h-72 overflow-y-auto" style={{ background: '#fafbff' }}>
        {msgs.map(m => <AriaMsg key={m.id} html={m.html} delay={m.delay} />)}
        <div ref={bottomRef} />
      </div>
      {files.length > 0 && (
        <div className="px-4 pb-4">
          <div className="flex items-center gap-2 mb-3">
            <FileCode2 size={14} style={{ color: '#E8762C' }} />
            <span className="text-xs font-black" style={{ color: '#0F1935' }}>Java Code Changes ({files.length} files)</span>
          </div>
          <div className="flex flex-col gap-2">
            {files.map((f, i) => <DiffPane key={i} file={f} />)}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Document viewer (markdown/text/xml) ───────────── */
function DocViewer({ content, lang = 'text' }) {
  if (!content) return null;
  if (lang === 'xml' || lang === 'xsd') {
    return (
      <pre className="bg-gray-950 text-green-300 text-xs rounded-xl p-4 overflow-auto max-h-[520px] leading-relaxed font-mono whitespace-pre-wrap">
        {content}
      </pre>
    );
  }
  // Simple markdown-ish renderer for text documents
  return (
    <div className="prose max-w-none space-y-1 max-h-[520px] overflow-y-auto">
      {content.split('\n').map((line, i) => {
        if (line.startsWith('# '))  return <h1 key={i} className="text-xl font-black text-gray-900 mb-3 mt-4">{line.replace('# ', '')}</h1>;
        if (line.startsWith('## ')) return <h2 key={i} className="text-base font-bold text-gray-900 mb-2 mt-5 pb-1 border-b border-gray-200">{line.replace('## ', '')}</h2>;
        if (line.startsWith('### '))return <h3 key={i} className="text-sm font-bold text-gray-800 mb-1 mt-4">{line.replace('### ', '')}</h3>;
        if (line.startsWith('- ') || line.startsWith('• '))
          return <div key={i} className="flex gap-2 ml-3">
            <span className="text-brand-400 text-xs mt-0.5">•</span>
            <span className="text-sm text-gray-700">{line.replace(/^[-•]\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')}</span>
          </div>;
        if (!line.trim()) return <div key={i} className="h-2" />;
        return <p key={i} className="text-sm text-gray-700 leading-relaxed">{line.replace(/\*\*(.*?)\*\*/g, '$1')}</p>;
      })}
    </div>
  );
}

/* ─── Video Upload Tab ──────────────────────────────── */
function VideoUploadTab({ featureName }) {
  const [videoFile, setVideoFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded]   = useState(false);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) { setVideoFile(file); setUploaded(false); }
  };

  const handleUpload = async () => {
    if (!videoFile) return;
    setUploading(true);
    // Simulate upload (replace with actual endpoint if available)
    await new Promise(r => setTimeout(r, 1500));
    setUploading(false);
    setUploaded(true);
  };

  return (
    <div className="flex flex-col items-center justify-center py-10 gap-4">
      <div className="w-20 h-20 rounded-2xl flex items-center justify-center"
        style={{ background: 'linear-gradient(135deg,rgba(232,118,44,0.1),rgba(245,158,11,0.1))' }}>
        <Video size={32} className="text-brand-400" />
      </div>
      <div className="text-center">
        <h3 className="text-lg font-bold text-gray-900 mb-1">Product Demo Video</h3>
        <p className="text-sm text-gray-500 max-w-sm">
          Upload a product demo or explanation video for <strong>{featureName}</strong>.
          Supported: MP4, MOV, AVI (max 500MB).
        </p>
      </div>

      {!videoFile ? (
        <label className="cursor-pointer flex flex-col items-center gap-3 border-2 border-dashed border-gray-300 hover:border-brand-400 rounded-2xl p-8 transition-all w-full max-w-md">
          <Upload size={24} className="text-gray-400" />
          <span className="text-sm text-gray-600 font-medium">Click to select video file</span>
          <span className="text-xs text-gray-400">or drag and drop here</span>
          <input type="file" accept="video/*" className="hidden" onChange={handleFileChange} />
        </label>
      ) : (
        <div className="w-full max-w-md rounded-xl border border-gray-200 p-4 bg-white">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-brand-50 border border-brand-100 flex items-center justify-center flex-shrink-0">
              <Video size={18} className="text-brand-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-800 truncate">{videoFile.name}</p>
              <p className="text-xs text-gray-500">{(videoFile.size / 1024 / 1024).toFixed(1)} MB</p>
            </div>
            {!uploaded && (
              <button onClick={() => setVideoFile(null)}
                className="text-gray-400 hover:text-gray-600 text-xs px-2 py-1 rounded border border-gray-200 hover:bg-gray-50">
                Remove
              </button>
            )}
          </div>

          {uploaded ? (
            <div className="flex items-center gap-2 text-sm font-semibold text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
              <CheckCircle size={16} className="text-green-600" />
              Video uploaded successfully to Product Kit!
            </div>
          ) : (
            <button onClick={handleUpload} disabled={uploading}
              className="w-full flex items-center justify-center gap-2 text-sm font-bold text-white py-3 rounded-xl transition-all hover:-translate-y-0.5 disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)', boxShadow: '0 4px 14px rgba(232,118,44,0.3)' }}>
              {uploading
                ? <><Loader2 size={15} className="animate-spin" /> Uploading…</>
                : <><Upload size={15} /> Upload Video</>}
            </button>
          )}
        </div>
      )}

      {uploaded && videoFile && (
        <div className="text-center">
          <p className="text-xs text-gray-500">Video will be included in the Product Kit ZIP download.</p>
        </div>
      )}
    </div>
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
            🎉 <strong>{featureName}</strong> is fully designed!
          </p>
          <p className="text-xs text-brand-600 mt-1">
            Circular · Product doc · Test cases · XSD schema
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={onConfirm}
            className="flex-1 flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-xl px-4 py-2.5 text-sm transition-all shadow-sm">
            <Upload size={15} /> Yes, Create CR
          </button>
          <button onClick={onDismiss}
            className="flex-1 flex items-center justify-center gap-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl px-4 py-2.5 text-sm transition-all">
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Component ───────────────────────────────── */
export default function ProductKit({ featureName, onProceedToDev }) {
  const FB = useAppContext();

  const [activeTab, setActiveTab]         = useState('circular');
  const [loadingTab, setLoadingTab]       = useState(null);

  // Tab content state — pull from context if available
  const [circularContent, setCircularContent]   = useState(FB.comms?.circular    || '');
  const [productDocContent, setProductDocContent] = useState(FB.comms?.productDoc || '');
  const [testCasesContent, setTestCasesContent] = useState(FB.certification      || '');
  const [xsdContent, setXsdContent]             = useState(FB.xsdSchema          || '');

  const [showCRPrompt, setShowCRPrompt]   = useState(false);
  const [exportStatus, setExportStatus]   = useState('idle');
  const [changeRequestId, setCRId]        = useState(null);
  const [exportError, setExportError]     = useState(null);
  const crPromptShownRef                  = useRef(false);

  /* ── Sync from context when comms arrives ───────── */
  useEffect(() => {
    if (FB.comms?.circular && !circularContent)   setCircularContent(FB.comms.circular);
    if (FB.comms?.productDoc && !productDocContent) setProductDocContent(FB.comms.productDoc);
  }, [FB.comms]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (FB.certification && !testCasesContent) setTestCasesContent(FB.certification);
  }, [FB.certification]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (FB.xsdSchema && !xsdContent) setXsdContent(FB.xsdSchema);
  }, [FB.xsdSchema]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Auto-generate missing content on mount ─────── */
  useEffect(() => {
    const canvas   = FB.canvas    || {};
    const apiSpecs = FB.apiSpecs  || '';

    const generateMissing = async () => {
      setLoadingTab('all');
      try {
        // Test Cases (certification)
        if (!testCasesContent) {
          const res = await featureApi.generateCertification(featureName, FB.featureDescription, canvas, apiSpecs);
          const v = res.data.certificationCases || res.data.certification || '';
          setTestCasesContent(v); FB.setCertification(v);
        }
        // XSD
        if (!xsdContent) {
          const res = await featureApi.generateXSD(featureName, FB.featureDescription, canvas, apiSpecs);
          const v = res.data.xsdSchema || '';
          setXsdContent(v); FB.setXsdSchema(v);
        }
        // Circular + ProductDoc — generate comms if not available
        if (!circularContent || !productDocContent) {
          const res = await featureApi.generateComms(featureName, FB.featureDescription, canvas);
          const c = res.data.comms || {};
          if (c.circular)    { setCircularContent(c.circular); }
          if (c.productDoc)  { setProductDocContent(c.productDoc); }
          FB.setComms(c);
        }
      } catch (e) {
        console.error('Product Kit generation error:', e);
      } finally {
        setLoadingTab(null);
      }
    };

    if (!testCasesContent || !xsdContent || !circularContent || !productDocContent) {
      generateMissing();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Show CR prompt once content is ready ──────── */
  useEffect(() => {
    if ((testCasesContent || xsdContent) && !crPromptShownRef.current) {
      crPromptShownRef.current = true;
      const t = setTimeout(() => setShowCRPrompt(true), 1200);
      return () => clearTimeout(t);
    }
  }, [testCasesContent, xsdContent]);

  /* ── Regenerate a single tab ─────────────────────── */
  const handleRegenerate = async (tabId) => {
    const canvas   = FB.canvas   || {};
    const apiSpecs = FB.apiSpecs || '';
    setLoadingTab(tabId);
    try {
      if (tabId === 'testCases') {
        const res = await featureApi.generateCertification(featureName, FB.featureDescription, canvas, apiSpecs);
        const v = res.data.certificationCases || res.data.certification || '';
        setTestCasesContent(v); FB.setCertification(v);
      } else if (tabId === 'xsd') {
        const res = await featureApi.generateXSD(featureName, FB.featureDescription, canvas, apiSpecs);
        const v = res.data.xsdSchema || '';
        setXsdContent(v); FB.setXsdSchema(v);
      } else if (tabId === 'circular' || tabId === 'productDoc') {
        const res = await featureApi.generateComms(featureName, FB.featureDescription, canvas);
        const c = res.data.comms || {};
        if (c.circular)   setCircularContent(c.circular);
        if (c.productDoc) setProductDocContent(c.productDoc);
        FB.setComms(c);
      }
    } catch (e) {
      console.error('Regenerate error:', e);
    } finally {
      setLoadingTab(null);
    }
  };

  /* ── Download Product Kit as ZIP ────────────────── */
  const handleDownloadZip = async () => {
    const zip = new JSZip();
    const folder = zip.folder(`${featureName.replace(/\s+/g, '-')}-product-kit`);

    if (circularContent)    folder.file('npci-circular.md', circularContent);
    if (productDocContent)  folder.file('product-document.md', productDocContent);
    if (testCasesContent)   folder.file('test-cases.txt', testCasesContent);
    if (xsdContent)         folder.file('api-schema.xsd', xsdContent);
    if (FB.deployment)      folder.file('tech-deployment-plan.txt', FB.deployment);
    if (FB.guidelines)      folder.file('rbi-compliance-report.txt', FB.guidelines);
    if (FB.researchReport)  folder.file('deep-research-report.txt', FB.researchReport);

    const blob = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${featureName.replace(/\s+/g, '-')}-product-kit.zip`;
    a.click();
  };

  /* ── Export to NPCI Agent ───────────────────────── */
  const handleCreateCR = async () => {
    setShowCRPrompt(false);
    setExportStatus('loading');
    setExportError(null);
    try {
      const payload = {
        featureName:        FB.featureName        || featureName || '',
        featureDescription: FB.featureDescription || '',
        canvas:             FB.canvas             || {},
        researchReport:     FB.researchReport     || '',
        comms:              FB.comms              || {},
        guidelines:         FB.guidelines         || '',
        deployment:         FB.deployment         || '',
        apiSpecs:           FB.apiSpecs           || '',
        messageDumps:       FB.messageDumps       || '',
        xsdSchema:          xsdContent            || '',
        exportMode:         'automatic',
      };
      const res = await featureApi.exportToAgent(payload);
      if (res.data.success) {
        const crId = res.data.changeRequestId;
        setCRId(crId);
        setExportStatus('success');
        // Build execution engine payload and navigate to Step 9
        const crPayload = {
          changeRequestId:    crId,
          featureName:        payload.featureName,
          featureDescription: payload.featureDescription,
          xsdSchema:          payload.xsdSchema,
          canvas:             payload.canvas,
          apiSpecs:           payload.apiSpecs,
          messageDumps:       payload.messageDumps,
        };
        if (onProceedToDev) {
          setTimeout(() => onProceedToDev(crPayload), 800);
        }
      }
    } catch (err) {
      setExportStatus('error');
      setExportError(err.response?.data?.detail || err.message || 'Unknown error');
    }
  };

  const isAllLoading = loadingTab === 'all';

  const tabContent = {
    circular:   circularContent,
    productDoc: productDocContent,
    testCases:  testCasesContent,
    xsd:        xsdContent,
    video:      null,
  };

  return (
    <div className="h-full flex flex-col">
      {/* CR Prompt Modal */}
      {showCRPrompt && (
        <CRPromptModal featureName={featureName} onConfirm={handleCreateCR} onDismiss={() => setShowCRPrompt(false)} />
      )}

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-6 py-4 flex-shrink-0 border-b border-gray-200"
        style={{ background: 'rgba(255,255,255,0.95)' }}>
        <div className="flex items-center gap-3">
          <Package size={22} className="text-gray-700" />
          <div>
            <h2 className="text-xl font-black text-gray-900 leading-none">Product Kit</h2>
            <p className="text-xs text-gray-500 mt-0.5"><strong>{featureName}</strong></p>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-teal-100 text-teal-700 border border-teal-200 font-semibold ml-2">
            Step 6 of 6
          </span>
        </div>

        {/* CR status in header */}
        {exportStatus === 'idle' && (
          <button onClick={() => setShowCRPrompt(true)} className="btn-secondary text-xs py-2">
            <Upload size={13} /> Create Change Request
          </button>
        )}
        {exportStatus === 'loading' && (
          <div className="flex items-center gap-2 text-sm text-gray-500 font-medium px-4 py-2">
            <Loader2 size={14} className="animate-spin text-brand-500" /> Creating CR…
          </div>
        )}
        {exportStatus === 'success' && (
          <div className="flex items-center gap-2 text-sm text-green-700 font-semibold px-4 py-2 bg-green-50 border border-green-200 rounded-xl">
            <CheckCircle size={14} className="text-green-600" />
            {changeRequestId}
            <a href={`http://localhost:8000/cr/${changeRequestId}`} target="_blank" rel="noreferrer"
              className="underline flex items-center gap-1 text-xs ml-1">
              <ExternalLink size={10} /> Open
            </a>
          </div>
        )}
      </div>

      {/* CR Success/Error Banners */}
      {exportStatus === 'success' && changeRequestId && (
        <div className="mx-6 mt-4 flex items-center gap-3 px-4 py-3 rounded-xl bg-green-50 border border-green-200 flex-shrink-0">
          <CheckCircle size={16} className="text-green-600 flex-shrink-0" />
          <p className="text-sm font-semibold text-green-800">
            Change Request <strong>{changeRequestId}</strong> created — NPCI Agent is generating implementation code.
          </p>
        </div>
      )}
      {exportStatus === 'error' && exportError && (
        <div className="mx-6 mt-4 flex items-center gap-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 flex-shrink-0">
          <AlertCircle size={16} className="text-red-500 flex-shrink-0" />
          <p className="text-sm text-red-700">{exportError}</p>
          <button onClick={() => setShowCRPrompt(true)} className="text-xs underline text-red-700 ml-auto">Retry</button>
        </div>
      )}

      {/* ── Loading all tabs ── */}
      {isAllLoading && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <Loader2 size={36} className="animate-spin text-brand-500" />
          <p className="text-sm font-semibold text-gray-600">Generating all product kit documents…</p>
          <p className="text-xs text-gray-400">Running AI generation — usually 20–40 seconds</p>
        </div>
      )}

      {/* ── Main landscape layout: tabs left + content right ── */}
      {!isAllLoading && (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left tab rail */}
          <div className="w-48 flex-shrink-0 border-r border-gray-200 py-4 flex flex-col gap-1 px-2"
            style={{ background: '#f8fafc' }}>
            {TABS.map(tab => {
              const Icon    = tab.icon;
              const hasData = tab.id !== 'video' ? !!tabContent[tab.id] : false;
              const isActive = activeTab === tab.id;
              return (
                <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                  className="flex items-center gap-2.5 px-3 py-3 rounded-xl text-left transition-all w-full"
                  style={{
                    background: isActive ? 'white' : 'transparent',
                    boxShadow: isActive ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                    border: isActive ? '1px solid rgba(0,0,0,0.06)' : '1px solid transparent',
                  }}>
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0
                    ${isActive ? 'bg-brand-50' : 'bg-gray-100'}`}>
                    <Icon size={14} className={isActive ? 'text-brand-500' : 'text-gray-400'} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-xs font-bold truncate ${isActive ? 'text-brand-600' : 'text-gray-600'}`}>
                      {tab.label}
                    </div>
                    {hasData && <div className="w-1.5 h-1.5 rounded-full bg-green-500 mt-0.5" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right content area */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Tab header */}
            <div className="flex items-center justify-between px-6 py-3 border-b border-gray-100 flex-shrink-0"
              style={{ background: 'white' }}>
              <div>
                <p className="text-sm font-bold text-gray-900">
                  {TABS.find(t => t.id === activeTab)?.label}
                </p>
                <p className="text-xs text-gray-400">
                  {TABS.find(t => t.id === activeTab)?.desc}
                </p>
              </div>
              {activeTab !== 'video' && (
                <button onClick={() => handleRegenerate(activeTab)} disabled={loadingTab === activeTab}
                  className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700
                             px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-all disabled:opacity-50">
                  {loadingTab === activeTab
                    ? <Loader2 size={12} className="animate-spin" />
                    : <RotateCcw size={12} />}
                  Regenerate
                </button>
              )}
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto p-6">
              {loadingTab === activeTab ? (
                <div className="flex items-center justify-center py-20 gap-3">
                  <Loader2 size={24} className="animate-spin text-brand-500" />
                  <span className="text-sm text-gray-500 font-medium">Regenerating…</span>
                </div>
              ) : activeTab === 'video' ? (
                <VideoUploadTab featureName={featureName} />
              ) : activeTab === 'xsd' ? (
                <>
                  {xsdContent
                    ? <DocViewer content={xsdContent} lang="xsd" />
                    : <div className="text-center py-12 text-gray-400 text-sm">No XSD yet — click Regenerate.</div>}
                  {/* ARIA panel below XSD */}
                  <div className="mt-6">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="h-px flex-1" style={{ background: 'linear-gradient(90deg,#E8762C33,transparent)' }} />
                      <span className="text-[11px] font-bold tracking-widest uppercase px-3" style={{ color: '#E8762C' }}>Developer Assistant</span>
                      <div className="h-px flex-1" style={{ background: 'linear-gradient(270deg,#E8762C33,transparent)' }} />
                    </div>
                    <ARIAPanel xsdSchema={xsdContent} featureName={featureName} featureDescription={FB.featureDescription} />
                  </div>
                </>
              ) : tabContent[activeTab] ? (
                <DocViewer content={tabContent[activeTab]} lang="text" />
              ) : (
                <div className="text-center py-12 text-gray-400 text-sm">
                  No content yet — click Regenerate to generate this document.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Bottom action buttons ── */}
      {!isAllLoading && (
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 flex-shrink-0"
          style={{ background: 'rgba(255,255,255,0.97)' }}>
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <Package size={13} className="text-gray-400" />
            <span>Product Kit for <strong className="text-gray-700">{featureName}</strong></span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleDownloadZip}
              className="flex items-center gap-2 text-sm font-semibold px-5 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 transition-all text-gray-700"
            >
              <Download size={15} /> Download Product Kit (ZIP)
            </button>
            <button
              onClick={handleCreateCR}
              disabled={exportStatus === 'loading'}
              className="flex items-center gap-2 text-sm font-bold text-white px-6 py-2.5 rounded-xl transition-all hover:-translate-y-0.5 disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)', boxShadow: '0 4px 14px rgba(15,25,53,0.3)' }}
            >
              <ArrowRight size={15} /> Proceed for Development
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
