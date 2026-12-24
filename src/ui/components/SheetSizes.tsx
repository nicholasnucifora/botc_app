import type { Script } from '../../data/scripts';
import { sheetSizes, sizeLabel } from '../../engine/setup/sheets';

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
