import React from 'react';

export function Input({
  label,
  id,
  error,
  className = '',
  wrapperClassName = '',
  numeric = false,
  ...props
}) {
  return (
    <div className={`space-y-1 ${wrapperClassName}`}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-text-secondary"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full min-h-[40px] px-3 py-1.5 text-sm bg-surface text-text-primary border border-border rounded-md placeholder:text-text-muted transition-colors duration-150 focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 disabled:opacity-50 ${numeric ? 'tabular-nums' : ''} ${error ? 'border-danger focus:border-danger' : ''} ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
