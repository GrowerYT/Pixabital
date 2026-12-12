import React from 'react';

export const RoleBadgeIcon: React.FC<{
  kind: 'admin' | 'owner' | 'guest';
  className?: string;
}> = ({ kind, className = 'w-4 h-4 shrink-0' }) => {
  if (kind === 'admin') {
    return (
      <svg
        viewBox="0 0 20 20"
        className={className}
        aria-label="Administrator"
      >
        <circle cx="10" cy="10" r="8.5" fill="#2a0f18" stroke="#ff9f1c" strokeWidth="2" />
        <rect x="5" y="11" width="10" height="2.2" fill="#fde047" />
        <rect x="5" y="7" width="2.2" height="4.5" fill="#fde047" />
        <rect x="8.9" y="5.8" width="2.2" height="5.6" fill="#fde047" />
        <rect x="12.8" y="7" width="2.2" height="4.5" fill="#fde047" />
        <rect x="6.8" y="9" width="6.4" height="2.2" fill="#fde047" />
        <rect x="9.1" y="9.1" width="1.8" height="1.8" fill="#38e8d8" />
      </svg>
    );
  }
  if (kind === 'owner') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-label="World Owner">
        <circle cx="9" cy="9" r="7.5" fill="#132336" stroke="#facc15" strokeWidth="1.8" />
        <rect x="5" y="9.5" width="8" height="2.2" fill="#fde047" />
        <rect x="5" y="6.8" width="2" height="2.8" fill="#fde047" />
        <rect x="8" y="6.2" width="2" height="3.4" fill="#fde047" />
        <rect x="11" y="6.8" width="2" height="2.8" fill="#fde047" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 18 18" className={className} aria-label="Explorer">
      <circle cx="9" cy="9" r="7.5" fill="#132336" stroke="#94a3b8" strokeWidth="1.8" />
      <polygon points="9,5.3 12.7,9 9,12.7 5.3,9" fill="#cbd5e1" />
    </svg>
  );
};
