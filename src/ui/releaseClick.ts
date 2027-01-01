/**
 * What's on screen can change while a finger is still down, or just as it lifts, and the click that
 * comes with letting go would then press whatever's there now. This swallows that click, wherever
 * it lands. `released`: the finger has only just lifted, rather than still being down.
 */
export function swallowReleaseClick({
  released = false,
  target = window,
}: { released?: boolean; target?: EventTarget } = {}): void {
  const capture = { capture: true };
  let afterRelease: number | undefined;
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    done();
  };
  // The click comes straight after letting go: give it a moment, then stop listening. Pressing
  // anything else before then is a tap of its own.
  const letGo = () => {
    afterRelease = window.setTimeout(done, 500);
    target.addEventListener('pointerdown', done, capture);
  };
  const done = () => {
    window.clearTimeout(afterRelease);
    window.clearTimeout(safety);
    target.removeEventListener('click', swallow, capture);
    target.removeEventListener('pointerup', letGo, capture);
    target.removeEventListener('pointercancel', done, capture);
    target.removeEventListener('pointerdown', done, capture);
  };
  // Never left waiting, even if the finger slides off and no click ever comes.
  const safety = window.setTimeout(done, 10_000);
  target.addEventListener('click', swallow, capture);
  target.addEventListener('pointercancel', done, capture);
  if (released) letGo();
  else target.addEventListener('pointerup', letGo, capture);
}
