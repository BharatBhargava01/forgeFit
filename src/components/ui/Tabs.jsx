import React from 'react';

export function Tabs({ items, value, onChange, className = '' }) {
  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-1 p-1 bg-surface-subtle border border-border rounded-md ${className}`}
    >
      {items.map((item) => {
        const active = value === item.value;
        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer ${
              active
                ? 'bg-surface text-text-primary border border-border'
                : 'text-text-secondary hover:text-text-primary border border-transparent'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
