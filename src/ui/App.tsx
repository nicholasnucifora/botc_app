import { currentHostId } from '../app/hostSession';
import { useCurrentScreen } from '../app/navigation';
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

export function App() {
  const screen = useCurrentScreen();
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
      {screen.name === 'home' && <Home />}
      {screen.name === 'script' && <ScriptOverview scriptId={screen.scriptId} />}
      {screen.name === 'bags' && <BagsScreen key={screen.scriptId} scriptId={screen.scriptId} />}
      {screen.name === 'about' && <About />}
      {screen.name === 'players' && <PlayersScreen />}
      {screen.name === 'settings' && <SettingsScreen />}
      {screen.name === 'stats' && <StatsScreen />}
      {screen.name === 'setup' && (
        <SetupScreen key={screen.gameId} gameId={screen.gameId} step={screen.step} />
      )}
      {screen.name === 'game' && <GameScreen key={screen.gameId} gameId={screen.gameId} />}
      {screen.name === 'recap' && <RecapScreen key={screen.gameId} gameId={screen.gameId} />}
      {screen.name === 'handout' && <HandoutScreen key={screen.gameId} gameId={screen.gameId} />}
    </>
  );
}
