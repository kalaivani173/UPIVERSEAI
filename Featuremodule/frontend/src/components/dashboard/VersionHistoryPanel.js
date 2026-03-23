import React, { useState } from 'react';
import { History, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { featuresApi } from '../../services/api';

export default function VersionHistoryPanel({ featureId, versionHistory = [], onRestore }) {
  const [open,     setOpen]     = useState(false);
  const [loading,  setLoading]  = useState(null); // version number being restored

  const handleRestore = async (version) => {
    if (!window.confirm(`Restore canvas to version ${version}? Current unsaved changes will be lost.`)) return;
    setLoading(version);
    try {
      const res = await featuresApi.restore(featureId, version);
      onRestore?.(res.data.feature);
    } catch (err) {
      console.error('Restore failed:', err);
    } finally {
      setLoading(null);
    }
  };

  const fmt = (iso) => {
    try { return new Date(iso).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }); }
    catch { return iso; }
  };

  if (versionHistory.length === 0) return null;

  return (
    <div className="mt-2 border-t border-gray-100 pt-2">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 font-medium"
      >
        <History size={11} />
        Version History ({versionHistory.length})
        {open ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
      </button>

      {open && (
        <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto">
          {[...versionHistory].reverse().map(entry => (
            <div key={entry.version} className="flex items-start justify-between bg-gray-50 rounded-lg px-3 py-2 gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold text-gray-700">
                  v{entry.version} {entry.restoredFrom ? `(restored from v${entry.restoredFrom})` : ''}
                </p>
                <p className="text-[10px] text-gray-500">{fmt(entry.changedAt)}</p>
                <p className="text-[10px] text-gray-400 truncate">
                  Changed: {(entry.fields_changed || []).join(', ')}
                </p>
              </div>
              <button
                onClick={() => handleRestore(entry.version)}
                disabled={loading === entry.version}
                className="flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded border
                           border-gray-200 text-gray-600 hover:bg-white hover:border-gray-300
                           disabled:opacity-50 transition-colors flex-shrink-0"
              >
                <RotateCcw size={9} />
                {loading === entry.version ? '…' : 'Restore'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
