import React, { useState } from 'react';
import { ExternalLink, RefreshCw, CheckCircle, ArrowRight, Monitor, Smartphone, Loader } from 'lucide-react';

export default function PrototypeStep({
  featureName, prototypeHtml, loading, onGenerate, onApprove
}) {
  const [viewMode, setViewMode] = useState('mobile');
  const [approved, setApproved] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handleApprove = () => {
    setApproved(true);
    onApprove();
  };

  const getBlobUrl = () => {
    if (!prototypeHtml) return null;
    const blob = new Blob([prototypeHtml], { type: 'text/html' });
    return URL.createObjectURL(blob);
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center fade-in-up">
        <div className="w-16 h-16 rounded-full bg-brand-50 flex items-center justify-center mx-auto mb-6">
          <svg className="spinner w-8 h-8 text-brand-500" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70" strokeLinecap="round"/>
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-3">Building Interactive Prototype…</h2>
        <p className="text-gray-500">
          Generating a fully interactive HTML prototype for <strong>{featureName}</strong>.
          <br/>Designing screens, flows, and interactions. This takes about 60 seconds.
        </p>
        <div className="mt-6 grid grid-cols-3 gap-3 text-xs text-gray-400">
          {['Designing UI screens', 'Building user flow', 'Adding interactions'].map((t, i) => (
            <div key={i} className="bg-white rounded-lg p-3 border border-gray-100">
              <div className="w-2 h-2 rounded-full bg-brand-400 mx-auto mb-2 typing-dot" style={{animationDelay:`${i*0.4}s`}}/>
              {t}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!prototypeHtml) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center fade-in-up">
        <div className="w-20 h-20 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-6">
          <ExternalLink size={32} className="text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-3">Generate Prototype</h2>
        <p className="text-gray-500 mb-8">
          Based on the approved canvas for <strong>{featureName}</strong>, we'll generate an
          interactive prototype for review.
        </p>
        <button onClick={onGenerate} className="btn-primary py-4 px-10 text-base">
          <ExternalLink size={18} />
          Generate Prototype
        </button>
      </div>
    );
  }

  const blobUrl = getBlobUrl();

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 fade-in-up">
      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            Prototype — <span className="text-brand-500">{featureName}</span>
          </h2>
          <p className="text-gray-500 text-sm mt-1">Review the interactive prototype below.</p>
        </div>
        <div className="flex items-center gap-3">
          {/* View toggle */}
          <div className="flex items-center bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setViewMode('mobile')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all
                ${viewMode === 'mobile' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <Smartphone size={14}/> Mobile
            </button>
            <button
              onClick={() => setViewMode('desktop')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all
                ${viewMode === 'desktop' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <Monitor size={14}/> Full
            </button>
          </div>
          <button onClick={onGenerate} className="btn-secondary text-sm py-2">
            <RefreshCw size={14}/> Regenerate
          </button>
          {blobUrl && (
            <a href={blobUrl} target="_blank" rel="noreferrer" className="btn-secondary text-sm py-2">
              <ExternalLink size={14}/> Open in Tab
            </a>
          )}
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

      {/* Prototype frame */}
      <div className="bg-gray-800 rounded-2xl p-4 shadow-2xl">
        {/* Browser chrome */}
        <div className="bg-gray-700 rounded-t-xl px-4 py-2.5 flex items-center gap-3 mb-1">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-400"/>
            <div className="w-3 h-3 rounded-full bg-yellow-400"/>
            <div className="w-3 h-3 rounded-full bg-green-400"/>
          </div>
          <div className="flex-1 bg-gray-600 rounded-lg px-3 py-1 text-xs text-gray-300 text-center">
            {featureName} — Interactive Prototype
          </div>
        </div>

        {viewMode === 'mobile' ? (
          /* Mobile frame */
          <div className="flex justify-center py-4">
            <div className="relative" style={{width: 390}}>
              <div className="absolute inset-0 rounded-[2rem] border-[8px] border-gray-600 pointer-events-none z-10"/>
              <iframe
                srcDoc={prototypeHtml}
                title="Prototype"
                style={{ width: 390, height: 720, borderRadius: '1.5rem', border: 'none', display: 'block' }}
                sandbox="allow-scripts allow-same-origin"
              />
            </div>
          </div>
        ) : (
          /* Full width */
          <iframe
            srcDoc={prototypeHtml}
            title="Prototype"
            style={{ width: '100%', height: '80vh', border: 'none', borderRadius: '0.75rem' }}
            sandbox="allow-scripts allow-same-origin"
          />
        )}
      </div>

      {/* Feedback & Actions */}
      <div className="mt-5 bg-white rounded-xl border border-gray-200 p-5">
        <p className="text-sm font-semibold text-gray-800 mb-3">Feedback / Change Requests (optional)</p>
        <textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Describe any changes you'd like to see in the prototype before approving…"
          rows={3}
          className="w-full text-sm border border-gray-200 rounded-lg p-3 focus:outline-none
                     focus:ring-2 focus:ring-brand-200 focus:border-brand-300 resize-none"
        />
        <div className="flex items-center justify-between mt-3">
          <button
            onClick={() => onGenerate(feedback)}
            className="btn-secondary text-sm py-2"
            disabled={!feedback.trim()}
          >
            <RefreshCw size={14}/> Regenerate with Feedback
          </button>
          {!approved && (
            <button onClick={handleApprove} className="btn-primary">
              <CheckCircle size={16}/>
              Approve & Continue
              <ArrowRight size={16}/>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
