import React from 'react';
import { Search } from 'lucide-react';

const STATUSES = ['All', 'Draft', 'In Progress', 'Completed', 'Exported', 'Deployed'];

export default function FilterBar({ search, onSearch, status, onStatus, total }) {
  return (
    <div className="flex flex-wrap items-center gap-3 mb-6">
      {/* Search */}
      <div className="relative flex-1 min-w-56">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={e => onSearch(e.target.value)}
          placeholder="Search features…"
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl
                     focus:outline-none focus:ring-2 focus:border-transparent bg-white shadow-sm"
          style={{ '--tw-ring-color': '#E8762C22' }}
        />
      </div>

      {/* Status chips */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {STATUSES.map(s => (
          <button
            key={s}
            onClick={() => onStatus(s)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all"
            style={
              status === s
                ? { background: '#0F1935', color: '#fff', borderColor: '#0F1935' }
                : { background: '#fff', color: '#64748b', borderColor: '#e2e8f0' }
            }
          >
            {s}
          </button>
        ))}
      </div>

      {/* Count badge */}
      <span
        className="text-xs font-bold px-3 py-1.5 rounded-lg ml-auto"
        style={{ background: 'rgba(232,118,44,0.1)', color: '#E8762C' }}
      >
        {total} feature{total !== 1 ? 's' : ''}
      </span>
    </div>
  );
}
