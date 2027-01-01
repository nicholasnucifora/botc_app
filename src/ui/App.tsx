import { currentHostId, viewingOnly } from '../app/hostSession';
import { needsInstallPage } from '../app/install';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigation, type Screen } from '../app/navigation';
import { UpdateBanner } from './components/UpdateBanner';
import { About } from './screens/About';
import { BagsScreen } from './screens/BagsScreen';
import { Home } from './screens/Home';
import { HostPicker, WelcomeSettings } from './screens/HostPicker';
import { PlayersScreen } from './screens/PlayersScreen';
import { playableSheet, useScriptLibrary } from '../app/scriptLibrary';
import { editions } from '../data/scripts/custom';
import { ScriptBuilder } from './screens/ScriptBuilder';
import { ScriptOverview } from './screens/ScriptOverview';
import { SettingsScreen } from './screens/SettingsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { GameScreen } from './screens/game/GameScreen';
import { RecapScreen } from './screens/game/RecapScreen';
import { RecapStepsScreen } from './screens/game/RecapStepsScreen';
import { MoveScreen } from './screens/move/MoveScreen';
import { HandoutScreen } from './screens/handout/HandoutScreen';
import { SetupScreen } from './screens/setup/SetupScreen';
import { GuideScreen } from './screens/GuideScreen';
import { CharacterGuidePage } from './screens/CharacterGuidePage';
import { InstallScreen } from './screens/InstallScreen';

/** All someone can open when just looking at a host: nothing that changes anything. */
const VIEWABLE_SCREENS: ReadonlySet<string> = new Set([
  'home',
  'stats',
  'recap',
  'recapSteps',
  'about',
  'guide',
  'characterGuide',
  'script',
  // Who's coming and photos can be changed without the password (nothing else there can).
  'players',
]);

/**
 * These open over the screen they came from, which stays as it was underneath: a game's timer
 * keeps running, a half-made bag keeps its picks, and the list of previous games stays open where
 * it was. Back goes straight to it.
 */
const OPENS_OVER: ReadonlySet<string> = new Set([
  'guide',
  'characterGuide',
  'recap',
  'recapSteps',
  'move',
]);

const HOME: Screen = { name: 'home' };

/** The screen on top, and what it opened over: a guide over a game, steps over a review over home. */
function layersOf(stack: readonly Screen[]): readonly Screen[] {
  const base = stack.findLastIndex((s) => !OPENS_OVER.has(s.name));
  return base < 0 ? [HOME, ...stack] : stack.slice(base);
}

export function App() {
  const stack = useNavigation((s) => s.stack);
  const layers =
    currentHostId() === null
      ? stack
      : layersOf(
          stack.map((screen) =>
            viewingOnly() && !VIEWABLE_SCREENS.has(screen.name) ? HOME : screen,
          ),
        );
  useKeepScroll(stack);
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
        {layers.map((screen, i) => (
          <div key={i} className="screen-keep" hidden={i < layers.length - 1}>
            {screen.name === 'guide' || screen.name === 'characterGuide' ? (
              screenFor(screen)
            ) : screen.name === 'settings' ? (
              <WelcomeSettings />
            ) : (
              <HostPicker />
            )}
          </div>
        ))}
      </>
    );
  }
  return (
    <>
      <UpdateBanner />
      {layers.map((screen, i) => (
        <div key={i} className="screen-keep" hidden={i < layers.length - 1}>
          {screenFor(screen)}
        </div>
      ))}
    </>
  );
}

function ScriptRoute({ screen }: { screen: Extract<Screen, { name: 'script' | 'bags' }> }) {
  const library = useScriptLibrary(true);
  const back = useNavigation((s) => s.back);
  const sheet = library?.find((s) => s.id === screen.scriptId);
  const script = editions.find((s) => s.id === screen.scriptId) ?? sheet;
  if (!script)
    return (
      <main className="screen">
        <button className="link-button" onClick={back}>
          ‹ Back
        </button>
        <p>{library || viewingOnly() ? 'That script isn’t available here.' : 'Loading sheet…'}</p>
      </main>
    );
  return screen.name === 'bags' && (!sheet || playableSheet(sheet)) ? (
    <BagsScreen script={script} />
  ) : (
    <ScriptOverview script={script} archived={sheet?.archived ?? false} />
  );
}

function screenFor(screen: Screen): ReactNode {
  switch (screen.name) {
    case 'home':
      return <Home />;
    case 'script':
    case 'bags':
      return <ScriptRoute key={screen.name + screen.scriptId} screen={screen} />;
    case 'scriptBuilder':
      return <ScriptBuilder from={screen.from} importing={!!screen.importing} />;
    case 'characterGuide':
      return <CharacterGuidePage characterId={screen.characterId} scriptId={screen.scriptId} />;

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
    case 'recapSteps':
      return <RecapStepsScreen key={screen.gameId} gameId={screen.gameId} />;
    case 'move':
      return (
        <MoveScreen
          key={`${screen.gameId} ${screen.hostId}`}
          gameId={screen.gameId}
          hostId={screen.hostId}
        />
      );
    case 'handout':
      return <HandoutScreen key={screen.gameId} gameId={screen.gameId} />;
    case 'guide':
      return (
        <GuideScreen
          {...(screen.open && { open: screen.open })}
          {...(screen.scriptId && { scriptId: screen.scriptId })}
        />
      );
  }
}

/** Every screen starts at its top, and going back to one puts it where it was scrolled to. */
function useKeepScroll(stack: readonly Screen[]) {
  const saved = useRef<Array<{ screen: string; y: number }>>([]);
  const depth = stack.length - 1;
  const screen = JSON.stringify(stack[depth]);
  useLayoutEffect(() => {
    const was = saved.current[depth];
    const now = { screen, y: was?.screen === screen ? was.y : 0 };
    // Anything that was open over this one is gone now.
    saved.current.length = depth;
    saved.current.push(now);
    window.scrollTo(0, now.y);
    const remember = () => {
      now.y = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [depth, screen]);
}
