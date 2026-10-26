import { useEffect, useRef, useState, type PointerEvent } from 'react';

/** The finished photo's size (square, pixels): small enough to keep lots of them on the phone. */
const OUTPUT = 256;
/** The framing window on screen (pixels). */
const VIEW = 260;

/**
 * Frames a photo for the circle: drag it to move the face into the circle, and zoom with the
 * slider. Saving crops it to a small square JPEG.
 */
export function PhotoFramer({
  file,
  onSave,
  onCancel,
}: {
  file: File;
  onSave: (dataUrl: string) => void;
  onCancel: () => void;
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; from: { x: number; y: number } } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setImage(img);
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!image) return <p className="muted">Loading the photo…</p>;

  // The photo always covers the window: at zoom 1 its shorter side fits exactly.
  const base = Math.max(VIEW / image.naturalWidth, VIEW / image.naturalHeight);
  const scale = base * zoom;
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const clamp = (o: { x: number; y: number }) => ({
    x: Math.max(-(width - VIEW) / 2, Math.min((width - VIEW) / 2, o.x)),
    y: Math.max(-(height - VIEW) / 2, Math.min((height - VIEW) / 2, o.y)),
  });
  const at = clamp(offset);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, from: at };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    setOffset(clamp({ x: d.from.x + e.clientX - d.x, y: d.from.y + e.clientY - d.y }));
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const save = () => {
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const side = VIEW / scale;
    const cx = image.naturalWidth / 2 - at.x / scale;
    const cy = image.naturalHeight / 2 - at.y / scale;
    canvas
      .getContext('2d')!
      .drawImage(image, cx - side / 2, cy - side / 2, side, side, 0, 0, OUTPUT, OUTPUT);
    onSave(canvas.toDataURL('image/jpeg', 0.85));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
      <div
        className="photo-framer"
        style={{ width: VIEW, height: VIEW, touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <img
          src={image.src}
          alt=""
          draggable={false}
          style={{
            width,
            height,
            transform: `translate(calc(-50% + ${at.x}px), calc(-50% + ${at.y}px))`,
          }}
        />
        <div className="photo-framer-ring" aria-hidden="true" />
      </div>
      <span className="muted" style={{ fontSize: '0.9rem' }}>
        Drag to move the face into the circle.
      </span>
      <label className="row" style={{ width: VIEW, gap: 10 }}>
        <span className="muted">Zoom</span>
        <input
          className="grow"
          type="range"
          min={1}
          max={4}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
        />
      </label>
      <div className="row" style={{ width: '100%' }}>
        <button type="button" className="grow" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="grow primary" onClick={save}>
          Use this photo
        </button>
      </div>
    </div>
  );
}
