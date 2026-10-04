import { useCurrentScreen } from '../app/navigation';
import { UpdateBanner } from './components/UpdateBanner';
import { About } from './screens/About';
import { Home } from './screens/Home';
import { ScriptOverview } from './screens/ScriptOverview';
import { SetupScreen } from './screens/setup/SetupScreen';

export function App() {
  const screen = useCurrentScreen();
  return (
    <>
      <UpdateBanner />
      {screen.name === 'home' && <Home />}
      {screen.name === 'script' && <ScriptOverview scriptId={screen.scriptId} />}
      {screen.name === 'about' && <About />}
      {screen.name === 'setup' && (
        <SetupScreen key={screen.gameId} gameId={screen.gameId} step={screen.step} />
      )}
    </>
  );
}
