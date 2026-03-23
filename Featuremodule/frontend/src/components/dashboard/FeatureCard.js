import React, { useState } from 'react';
import {
  Play, Eye, Send, Trash2, ChevronDown, ChevronUp,
  ExternalLink, Clock, CheckCircle2, Calendar, ArrowRight
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import StepProgressBar from './StepProgressBar';
import CommentPanel from './CommentPanel';
import VersionHistoryPanel from './VersionHistoryPanel';
import { featuresApi } from '../../services/api';

export default function FeatureCard({ feature, onContinue, onView, onDelete, onExport }) {
  const [expanded,     setExpanded]     = useState(false);
  const [exporting,    setExporting]    = useState(false);
  const [deleting,     setDeleting]     = useState(false);
  const [localFeature, setLocalFeature] = useState(feature);

  const f = localFeature;
  const completedCount = (f.completedSteps || []).length;
  const totalSteps     = 7;
  const pct            = Math.round((completedCount / totalSteps) * 100);

  const fmt = (iso) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch { return iso; }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${f.featureName}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await featuresApi.delete(f.id);
      onDelete?.(f.id);
    } catch {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    if (f.crId && !window.confirm(`This feature was already exported as ${f.crId}. Export again as a new CR?`)) return;
    setExporting(true);
    try {
      await onExport?.(f);
    } finally {
      setExporting(false);
    }
  };

  const handleCommentUpdate  = (comments)        => setLocalFeature(p => ({ ...p, comments }));
  const handleVersionRestore = (updatedFeature)  => setLocalFeature(updatedFeature);

  /* progress bar colour */
  const progressColor = pct === 100 ? '#34d399' : pct >= 50 ? '#E8762C' : '#60a5fa';

  return (
    <div
      className="bg-white rounded-2xl border shadow-sm hover:shadow-md transition-all duration-200 flex flex-col"
      style={{ borderColor: '#e2e8f0', borderLeft: '4px solid #E8762C' }}
    >
      {/* ── Header ── */}
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <h3
              className="font-black text-sm leading-tight truncate mb-0.5"
              style={{ color: '#0F1935' }}
              title={f.featureName}
            >
              {f.featureName || 'Untitled Feature'}
            </h3>
            <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
              {f.featureDescription || '—'}
            </p>
          </div>
          <StatusBadge status={f.status} />
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-3 text-[11px] text-gray-400 mb-3 flex-wrap">
          <span className="flex items-center gap-1">
            <Calendar size={10} /> {fmt(f.createdAt)}
          </span>
          <span className="flex items-center gap-1">
            <Clock size={10} /> {fmt(f.updatedAt)}
          </span>
          {f.crId && (
            <span
              className="flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[10px]"
              style={{ background: 'rgba(232,118,44,0.1)', color: '#E8762C' }}
            >
              <CheckCircle2 size={9} /> {f.crId}
            </span>
          )}
        </div>

        {/* Progress bar */}
        <div className="mb-1">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
              Progress
            </span>
            <span className="text-[10px] font-bold" style={{ color: progressColor }}>
              {completedCount}/{totalSteps} steps · {pct}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${pct}%`, background: progressColor }}
            />
          </div>
        </div>
      </div>

      {/* ── Step dots ── */}
      <div className="px-5 pb-4">
        <StepProgressBar completedSteps={f.completedSteps || []} currentStep={f.currentStep || 1} />
      </div>

      {/* ── Actions ── */}
      <div
        className="px-5 py-3 flex items-center gap-2 flex-wrap mt-auto"
        style={{ borderTop: '1px solid #f1f5f9' }}
      >
        <button
          onClick={() => onContinue?.(f)}
          className="flex items-center gap-1.5 text-xs font-bold text-white px-3 py-1.5
                     rounded-lg transition-opacity hover:opacity-90"
          style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)' }}
        >
          <Play size={11} /> Continue <ArrowRight size={10} />
        </button>

        <button
          onClick={() => onView?.(f)}
          className="flex items-center gap-1.5 text-xs font-semibold text-gray-600
                     px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
        >
          <Eye size={11} /> View
        </button>

        {completedCount >= 5 && (
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5
                       rounded-lg border transition-colors disabled:opacity-50"
            style={{ color: '#E8762C', borderColor: '#E8762C', background: 'rgba(232,118,44,0.06)' }}
          >
            <Send size={11} /> {exporting ? 'Exporting…' : f.crId ? 'Re-Export' : 'Export'}
          </button>
        )}

        {f.crId && (
          <a
            href={`http://localhost:8000/cr/${f.crId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs font-semibold hover:underline"
            style={{ color: '#60a5fa' }}
          >
            <ExternalLink size={10} /> View CR
          </a>
        )}

        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => setExpanded(e => !e)}
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 px-2 py-1 rounded-lg hover:bg-gray-50"
          >
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="text-gray-300 hover:text-red-400 transition-colors disabled:opacity-50 px-1 py-1"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* ── Expanded panel ── */}
      {expanded && (
        <div className="px-5 pb-5" style={{ borderTop: '1px solid #f1f5f9' }}>
          <div className="pt-4">
            <CommentPanel
              featureId={f.id}
              comments={f.comments || []}
              onUpdate={handleCommentUpdate}
            />
            <VersionHistoryPanel
              featureId={f.id}
              versionHistory={f.versionHistory || []}
              onRestore={handleVersionRestore}
            />
          </div>
        </div>
      )}
    </div>
  );
}
