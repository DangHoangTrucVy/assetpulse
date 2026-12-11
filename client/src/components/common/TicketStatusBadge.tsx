import React from 'react';
import { TICKET_STATUS_META } from '../../constants/enums';
import type { TicketStatus } from '../../types';

export const TicketStatusBadge: React.FC<{ status: TicketStatus }> = ({ status }) => {
  const meta = TICKET_STATUS_META[status] || {
    label: status,
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.className}`}
    >
      {meta.label}
    </span>
  );
};
