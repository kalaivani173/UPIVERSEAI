import React, { useState } from 'react';
import { Sparkles, ArrowRight, Lightbulb, Zap } from 'lucide-react';

const EXAMPLES = [
  { name: 'UPI SBMD / Reserve Pay', tag: 'Block & Debit', color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
    desc: 'UPI Single Block Multiple Debits allows customers to block funds in their bank accounts for a merchant. Debits are initiated by the service provider as and when required until the blocked funds are exhausted or the mandate is cancelled. Use cases include e-commerce delivery, hotel bookings, and IPO applications.' },
  { name: 'UPI Lite Auto Top-Up', tag: 'Wallet', color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    desc: 'UPI Lite Auto Top-Up automatically refills a user\'s UPI Lite on-device wallet when balance falls below a defined threshold, ensuring seamless low-value offline payments without manual intervention.' },
  { name: 'UPI Circle for Business', tag: 'Delegation', color: 'text-violet-600 bg-violet-50 border-violet-200',
    desc: 'Extend UPI Circle delegated payments to business use cases, allowing business owners to delegate payment authority to employees or accountants with configurable spending limits, categories, and approval workflows.' },
];

export default function FeatureInput({ onSubmit, loading }) {
  const [featureName, setFeatureName]           = useState('');
  const [featureDescription, setFeatureDescription] = useState('');
  const [focused, setFocused]                   = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (featureName.trim() && featureDescription.trim().length > 10)
      onSubmit({ featureName: featureName.trim(), featureDescription: featureDescription.trim() });
  };

  const isValid = featureName.trim().length > 0 && featureDescription.trim().length > 10;

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 fade-in-up">

      {/* Hero Header */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-4
                        border" style={{ background:'rgba(232,118,44,0.08)', borderColor:'rgba(232,118,44,0.2)', color:'#C4601A' }}>
          <Sparkles size={12} /> AI-Powered Product Development
        </div>
        <h1 className="text-4xl font-black text-gray-900 mb-3 leading-tight">
          What are we <span className="gradient-text">building?</span>
        </h1>
        <p className="text-gray-500 text-base max-w-md mx-auto">
          Describe your UPI feature idea. Our AI will research, validate, prototype, and document it for you.
        </p>
      </div>

      {/* Form Card */}
      <div className="glass-card space-y-5">
        {/* Feature Name */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">
            Feature Name
          </label>
          <input
            type="text"
            value={featureName}
            onChange={e => setFeatureName(e.target.value)}
            onFocus={() => setFocused('name')}
            onBlur={() => setFocused(null)}
            placeholder="e.g. UPI Reserve Pay, UPI Lite Auto Top-Up"
            className="form-input text-base font-medium"
            disabled={loading}
          />
        </div>

        {/* Feature Description */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-2">
            Feature Description
            <span className="ml-2 text-xs font-normal text-gray-400">Tell the AI everything — the more detail, the better the research</span>
          </label>
          <textarea
            value={featureDescription}
            onChange={e => setFeatureDescription(e.target.value)}
            onFocus={() => setFocused('desc')}
            onBlur={() => setFocused(null)}
            placeholder="Describe the feature in detail — what it does, who it's for, the problem it solves, how it works, which UPI participants are involved…"
            rows={6}
            className="form-input resize-none"
            disabled={loading}
          />
          <div className="flex items-center justify-between mt-1.5">
            <p className="text-xs text-gray-400">{featureDescription.length} characters</p>
            {featureDescription.length > 100 && (
              <p className="text-xs text-green-600 font-medium flex items-center gap-1">
                <Zap size={10} /> Good detail level
              </p>
            )}
          </div>
        </div>

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={!isValid || loading}
          className="btn-primary w-full justify-center py-4 text-base"
        >
          {loading ? (
            <>
              <svg className="spinner w-5 h-5" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 70" strokeLinecap="round"/>
              </svg>
              Starting Deep Research…
            </>
          ) : (
            <>
              <Sparkles size={18} />
              Start Deep Research
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </div>

      {/* Examples */}
      <div className="mt-8">
        <div className="flex items-center gap-2 mb-4">
          <Lightbulb size={14} className="text-brand-500" />
          <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Try an example</span>
        </div>
        <div className="space-y-2.5">
          {EXAMPLES.map(ex => (
            <button
              key={ex.name}
              onClick={() => { setFeatureName(ex.name); setFeatureDescription(ex.desc); }}
              disabled={loading}
              className="w-full text-left p-4 rounded-xl border bg-white hover:shadow-md
                         transition-all duration-200 group hover:-translate-y-0.5"
              style={{ borderColor: '#e5e7eb' }}
            >
              <div className="flex items-center gap-3 mb-1">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${ex.color}`}>{ex.tag}</span>
                <span className="font-semibold text-gray-900 text-sm group-hover:text-brand-600 transition-colors">{ex.name}</span>
              </div>
              <p className="text-xs text-gray-500 line-clamp-2 ml-0">{ex.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
