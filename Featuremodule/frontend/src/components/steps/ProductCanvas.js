import React, { useState, useRef, useEffect } from 'react';
import { CheckCircle, Edit3, X, Wand2, ArrowRight, Loader, Sparkles } from 'lucide-react';
import { featureApi } from '../../services/api';
import { SkeletonCanvas } from '../ui/Skeleton';
import { AIThinkingBar } from '../ui/ProgressBar';

/* ─── Canvas section metadata ──────────────────────────────── */
const CANVAS_SECTIONS = [
  {
    key: 'feature',
    label: '1. Feature',
    sublabel: 'Explain the feature for a layman',
    accentClass: 'accent-feature',
    badgeClass: 'badge-feature',
    colSpan: 'col-span-3',
  },
  {
    key: 'need',
    label: '2. Need',
    sublabel: 'Why should we do this?',
    accentClass: 'accent-need',
    badgeClass: 'badge-need',
    prompts: ['Differentiation (incremental or exponential)', 'Delta in user experience', 'What will it cannibalize?', 'What if we don\'t build this?'],
  },
  {
    key: 'marketView',
    label: '3. Market View',
    sublabel: '',
    accentClass: 'accent-market',
    badgeClass: 'badge-market',
    prompts: ['Ecosystem anticipated (informal) response', 'Ecosystem efforts (costs to make this work)', 'Anticipated regulatory view'],
  },
  {
    key: 'scalability',
    label: '4. Scalability',
    sublabel: '',
    accentClass: 'accent-scale',
    badgeClass: 'badge-scale',
    prompts: ['Market anchors to make it big? (demand and supply)', 'Impact opportunity (users, delta in time, revenue)'],
  },
  {
    key: 'validation',
    label: '5. Validation',
    sublabel: '',
    accentClass: 'accent-validation',
    badgeClass: 'badge-validation',
    prompts: ['Creating and operating MVP', 'Data it will generate to create insights'],
  },
  {
    key: 'productOperating',
    label: '6. Product Operating',
    sublabel: '',
    accentClass: 'accent-operating',
    badgeClass: 'badge-operating',
    prompts: ['3 Success KPIs', 'Grievance redressal (Trust)', 'Day 0 automation', 'Impact on SGF', 'Impact on FRM', 'Impact on existing txns and infra'],
  },
  {
    key: 'productComms',
    label: '7. Product Comms',
    sublabel: 'External + internal',
    accentClass: 'accent-comms',
    badgeClass: 'badge-comms',
    prompts: ['Product demo', 'Product video', 'Explanation video by PM', 'FAQs + trained LLM', 'Circular', 'Product doc'],
  },
  {
    key: 'pricing',
    label: '8. Pricing',
    sublabel: '',
    accentClass: 'accent-pricing',
    badgeClass: 'badge-pricing',
    prompts: ['3 Year view of pricing & revenue', 'Market ability to pay the price (total pie)', 'Market view to pay the price'],
  },
  {
    key: 'potentialRisks',
    label: '9. Potential Risks',
    sublabel: '',
    accentClass: 'accent-risks',
    badgeClass: 'badge-risks',
    prompts: ['Fraud risk', 'Infosec risk', 'Legal risk', 'Data privacy risk', '2nd order negative effect'],
  },
  {
    key: 'compliance',
    label: '10. Compliance',
    sublabel: '',
    accentClass: 'accent-compliance',
    badgeClass: 'badge-compliance',
    prompts: ['Existing guideline change', 'New guideline addition', 'Must have compliances in NPCI product circular for ecosystem'],
  },
];

