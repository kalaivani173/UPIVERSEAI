import React, { useState } from 'react';
import {
  FileText, Video, HelpCircle, Send, ArrowRight, Download,
  MessageSquare, Play, Sparkles, ChevronDown
} from 'lucide-react';
import { SkeletonCard } from '../ui/Skeleton';
import { AIThinkingBar } from '../ui/ProgressBar';

const TABS = [
  { id: 'productDoc',  label: 'Product Doc',  icon: FileText,      color: 'text-indigo-500' },
  { id: 'circular',   label: 'Circular',      icon: Send,          color: 'text-brand-500' },
  { id: 'faqs',       label: 'FAQs',          icon: HelpCircle,    color: 'text-emerald-500' },
  { id: 'videoScript',label: 'Video Scripts', icon: Video,         color: 'text-violet-500' },
  { id: 'chatbot',    label: 'Ask AI',        icon: MessageSquare, color: 'text-sky-500' },
];

/* ─── Markdown renderer ─────────────────────────────────── */
function MarkdownViewer({ content }) {
  if (!content) return <p className="text-gray-400 text-sm italic">Content not available.</p>;
  return (
    <div className="space-y-1">
      {content.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h3 key={i} className="text-sm font-bold text-gray-900 mt-5 mb-1 uppercase tracking-wide border-b border-gray-100 pb-1">{line.replace('### ', '')}</h3>;
        if (line.startsWith('## '))
          return <h2 key={i} className="text-base font-bold text-gray-900 mt-6 mb-2 pb-1 border-b-2 border-brand-100">{line.replace('## ', '')}</h2>;
        if (line.startsWith('# '))
          return <h1 key={i} className="text-xl font-bold text-gray-900 mb-4">{line.replace('# ', '')}</h1>;
        if (line.startsWith('- ') || line.startsWith('• '))
          return (
            <div key={i} className="flex gap-2 ml-3 mb-1">
              <span className="text-brand-400 mt-0.5 flex-shrink-0 text-xs">•</span>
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
        if (line.startsWith('**') && line.endsWith('**'))
          return <p key={i} className="font-semibold text-gray-800 mt-3 mb-1">{line.replace(/\*\*/g, '')}</p>;
        if (!line.trim() || line.startsWith('---')) return <div key={i} className="h-2" />;
        return <p key={i} className="text-sm text-gray-700 leading-relaxed">{line.replace(/\*\*(.*?)\*\*/g, '$1')}</p>;
      })}
    </div>
  );
}

/* ─── FAQ accordion ─────────────────────────────────────── */
function FAQList({ faqs }) {
  const [open, setOpen] = useState(null);
  if (!faqs?.length) return <p className="text-gray-400 text-sm italic">No FAQs generated.</p>;
  return (
    <div className="space-y-2">
      {faqs.map((faq, i) => (
        <div
          key={i}
          className={`border rounded-xl overflow-hidden transition-all duration-200
            ${open === i ? 'border-brand-300 shadow-sm' : 'border-gray-200 hover:border-gray-300'}`}
        >
          <button
            onClick={() => setOpen(open === i ? null : i)}
            className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-50 transition-all"
          >
            <span className="text-sm font-medium text-gray-800 pr-4">{faq.q}</span>
            <ChevronDown
              size={16}
              className={`text-gray-400 flex-shrink-0 transition-transform duration-200 ${open === i ? 'rotate-180 text-brand-400' : ''}`}
            />
          </button>
          {open === i && (
            <div className="px-4 pb-4 pt-1 bg-gray-50 border-t border-gray-100">
              <p className="text-sm text-gray-700 leading-relaxed">{faq.a}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ─── Inline chatbot (Product Comms tab) ─────────────────── */
function Chatbot({ featureName, faqs, productDoc }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: `Hi! I'm your ${featureName} assistant, trained on the product documentation and FAQs. Ask me anything!`,
    },
  ]);
  const [input, setInput]   = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = React.useRef(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const faqContext = faqs?.map(f => `Q: ${f.q}\nA: ${f.a}`).join('\n\n') || '';

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);
    try {
      const res = await fetch('/api/feature/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          featureName,
          question: userMsg,
          faqContext,
          productDocExcerpt: productDoc?.substring(0, 2000) || '',
        }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: 'assistant', text: data.answer || 'I don\'t have information on that. Please refer to the product documentation.' }]);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', text: 'Connection error. Please check that the backend is running.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[480px]">
      <div className="flex-1 overflow-y-auto space-y-3 mb-3 pr-1">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} gap-2`}>
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}>
                <Sparkles size={12} className="text-white" />
              </div>
            )}
            <div
              className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed
                ${msg.role === 'user'
                  ? 'text-white rounded-br-sm'
                  : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                }`}
              style={msg.role === 'user' ? { background: 'linear-gradient(135deg,#E8762C,#f59e0b)' } : {}}
            >
              {msg.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start gap-2">
            <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}>
              <Sparkles size={12} className="text-white" />
            </div>
            <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1.5">
              <span className="typing-dot w-2 h-2 rounded-full bg-gray-400" />
              <span className="typing-dot w-2 h-2 rounded-full bg-gray-400" />
              <span className="typing-dot w-2 h-2 rounded-full bg-gray-400" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="flex gap-2 mt-auto pt-3 border-t border-gray-100">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder={`Ask about ${featureName}…`}
          className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm
                     focus:outline-none focus:ring-2 focus:ring-brand-200 focus:border-brand-300 bg-gray-50"
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || loading}
          className="btn-primary py-2.5 px-4 disabled:opacity-40"
        >
          <Send size={15} />
        </button>
      </div>
    </div>
  );
}

