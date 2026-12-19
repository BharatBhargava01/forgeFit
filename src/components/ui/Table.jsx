import React from 'react';

export function Table({ className = '', children }) {
  return (
    <div className="w-full overflow-x-auto border border-border rounded-lg bg-surface">
      <table className={`w-full border-collapse text-left text-sm ${className}`}>
        {children}
      </table>
    </div>
  );
}

export function TableHead({ children }) {
  return (
    <thead className="bg-surface-subtle border-b border-border text-xs font-medium text-text-muted">
      {children}
    </thead>
  );
}

export function TableBody({ children }) {
  return <tbody className="divide-y divide-border">{children}</tbody>;
}

export function TableRow({ className = '', children, ...props }) {
  return (
    <tr
      className={`transition-colors duration-100 hover:bg-surface-subtle/60 ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableHeader({ className = '', align = 'left', children }) {
  const alignCls = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
  return (
    <th className={`py-2.5 px-3 font-medium whitespace-nowrap ${alignCls} ${className}`}>
      {children}
    </th>
  );
}

export function TableCell({ className = '', align = 'left', numeric = false, children }) {
  const alignCls = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
  return (
    <td className={`py-2.5 px-3 text-text-primary ${alignCls} ${numeric ? 'tabular-nums' : ''} ${className}`}>
      {children}
    </td>
  );
}
