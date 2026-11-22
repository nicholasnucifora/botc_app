import { useEffect, useRef, useState, type ChangeEvent } from 'react';

/** What happened when pasting didn't give a picture. */
type PasteHelp = 'nothing' | 'byHand' | 'notPicture';

/**
 * Where a player's photo can come from: the camera, the gallery, or a picture copied to the
 * clipboard (from a web page, a chat, a screenshot). The picture is handed on for framing.
 */
export function PhotoSources({ onPicked }: { onPicked: (file: File) => void }) {
  const [help, setHelp] = useState<PasteHelp | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onPicked(file);
    e.target.value = '';
  };

  const paste = async () => {
    const pasted = await readClipboardImage();
    if (pasted instanceof File) onPicked(pasted);
    else setHelp(pasted);
  };

  // Pasting by hand: Ctrl+V on a computer, or Paste in the box below.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const inBox = e.target instanceof Node && !!box.current?.contains(e.target);
      // Pasting a name into the name field stays a name.
      const intoField = e.target instanceof HTMLInputElement;
      if (!inBox && intoField && e.clipboardData?.types.includes('text/plain')) return;
      const file = imageIn(e.clipboardData);
      if (inBox || file) e.preventDefault();
      if (file) onPicked(file);
      else if (inBox) setHelp('notPicture');
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [onPicked]);

  /** A keyboard (like Gboard's clipboard) that puts the picture in the box itself. */
  const inserted = () => {
    const el = box.current;
    if (!el) return;
    const src = el.querySelector('img')?.src;
    el.replaceChildren();
    if (!src) {
      setHelp('notPicture');
      return;
    }
    void fetch(src)
      .then((res) => res.blob())
      .then((blob) => {
        if (blob.type.startsWith('image/'))
          onPicked(new File([blob], 'pasted', { type: blob.type }));
        else setHelp('notPicture');
      })
      .catch(() => setHelp('notPicture'));
  };

  return (
    <>
      {/* "capture" opens the front camera on a phone; the other opens the gallery. */}
      <label className="button-like">
        Take a photo
        <input type="file" accept="image/*" capture="user" hidden onChange={pick} />
      </label>
      <label className="button-like">
        Choose a photo
        <input type="file" accept="image/*" hidden onChange={pick} />
      </label>
      <button type="button" className="button-like" onClick={() => void paste()}>
        Paste a photo
      </button>
      {help === 'nothing' && (
        <p className="notice info">
          There&apos;s no picture copied. Copy one first, then tap Paste a photo.
        </p>
      )}
      {(help === 'byHand' || help === 'notPicture') && (
        <>
          <div
            ref={box}
            className="paste-box"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-label="Long-press here, then tap Paste"
            data-placeholder="Long-press here, then tap Paste"
            onInput={inserted}
          />
          {help === 'notPicture' && (
            <p className="notice info">
              That wasn&apos;t a picture. Copy a picture, then paste it.
            </p>
          )}
        </>
      )}
    </>
  );
}

/**
 * The picture on the clipboard, if the browser lets the app look (the first time, the phone
 * asks). Browsers hand pictures over as PNG. `byHand` when it can't look: pasting still works.
 */
async function readClipboardImage(): Promise<File | 'nothing' | 'byHand'> {
  if (typeof navigator.clipboard?.read !== 'function') return 'byHand';
  try {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find((t) => t.startsWith('image/'));
      if (type) return new File([await item.getType(type)], 'pasted', { type });
    }
    return 'nothing';
  } catch {
    return 'byHand';
  }
}

/** A picture in what was pasted, if there is one. */
function imageIn(data: DataTransfer | null): File | null {
  if (!data) return null;
  const file = Array.from(data.files).find((f) => f.type.startsWith('image/'));
  if (file) return file;
  const item = Array.from(data.items).find((i) => i.kind === 'file' && i.type.startsWith('image/'));
  return item?.getAsFile() ?? null;
}
