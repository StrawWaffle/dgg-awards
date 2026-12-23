import { expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { keepError } from "@/server/error-log";

const lines = async (file: string) => (await readFile(file, "utf8")).trim().split("\n").map((l) => JSON.parse(l));

test("page errors are kept in order, and the file starts over when full", async () => {
  const dir = await mkdtemp(join(tmpdir(), "errors-"));
  const file = join(dir, "logs", "e.jsonl");
  try {
    await Promise.all([1, 2, 3].map((n) => keepError({ n }, file)));
    expect((await lines(file)).map((l) => l.n)).toEqual([1, 2, 3]);
    expect((await lines(file))[0].at).toMatch(/^\d{4}-\d\d-\d\dT/);
    await keepError({ n: 4 }, file, 150);
    expect((await lines(file)).map((l) => l.n)).toEqual([4]);
    expect((await lines(`${file}.1`)).map((l) => l.n)).toEqual([1, 2, 3]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a file that can't be written doesn't throw", async () => {
  await keepError({ n: 1 }, "/dev/null/nope/e.jsonl");
});