/* ─── Individual canvas section card ──────────────────────── */
function CanvasSection({ section, value, featureName, researchReport, onUpdate, cardIdx }) {
  const [editing, setEditing]               = useState(false);
  const [draft, setDraft]                   = useState(value || '');
  const [suggestions, setSuggestions]       = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const textRef = useRef(null);

  useEffect(() => { setDraft(value || ''); }, [value]);

  const handleEdit = () => {
    setEditing(true);
    setTimeout(() => textRef.current?.focus(), 80);
  };

  const handleSave = () => {
    setEditing(false);
    onUpdate(section.key, draft);
    setShowSuggestions(false);
  };

  const handleCancel = () => {
    setDraft(value || '');
    setEditing(false);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const handleGetSuggestions = async () => {
    if (!draft.trim()) return;
    setLoadingSuggestions(true);
    setShowSuggestions(true);
    try {
      const res = await featureApi.suggestField(
        featureName, section.key, section.label, value || '', draft, researchReport
      );
      setSuggestions(res.data.suggestions || []);
    } catch {
      setSuggestions(['Could not generate suggestions. Please try again.']);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const applySuggestion = (s) => {
    setDraft(s);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const renderContent = (text) => {
    if (!text) return (
      <div className="space-y-1 mt-2">
        {section.prompts?.slice(0, 3).map((p, i) => (
          <p key={i} className="text-xs text-gray-300 italic">• {p}</p>
        ))}
        {!section.prompts && <p className="text-xs text-gray-300 italic">Click to edit…</p>}
      </div>
    );
    return text.split('\n').map((line, i) => {
      if (line.startsWith('•') || line.startsWith('-'))
        return (
          <div key={i} className="flex gap-1.5 mb-1">
            <span className="text-brand-400 text-xs mt-0.5 flex-shrink-0">•</span>
            <span className="text-sm text-gray-700 leading-snug">{line.replace(/^[•-]\s*/, '')}</span>
          </div>
        );
      return line.trim()
        ? <p key={i} className="text-sm text-gray-700 mb-1 leading-snug">{line}</p>
        : <div key={i} className="h-1" />;
    });
  };

  return (
    <div
      className={`canvas-card min-h-[120px] ${section.accentClass} ${editing ? 'editing' : ''} card-entrance card-entrance-${Math.min(cardIdx + 1, 10)}`}
      onClick={() => !editing && handleEdit()}
    >
      {/* Header row */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-1.5 ${section.badgeClass}`}>
            {section.label}
          </span>
          {section.sublabel && (
            <p className="text-xs text-gray-400">{section.sublabel}</p>
          )}
        </div>
        {!editing && value && (
          <button
            onClick={(e) => { e.stopPropagation(); handleEdit(); }}
            className="p-1 rounded-lg hover:bg-gray-100 transition-all opacity-60 hover:opacity-100"
          >
            <Edit3 size={12} className="text-gray-400" />
          </button>
        )}
      </div>

      {/* Edit mode */}
      {editing ? (
        <div onClick={(e) => e.stopPropagation()}>
          <textarea
            ref={textRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={section.key === 'feature' ? 3 : 6}
            className="w-full text-sm border border-brand-300 rounded-xl p-3
                       focus:outline-none focus:ring-2 focus:ring-brand-100
                       resize-none bg-white text-gray-800 leading-relaxed"
            placeholder={`Enter ${section.label} content…`}
          />
          <div className="flex items-center justify-between mt-2.5">
            <button
              onClick={handleGetSuggestions}
              disabled={loadingSuggestions}
              className="flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700
                         px-3 py-1.5 rounded-lg hover:bg-brand-50 transition-all border border-brand-200 hover:border-brand-400"
            >
              {loadingSuggestions
                ? <><Loader size={11} className="spinner" /> Thinking…</>
                : <><Wand2 size={11} /> <Sparkles size={10} className="opacity-60" /> AI Suggest</>
              }
            </button>
            <div className="flex gap-2">
              <button onClick={handleCancel} className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1 rounded-lg transition-colors">
                Cancel
              </button>
              <button
                onClick={handleSave}
                className="text-xs text-white px-3 py-1.5 rounded-lg font-semibold transition-all"
                style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}
              >
                Save
              </button>
            </div>
          </div>

          {/* AI Suggestions panel */}
          {showSuggestions && (
            <div className="mt-3 border border-brand-200 rounded-xl bg-white shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 border-b border-brand-100"
                style={{ background: 'rgba(232,118,44,0.05)' }}>
                <Sparkles size={11} className="text-brand-500" />
                <span className="text-xs font-semibold text-brand-700 flex-1">AI Suggestions</span>
                <button onClick={() => setShowSuggestions(false)}>
                  <X size={12} className="text-gray-400 hover:text-gray-600" />
                </button>
              </div>
              {loadingSuggestions ? (
                <div className="p-3">
                  <AIThinkingBar active />
                </div>
              ) : (
                <div className="p-2 space-y-1.5 max-h-48 overflow-y-auto">
                  {suggestions.map((s, i) => (
                    <div
                      key={i}
                      onClick={() => applySuggestion(s)}
                      className="p-2.5 rounded-lg border border-gray-100 hover:border-brand-300 cursor-pointer
                                 hover:bg-brand-50 transition-all text-xs text-gray-700 leading-relaxed"
                    >
                      <p className="line-clamp-3">{s}</p>
                      <p className="text-brand-500 font-semibold mt-1">→ Apply this</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* View mode */
        <div className="relative">
          {renderContent(value)}
          {value && (
            <div className="absolute inset-0 rounded-xl border-2 border-transparent
                             group-hover:border-brand-100 transition-all pointer-events-none" />
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Main ProductCanvas ──────────────────────────────────── */
export default function ProductCanvas({
  featureName, canvas, loading, onUpdate, onApprove, researchReport
}) {
  const [approved, setApproved] = useState(false);

  const handleApprove = () => {
    setApproved(true);
    onApprove();
  };

  /* Loading — show skeletons */
  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 fade-in-up">
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="skeleton h-7 w-64 rounded-xl mb-2" />
            <div className="skeleton h-4 w-48 rounded" />
          </div>
          <div className="skeleton h-10 w-36 rounded-xl" />
        </div>
        <div className="glass-card mb-5">
          <AIThinkingBar active />
        </div>
        <SkeletonCanvas />
      </div>
    );
  }

  const sectionProps = (sectionIndex) => ({
    section: CANVAS_SECTIONS[sectionIndex],
    value: canvas?.[CANVAS_SECTIONS[sectionIndex].key],
    featureName,
    researchReport,
    onUpdate,
    cardIdx: sectionIndex,
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 fade-in-up">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h2 className="text-2xl font-black text-gray-900">
            Build Framework — <span className="gradient-text">{featureName}</span>
          </h2>
          <p className="text-gray-500 text-sm mt-1 flex items-center gap-2">
            <Edit3 size={13} className="text-brand-400" />
            Click any section to edit · Use AI Suggest for improvements
          </p>
        </div>
        <button
          onClick={handleApprove}
          disabled={approved}
          className={`btn-primary transition-all ${approved ? 'opacity-80 cursor-default' : ''}`}
          style={approved ? { background: 'linear-gradient(135deg,#16a34a,#15803d)' } : {}}
        >
          <CheckCircle size={16} />
          {approved ? 'Canvas Approved ✓' : 'Approve Canvas'}
        </button>
      </div>

      {/* Canvas Grid */}
      <div className="space-y-3">
        {/* Row 1: Feature (full width) */}
        <CanvasSection {...sectionProps(0)} />

        {/* Row 2: Need | Market View | Scalability */}
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map(i => <CanvasSection key={CANVAS_SECTIONS[i].key} {...sectionProps(i)} />)}
        </div>

        {/* Row 3: Validation | Product Operating | Product Comms */}
        <div className="grid grid-cols-3 gap-3">
          {[4, 5, 6].map(i => <CanvasSection key={CANVAS_SECTIONS[i].key} {...sectionProps(i)} />)}
        </div>

        {/* Row 4: Pricing | Potential Risks | Compliance */}
        <div className="grid grid-cols-3 gap-3">
          {[7, 8, 9].map(i => <CanvasSection key={CANVAS_SECTIONS[i].key} {...sectionProps(i)} />)}
        </div>
      </div>

      {/* Bottom CTA */}
      {!approved && (
        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-gray-400">
            Happy with the canvas? Approve to continue to prototype generation.
          </p>
          <button onClick={handleApprove} className="btn-primary py-3 px-8">
            <CheckCircle size={18} />
            Approve Canvas & Continue
            <ArrowRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
