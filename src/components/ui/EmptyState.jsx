import React from 'react';

export function EmptyState({ title, description, action, icon: Icon }) {
  return (
    <div className="border border-border rounded-lg bg-surface p-8 text-center">
      {Icon && (
        <div className="mx-auto mb-3 w-8 h-8 rounded-md bg-surface-subtle border border-border flex items-center justify-center text-text-muted">
          <Icon className="w-4 h-4" strokeWidth={1.75} />
        </div>
      )}
      <p className="text-sm font-medium text-text-primary">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-text-muted max-w-sm mx-auto">{description}</p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
