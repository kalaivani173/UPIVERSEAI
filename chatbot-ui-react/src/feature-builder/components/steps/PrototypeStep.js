import React, { useState, useMemo, useRef } from 'react';
import {
  ExternalLink, ArrowRight, CheckCircle, Smartphone, Monitor,
  Globe, RefreshCw, AlertCircle, Copy, Check, Link2, Zap
} from 'lucide-react';

/* ─────────────────────────────────────────────────────────────
   Build a rich Lovable prompt from all available feature context
   Max safe URL length ≈ 8 000 chars; we cap prompt at 4 000 chars
───────────────────────────────────────────────────────────── */
function buildLovablePrompt(featureName, featureDescription, canvas, researchReport) {
  const parts = [];

  // Core identity
  parts.push(
    `Create a modern, production-quality mobile UPI payment app UI for the feature: "${featureName}".`
  );

  // Feature description (first 300 chars)
  if (featureDescription) {
    parts.push(`Feature description: ${featureDescription.slice(0, 300)}`);
  }

  // Canvas context — pull the most relevant fields
  if (canvas && typeof canvas === 'object') {
    const canvasBits = [
      canvas.feature_summary   && `Summary: ${canvas.feature_summary}`,
      canvas.target_users      && `Users: ${canvas.target_users}`,
      canvas.core_value        && `Value: ${canvas.core_value}`,
      canvas.key_screens       && `Screens: ${canvas.key_screens}`,
      canvas.technical_apis    && `APIs: ${canvas.technical_apis}`,
    ].filter(Boolean).slice(0, 3);
    if (canvasBits.length) parts.push(canvasBits.join('. '));
  }

  // Research insights (first 200 chars)
  if (researchReport) {
    parts.push(`Context: ${researchReport.slice(0, 200)}`);
  }

  // Design system instructions
  parts.push(
    'Design requirements: ' +
    'Clean mobile-first React app. ' +
    'Color scheme: deep navy (#0F1935) primary, orange accent (#E8762C). ' +
    'Screens: splash/home, feature entry form, confirmation screen, success screen. ' +
    'Use card-based layout, bottom navigation, smooth transitions. ' +
    'Show realistic UPI IDs, transaction amounts, merchant names. ' +
    'Include loading states, error states, and success animations. ' +
    'NPCI/UPI branding elements where appropriate.'
  );

  const fullPrompt = parts.filter(Boolean).join(' ');
  // Cap at 4000 chars to stay well within URL limits
  return fullPrompt.length > 4000 ? fullPrompt.slice(0, 3997) + '...' : fullPrompt;
}

/* ─── URL bar with copy button ───────────────────────────── */
function LovableUrlBar({ url }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_) {
      // fallback: select text
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="flex items-center gap-2 px-3 py-2 rounded-xl"
      style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}
    >
      <Link2 size={13} className="text-brand-400 flex-shrink-0" />
      <span className="text-xs font-semibold text-gray-500 flex-shrink-0">Lovable URL:</span>
      <span
        className="flex-1 text-xs font-mono text-brand-600 truncate"
        title={url}
      >
        {url}
      </span>
      <button
        onClick={handleCopy}
        title="Copy Lovable URL"
        className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg transition-all flex-shrink-0"
        style={copied
          ? { background: '#dcfce7', color: '#16a34a' }
          : { background: '#fff7ed', color: '#E8762C' }
        }
      >
        {copied ? <Check size={11} /> : <Copy size={11} />}
        {copied ? 'Copied!' : 'Copy'}
      </button>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        title="Open in Lovable"
        className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg transition-all flex-shrink-0"
        style={{ background: '#eff6ff', color: '#2563eb' }}
      >
        <ExternalLink size={11} /> Open
      </a>
    </div>
  );
}

/* ─── Prompt preview ─────────────────────────────────────── */
function PromptPreview({ prompt, url }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="rounded-xl border border-gray-200 overflow-hidden" style={{ background: '#fafafa' }}>
      {/* URL bar row */}
      <div className="px-4 py-2.5">
        <LovableUrlBar url={url} />
      </div>
      {/* Prompt row */}
      <div
        className="px-4 pb-3 flex items-start gap-2 cursor-pointer"
        onClick={() => setExpanded(e => !e)}
      >
        <Zap size={13} className="text-brand-400 mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <span className="text-xs font-semibold text-gray-500 mr-2">Prompt:</span>
          <span className={`text-xs text-gray-600 ${expanded ? '' : 'line-clamp-2'}`}>
            {prompt}
          </span>
        </div>
        <span className="text-[10px] text-gray-400 flex-shrink-0 mt-0.5">
          {expanded ? '▲ less' : '▼ more'}
        </span>
      </div>
    </div>
  );
}

