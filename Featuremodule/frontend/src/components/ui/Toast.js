import React, { useEffect, useState } from 'react';
import { CheckCircle, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';

const CONFIG = {
  success: { icon: CheckCircle,    bg: 'bg-white',   border: 'border-green-400',  icon_cls: 'text-green-500',  bar: 'bg-green-400' },
  error:   { icon: AlertCircle,    bg: 'bg-white',   border: 'border-red-400',    icon_cls: 'text-red-500',    bar: 'bg-red-400'   },
  info:    { icon: Info,           bg: 'bg-white',   border: 'border-blue-400',   icon_cls: 'text-blue-500',   bar: 'bg-blue-400'  },
  warning: { icon: AlertTriangle,  bg: 'bg-white',   border: 'border-amber-400',  icon_cls: 'text-amber-500',  bar: 'bg-amber-400' },
};

function ToastItem({ toast }) {
  const { removeToast } = useToast();
  const [visible, setVisible] = useState(false);
  const cfg = CONFIG[toast.type] || CONFIG.info;
  const Icon = cfg.icon;

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 10);
    return () => clearTimeout(t);
  }, []);

  const dismiss = () => {
    setVisible(false);
    setTimeout(() => removeToast(toast.id), 300);
  };

  return (
    <div
      className={`flex items-start gap-3 p-4 rounded-xl border-l-4 shadow-xl
        ${cfg.bg} ${cfg.border} max-w-sm w-full pointer-events-auto
        transition-all duration-300 ease-out
        ${visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'}`}
    >
      <Icon size={18} className={`${cfg.icon_cls} flex-shrink-0 mt-0.5`} />
      <p className="text-sm text-gray-800 font-medium flex-1 leading-snug">{toast.message}</p>
      <button onClick={dismiss} className="text-gray-300 hover:text-gray-500 flex-shrink-0">
        <X size={15} />
      </button>
      {/* Progress bar */}
      {toast.duration > 0 && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-b-xl overflow-hidden">
          <div
            className={`h-full ${cfg.bar} origin-left`}
            style={{ animation: `shrinkWidth ${toast.duration}ms linear forwards` }}
          />
        </div>
      )}
    </div>
  );
}

export function ToastContainer() {
  const { toasts } = useToast();
  return (
    <div className="fixed top-4 right-4 z-[200] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div key={t.id} className="relative">
          <ToastItem toast={t} />
        </div>
      ))}
    </div>
  );
}
