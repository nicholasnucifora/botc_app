/**
 * What's on screen can change while a finger is still down, or just as it lifts, and the click that
 * comes with letting go would then press whatever's there now. This swallows that click, wherever
 * it lands. `released`: the finger has only just lifted, rather than still being down.
 */
export function swallowReleaseClick({ released = false }: { released?: boolean } = {}): void {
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
    window.addEventListener('pointerdown', done, true);
  };
  const done = () => {
    window.clearTimeout(afterRelease);
    window.clearTimeout(safety);
    window.removeEventListener('click', swallow, true);
    window.removeEventListener('pointerup', letGo, true);
    window.removeEventListener('pointercancel', done, true);
    window.removeEventListener('pointerdown', done, true);
  };
  // Never left waiting, even if the finger slides off and no click ever comes.
  const safety = window.setTimeout(done, 10_000);
  window.addEventListener('click', swallow, true);
  window.addEventListener('pointercancel', done, true);
  if (released) letGo();
  else window.addEventListener('pointerup', letGo, true);
}
