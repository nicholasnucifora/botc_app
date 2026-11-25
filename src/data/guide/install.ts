/** Putting the app on a phone's home screen, so it opens like any other app. */
export const INSTALL = {
  title: 'Put the app on your phone',
  why: 'It gets its own icon on your home screen and opens full screen, without the browser’s bars, like any other app. It works with no signal too.',
  android: [
    'In Chrome, tap ⋮ at the top right.',
    'Tap "Add to Home screen" (or "Install app"), then "Install".',
    'Open it from the new icon on your home screen.',
  ],
  apple: [
    'In Safari, tap the Share button (the square with an arrow) at the bottom.',
    'Scroll down, tap "Add to Home Screen", then "Add".',
    'Open it from the new icon on your home screen.',
  ],
  /** iPhone home-screen apps don't share what Safari saved. */
  appleNote:
    'On an iPhone, the app on your home screen doesn’t see what you saved in Safari, so set it up before your first game (or use a host: it backs your games up, and they come across).',
  other: 'In another browser, look for "Add to Home screen" or "Install" in its menu.',
} as const;
