import React, { useState } from 'react';
import {
  Shield, ArrowRight, Download, AlertTriangle,
  CheckCircle, AlertCircle, Sparkles
} from 'lucide-react';
import StreamingText from '../ui/StreamingText';
import { AIThinkingBar } from '../ui/ProgressBar';
import { SkeletonBlock } from '../ui/Skeleton';

/* ─── Risk badge ─────────────────────────────────────────── */
function RiskBadge({ text }) {
  const u = text?.toUpperCase() || '';
  if (u.includes('LOW'))    return <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-green-100 text-green-700 border border-green-200">LOW RISK</span>;
  if (u.includes('HIGH'))   return <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-red-100 text-red-700 border border-red-200">HIGH RISK</span>;
  if (u.includes('MEDIUM')) return <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-yellow-100 text-yellow-700 border border-yellow-200">MEDIUM RISK</span>;
  return null;
}

/* ─── Full markdown renderer for guidelines ─────────────── */
function GuidelinesViewer({ content }) {
  if (!content) return null;
  const lines = content.split('\n');
  return (
    <div className="space-y-0.5">
      {lines.map((line, i) => {
        if (line.startsWith('### '))
          return <h3 key={i} className="text-sm font-bold text-gray-900 mt-6 mb-2 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full flex-shrink-0" style={{ background: 'linear-gradient(180deg,#E8762C,#f59e0b)' }} />
            {line.replace('### ', '')}
          </h3>;
        if (line.startsWith('## '))
          return <h2 key={i} className="text-base font-bold text-gray-900 mt-8 mb-3 pb-2 border-b-2 border-brand-100">{line.replace('## ', '')}</h2>;
        if (line.startsWith('# '))
          return <h1 key={i} className="text-xl font-bold text-gray-900 mb-5 pb-2 border-b border-gray-200">{line.replace('# ', '')}</h1>;
        if (line.includes('GREEN') || line.includes('✅'))
          return (
            <div key={i} className="flex gap-2 py-1 ml-2">
              <CheckCircle size={14} className="text-green-500 flex-shrink-0 mt-0.5" />
              <span className="text-sm text-gray-700">{line.replace(/^[-•]\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')}</span>
            </div>
          );
        if (line.includes('RED') || line.includes('❌') || line.toLowerCase().includes('conflict'))
          return (
            <div key={i} className="flex gap-2 py-1 ml-2">
              <AlertCircle size={14} className="text-red-500 flex-shrink-0 mt-0.5" />
              <span className="text-sm text-gray-700">{line.replace(/^[-•]\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')}</span>
            </div>
          );
        if (line.includes('AMBER') || line.includes('⚠️'))
          return (
            <div key={i} className="flex gap-2 py-1 ml-2">
              <AlertTriangle size={14} className="text-amber-500 flex-shrink-0 mt-0.5" />
              <span className="text-sm text-gray-700">{line.replace(/^[-•]\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')}</span>
            </div>
          );
        if (line.startsWith('- ') || line.startsWith('• '))
          return (
            <div key={i} className="flex gap-2 ml-3 mb-1">
              <span className="text-brand-400 flex-shrink-0 mt-0.5 text-xs">•</span>
              <span className="text-sm text-gray-700">{line.replace(/^[-•]\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')}</span>
            </div>
          );
        if (line.match(/^\d+\.\s/))
          return (
            <div key={i} className="flex gap-2 ml-3 mb-1">
              <span className="text-brand-500 text-xs font-bold mt-0.5 flex-shrink-0 w-5">{line.match(/^\d+/)[0]}.</span>
              <span className="text-sm text-gray-700">{line.replace(/^\d+\.\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')}</span>
            </div>
          );
        if (line.includes('|') && line.trim().startsWith('|')) {
          const cells = line.split('|').filter(c => c.trim()).filter(c => !c.match(/^[-\s]+$/));
          if (!cells.length) return <div key={i} className="h-0.5 bg-gray-100 my-1" />;
          return (
            <div key={i} className="flex gap-3 py-2 border-b border-gray-100">
              {cells.map((c, j) => (
                <span key={j} className="text-xs text-gray-700 flex-1 px-2">{c.trim().replace(/\*\*(.*?)\*\*/g, '$1')}</span>
              ))}
            </div>
          );
        }
        if (line.startsWith('**') && line.endsWith('**'))
          return <p key={i} className="font-semibold text-gray-800 mt-4 mb-1">{line.replace(/\*\*/g, '')}</p>;
        if (!line.trim() || line.startsWith('---')) return <div key={i} className="h-2" />;
        return <p key={i} className="text-sm text-gray-700 leading-relaxed mb-1">{line.replace(/\*\*(.*?)\*\*/g, '$1')}</p>;
      })}
    </div>
  );
}

/* ─── Thinking skeleton ─────────────────────────────────── */
function RBISkeleton({ featureName }) {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10 fade-in-up">
      <div className="text-center mb-8">
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-4 border"
          style={{ background: 'rgba(59,130,246,0.08)', borderColor: 'rgba(59,130,246,0.2)', color: '#1d4ed8' }}
        >
          <Shield size={12} /> Regulatory Analysis in Progress
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-2">Checking RBI & NPCI Compliance</h2>
        <p className="text-gray-500 text-sm max-w-md mx-auto">
          Cross-referencing all applicable regulations, circulars, and compliance requirements for <strong>{featureName}</strong>.
        </p>
      </div>
      <div className="glass-card mb-5">
        <AIThinkingBar active />
        <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-gray-400">
          {['RBI Master Directions', 'NPCI Circulars', 'DPDP Act', 'PCI DSS', 'Consumer Protection', 'IT Act'].map((t, i) => (
            <div key={i} className="flex items-center gap-2 bg-gray-50 rounded-lg p-2.5 border border-gray-100">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-400 typing-dot" style={{ animationDelay: `${i * 0.2}s` }} />
              <span>{t}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="glass-card">
        <SkeletonBlock lines={8} />
      </div>
    </div>
  );
}

/* ─── Main RBIGuidelines component ─────────────────────── */
export default function RBIGuidelines({
  featureName, guidelines, isStreaming, loading, onGenerate, onProceed
}) {
  const [activeTab, setActiveTab] = useState('full');

  const handleDownload = () => {
    const blob = new Blob([guidelines], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${featureName.replace(/\s+/g, '-')}-rbi-guidelines.txt`;
    a.click();
  };

  const riskMatch  = guidelines?.match(/overall risk rating[:\s]*(LOW|MEDIUM|HIGH)/i);
  const riskRating = riskMatch?.[1];

  /* Pure loading (stream started, no text yet) */
  if (loading) return <RBISkeleton featureName={featureName} />;

  /* Not yet generated */
  if (!guidelines && !isStreaming) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center fade-in-up">
        <div
          className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6"
          style={{ background: 'linear-gradient(135deg,rgba(59,130,246,0.12),rgba(99,102,241,0.12))' }}
        >
          <Shield size={36} className="text-blue-500" />
        </div>
        <div
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4 border"
          style={{ background: 'rgba(59,130,246,0.08)', borderColor: 'rgba(59,130,246,0.2)', color: '#1d4ed8' }}
        >
          <Sparkles size={11} /> AI-Powered Compliance Check
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-3">RBI & NPCI Regulatory Check</h2>
        <p className="text-gray-500 mb-8 max-w-md mx-auto">
          Perform a comprehensive analysis of all applicable RBI regulations, NPCI guidelines,
          DPDP Act implications, and compliance requirements for <strong>{featureName}</strong>.
        </p>
        <button
          onClick={onGenerate}
          className="inline-flex items-center gap-2 text-white font-semibold px-8 py-4 rounded-xl text-base transition-all hover:-translate-y-0.5"
          style={{ background: 'linear-gradient(135deg,#2563eb,#4f46e5)', boxShadow: '0 4px 20px rgba(37,99,235,0.4)' }}
        >
          <Shield size={20} /> Run Regulatory Analysis
        </button>
      </div>
    );
  }

  /* Streaming state — live text */
  if (isStreaming) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 fade-in-up">
        <div className="flex items-start justify-between mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full bg-blue-400 glow-pulse" />
              <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Analysing Compliance</span>
            </div>
            <h2 className="text-2xl font-black text-gray-900">
              RBI & NPCI Regulatory Analysis
            </h2>
          </div>
        </div>
        <div className="glass-card mb-5">
          <AIThinkingBar active />
        </div>
        <div className="glass-card">
          <div className="flex items-center gap-3 pb-4 mb-4 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'linear-gradient(135deg,#2563eb,#4f46e5)' }}>
              <Shield size={14} className="text-white" />
            </div>
            <p className="font-bold text-gray-900 text-sm">Regulatory Compliance Report</p>
          </div>
          <div className="max-h-[55vh] overflow-y-auto">
            <StreamingText text={guidelines} isStreaming />
          </div>
        </div>
      </div>
    );
  }

  /* Complete state */
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 fade-in-up">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <Shield size={22} className="text-blue-600" />
            <h2 className="text-2xl font-black text-gray-900">RBI & NPCI Regulatory Analysis</h2>
            {riskRating && <RiskBadge text={riskRating} />}
          </div>
          <p className="text-gray-500 text-sm">Comprehensive compliance review for <strong>{featureName}</strong>.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleDownload} className="btn-secondary text-sm py-2">
            <Download size={14} /> Download
          </button>
          <button onClick={onProceed} className="btn-primary">
            Continue to Deployment
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* Risk banner */}
      {riskRating && (
        <div className={`rounded-xl p-4 mb-5 flex items-center gap-3 border
          ${riskRating === 'LOW'    ? 'bg-green-50 border-green-200'
          : riskRating === 'HIGH'   ? 'bg-red-50 border-red-200'
          : 'bg-yellow-50 border-yellow-200'}`}
        >
          {riskRating === 'LOW'
            ? <CheckCircle size={20} className="text-green-600 flex-shrink-0" />
            : riskRating === 'HIGH'
            ? <AlertCircle size={20} className="text-red-600 flex-shrink-0" />
            : <AlertTriangle size={20} className="text-yellow-600 flex-shrink-0" />
          }
          <div>
            <p className={`font-bold text-sm
              ${riskRating === 'LOW' ? 'text-green-800' : riskRating === 'HIGH' ? 'text-red-800' : 'text-yellow-800'}`}>
              Overall Regulatory Risk: {riskRating}
            </p>
            <p className={`text-xs
              ${riskRating === 'LOW' ? 'text-green-600' : riskRating === 'HIGH' ? 'text-red-600' : 'text-yellow-600'}`}>
              {riskRating === 'LOW'
                ? 'This feature aligns well with existing RBI/NPCI frameworks.'
                : riskRating === 'HIGH'
                ? 'Significant regulatory hurdles identified. Legal review strongly recommended.'
                : 'Some regulatory clarifications required. Proactive engagement with RBI/NPCI recommended.'
              }
            </p>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-5 mb-4 text-xs text-gray-500">
        <div className="flex items-center gap-1.5"><CheckCircle size={12} className="text-green-500" /> Compliant</div>
        <div className="flex items-center gap-1.5"><AlertTriangle size={12} className="text-amber-500" /> Action required</div>
        <div className="flex items-center gap-1.5"><AlertCircle size={12} className="text-red-500" /> Potential conflict</div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        {[{ id: 'full', label: 'Full Report' }, { id: 'streaming', label: 'Raw Text' }].map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`tab-btn ${activeTab === t.id ? 'tab-active' : 'tab-inactive'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="glass-card">
        <div className="flex items-center gap-3 pb-4 mb-4 border-b border-gray-100">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#2563eb,#4f46e5)' }}>
            <Shield size={14} className="text-white" />
          </div>
          <span className="font-bold text-gray-900 text-sm">Regulatory Compliance Report</span>
          <span className="text-xs text-gray-400 ml-auto">{guidelines.split(' ').length} words</span>
        </div>
        <div className="max-h-[65vh] overflow-y-auto">
          {activeTab === 'full'
            ? <GuidelinesViewer content={guidelines} />
            : <pre className="text-xs text-gray-600 whitespace-pre-wrap leading-relaxed font-mono">{guidelines}</pre>
          }
        </div>
      </div>
    </div>
  );
}