/* ─── Main PrototypeStep ─────────────────────────────────── */
export default function PrototypeStep({
  featureName, featureDescription, canvas, researchReport, loading, onApprove
}) {
  const [approved, setApproved]       = useState(false);
  const [viewMode, setViewMode]       = useState('mobile');
  const [iframeBlocked, setIframeBlocked] = useState(false);
  const [promptKey, setPromptKey]     = useState(0);

  const handleApprove = () => { setApproved(true); onApprove(); };

  const lovablePrompt = useMemo(
    () => buildLovablePrompt(featureName, featureDescription, canvas, researchReport),
    [featureName, featureDescription, canvas, researchReport]
  );

  // Per Lovable docs: https://lovable.dev/?autosubmit=true#prompt=<encoded>
  const lovableUrl = useMemo(
    () => `https://lovable.dev/?autosubmit=true#prompt=${encodeURIComponent(lovablePrompt)}`,
    [lovablePrompt]
  );

  const handleReload = () => { setIframeBlocked(false); setPromptKey(k => k + 1); };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center fade-in-up">
        <div className="w-16 h-16 rounded-full bg-brand-50 flex items-center justify-center mx-auto mb-6">
          <Globe size={28} className="text-brand-500" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-3">Loading Prototype…</h2>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden fade-in-up">
      {/* ── Header ── */}
      <div
        className="flex items-center justify-between px-6 py-3 flex-shrink-0"
        style={{ borderBottom: '1px solid #e2e8f0', background: 'rgba(255,255,255,0.95)' }}
      >
        <div>
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Globe size={18} className="text-brand-500" />
            Prototype — <span className="text-brand-500">{featureName}</span>
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Built with <span className="font-semibold">Lovable.dev</span> · autosubmit=true
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Mobile / Desktop toggle */}
          <div className="flex items-center bg-gray-100 rounded-lg p-1">
            {[
              { id: 'mobile',  Icon: Smartphone, label: 'Mobile'  },
              { id: 'desktop', Icon: Monitor,    label: 'Desktop' },
            ].map(({ id, Icon, label }) => (
              <button
                key={id}
                onClick={() => setViewMode(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all
                  ${viewMode === id ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>
          <button
            onClick={handleReload}
            className="flex items-center gap-1.5 text-xs font-medium text-gray-600 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-all"
          >
            <RefreshCw size={12} /> Reload
          </button>
          <a
            href={lovableUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all hover:-translate-y-0.5"
            style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)', color: '#fff', boxShadow: '0 2px 8px rgba(232,118,44,0.3)' }}
          >
            <Zap size={12} /> Build in Lovable
          </a>
          <button
            onClick={handleApprove}
            disabled={approved}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all
              ${approved ? 'bg-green-500 text-white' : 'bg-brand-500 hover:bg-brand-600 text-white'}`}
          >
            <CheckCircle size={13} />
            {approved ? 'Approved!' : 'Approve'}
          </button>
        </div>
      </div>

      {/* ── URL + Prompt row ── */}
      <div className="px-6 py-3 flex-shrink-0" style={{ borderBottom: '1px solid #e2e8f0' }}>
        <PromptPreview prompt={lovablePrompt} url={lovableUrl} />
      </div>

      {/* ── Prototype viewer ── */}
      <div className="flex-1 min-h-0 overflow-auto px-6 py-4" style={{ background: '#f1f5f9' }}>
        <div className="rounded-2xl overflow-hidden shadow-2xl" style={{ background: '#1e293b' }}>
          {/* Browser chrome */}
          <div className="flex items-center gap-3 px-4 py-2.5" style={{ background: '#0f172a' }}>
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full" style={{ background: '#ef4444' }} />
              <div className="w-3 h-3 rounded-full" style={{ background: '#f59e0b' }} />
              <div className="w-3 h-3 rounded-full" style={{ background: '#22c55e' }} />
            </div>
            <div
              className="flex-1 rounded-md px-3 py-1 text-xs truncate text-center cursor-pointer"
              style={{ background: '#1e293b', color: '#94a3b8' }}
              onClick={() => window.open(lovableUrl, '_blank')}
              title="Click to open in Lovable"
            >
              lovable.dev · {featureName} Prototype
            </div>
            <a
              href={lovableUrl}
              target="_blank"
              rel="noreferrer"
              title="Open in new tab"
              className="opacity-60 hover:opacity-100 transition-opacity"
            >
              <ExternalLink size={12} style={{ color: '#94a3b8' }} />
            </a>
          </div>

          {iframeBlocked ? (
            /* ── Fallback when iframe is blocked by CSP ── */
            <div
              className="flex flex-col items-center justify-center py-16 gap-5"
              style={{ minHeight: viewMode === 'mobile' ? 640 : '60vh', background: '#0f172a' }}
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center"
                style={{ background: 'rgba(232,118,44,0.15)' }}
              >
                <AlertCircle size={28} className="text-brand-400" />
              </div>
              <div className="text-center max-w-md px-4">
                <h3 className="text-white font-bold text-base mb-2">
                  Lovable preview blocked by browser security
                </h3>
                <p className="text-slate-400 text-sm mb-1">
                  Lovable sets <code className="text-slate-300 bg-slate-800 px-1 rounded">X-Frame-Options</code> which
                  prevents embedding. Click below to open directly — your prompt is ready.
                </p>
                <p className="text-slate-500 text-xs mb-5">
                  Feature: <strong className="text-slate-300">{featureName}</strong>
                </p>
                <div className="flex flex-col gap-3 items-center">
                  {/* Primary CTA */}
                  <a
                    href={lovableUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 font-bold px-8 py-3 rounded-xl text-sm transition-all hover:-translate-y-0.5"
                    style={{
                      background: 'linear-gradient(135deg,#E8762C,#f59e0b)',
                      color: '#fff',
                      boxShadow: '0 4px 20px rgba(232,118,44,0.4)'
                    }}
                  >
                    <Zap size={16} /> Build Prototype in Lovable
                  </a>
                  {/* URL copyable box */}
                  <div className="w-full max-w-sm mt-2">
                    <p className="text-xs text-slate-500 mb-1.5 text-left">Or copy this URL:</p>
                    <LovableUrlBar url={lovableUrl} />
                  </div>
                </div>
              </div>
            </div>
          ) : viewMode === 'mobile' ? (
            /* ── Mobile frame ── */
            <div className="flex justify-center py-6" style={{ background: '#0f172a' }}>
              <div className="relative">
                {/* Phone bezel */}
                <div
                  className="absolute inset-0 pointer-events-none z-10 rounded-[2.5rem]"
                  style={{ border: '8px solid #374151' }}
                />
                <iframe
                  key={`mobile-${promptKey}`}
                  src={lovableUrl}
                  title="Lovable Prototype — Mobile"
                  style={{
                    width: 390,
                    height: 720,
                    borderRadius: '2rem',
                    border: 'none',
                    display: 'block',
                  }}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals"
                  onError={() => setIframeBlocked(true)}
                />
              </div>
            </div>
          ) : (
            /* ── Desktop frame ── */
            <iframe
              key={`desktop-${promptKey}`}
              src={lovableUrl}
              title="Lovable Prototype — Desktop"
              style={{
                width: '100%',
                height: '78vh',
                border: 'none',
                display: 'block',
              }}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals"
              onError={() => setIframeBlocked(true)}
            />
          )}
        </div>
      </div>

      {/* ── Bottom CTA ── */}
      {!approved && (
        <div
          className="flex items-center justify-between px-6 py-3 flex-shrink-0"
          style={{ borderTop: '1px solid #e2e8f0', background: 'rgba(255,255,255,0.95)' }}
        >
          <div>
            <p className="text-sm font-semibold text-gray-800">Happy with the prototype?</p>
            <p className="text-xs text-gray-500 mt-0.5">
              Review the Lovable prototype, then approve to proceed to RBI compliance check.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={lovableUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-all text-gray-600"
            >
              <ExternalLink size={13} /> Open Full Screen in Lovable
            </a>
            <button
              onClick={handleApprove}
              className="btn-primary flex items-center gap-2"
            >
              <CheckCircle size={15} />
              Approve & Continue
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
