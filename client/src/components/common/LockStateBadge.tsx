import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, Unlock, ExternalLink } from 'lucide-react';
import { LOCK_STATE_META, getLockReferenceLink } from '../../constants/enums';
import type { LockState, LockedByInfo } from '../../types';

interface Props {
  lockState: LockState;
  lockedBy?: LockedByInfo | null;
  showCode?: boolean;
}

export const LockStateBadge: React.FC<Props> = ({ lockState, lockedBy, showCode = true }) => {
  const meta = LOCK_STATE_META[lockState] || LOCK_STATE_META.UNLOCKED;

  if (lockState === 'UNLOCKED') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.className}`}
      >
        <Unlock className="w-3 h-3 text-slate-400" />
        {meta.label}
      </span>
    );
  }

  const linkTo = getLockReferenceLink(lockedBy?.type, lockedBy?.id, lockedBy?.code);

  return (
    <Link
      to={linkTo}
      title={`Xem chứng từ đang khóa: ${lockedBy?.code || lockState}`}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap hover:opacity-85 transition-opacity ${meta.className}`}
    >
      <Lock className="w-3 h-3 shrink-0" />
      <span>{meta.label}</span>
      {showCode && lockedBy?.code && (
        <span className="font-mono text-[11px] font-semibold inline-flex items-center gap-0.5 ml-0.5 underline decoration-dotted">
          {lockedBy.code}
          <ExternalLink className="w-2.5 h-2.5" />
        </span>
      )}
    </Link>
  );
};
