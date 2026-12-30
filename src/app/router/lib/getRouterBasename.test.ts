import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getRouterBasename } from './getRouterBasename';

function addAppScript(): void {
  const script = document.createElement('script');

  script.setAttribute('src', 'seabattle.min.js');
  document.head.append(script);
}

describe('getRouterBasename', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
    document.querySelector('script[src$="seabattle.min.js"]')?.remove();
  });

  it('returns an empty basename for root routes', () => {
    expect(getRouterBasename()).toBe('');

    window.history.replaceState({}, '', '/verify-email?token=verify-token');
    expect(getRouterBasename()).toBe('');
  });

  it('extracts a prefix from a deep link route', () => {
    window.history.replaceState({}, '', '/seabattle/reset-password/?token=reset-token');

    expect(getRouterBasename()).toBe('/seabattle');

    window.history.replaceState({}, '', '/seabattle/signin');
    expect(getRouterBasename()).toBe('/seabattle');

    window.history.replaceState({}, '', '/seabattle/rating');
    expect(getRouterBasename()).toBe('/seabattle');
  });

  it('infers a subpath from the app script location on the home page', () => {
    window.history.replaceState({}, '', '/seabattle/');
    addAppScript();

    expect(getRouterBasename()).toBe('/seabattle');
  });

  it('returns an empty basename when the script is served from the root', () => {
    window.history.replaceState({}, '', '/');
    addAppScript();

    expect(getRouterBasename()).toBe('');
  });
});
