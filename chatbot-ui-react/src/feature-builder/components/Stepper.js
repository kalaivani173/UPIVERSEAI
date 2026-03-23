import React from 'react';
import { Check, Lightbulb, Search, LayoutGrid, Code2, Megaphone, Shield, Rocket, Package } from 'lucide-react';

const STEPS = [
  { id: 1, label: 'Feature Input',   icon: Lightbulb },
  { id: 2, label: 'Deep Research',   icon: Search },
  { id: 3, label: 'Product Canvas',  icon: LayoutGrid },
  { id: 4, label: 'Prototype',       icon: Code2 },
  { id: 5, label: 'Product Comms',   icon: Megaphone },
  { id: 6, label: 'RBI Guidelines',  icon: Shield },
  { id: 7, label: 'Deployment',      icon: Rocket },
  { id: 8, label: 'Product Kit',     icon: Package },
];

export default function Stepper({ currentStep }) {
  return (
    <div className="glass-nav sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          {STEPS.map((step, idx) => {
            const Icon   = step.icon;
            const done   = step.id < currentStep;
            const active = step.id === currentStep;

            return (
              <React.Fragment key={step.id}>
                {/* Step node */}
                <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
                  <div className={`
                    w-9 h-9 rounded-full flex items-center justify-center
                    transition-all duration-400 flex-shrink-0
                    ${done   ? 'step-badge-done' : ''}
                    ${active ? 'step-badge-active' : ''}
                    ${!done && !active ? 'step-badge-future' : ''}
                  `}>
                    {done
                      ? <Check size={15} strokeWidth={3} />
                      : <Icon size={15} strokeWidth={active ? 2.5 : 1.8} />
                    }
                  </div>
                  <span className={`
                    text-xs font-medium hidden sm:block whitespace-nowrap
                    transition-all duration-300
                    ${active ? 'text-brand-600 font-semibold' : done ? 'text-green-600' : 'text-gray-400'}
                  `}>
                    {step.label}
                  </span>
                </div>

                {/* Animated connector */}
                {idx < STEPS.length - 1 && (
                  <div className="flex-1 mx-2 h-0.5 bg-gray-200 rounded-full overflow-hidden relative">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{
                        width: done ? '100%' : active ? '50%' : '0%',
                        background: done
                          ? 'linear-gradient(90deg,#22c55e,#16a34a)'
                          : 'linear-gradient(90deg,#E8762C,#f59e0b)',
                      }}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
