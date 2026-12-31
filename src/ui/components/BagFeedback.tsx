import type { ReactNode } from 'react';
import { Icon } from './LineIcon';

export function BagGuidance({
  tips,
  children,
}: {
  tips: readonly { title: string; why: string }[];
  children?: ReactNode;
}) {
  if (!tips.length && !children) return null;
  return (
    <details className="bag-guidance">
      <summary>
        <Icon name="book" size={20} />
        <strong>Bag tips</strong>
        <span>
          {tips.length > 1
            ? tips.length + ' suggestions'
            : (tips[0]?.title ?? 'Characters and examples')}
        </span>
        <Icon name="down" size={16} />
      </summary>
      {tips.map((t) => (
        <p key={t.title}>
          {tips.length > 1 && <strong>{t.title}</strong>} {t.why}
        </p>
      ))}
      {children}
    </details>
  );
}

export function BagCorrection({ message, children }: { message: ReactNode; children?: ReactNode }) {
  return (
    <div className="bag-correction" role="status">
      <strong>
        <Icon name="arrow" size={18} />
        {message}
      </strong>
      {children}
    </div>
  );
}
