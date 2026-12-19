import React from 'react';

export function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse bg-surface-subtle rounded-md ${className}`}
      aria-hidden="true"
    />
  );
}
