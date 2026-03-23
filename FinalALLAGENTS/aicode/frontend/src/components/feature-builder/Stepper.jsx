import { Check, Lightbulb, Search, LayoutGrid, Code2, Megaphone, Shield, Rocket } from 'lucide-react'

const STEPS = [
  { id: 1, label: 'Feature Input',  icon: Lightbulb },
  { id: 2, label: 'Deep Research',  icon: Search },
  { id: 3, label: 'Canvas',         icon: LayoutGrid },
  { id: 4, label: 'Prototype',      icon: Code2 },
  { id: 5, label: 'Product Comms',  icon: Megaphone },
  { id: 6, label: 'RBI Check',      icon: Shield },
  { id: 7, label: 'Deployment',     icon: Rocket },
]

export default function Stepper({ currentStep }) {
  return (
    <div className="glass-nav sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          {STEPS.map((step, idx) => {
            const Icon   = step.icon
            const done   = step.id < currentStep
            const active = step.id === currentStep
            return (
              <div key={step.id} className="flex items-center flex-1">
                <div className="flex flex-col items-center gap-1 flex-shrink-0">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300
                    ${done ? 'step-badge-done' : active ? 'step-badge-active' : 'step-badge-future'}`}>
                    {done
                      ? <Check size={14} strokeWidth={3} />
                      : <Icon size={14} strokeWidth={active ? 2.5 : 1.8} />
                    }
                  </div>
                  <span className={`text-[10px] font-medium hidden sm:block whitespace-nowrap transition-all duration-200
                    ${active ? 'text-brand-600 font-semibold' : done ? 'text-green-600' : 'text-gray-400'}`}>
                    {step.label}
                  </span>
                </div>
                {idx < STEPS.length - 1 && (
                  <div className="flex-1 mx-1.5 h-0.5 bg-gray-200 rounded-full overflow-hidden relative">
                    <div className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{
                        width: done ? '100%' : active ? '50%' : '0%',
                        background: done
                          ? 'linear-gradient(90deg,#22c55e,#16a34a)'
                          : 'linear-gradient(90deg,#E8762C,#f59e0b)',
                      }} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
