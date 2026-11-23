import type { SetupIssue } from '../../engine/setup/issues';
import { RichText } from './RichText';

/** Errors first, then warnings. Renders nothing when there are no issues. */
export function IssueList({ issues }: { issues: readonly SetupIssue[] }) {
  if (issues.length === 0) return null;
  const sorted = [...issues].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1,
  );
  return (
    <ul className="issue-list">
      {sorted.map((issue, i) => (
        <li key={i} className={`issue ${issue.severity}`}>
          <RichText text={issue.message} terms />
        </li>
      ))}
    </ul>
  );
}
