import React from 'react';

export const HudLazyFallback: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="pixel-box px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-pixel text-[#96b7d8] text-center">
    <svg
      viewBox="0 0 16 16"
      className="w-4 h-4 pixelated animate-pulse shrink-0"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="7" y="1" width="2" height="14" fill="#060d1b" />
      <rect x="1" y="7" width="14" height="2" fill="#060d1b" />
      <rect x="4" y="4" width="8" height="8" fill="#1e4068" />
      <rect x="5" y="5" width="6" height="6" fill="#38bdf8" />
      <rect x="6" y="6" width="2" height="2" fill="#e0f2fe" />
    </svg>
    <span>{label}</span>
  </div>
);
