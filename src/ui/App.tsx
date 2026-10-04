import { useCurrentScreen } from '../app/navigation';
import { UpdateBanner } from './components/UpdateBanner';
import { About } from './screens/About';
import { Home } from './screens/Home';
import { ScriptOverview } from './screens/ScriptOverview';

export function App() {
  const screen = useCurrentScreen();
  return (
    <>
      <UpdateBanner />
      {screen.name === 'home' && <Home />}
      {screen.name === 'script' && <ScriptOverview scriptId={screen.scriptId} />}
      {screen.name === 'about' && <About />}
    </>
  );
}
