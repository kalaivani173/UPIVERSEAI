import React from 'react';
import {
  Lightbulb, LayoutGrid, Globe, Shield, Rocket, Package, Cpu, Loader2, CheckCircle2, Circle, Zap
} from 'lucide-react';

// Visible steps only — Deep Research (2) and Product Comms (5) run silently in background
const STEPS = [
  { id: 1, label: 'Feature Input',    sub: 'Define what to build',      icon: Lightbulb  },
  { id: 3, label: 'Product Canvas',   sub: 'Validate & refine',          icon: LayoutGrid },
  { id: 4, label: 'Prototype',        sub: 'Lovable preview',            icon: Globe      },
  { id: 6, label: 'RBI Compliance',   sub: 'Regulatory check',           icon: Shield     },
  { id: 7, label: 'Tech Plan',        sub: 'APIs, XSD & deployment',     icon: Rocket     },
  { id: 8, label: 'Product Kit',      sub: 'Docs, tests, XSD & more',    icon: Package    },
  { id: 9, label: 'Dev Execution',    sub: 'Apply & test in UPISim',     icon: Cpu        },
];

function StatusDot({ status }) {
  if (status === 'loading')
    return <Loader2 size={13} className="animate-spin flex-shrink-0" style={{ color: '#2dd4bf' }} />;
  if (status === 'done')
    return <CheckCircle2 size={13} className="flex-shrink-0" style={{ color: '#34d399' }} />;
  if (status === 'error')
    return <Circle size={13} className="flex-shrink-0" style={{ color: '#f87171' }} />;
  return <Circle size={13} className="flex-shrink-0" style={{ color: 'rgba(255,255,255,0.15)' }} />;
}

export default function BuildSidebar({ featureName, selectedStep, stepStatus, onSelect }) {
  // Show deep research status as a sub-pill when running
  const researchStatus = stepStatus[2] || 'idle';

  return (
    <aside
      className="flex flex-col h-full"
      style={{ width: 240, background: '#0b1628', borderRight: '1px solid rgba(255,255,255,0.06)' }}
    >
      {/* Brand */}
      <div className="px-4 pt-5 pb-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="flex items-center gap-2.5 mb-3">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#E8762C,#d4621a)' }}
          >
            <Zap size={16} className="text-white" />
          </div>
          <div>
            <div className="font-black text-white text-sm leading-none">BuildFrame</div>
            <div className="text-[10px] font-semibold tracking-widest uppercase mt-0.5"
                 style={{ color: 'rgba(255,255,255,0.35)' }}>
              Product Build Framework
            </div>
          </div>
        </div>

        {featureName && (
          <div
            className="rounded-lg px-3 py-2 mb-2"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider mb-0.5"
                 style={{ color: 'rgba(255,255,255,0.35)' }}>Building</div>
            <div className="text-xs font-bold text-white truncate">{featureName}</div>
          </div>
        )}

        {/* Deep Research running pill */}
        {researchStatus === 'loading' && (
          <div
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg"
            style={{ background: 'rgba(45,212,191,0.08)', border: '1px solid rgba(45,212,191,0.2)' }}
          >
            <Loader2 size={11} className="animate-spin flex-shrink-0" style={{ color: '#2dd4bf' }} />
            <span className="text-[10px] font-semibold" style={{ color: '#2dd4bf' }}>
              Deep research running…
            </span>
          </div>
        )}
        {researchStatus === 'done' && featureName && (
          <div
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg"
            style={{ background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.15)' }}
          >
            <CheckCircle2 size={11} className="flex-shrink-0" style={{ color: '#34d399' }} />
            <span className="text-[10px] font-semibold" style={{ color: '#34d399' }}>
              Research complete
            </span>
          </div>
        )}
      </div>

      {/* Steps */}
      <nav className="flex-1 overflow-y-auto py-3 px-2">
        {STEPS.map(step => {
          const Icon      = step.icon;
          const status    = stepStatus[step.id] || 'idle';
          const isActive  = selectedStep === step.id;
          const isDone    = status === 'done';
          const isLoading = status === 'loading';
          const canClick  = step.id === 1 || status !== 'idle';

          return (
            <button
              key={step.id}
              onClick={() => canClick && onSelect(step.id)}
              disabled={!canClick}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl mb-1 text-left transition-all"
              style={{
                background: isActive
                  ? 'rgba(45,212,191,0.12)'
                  : isLoading
                  ? 'rgba(45,212,191,0.06)'
                  : 'transparent',
                border: isActive
                  ? '1px solid rgba(45,212,191,0.25)'
                  : '1px solid transparent',
                opacity: canClick ? 1 : 0.35,
                cursor: canClick ? 'pointer' : 'default',
              }}
            >
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{
                  background: isActive
                    ? 'rgba(45,212,191,0.2)'
                    : isDone
                    ? 'rgba(52,211,153,0.15)'
                    : 'rgba(255,255,255,0.06)',
                }}
              >
                <Icon
                  size={14}
                  style={{
                    color: isActive ? '#2dd4bf' : isDone ? '#34d399' : 'rgba(255,255,255,0.45)',
                  }}
                />
              </div>

              <div className="flex-1 min-w-0">
                <div
                  className="text-xs font-bold leading-tight truncate"
                  style={{ color: isActive ? '#2dd4bf' : isDone ? '#f0fdf4' : 'rgba(255,255,255,0.7)' }}
                >
                  {step.label}
                </div>
                <div
                  className="text-[10px] font-medium truncate mt-0.5"
                  style={{ color: 'rgba(255,255,255,0.3)' }}
                >
                  {step.sub}
                </div>
              </div>

              <StatusDot status={status} />
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
