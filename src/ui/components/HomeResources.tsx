import { useNavigation } from '../../app/navigation';
import { Icon } from './LineIcon';
import { CheckForUpdates, PreviewLink } from './UpdateBanner';

export function HomeResources({ logOut }: { logOut?: (() => void) | undefined }) {
  const navigate = useNavigation((s) => s.navigate);
  return (
    <footer className="home-footer">
      <nav className="home-links" aria-label="Resources">
        <button onClick={() => navigate({ name: 'guide' })}>
          <Icon name="book" />
          Storyteller’s guide
        </button>
        {!logOut && (
          <button onClick={() => navigate({ name: 'settings' })}>
            <Icon name="settings" />
            Settings
          </button>
        )}
        <PreviewLink />
        {logOut && (
          <button onClick={logOut}>
            <Icon name="logout" /> Log out
          </button>
        )}
      </nav>
      <CheckForUpdates />
    </footer>
  );
}
