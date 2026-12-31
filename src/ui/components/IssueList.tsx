import { BagCorrection } from './BagFeedback';
import type { SetupIssue } from '../../engine/setup/issues';
import { RichText } from './RichText';

/** Errors first, then warnings. Renders nothing when there are no issues. */
export function IssueList({ issues, modern }: { issues: readonly SetupIssue[]; modern?: boolean }) {
  if (issues.length === 0) return null;
  const sorted = [...issues].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1,
  );
  if (modern)
    return (
      <>
        {sorted.map((issue, i) =>
          issue.severity === 'error' ? (
            <BagCorrection key={i} message={<RichText text={issue.message} />} />
          ) : (
            <p key={i} className="bag-tip">
              <RichText text={issue.message} />
            </p>
          ),
        )}
      </>
    );
  return (
    <ul className="issue-list">
      {sorted.map((issue, i) => (
        <li key={i} className={`issue ${issue.severity}`}>
          <RichText text={issue.message} />
        </li>
      ))}
    </ul>
  );
}
