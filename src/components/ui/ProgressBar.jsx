import React from 'react';

const BAR_COLORS = {
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  neutral: 'bg-text-secondary',
};

export function ProgressBar({ value = 0, max = 100, tone = 'accent', className = '' }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={max}
      className={`w-full h-1.5 bg-surface-subtle rounded-sm overflow-hidden ${className}`}
    >
      <div
        className={`h-full transition-all duration-150 ${BAR_COLORS[tone] || BAR_COLORS.accent}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
