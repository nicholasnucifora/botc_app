/** How to find the browser's install action, also searchable in the guide. */
export const INSTALL = {
  title: 'Put the app on your phone',
  why: 'Add The Grim Hour to your Home Screen to play offline.',
  android: [
    'Open this site in Chrome and tap ⋮ beside the address bar.',
    'Choose “Install and create shortcut” or “Add to Home screen”.',
    'Tap “Install” or “Add”.',
  ],
  apple: [
    'Open this site in Safari. Tap the menu beside the address, then scroll to Share. If Share is already visible, tap it directly.',
    'Scroll down and tap “Add to Home Screen”. If it’s missing, check “Edit Actions”.',
    'Turn on “Open as Web App” if shown, then tap “Add”.',
  ],
  appleNote:
    'On iPhone, Safari and the Home Screen app keep separate local saves. Install before your first game or use a location with online backup.',
  other: 'Opened a link in Messenger? Copy it and paste it into Safari or Chrome.',
} as const;
