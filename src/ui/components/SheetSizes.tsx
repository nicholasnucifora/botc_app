import type { Script } from '../../data/scripts';
import { sheetAdvice, sheetSizes, sizeLabel } from '../../engine/setup/sheets';

export function SheetAdvice({ script, sizes }: { script: Script; sizes: number[] }) {
  return sheetAdvice(script, sizes).messages.map((message) => (
    <p className="notice warning" key={message}>
      {message}
    </p>
  ));
}

/** A regular bag might not fit, but a Fabled or Loric could still change the split. */
export function SheetSizes({ script, count }: { script: Script; count?: number }) {
  if (!script.id.startsWith('custom-')) return null;
  const sizes = sheetSizes(script);
  if (count !== undefined && sizes.includes(count)) return null;
  return (
    <p className={count === undefined ? 'script-hint' : 'notice warning'}>
      {count !== undefined && <>A standard bag for {count} doesn’t fit. </>}
      {sizes.length
        ? 'This sheet fits ' + sizeLabel(sizes) + ' players, plus Travellers.'
        : 'Try a different sheet.'}
      {count !== undefined && ' Optional rules may change this.'}
    </p>
  );
}
