import React, { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { featuresApi } from '../../services/api';

export default function CommentPanel({ featureId, comments = [], onUpdate }) {
  const [text, setText]       = useState('');
  const [saving, setSaving]   = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    try {
      const res = await featuresApi.addComment(featureId, text.trim());
      onUpdate?.(res.data.comments);
      setText('');
    } catch (err) {
      console.error('Comment failed:', err);
    } finally {
      setSaving(false);
    }
  };

  const fmt = (iso) => {
    try { return new Date(iso).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }); }
    catch { return iso; }
  };

  return (
    <div className="mt-3 border-t border-gray-100 pt-3">
      <p className="text-xs font-semibold text-gray-500 mb-2 flex items-center gap-1">
        <MessageSquare size={11} /> Notes ({comments.length})
      </p>

      {/* Comment list */}
      <div className="space-y-2 max-h-32 overflow-y-auto mb-2">
        {comments.length === 0 && (
          <p className="text-xs text-gray-400 italic">No notes yet.</p>
        )}
        {[...comments].reverse().map(c => (
          <div key={c.id} className="bg-gray-50 rounded-lg px-3 py-2">
            <p className="text-xs text-gray-700">{c.text}</p>
            <p className="text-[10px] text-gray-400 mt-0.5">{c.author} · {fmt(c.createdAt)}</p>
          </div>
        ))}
      </div>

      {/* Add comment form */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Add a note…"
          className="flex-1 text-xs border border-gray-200 rounded-lg px-3 py-1.5
                     focus:outline-none focus:ring-2 focus:border-transparent"
          style={{ '--tw-ring-color': '#E8762C' }}
        />
        <button
          type="submit"
          disabled={saving || !text.trim()}
          className="p-1.5 rounded-lg text-white disabled:opacity-50 transition-colors"
          style={{ background: '#E8762C' }}
        >
          <Send size={12} />
        </button>
      </form>
    </div>
  );
}
