import React, { useState } from 'react';
import { CheckCircle, ArrowRight, FileText, RefreshCw, Sparkles, Copy, Check } from 'lucide-react';
import StreamingText from '../ui/StreamingText';
import { AIThinkingBar } from '../ui/ProgressBar';
import { SkeletonBlock } from '../ui/Skeleton';

/* ─── Markdown formatter (static, complete report) ─── */
function FormatReport({ text }) {
  if (!text) return null;
  const lines = text.split('\n');
  return (
    <div className="space-y-0.5">
      {lines.map((line, i) => {
        if (line.startsWith('### '))
          return <h3 key={i} className="text-sm font-bold text-gray-900 mt-5 mb-2 uppercase tracking-wide border-b border-gray-100 pb-1">{line.replace('### ', '')}</h3>;
        if (line.startsWith('## '))
          return <h2 key={i} className="text-base font-bold text-gray-900 mt-6 mb-2 pb-1 border-b-2 border-brand-100">{line.replace('## ', '')}</h2>;
        if (line.startsWith('# '))
          return <h1 key={i} className="text-lg font-bold text-gray-900 mb-4">{line.replace('# ', '')}</h1>;
        if (line.startsWith('**') && line.endsWith('**'))
          return <p key={i} className="font-semibold text-gray-800 mt-2">{line.replace(/\*\*/g, '')}</p>;
        if (line.startsWith('- ') || line.startsWith('• '))
          return (
            <div key={i} className="flex gap-2 ml-2 mb-1">
              <span className="text-brand-400 mt-1 flex-shrink-0">•</span>
              <span className="text-sm text-gray-700 leading-relaxed">{line.replace(/^[-•]\s/, '').replace(/\*\*(.*?)\*\*/g, '$1')}</span>
            </div>
          );
        if (!line.trim() || line.startsWith('---')) return <div key={i} className="h-2" />;
        return (
          <p key={i} className="text-sm text-gray-700 mb-1 leading-relaxed">
            {line.replace(/\*\*(.*?)\*\*/g, '$1')}
          </p>
        );
      })}
    </div>
  );
}

/* ─── Loading skeleton (before first tokens) ─── */
function ResearchSkeleton({ featureName }) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-10 fade-in-up">
      {/* Hero */}
      <div className="text-center mb-8">
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-4 border"
          style={{ background: 'rgba(232,118,44,0.08)', borderColor: 'rgba(232,118,44,0.2)', color: '#C4601A' }}
        >
          <Sparkles size={12} /> AI Deep Research in Progress
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-2">
          Researching <span className="gradient-text">{featureName}</span>
        </h2>
        <p className="text-gray-500 text-sm max-w-md mx-auto">
          Analysing market data, UPI ecosystem dynamics, regulatory frameworks, and competitive landscape.
        </p>
      </div>

      {/* Thinking bar */}
      <div className="glass-card mb-6">
        <AIThinkingBar active />
      </div>

      {/* Skeleton report */}
      <div className="glass-card">
        <div className="flex items-center gap-3 mb-5 pb-4 border-b border-gray-100">
          <div className="skeleton w-8 h-8 rounded-lg flex-shrink-0" />
          <div className="space-y-1.5 flex-1">
            <div className="skeleton h-3.5 w-48 rounded" />
            <div className="skeleton h-2.5 w-32 rounded" />
          </div>
        </div>
        <div className="space-y-6">
          <SkeletonBlock lines={3} />
          <SkeletonBlock lines={5} />
          <SkeletonBlock lines={4} />
        </div>
      </div>
    </div>
  );
}

/* ─── Main component ─── */
export default function DeepResearch({
  featureName, report, isStreaming, loading, onProceed, onRestart, proceedLoading
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(report || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const wordCount = report ? report.split(/\s+/).filter(Boolean).length : 0;
  const readTime  = wordCount ? Math.ceil(wordCount / 200) : 0;

  /* ── No text yet — pure thinking skeleton ── */
  if (loading) {
    return <ResearchSkeleton featureName={featureName} />;
  }

  /* ── Streaming with live text ── */
  if (isStreaming && report) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 fade-in-up">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full bg-brand-400 glow-pulse" />
              <span className="text-xs font-semibold text-brand-600 uppercase tracking-wider">Live Streaming</span>
            </div>
            <h2 className="text-2xl font-black text-gray-900">
              Researching <span className="gradient-text">{featureName}</span>
            </h2>
          </div>
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold"
            style={{ background: 'rgba(232,118,44,0.08)', color: '#C4601A' }}
          >
            <Sparkles size={11} />
            AI Writing…
          </div>
        </div>

        {/* Live thinking bar */}
        <div className="mb-4">
          <AIThinkingBar active />
        </div>

        {/* Live report card */}
        <div className="glass-card">
          <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}>
              <FileText size={14} className="text-white" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 text-sm">Deep Research Report: {featureName}</p>
              <p className="text-xs text-gray-400">{wordCount} words so far…</p>
            </div>
          </div>
          <div className="max-h-[55vh] overflow-y-auto pr-1">
            <StreamingText text={report} isStreaming={true} />
          </div>
        </div>
      </div>
    );
  }

  /* ── Research complete ── */
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 fade-in-up">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle size={20} className="text-green-500" />
            <h2 className="text-2xl font-black text-gray-900">Research Complete</h2>
          </div>
          <p className="text-gray-500 text-sm">
            Review the findings below — this will populate your product canvas.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleCopy} className="btn-secondary text-sm py-2 px-3">
            {copied ? <><Check size={14} /> Copied!</> : <><Copy size={14} /> Copy</>}
          </button>
          <button onClick={onRestart} className="btn-secondary text-sm py-2 px-3">
            <RefreshCw size={14} /> Restart
          </button>
        </div>
      </div>

      {/* Report card */}
      <div className="glass-card">
        <div className="flex items-center gap-3 pb-4 mb-4 border-b border-gray-100">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}
          >
            <FileText size={16} className="text-white" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-gray-900 text-sm">Deep Research Report: {featureName}</p>
            <p className="text-xs text-gray-400">{readTime} min read · {wordCount} words</p>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-50 border border-green-200">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
            <span className="text-xs font-semibold text-green-700">Complete</span>
          </div>
        </div>
        <div className="max-h-[58vh] overflow-y-auto pr-1">
          <FormatReport text={report} />
        </div>
      </div>

      {/* Action */}
      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-gray-400">
          Reviewed the findings? Build your product canvas next.
        </p>
        <button
          onClick={onProceed}
          disabled={proceedLoading}
          className="btn-primary py-3 px-8"
        >
          {proceedLoading ? (
            <>
              <svg className="spinner w-4 h-4" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70" strokeLinecap="round" />
              </svg>
              Building Canvas…
            </>
          ) : (
            <>
              <Sparkles size={16} />
              Generate Product Canvas
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
