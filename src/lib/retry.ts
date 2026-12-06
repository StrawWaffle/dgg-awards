/** How long to wait before try n+1: 1, 2, 4, 8 s, then every 15 s. */
const waitFor = (n: number) => Math.min(15_000, 1000 * 2 ** n);

type Options = {
  /** How many tries in all (default: until it works or `stop` says so). */
  tries?: number;
  /** Before each wait: how long, and what went wrong. */
  onWait?: (ms: number, error: unknown) => void;
  /** True once the answer isn't wanted any more (the page moved on). */
  stop?: () => boolean;
};

/** Runs `fn` until it works, waiting longer between tries. Throws the last error once it gives up. */
export async function retry<T>(fn: () => Promise<T>, { tries = Infinity, onWait, stop }: Options = {}): Promise<T> {
  for (let n = 0; ; n++) {
    try {
      return await fn();
    } catch (error) {
      if (n + 1 >= tries || stop?.()) throw error;
      const ms = waitFor(n);
      onWait?.(ms, error);
      await new Promise((r) => setTimeout(r, ms));
      if (stop?.()) throw error;
    }
  }
}

/**
 * fetch, tried again when the connection drops or the server answers 5xx
 * (restarting for a deploy, the tunnel hiccuping). A 4xx is an answer and
 * comes back as it is.
 */
export function fetchRetry(url: string, init?: RequestInit, options?: Options): Promise<Response> {
  return retry(async () => {
    const res = await fetch(url, init);
    if (res.status >= 500) throw new Error(`${url} answered ${res.status}`);
    return res;
  }, options);
}
