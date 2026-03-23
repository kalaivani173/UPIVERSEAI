import React from 'react';

const STEP_LABELS = ['Research', 'Canvas', 'Prototype', 'Comms', 'RBI', 'Deploy', 'Tech'];

export default function StepProgressBar({ completedSteps = [], currentStep = 1 }) {
  return (
    <div className="flex items-center gap-1 w-full">
      {[1,2,3,4,5,6,7].map((step, idx) => {
        const done    = completedSteps.includes(step);
        const current = currentStep === step && !done;
        return (
          <React.Fragment key={step}>
            <div className="flex flex-col items-center gap-0.5 flex-1">
              <div
                title={STEP_LABELS[idx]}
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold transition-all
                  ${done    ? 'bg-green-500 text-white shadow-sm' :
                    current ? 'ring-2 text-white shadow-sm' :
                              'bg-gray-100 text-gray-400'}`}
                style={current ? { background: '#E8762C', ringColor: '#E8762C' } : {}}
              >
                {done ? '✓' : step}
              </div>
            </div>
            {idx < 6 && (
              <div className={`h-0.5 flex-1 rounded-full transition-all ${done ? 'bg-green-400' : 'bg-gray-150'}`}
                   style={{ background: done ? '#4ade80' : '#e5e7eb' }} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
