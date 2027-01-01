import { useTheme } from '../../app/appearance';
import {
  answerInstall,
  needsExternalBrowser,
  openBrowserLink,
  promptInstall,
  useInstallPrompt,
} from '../../app/install';
import { thisPhone } from '../../app/keepAwake';
import { InstallGuide } from '../components/InstallGuide';

export function InstallScreen({ onDone }: { onDone: () => void }) {
  const theme = useTheme((s) => s.theme);
  const prompt = useInstallPrompt((s) => s.event);
  const phone = thisPhone() === 'apple' ? 'apple' : 'android';
  const site = new URL('/', location.origin);
  return (
    <main className="install-entry" data-tone={theme}>
      <InstallGuide
        phone={phone}
        site={site.href}
        browserLink={openBrowserLink(phone, site)}
        embedded={!prompt && needsExternalBrowser(phone, navigator.userAgent)}
        install={prompt ? promptInstall : undefined}
        copy={() => navigator.clipboard.writeText(site.href)}
        onAnswer={(choice) => {
          answerInstall(choice);
          onDone();
        }}
      />
    </main>
  );
}
