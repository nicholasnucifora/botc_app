import { currentHostId, viewingOnly } from '../app/hostSession';
import { needsInstallPage } from '../app/install';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useCurrentScreen, useNavigation, type Screen } from '../app/navigation';
import { UpdateBanner } from './components/UpdateBanner';
import { About } from './screens/About';
import { BagsScreen } from './screens/BagsScreen';
import { Home } from './screens/Home';
import { HostPicker } from './screens/HostPicker';
import { PlayersScreen } from './screens/PlayersScreen';
import { ScriptOverview } from './screens/ScriptOverview';
import { SettingsScreen } from './screens/SettingsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { GameScreen } from './screens/game/GameScreen';
import { RecapScreen } from './screens/game/RecapScreen';
import { HandoutScreen } from './screens/handout/HandoutScreen';
import { SetupScreen } from './screens/setup/SetupScreen';
import { GuideScreen } from './screens/GuideScreen';
import { InstallScreen } from './screens/InstallScreen';

/** All someone can open when just looking at a host: nothing that changes anything. */
const VIEWABLE_SCREENS: ReadonlySet<string> = new Set([
  'home',
  'stats',
  'recap',
  'about',
  'guide',
  'script',
  // Who's coming and photos can be changed without the password (nothing else there can).
  'players',
]);

export function App() {
  const current = useCurrentScreen();
  const stack = useNavigation((s) => s.stack);
  const allowed = (screen: Screen): Screen =>
    viewingOnly() && !VIEWABLE_SCREENS.has(screen.name) ? HOME : screen;
  const screen = allowed(current);
  // The guide opens over the screen it came from, which stays as it was underneath: a game's
  // timer keeps running, a half-made bag keeps its picks. Back goes straight to it.
  const guide = screen.name === 'guide' ? screen : null;
  const under = guide ? (stack.length > 1 ? stack[stack.length - 2]! : HOME) : screen;
  const base = under.name === 'guide' ? HOME : allowed(under);
  useKeepScroll(guide !== null);
  // A phone in the browser first sees how to put the app on its home screen (until answered).
  const [askInstall, setAskInstall] = useState(needsInstallPage);
  if (askInstall) {
    return (
      <>
        <UpdateBanner />
        <InstallScreen onDone={() => setAskInstall(false)} />
      </>
    );
  }
  // Which host is fixed until the app reloads: everything below belongs to that host.
  if (currentHostId() === null) {
    return (
      <>
        <UpdateBanner />
        <HostPicker />
      </>
    );
  }
  return (
    <>
      <UpdateBanner />
      <div className="screen-keep" hidden={guide !== null}>
        {screenFor(base)}
      </div>
      {guide && (
        <GuideScreen
          {...(guide.open && { open: guide.open })}
          {...(guide.scriptId && { scriptId: guide.scriptId })}
        />
      )}
    </>
  );
}

const HOME: Screen = { name: 'home' };

function screenFor(screen: Screen): ReactNode {
  switch (screen.name) {
    case 'home':
      return <Home />;
    case 'script':
      return <ScriptOverview scriptId={screen.scriptId} />;
    case 'bags':
      return <BagsScreen key={screen.scriptId} scriptId={screen.scriptId} />;
    case 'about':
      return <About />;
    case 'players':
      return <PlayersScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'stats':
      return <StatsScreen />;
    case 'setup':
      return <SetupScreen key={screen.gameId} gameId={screen.gameId} step={screen.step} />;
    case 'game':
      return <GameScreen key={screen.gameId} gameId={screen.gameId} />;
    case 'recap':
      return <RecapScreen key={screen.gameId} gameId={screen.gameId} />;
    case 'handout':
      return <HandoutScreen key={screen.gameId} gameId={screen.gameId} />;
    case 'guide':
      return <Home />;
  }
}

/**
 * The guide starts at its top, and closing it puts the screen underneath back where it was
 * scrolled to.
 */
function useKeepScroll(guideOpen: boolean) {
  const saved = useRef(0);
  useLayoutEffect(() => {
    if (guideOpen) {
      window.scrollTo(0, 0);
      return;
    }
    window.scrollTo(0, saved.current);
    const remember = () => {
      saved.current = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [guideOpen]);
}
