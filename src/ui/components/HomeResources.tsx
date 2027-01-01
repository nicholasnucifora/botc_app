import { useNavigation } from '../../app/navigation';
import { Icon } from './LineIcon';
import { CheckForUpdates, PreviewLink } from './UpdateBanner';

type Resources = { role: 'welcome' | 'storyteller' } | { role: 'guest'; logOut: () => void };
export function HomeResources(props: Resources) {
  const navigate = useNavigation((s) => s.navigate);
  return (
    <footer className="home-footer">
      <nav className="home-links" aria-label="Resources">
        {props.role === 'storyteller' && (
          <button onClick={() => navigate({ name: 'guide' })}>
            <Icon name="book" />
            Storyteller’s guide
          </button>
        )}
        {props.role !== 'guest' && (
          <button onClick={() => navigate({ name: 'settings' })}>
            <Icon name="settings" />
            Settings
          </button>
        )}
        {props.role === 'guest' && (
          <button onClick={() => navigate({ name: 'about' })}>
            <Icon name="info" />
            About
          </button>
        )}
        <PreviewLink />
        {props.role === 'guest' && (
          <button onClick={props.logOut}>
            <Icon name="logout" /> Log out
          </button>
        )}
      </nav>
      <CheckForUpdates />
    </footer>
  );
}
