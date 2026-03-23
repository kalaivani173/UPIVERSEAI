import React, { useState, useMemo } from 'react';
import { ExternalLink, ArrowRight, CheckCircle, Smartphone, Monitor, Globe, RefreshCw, AlertCircle } from 'lucide-react';

/* ─── Build Lovable prompt from feature context ─────────── */
function buildLovablePrompt(featureName, featureDescription, canvas) {
  const canvasSummary = canvas
    ? [
        canvas.feature && `Feature: ${canvas.feature}`,
        canvas.need && `Need: ${canvas.need}`,
        canvas.validation && `Validation: ${canvas.validation}`,
      ].filter(Boolean).slice(0, 2).join('. ')
    : '';

  const prompt = [
    `Create a modern mobile UPI payment app UI prototype for the feature: ${featureName}.`,
    featureDescription ? featureDescription.slice(0, 300) : '',
    canvasSummary,
    'Design a clean, intuitive mobile-first interface with:',
    '- UPI payment flow screens',
    '- Transaction confirmation and success screens',
    '- Modern card-based UI with orange and dark blue color scheme',
    '- Bottom navigation bar',
    '- Smooth user experience for Indian payment users',
  ].filter(Boolean).join(' ');

  return prompt.trim();
}

/* ─── Main PrototypeStep ─────────────────────────────────── */
export default function PrototypeStep({
  featureName, featureDescription, canvas, researchReport, loading, onApprove
}) {
  const [approved, setApproved]     = useState(false);
  const [viewMode, setViewMode]     = useState('mobile');
  const [iframeError, setIframeError] = useState(false);
  const [promptKey, setPromptKey]   = useState(0); // force iframe reload

  const handleApprove = () => { setApproved(true); onApprove(); };

  const lovablePrompt = useMemo(
    () => buildLovablePrompt(featureName, featureDescription, canvas),
    [featureName, featureDescription, canvas]
  );

  const lovableUrl = `https://lovable.dev/?autosubmit=true#prompt=${encodeURIComponent(lovablePrompt)}`;

  const handleReload = () => {
    setIframeError(false);
    setPromptKey(k => k + 1);
  };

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
    <div className="max-w-6xl mx-auto px-4 py-8 fade-in-up">
      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            Prototype — <span className="text-brand-500">{featureName}</span>
          </h2>
          <p className="text-gray-500 text-sm mt-1">
            Powered by <span className="font-semibold text-gray-700">Lovable.dev</span> · AI-generated live prototype
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex items-center bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setViewMode('mobile')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all
                ${viewMode === 'mobile' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <Smartphone size={13}/> Mobile
            </button>
            <button
              onClick={() => setViewMode('desktop')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all
                ${viewMode === 'desktop' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <Monitor size={13}/> Full
            </button>
          </div>
          <button
            onClick={handleReload}
            className="flex items-center gap-1.5 text-xs font-medium text-gray-600 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-all"
          >
            <RefreshCw size={13}/> Reload
          </button>
          <a
            href={lovableUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-xs font-medium text-gray-600 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-all"
          >
            <ExternalLink size={13}/> Open in Lovable
          </a>
          <button
            onClick={handleApprove}
            disabled={approved}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all
              ${approved ? 'bg-green-500 text-white' : 'bg-brand-500 hover:bg-brand-600 text-white'}`}
          >
            <CheckCircle size={15}/>
            {approved ? 'Approved!' : 'Approve Prototype'}
          </button>
        </div>
      </div>

      {/* Prompt preview */}
      <div className="mb-4 px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 flex items-start gap-2">
        <Globe size={13} className="text-brand-400 mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <span className="text-xs font-semibold text-gray-500 mr-2">Prompt sent to Lovable:</span>
          <span className="text-xs text-gray-600 line-clamp-2">{lovablePrompt}</span>
        </div>
      </div>

      {/* Prototype iframe */}
      <div className="bg-gray-800 rounded-2xl p-4 shadow-2xl">
        {/* Browser chrome */}
        <div className="bg-gray-700 rounded-t-xl px-4 py-2.5 flex items-center gap-3 mb-1">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-400"/>
            <div className="w-3 h-3 rounded-full bg-yellow-400"/>
            <div className="w-3 h-3 rounded-full bg-green-400"/>
          </div>
          <div className="flex-1 bg-gray-600 rounded-lg px-3 py-1 text-xs text-gray-300 text-center truncate">
            lovable.dev — {featureName} Prototype
          </div>
        </div>

        {iframeError ? (
          /* Fallback when iframe is blocked */
          <div className="rounded-xl bg-gray-900 flex flex-col items-center justify-center py-16 gap-5"
            style={{ minHeight: viewMode === 'mobile' ? 720 : '70vh' }}>
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(232,118,44,0.15)' }}>
              <AlertCircle size={28} className="text-brand-400" />
            </div>
            <div className="text-center max-w-sm">
              <h3 className="text-white font-bold mb-2">Lovable preview blocked by browser</h3>
              <p className="text-gray-400 text-sm mb-5">
                Some browsers block embedded previews. Open Lovable directly to see your prototype
                with the pre-built prompt for <strong className="text-white">{featureName}</strong>.
              </p>
              <a
                href={lovableUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-white font-semibold px-6 py-3 rounded-xl text-sm transition-all hover:-translate-y-0.5"
                style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)', boxShadow: '0 4px 20px rgba(232,118,44,0.4)' }}
              >
                <ExternalLink size={16}/> Open Prototype in Lovable
              </a>
            </div>
          </div>
        ) : viewMode === 'mobile' ? (
          <div className="flex justify-center py-4">
            <div className="relative" style={{ width: 390 }}>
              <div className="absolute inset-0 rounded-[2rem] border-[8px] border-gray-600 pointer-events-none z-10"/>
              <iframe
                key={promptKey}
                src={lovableUrl}
                title="Lovable Prototype"
                style={{ width: 390, height: 720, borderRadius: '1.5rem', border: 'none', display: 'block' }}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                onError={() => setIframeError(true)}
              />
            </div>
          </div>
        ) : (
          <iframe
            key={`full-${promptKey}`}
            src={lovableUrl}
            title="Lovable Prototype"
            style={{ width: '100%', height: '80vh', border: 'none', borderRadius: '0.75rem' }}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            onError={() => setIframeError(true)}
          />
        )}
      </div>

      {/* Bottom CTA */}
      {!approved && (
        <div className="mt-5 bg-white rounded-xl border border-gray-200 p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-gray-800">Happy with the prototype?</p>
            <p className="text-xs text-gray-500 mt-0.5">
              Review the Lovable prototype above, then approve to continue to RBI compliance check.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={lovableUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-sm font-medium text-gray-600 px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-all"
            >
              <ExternalLink size={14}/> Open Full Screen
            </a>
            <button onClick={handleApprove} className="btn-primary">
              <CheckCircle size={16}/>
              Approve & Continue
              <ArrowRight size={16}/>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
