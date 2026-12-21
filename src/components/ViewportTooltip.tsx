import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type TouchEvent,
} from 'react';
import { createPortal } from 'react-dom';

export function useViewportTooltip() {
  const [tipState, setTipState] = useState<{ text: string; el: HTMLElement } | null>(null);
  const [tipPos, setTipPos] = useState<{ left: number; top: number; ready: boolean }>({
    left: 8,
    top: 58,
    ready: false,
  });
  const tooltipElRef = useRef<HTMLDivElement | null>(null);
  const touchHoldTimerRef = useRef<number | null>(null);
  const autoHideTimerRef = useRef<number | null>(null);

  const clearTipTimers = useCallback(() => {
    if (touchHoldTimerRef.current !== null) {
      window.clearTimeout(touchHoldTimerRef.current);
      touchHoldTimerRef.current = null;
    }
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  }, []);

  const hideTip = useCallback(() => {
    clearTipTimers();
    setTipState(null);
  }, [clearTipTimers]);

  const showTip = useCallback(
    (el: HTMLElement, text: string, autoHideMs?: number) => {
      if (!text) return;
      clearTipTimers();
      setTipPos((prev) => ({ ...prev, ready: false }));
      setTipState({ text, el });
      if (autoHideMs) {
        autoHideTimerRef.current = window.setTimeout(() => {
          setTipState(null);
          autoHideTimerRef.current = null;
        }, autoHideMs);
      }
    },
    [clearTipTimers]
  );

  useEffect(() => {
    return () => clearTipTimers();
  }, [clearTipTimers]);

  useLayoutEffect(() => {
    if (!tipState || !tooltipElRef.current) return;
    const margin = 8;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const anchorRect = tipState.el.getBoundingClientRect();
    const tipRect = tooltipElRef.current.getBoundingClientRect();
    const tipWidth = tipRect.width;
    const tipHeight = tipRect.height;

    const idealLeft = anchorRect.left + anchorRect.width / 2 - tipWidth / 2;
    const clampedLeft = Math.max(
      margin,
      Math.min(Math.round(idealLeft), Math.max(margin, vw - tipWidth - margin))
    );

    let top = Math.round(anchorRect.bottom + 6);
    if (top + tipHeight > vh - margin) {
      top = Math.max(margin, Math.round(anchorRect.top - tipHeight - 6));
    }

    setTipPos({ left: clampedLeft, top, ready: true });
  }, [tipState]);

  useEffect(() => {
    if (!tipState) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hideTip();
    };
    const onDismiss = () => hideTip();
    const onOutsidePointerDown = (e: globalThis.PointerEvent) => {
      if (e.target instanceof Node && !tipState.el.contains(e.target)) {
        hideTip();
      }
    };
    window.addEventListener('keydown', onEscape);
    window.addEventListener('resize', onDismiss);
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('pointerdown', onOutsidePointerDown, true);
    return () => {
      window.removeEventListener('keydown', onEscape);
      window.removeEventListener('resize', onDismiss);
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('pointerdown', onOutsidePointerDown, true);
    };
  }, [tipState, hideTip]);

  const tipHandlers = useCallback(
    (text: string) => ({
      onPointerEnter: (e: PointerEvent<HTMLElement>) => {
        if (e.pointerType !== 'touch') {
          showTip(e.currentTarget, text);
        }
      },
      onPointerLeave: (e: PointerEvent<HTMLElement>) => {
        if (e.pointerType !== 'touch') {
          hideTip();
        }
      },
      onTouchStart: (e: TouchEvent<HTMLElement>) => {
        const target = e.currentTarget;
        clearTipTimers();
        touchHoldTimerRef.current = window.setTimeout(() => {
          showTip(target, text, 2400);
          touchHoldTimerRef.current = null;
        }, 260);
      },
      onTouchEnd: () => {
        if (touchHoldTimerRef.current !== null) {
          window.clearTimeout(touchHoldTimerRef.current);
          touchHoldTimerRef.current = null;
        }
      },
      onTouchMove: () => clearTipTimers(),
      onTouchCancel: () => hideTip(),
      onFocus: (e: FocusEvent<HTMLElement>) => {
        try {
          if (e.currentTarget.matches(':focus-visible')) {
            showTip(e.currentTarget, text);
          }
        } catch {
          // Ignore selector errors in older environments
        }
      },
      onBlur: () => hideTip(),
    }),
    [clearTipTimers, hideTip, showTip]
  );

  const tooltipPortal =
    tipState && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={tooltipElRef}
            role="tooltip"
            style={{ left: tipPos.left, top: tipPos.top }}
            className={`fixed z-[80] pointer-events-none max-w-[calc(100vw-16px)] px-2.5 py-1.5 rounded-lg bg-slate-950/95 border border-slate-700/90 text-slate-100 text-[11px] font-medium leading-snug text-center break-words shadow-xl backdrop-blur-md transition-opacity duration-100 ${
              tipPos.ready ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {tipState.text}
          </div>,
          document.body
        )
      : null;

  return { tipHandlers, hideTip, tooltipPortal };
}
