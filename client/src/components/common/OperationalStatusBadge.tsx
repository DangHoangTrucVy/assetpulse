import React from 'react';
import { OPERATIONAL_STATUS_META } from '../../constants/enums';
import type { OperationalStatus } from '../../types';

interface Props {
  status: OperationalStatus;
  size?: 'sm' | 'md';
}

export const OperationalStatusBadge: React.FC<Props> = ({ status, size = 'sm' }) => {
  const meta = OPERATIONAL_STATUS_META[status] || {
    label: status,
    dotColor: 'bg-slate-400',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs'
      } ${meta.className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
      {meta.label}
    </span>
  );
};
