import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus, RefreshCw, Zap, LayoutGrid, TrendingUp,
  CheckCircle, Clock, Send, AlertCircle
} from 'lucide-react';
import FeatureCard from './FeatureCard';
import FilterBar from './FilterBar';
import { featuresApi, featureApi } from '../../services/api';

const STAT_CONFIG = [
  { key: 'total',      label: 'Total Features',  icon: LayoutGrid,   color: '#60a5fa', bg: 'rgba(96,165,250,0.12)'  },
  { key: 'inProgress', label: 'In Progress',      icon: Clock,        color: '#fbbf24', bg: 'rgba(251,191,36,0.12)'  },
  { key: 'completed',  label: 'Completed',        icon: CheckCircle,  color: '#34d399', bg: 'rgba(52,211,153,0.12)'  },
  { key: 'exported',   label: 'Exported to NPCI', icon: Send,         color: '#E8762C', bg: 'rgba(232,118,44,0.12)'  },
];

function StatCard({ config, value }) {
  const Icon = config.icon;
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl border"
      style={{ background: config.bg, borderColor: `${config.color}30` }}
    >
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: `${config.color}22` }}
      >
        <Icon size={16} style={{ color: config.color }} />
      </div>
      <div>
        <div className="text-xl font-black leading-none" style={{ color: config.color }}>{value}</div>
        <div className="text-[11px] font-medium mt-0.5" style={{ color: 'rgba(255,255,255,0.55)' }}>{config.label}</div>
      </div>
    </div>
  );
}

function EmptyState({ onNew }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div
        className="w-20 h-20 rounded-2xl flex items-center justify-center mb-5 shadow-lg"
        style={{ background: 'linear-gradient(135deg,#0F1935,#1e3a5f)' }}
      >
        <Zap size={32} className="text-white" />
      </div>
      <h3 className="text-lg font-black text-gray-900 mb-2">No features yet</h3>
      <p className="text-sm text-gray-500 mb-6 max-w-xs leading-relaxed">
        Start building your first UPI feature spec with AI-powered guidance across 8 structured steps.
      </p>
      <button
        onClick={onNew}
        className="flex items-center gap-2 text-sm font-bold text-white px-6 py-2.5 rounded-xl shadow-md transition-opacity hover:opacity-90"
        style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}
      >
        <Plus size={15} /> Start New Feature
      </button>
    </div>
  );
}

export default function FeatureDashboard({ onLoadFeature, onNewFeature }) {
  const [features,  setFeatures]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState('');
  const [status,    setStatus]    = useState('All');
  const [error,     setError]     = useState(null);

  const loadFeatures = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (status && status !== 'All') params.status = status;
      if (search) params.search = search;
      const res = await featuresApi.list(params);
      setFeatures(res.data.features || []);
    } catch {
      setError('Could not load features. Is the backend running?');
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => { loadFeatures(); }, [loadFeatures]);

  const handleDelete = (id) => setFeatures(prev => prev.filter(f => f.id !== id));

  const handleExport = async (feature) => {
    try {
      const payload = {
        featureName:        feature.featureName,
        featureDescription: feature.featureDescription,
        canvas:             feature.canvas        || {},
        researchReport:     feature.researchReport || '',
        comms:              feature.comms          || {},
        guidelines:         feature.guidelines     || '',
        deployment:         feature.deployment     || '',
        apiSpecs:           feature.apiSpecs       || '',
        messageDumps:       feature.messageDumps   || '',
        xsdSchema:          feature.xsdSchema      || '',
        exportMode:         'manual',
        ...(feature.crId ? { parentCrId: feature.crId } : {}),
      };
      const res = await featureApi.exportToAgent(payload);
      if (res.data.success) {
        const crId = res.data.changeRequestId;
        await featuresApi.update(feature.id, { crId, exportedAt: new Date().toISOString() });
        setFeatures(prev => prev.map(f =>
          f.id === feature.id ? { ...f, crId, status: 'Exported' } : f
        ));
        alert(`Exported! Change Request: ${crId}`);
      }
    } catch (err) {
      alert(`Export failed: ${err.response?.data?.detail || err.message}`);
    }
  };

  const filtered = search
    ? features.filter(f =>
        f.featureName?.toLowerCase().includes(search.toLowerCase()) ||
        f.featureDescription?.toLowerCase().includes(search.toLowerCase()))
    : features;

  const stats = {
    total:      features.length,
    inProgress: features.filter(f => f.status === 'In Progress' || f.status === 'Draft').length,
    completed:  features.filter(f => f.status === 'Completed').length,
    exported:   features.filter(f => f.status === 'Exported' || f.status === 'Deployed').length,
  };

  return (
    <div className="min-h-screen" style={{ background: '#f1f5f9' }}>

      {/* ── Enterprise Header ── */}
      <header style={{ background: 'linear-gradient(135deg,#0F1935 0%,#162A4A 60%,#1a3358 100%)' }}>
        <div className="max-w-7xl mx-auto px-6 pt-6 pb-5">

          {/* Brand row */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg"
                style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}
              >
                <Zap size={18} className="text-white" />
              </div>
              <div>
                <div className="font-black text-white text-base tracking-tight leading-none">UPIVerse</div>
                <div className="text-[11px] font-semibold tracking-widest uppercase mt-0.5" style={{ color: 'rgba(255,255,255,0.4)' }}>
                  Feature Command Centre
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={loadFeatures}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-all"
                style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.7)', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                <RefreshCw size={12} /> Refresh
              </button>
              <button
                onClick={onNewFeature}
                className="flex items-center gap-2 text-xs font-bold text-white px-4 py-2 rounded-lg shadow-md transition-opacity hover:opacity-90"
                style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}
              >
                <Plus size={13} /> New Feature
              </button>
            </div>
          </div>

          {/* Stat cards row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {STAT_CONFIG.map(cfg => (
              <StatCard key={cfg.key} config={cfg} value={stats[cfg.key]} />
            ))}
          </div>
        </div>

        {/* Sub-header strip */}
        <div style={{ background: 'rgba(0,0,0,0.2)', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp size={13} style={{ color: '#E8762C' }} />
              <span className="text-xs font-semibold" style={{ color: 'rgba(255,255,255,0.6)' }}>
                {filtered.length} feature{filtered.length !== 1 ? 's' : ''} · AI-powered UPI product design
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Main content ── */}
      <main className="max-w-7xl mx-auto px-6 py-6">

        {/* Filter bar */}
        <FilterBar
          search={search}
          onSearch={setSearch}
          status={status}
          onStatus={setStatus}
          total={filtered.length}
        />

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-6 text-sm text-red-700">
            <AlertCircle size={15} /> {error}
          </div>
        )}

        {/* Loading skeletons */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1,2,3].map(i => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 h-52 animate-pulse" />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && filtered.length === 0 && <EmptyState onNew={onNewFeature} />}

        {/* Feature grid */}
        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map(feature => (
              <FeatureCard
                key={feature.id}
                feature={feature}
                onContinue={onLoadFeature}
                onView={onLoadFeature}
                onDelete={handleDelete}
                onExport={handleExport}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
