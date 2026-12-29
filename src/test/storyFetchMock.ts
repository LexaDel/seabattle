export type StoryFetchMockHandler = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response | null>;

const INSTALLED_KEY = '__seabattleStoryFetchMockInstalled';
const HANDLER_KEY = '__seabattleStoryFetchMockHandler';

/**
 * Installs a single persistent window.fetch wrapper and routes matching calls to `handler`.
 * `handler` resolves to `null` to fall through to the native fetch.
 * Cleanup never restores window.fetch, so overlapping story mounts cannot clobber each other.
 */
export function installStoryFetchMock(handler: StoryFetchMockHandler): () => void {
  const scope = window as unknown as Record<string, unknown>;

  if (scope[INSTALLED_KEY] !== true) {
    const nativeFetch = window.fetch.bind(window);
    const wrappedFetch: typeof fetch = async (input, init) => {
      const current = scope[HANDLER_KEY] as StoryFetchMockHandler | null | undefined;
      if (current) {
        const mocked = await current(input, init);
        if (mocked !== null) {
          return mocked;
        }
      }
      return nativeFetch(input, init);
    };

    window.fetch = wrappedFetch;
    scope[INSTALLED_KEY] = true;
  }

  scope[HANDLER_KEY] = handler;

  return () => {
    if (scope[HANDLER_KEY] === handler) {
      scope[HANDLER_KEY] = undefined;
    }
  };
}
