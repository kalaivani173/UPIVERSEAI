import React from 'react';

const STATUS_CONFIG = {
  'Draft':          { bg: '#f1f5f9', color: '#64748b', dot: '#94a3b8',  border: '#e2e8f0' },
  'In Progress':    { bg: '#fffbeb', color: '#d97706', dot: '#f59e0b',  border: '#fde68a' },
  'Completed':      { bg: '#f0fdf4', color: '#16a34a', dot: '#22c55e',  border: '#bbf7d0' },
  'Exported':       { bg: '#fff7ed', color: '#E8762C', dot: '#E8762C',  border: '#fed7aa' },
  'Pending Review': { bg: '#faf5ff', color: '#9333ea', dot: '#a855f7',  border: '#e9d5ff' },
  'Deployed':       { bg: '#ecfdf5', color: '#059669', dot: '#10b981',  border: '#a7f3d0' },
};

export default function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG['Draft'];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border flex-shrink-0"
      style={{ background: cfg.bg, color: cfg.color, borderColor: cfg.border }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: cfg.dot }} />
      {status || 'Draft'}
    </span>
  );
}
