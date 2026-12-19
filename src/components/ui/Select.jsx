import React from 'react';

export function Select({
  label,
  id,
  className = '',
  wrapperClassName = '',
  children,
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
      <select
        id={id}
        className={`w-full min-h-[40px] px-3 py-1.5 text-sm bg-surface text-text-primary border border-border rounded-md transition-colors duration-150 focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 disabled:opacity-50 cursor-pointer ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
