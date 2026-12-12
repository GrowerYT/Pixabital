import React, { useEffect, useRef, useState } from 'react';

type TapTone = 'cyan' | 'gold' | 'emerald' | 'ruby';

interface TapBurst {
  id: number;
  x: number;
  y: number;
  tone: TapTone;
}

const INTERACTIVE_SELECTOR = [
  'button:not(:disabled)',
  '[role="button"]:not([aria-disabled="true"])',
  '[role="tab"]:not([aria-disabled="true"])',
  '[role="switch"]:not([aria-disabled="true"])',
  'a[href]',
  'input[type="checkbox"]:not(:disabled)',
  'input[type="radio"]:not(:disabled)',
  '.pixel-slot',
  '.hub-launch-card',
].join(', ');

const TONE_RING_CLASS: Record<TapTone, string> = {
  cyan: 'border-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.65)]',
  gold: 'border-[#f5b942] shadow-[0_0_12px_rgba(245,185,66,0.65)]',
  emerald: 'border-[#34d399] shadow-[0_0_12px_rgba(52,211,153,0.65)]',
  ruby: 'border-[#f87171] shadow-[0_0_12px_rgba(248,113,113,0.65)]',
};

const TONE_SPARK_CLASS: Record<TapTone, string> = {
  cyan: 'bg-[#7dd3fc]',
  gold: 'bg-[#fde047]',
  emerald: 'bg-[#6ee7b7]',
  ruby: 'bg-[#fca5a5]',
};

function resolveTapTone(target: HTMLElement): TapTone {
  const cls = typeof target.className === 'string' ? target.className : '';
  if (
    cls.includes('danger') ||
    cls.includes('ruby') ||
    cls.includes('close-btn') ||
    cls.includes('f87171')
  ) {
    return 'ruby';
  }
  if (cls.includes('gold') || cls.includes('f5b942') || cls.includes('fde047')) {
    return 'gold';
  }
  if (cls.includes('emerald') || cls.includes('34d399') || cls.includes('065f46')) {
    return 'emerald';
  }
  return 'cyan';
}

export const TapFeedbackOverlay: React.FC = () => {
  const [bursts, setBursts] = useState<TapBurst[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (typeof window === 'undefined') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const rawTarget = e.target;
      if (!(rawTarget instanceof Element)) return;
      const interactive = rawTarget.closest(INTERACTIVE_SELECTOR);
      if (!(interactive instanceof HTMLElement)) return;
      if (
        interactive instanceof HTMLButtonElement &&
        interactive.disabled
      ) {
        return;
      }

      const rect = interactive.getBoundingClientRect();
      const x =
        e.clientX > 0 || e.clientY > 0
          ? e.clientX
          : Math.round(rect.left + rect.width * 0.5);
      const y =
        e.clientX > 0 || e.clientY > 0
          ? e.clientY
          : Math.round(rect.top + rect.height * 0.5);

      const id = nextIdRef.current++;
      const tone = resolveTapTone(interactive);

      setBursts((prev) => [...prev.slice(-9), { id, x, y, tone }]);

      const timer = window.setTimeout(() => {
        setBursts((prev) => prev.filter((item) => item.id !== id));
      }, 400);
      timersRef.current.push(timer);
    };

    window.addEventListener('pointerdown', handlePointerDown, {
      passive: true,
      capture: true,
    });

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, {
        capture: true,
      });
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
      timersRef.current = [];
    };
  }, []);

  return (
    <div
      data-testid="tap-feedback-overlay"
      aria-hidden="true"
      className="fixed inset-0 z-[9999] pointer-events-none overflow-hidden"
    >
      {bursts.map((burst) => {
        const ringClass = TONE_RING_CLASS[burst.tone];
        const sparkClass = TONE_SPARK_CLASS[burst.tone];
        return (
          <div
            key={burst.id}
            data-testid="tap-feedback-burst"
            style={{
              left: `${burst.x}px`,
              top: `${burst.y}px`,
            }}
            className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          >
            <span
              className={`tap-ripple-ring block w-8 h-8 rounded-full border-2 ${ringClass}`}
            />
            <span
              className={`tap-spark-tl absolute left-1/2 top-1/2 w-1.5 h-1.5 -ml-[3px] -mt-[3px] ${sparkClass}`}
            />
            <span
              className={`tap-spark-tr absolute left-1/2 top-1/2 w-1.5 h-1.5 -ml-[3px] -mt-[3px] ${sparkClass}`}
            />
            <span
              className={`tap-spark-bl absolute left-1/2 top-1/2 w-1.5 h-1.5 -ml-[3px] -mt-[3px] ${sparkClass}`}
            />
            <span
              className={`tap-spark-br absolute left-1/2 top-1/2 w-1.5 h-1.5 -ml-[3px] -mt-[3px] ${sparkClass}`}
            />
          </div>
        );
      })}
    </div>
  );
};
