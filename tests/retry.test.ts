import { expect, test } from "bun:test";
import { retry } from "@/lib/retry";

test("retry: tries again until it works, waiting longer each time", async () => {
  let calls = 0;
  const waits: number[] = [];
  const realTimeout = globalThis.setTimeout;
  // No real waiting in a test.
  globalThis.setTimeout = ((fn: () => void) => realTimeout(fn, 0)) as typeof setTimeout;
  try {
    const got = await retry(
      async () => {
        if (++calls < 4) throw new Error("not yet");
        return "ok";
      },
      { onWait: (ms) => waits.push(ms) },
    );
    expect(got).toBe("ok");
    expect(calls).toBe(4);
    expect(waits).toEqual([1000, 2000, 4000]);
  } finally {
    globalThis.setTimeout = realTimeout;
  }
});

test("retry: gives up after `tries`, or when told to stop", async () => {
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = ((fn: () => void) => realTimeout(fn, 0)) as typeof setTimeout;
  try {
    let calls = 0;
    await expect(retry(async () => { calls++; throw new Error("down"); }, { tries: 3 })).rejects.toThrow("down");
    expect(calls).toBe(3);
    let stopped = false;
    calls = 0;
    const run = retry(async () => { calls++; stopped = true; throw new Error("gone"); }, { stop: () => stopped });
    await expect(run).rejects.toThrow("gone");
    expect(calls).toBe(1);
  } finally {
    globalThis.setTimeout = realTimeout;
  }
});
