import { describe, expect, it } from 'vitest';
import { openBrowserLink, needsExternalBrowser, shouldOfferInstall } from './install';

describe('putting the app on a phone', () => {
  it('asks a phone in the browser, once', () => {
    expect(shouldOfferInstall('android', false, false)).toBe(true);
    expect(shouldOfferInstall('apple', false, false)).toBe(true);
    // Answered (done or skipped), or already opened as the app: not again.
    expect(shouldOfferInstall('android', false, true)).toBe(false);
    expect(shouldOfferInstall('apple', true, false)).toBe(false);
  });

  it('never asks a computer', () => {
    expect(shouldOfferInstall('other', false, false)).toBe(false);
  });
});

describe('opening the install guide from another app', () => {
  it('recognises embedded browsers even when they also claim Safari or Chrome', () => {
    expect(
      needsExternalBrowser(
        'apple',
        'iPhone AppleWebKit Mobile Safari/604.1 [FBAN/MessengerForiOS;FBAV/499]',
      ),
    ).toBe(true);
    expect(needsExternalBrowser('apple', 'iPhone AppleWebKit/605.1.15 Mobile/15E148')).toBe(true);
    expect(
      needsExternalBrowser('android', 'Linux; Android 14; Pixel 8; wv) Chrome Mobile Safari'),
    ).toBe(true);
    expect(needsExternalBrowser('android', 'Android FB_IAB/MESSENGER')).toBe(true);
    expect(
      needsExternalBrowser('apple', 'iPhone AppleWebKit Version/26.0 Mobile Safari/604.1'),
    ).toBe(false);
    expect(needsExternalBrowser('android', 'Android Chrome/140 Mobile Safari/537.36')).toBe(false);
  });

  it('only hands the current HTTPS site to the browser, keeping test and live separate', () => {
    const url = new URL('https://cloud-hosts.botc-storyteller.pages.dev/?release=123#private');
    expect(openBrowserLink('apple', url)).toBe(
      'x-safari-https://cloud-hosts.botc-storyteller.pages.dev/',
    );
    expect(openBrowserLink('android', url)).toBe(
      'intent://cloud-hosts.botc-storyteller.pages.dev/#Intent;scheme=https;package=com.android.chrome;end',
    );
    expect(openBrowserLink('apple', new URL('http://localhost:7855/'))).toBeUndefined();
  });
});
