import { Fragment, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { create } from 'zustand';
import { getTerm, splitTerms, type TermPiece, type TermScope } from '../../data/guide/terms';

/** The word whose meaning is showing, and where it is on screen. */
interface Shown {
  termId: string;
  rect: DOMRect;
  /** Opened by the mouse passing over it (closes when it leaves), not a tap. */
  hover: boolean;
}

const useTermTip = create<{ shown: Shown | null }>(() => ({ shown: null }));
const hide = () => useTermTip.setState({ shown: null });

/** A dotted word: tap it (or hover, on a computer) to see what it means. */
function Term({ termId, children }: { termId: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const showing = useTermTip((s) => s.shown?.termId === termId);
  const open = (hover: boolean) => {
    const rect = ref.current?.getBoundingClientRect();
    if (rect) useTermTip.setState({ shown: { termId, rect, hover } });
  };
  return (
    // A span, not a button: it can sit inside a button (a character to pick) without picking it.
    <span
      ref={ref}
      className="term"
      role="button"
      tabIndex={0}
      aria-expanded={showing}
      aria-label={`${typeof children === 'string' ? children : getTerm(termId).word}: what it means`}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        const shown = useTermTip.getState().shown;
        if (shown?.termId === termId && !shown.hover) hide();
        else open(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        open(false);
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse' && !useTermTip.getState().shown) open(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse' && useTermTip.getState().shown?.hover) hide();
      }}
    >
      {children}
    </span>
  );
}

/** Pieces of text with their dotted words drawn in. */
export function TermPieces({ pieces }: { pieces: readonly TermPiece[] }) {
  return pieces.map((piece, i) =>
    piece.termId ? (
      <Term key={i} termId={piece.termId}>
        {piece.text}
      </Term>
    ) : (
      <Fragment key={i}>{piece.text}</Fragment>
    ),
  );
}

/**
 * Text with the game's words dotted, each the first time it comes up: a character's ability or
 * the night's reminder (`ability`, every word in the guide), or one of the app's own messages
 * (`app`, just the ones that need explaining, like "dusk" and "register as").
 */
export function TermText({ text, scope }: { text: string; scope: TermScope }) {
  const pieces = useMemo(() => splitTerms(text, scope), [text, scope]);
  return <TermPieces pieces={pieces} />;
}

/**
 * What a dotted word means, in a small card by the word. Shown over everything, player screens
 * included (it's only the rules). Tapping elsewhere, scrolling or Escape closes it.
 */
export function TermTipLayer() {
  const shown = useTermTip((s) => s.shown);
  useEffect(() => {
    if (!shown) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (target?.closest('.term-tip, .term')) return;
      hide();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      window.removeEventListener('keydown', onKey);
    };
  }, [shown]);
  if (!shown) return null;

  const term = getTerm(shown.termId);
  const gutter = 16;
  const width = Math.min(320, window.innerWidth - gutter * 2);
  const centre = shown.rect.left + shown.rect.width / 2;
  const left = Math.max(gutter, Math.min(centre - width / 2, window.innerWidth - width - gutter));
  // Below the word, unless it's low on the screen.
  const below = shown.rect.bottom < window.innerHeight * 0.6;
  const position = below
    ? { top: shown.rect.bottom + 8 }
    : { bottom: window.innerHeight - shown.rect.top + 8 };
  return (
    <div className="term-tip" role="tooltip" style={{ left, width, ...position }}>
      <strong>{term.word}</strong>
      <p>{term.means}</p>
      {term.example && <p className="muted">{term.example}</p>}
    </div>
  );
}
