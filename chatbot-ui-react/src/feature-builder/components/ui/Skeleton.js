import React from 'react';

export function SkeletonLine({ width = 'w-full', height = 'h-4' }) {
  return <div className={`skeleton rounded-lg ${width} ${height}`} />;
}

export function SkeletonBlock({ lines = 4 }) {
  const widths = ['w-full','w-5/6','w-full','w-4/5','w-full','w-3/4','w-full','w-5/6'];
  return (
    <div className="space-y-3">
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonLine key={i} width={widths[i % widths.length]} height="h-3.5" />
      ))}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-3">
      <div className="flex items-center gap-3 mb-4">
        <div className="skeleton w-8 h-8 rounded-lg" />
        <SkeletonLine width="w-1/3" height="h-4" />
      </div>
      <SkeletonBlock lines={5} />
    </div>
  );
}

export function SkeletonCanvas() {
  return (
    <div className="space-y-3 animate-pulse">
      {/* Feature row */}
      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <div className="skeleton h-4 w-24 rounded mb-3" />
        <SkeletonBlock lines={2} />
      </div>
      {/* 3-col rows */}
      {[0, 1, 2].map(row => (
        <div key={row} className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map(col => (
            <div key={col} className="bg-white rounded-xl border border-gray-100 p-4 space-y-2">
              <div className="skeleton h-3 w-20 rounded mb-3" />
              <SkeletonBlock lines={4} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