/* ─── Main ProductComms component ────────────────────────── */
export default function ProductComms({
  featureName, comms, loading, onGenerate, onProceed
}) {
  const [activeTab, setActiveTab] = useState('productDoc');

  const handleDownload = (content, filename) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
  };

  /* Loading skeleton */
  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 fade-in-up">
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="skeleton h-7 w-72 rounded-xl mb-2" />
            <div className="skeleton h-4 w-48 rounded" />
          </div>
          <div className="skeleton h-10 w-44 rounded-xl" />
        </div>
        <div className="glass-card mb-5">
          <AIThinkingBar active />
          <p className="text-xs text-gray-400 mt-3 text-center">Generating product doc, circular, FAQs, and video scripts…</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  /* Not yet generated */
  if (!comms) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center fade-in-up">
        <div
          className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6"
          style={{ background: 'linear-gradient(135deg,rgba(232,118,44,0.1),rgba(245,158,11,0.1))' }}
        >
          <FileText size={32} className="text-brand-500" />
        </div>
        <div
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4 border"
          style={{ background: 'rgba(232,118,44,0.08)', borderColor: 'rgba(232,118,44,0.2)', color: '#C4601A' }}
        >
          <Sparkles size={11} /> AI-Generated Assets
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-3">Product Communications</h2>
        <p className="text-gray-500 mb-8 max-w-md mx-auto">
          Generate all product communication assets for <strong>{featureName}</strong>:
          product document, regulatory circular, FAQs, video scripts, and a trained AI chatbot.
        </p>
        <button onClick={onGenerate} className="btn-primary py-4 px-10 text-base">
          <Sparkles size={18} /> Generate All Comms
        </button>
      </div>
    );
  }

  /* Ready */
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 fade-in-up">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h2 className="text-2xl font-black text-gray-900">
            Product Comms — <span className="gradient-text">{featureName}</span>
          </h2>
          <p className="text-gray-500 text-sm mt-1">All communication assets are ready for review.</p>
        </div>
        <button onClick={onProceed} className="btn-primary">
          Continue to RBI Guidelines
          <ArrowRight size={16} />
        </button>
      </div>

      {/* Asset count pills */}
      <div className="flex flex-wrap gap-2 mb-5">
        {[
          { label: 'Product Doc', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
          { label: 'Circular', color: 'bg-orange-50 text-orange-700 border-orange-200' },
          { label: `${comms.faqs?.length || 0} FAQs`, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
          { label: 'Video Scripts', color: 'bg-violet-50 text-violet-700 border-violet-200' },
          { label: 'AI Chatbot', color: 'bg-sky-50 text-sky-700 border-sky-200' },
        ].map(p => (
          <span key={p.label} className={`text-xs font-semibold px-3 py-1 rounded-full border ${p.color}`}>✓ {p.label}</span>
        ))}
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 mb-5 flex-wrap">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200
                ${activeTab === tab.id ? 'tab-active' : 'tab-inactive'}`}
            >
              <Icon size={14} className={activeTab === tab.id ? '' : tab.color} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div className="glass-card">
        {activeTab === 'productDoc' && (
          <>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <FileText size={18} className="text-indigo-500" />
                <span className="font-bold text-gray-900">Product Document</span>
              </div>
              <button
                onClick={() => handleDownload(comms.productDoc, `${featureName.replace(/\s+/g, '-')}-product-doc.txt`)}
                className="btn-secondary text-sm py-1.5"
              >
                <Download size={13} /> Download
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto">
              <MarkdownViewer content={comms.productDoc} />
            </div>
          </>
        )}

        {activeTab === 'circular' && (
          <>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Send size={18} className="text-brand-500" />
                <span className="font-bold text-gray-900">Regulatory Circular</span>
              </div>
              <button
                onClick={() => handleDownload(comms.circular, `${featureName.replace(/\s+/g, '-')}-circular.txt`)}
                className="btn-secondary text-sm py-1.5"
              >
                <Download size={13} /> Download
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto">
              <MarkdownViewer content={comms.circular} />
            </div>
          </>
        )}

        {activeTab === 'faqs' && (
          <>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <HelpCircle size={18} className="text-emerald-500" />
                <span className="font-bold text-gray-900">FAQs</span>
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold">{comms.faqs?.length || 0}</span>
              </div>
              <button
                onClick={() => handleDownload(
                  comms.faqs?.map(f => `Q: ${f.q}\nA: ${f.a}`).join('\n\n') || '',
                  `${featureName.replace(/\s+/g, '-')}-faqs.txt`
                )}
                className="btn-secondary text-sm py-1.5"
              >
                <Download size={13} /> Download
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto">
              <FAQList faqs={comms.faqs} />
            </div>
          </>
        )}

        {activeTab === 'videoScript' && (
          <>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Play size={18} className="text-violet-500" />
                <span className="font-bold text-gray-900">Video Scripts</span>
              </div>
              <button
                onClick={() => handleDownload(comms.videoScript, `${featureName.replace(/\s+/g, '-')}-video-scripts.txt`)}
                className="btn-secondary text-sm py-1.5"
              >
                <Download size={13} /> Download
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto">
              <MarkdownViewer content={comms.videoScript} />
            </div>
          </>
        )}

        {activeTab === 'chatbot' && (
          <>
            <div className="flex items-center gap-3 pb-4 mb-4 border-b border-gray-100">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}>
                <Sparkles size={14} className="text-white" />
              </div>
              <div>
                <span className="font-bold text-gray-900">{featureName} AI Assistant</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                  <span className="text-xs text-green-600 font-medium">Trained on Product Doc & FAQs</span>
                </div>
              </div>
            </div>
            <Chatbot featureName={featureName} faqs={comms.faqs} productDoc={comms.productDoc} />
          </>
        )}
      </div>
    </div>
  );
}
