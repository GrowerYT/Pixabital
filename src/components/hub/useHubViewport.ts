import { useEffect, useState } from 'react';
import { getHubViewportBudgets, type HubViewportBudgets } from './hubLogic.ts';

function readViewportDimensions(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 720 };
  }
  return {
    width: window.innerWidth || 1280,
    height: window.innerHeight || 720,
  };
}

export function useHubViewportBudgets(): HubViewportBudgets & { width: number; height: number } {
  const [size, setSize] = useState(readViewportDimensions);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    const handleResize = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const next = readViewportDimensions();
        setSize((prev) =>
          prev.width === next.width && prev.height === next.height ? prev : next
        );
      });
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return {
    ...size,
    ...getHubViewportBudgets(size.width, size.height),
  };
}
