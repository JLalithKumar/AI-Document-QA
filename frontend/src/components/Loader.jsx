import React from 'react';

export default function Loader({ size = 'md', label = 'Loading...' }) {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  };

  return (
    <div className="flex flex-col items-center justify-center space-y-3 py-6">
      <div
        className={`${sizeClasses[size] || sizeClasses.md} border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin`}
      />
      {label && <p className="text-xs text-slate-400 font-medium tracking-wide">{label}</p>}
    </div>
  );
}
