import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Sparkles, Minimize2 } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const STEP_HINTS = {
  1: "Hi! I'm your UPI AI assistant. Describe your feature idea and I'll help you refine it before deep research.",
  2: "Research is running! I can answer questions about UPI architecture, regulations, or market dynamics.",
  3: "Your canvas is ready. Ask me to explain any section, suggest improvements, or clarify UPI concepts.",
  4: "Prototype generated! Ask me about UX best practices for UPI flows or how similar features work.",
  5: "Product comms are ready. I can help draft additional FAQs or clarify regulatory language.",
  6: "I can explain any RBI regulation or NPCI circular in plain language. Just ask!",
  7: "Deployment plan is ready! Ask me about technical integration, API specs, or UPI infrastructure.",
};

export default function FloatingAssistant() {
  const { currentStep, featureName, canvas, researchReport } = useAppContext();
  const [open, setOpen]       = useState(false);
  const [hasNotif, setHasNotif] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput]     = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  // Update greeting when step changes
  useEffect(() => {
    const hint = STEP_HINTS[currentStep];
    if (hint) {
      setMessages([{ role: 'assistant', text: hint }]);
      if (!open) setHasNotif(true);
    }
  }, [currentStep]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleOpen = () => { setOpen(true); setHasNotif(false); };

  const buildContext = () => {
    let ctx = '';
    if (featureName) ctx += `Current feature: ${featureName}\n`;
    if (canvas?.feature) ctx += `Feature summary: ${canvas.feature}\n`;
    if (canvas?.need) ctx += `Need: ${canvas.need}\n`;
    if (researchReport) ctx += `Research excerpt: ${researchReport.substring(0, 1200)}\n`;
    return ctx;
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const question = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: question }]);
    setLoading(true);

    try {
      const res = await fetch('/api/feature/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          featureName: featureName || 'UPI feature',
          question,
          faqContext: '',
          productDocExcerpt: buildContext(),
        }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: 'assistant', text: data.answer || "I'm not sure about that. Try rephrasing your question." }]);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', text: "Connection issue. Please check the backend is running." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">

      {/* Chat Panel */}
      {open && (
        <div className="w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden fade-in-up"
          style={{ height: 480 }}>

          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100"
            style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)' }}>
            <div className="w-8 h-8 rounded-full flex-center flex-shrink-0"
              style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}>
              <Sparkles size={14} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm">UPI AI Assistant</p>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 glow-pulse" />
                <span className="text-green-300 text-xs">Online • Step {currentStep}/7</span>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/60 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-all">
              <X size={15} />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-gray-50">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="w-6 h-6 rounded-full flex-center flex-shrink-0 mr-2 mt-0.5"
                    style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}>
                    <Sparkles size={10} className="text-white" />
                  </div>
                )}
                <div className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm leading-relaxed
                  ${msg.role === 'user'
                    ? 'text-white rounded-br-sm'
                    : 'bg-white text-gray-800 rounded-bl-sm border border-gray-100 shadow-sm'
                  }`}
                  style={msg.role === 'user' ? { background: 'linear-gradient(135deg,#E8762C,#f59e0b)' } : {}}>
                  {msg.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="w-6 h-6 rounded-full flex-center flex-shrink-0 mr-2"
                  style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}>
                  <Sparkles size={10} className="text-white" />
                </div>
                <div className="bg-white rounded-2xl rounded-bl-sm px-3 py-2.5 flex gap-1 border border-gray-100 shadow-sm">
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-400" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-400" />
                  <span className="typing-dot w-1.5 h-1.5 rounded-full bg-brand-400" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-gray-100 bg-white">
            <div className="flex gap-2">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
                placeholder="Ask about UPI, features, regulations…"
                className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-xl
                           focus:outline-none focus:ring-2 focus:ring-brand-200 focus:border-brand-300
                           bg-gray-50 placeholder-gray-400"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || loading}
                className="w-8 h-8 rounded-xl flex-center flex-shrink-0 disabled:opacity-40 transition-all"
                style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)' }}
              >
                <Send size={13} className="text-white" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bubble */}
      <button
        onClick={open ? () => setOpen(false) : handleOpen}
        className="w-14 h-14 rounded-full flex-center shadow-xl transition-all duration-300
                   hover:scale-110 active:scale-95 float"
        style={{ background: 'linear-gradient(135deg,#E8762C,#f59e0b)', boxShadow: '0 8px 24px rgba(232,118,44,0.5)' }}
      >
        {open
          ? <Minimize2 size={20} className="text-white" />
          : <MessageCircle size={22} className="text-white" />
        }
        {/* Notification dot */}
        {hasNotif && !open && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full
                           border-2 border-white notification-pop flex-center">
            <span className="text-white text-[8px] font-bold">!</span>
          </span>
        )}
      </button>
    </div>
  );
}
