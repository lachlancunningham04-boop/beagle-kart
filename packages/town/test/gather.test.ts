import { afterEach, expect, test, vi } from "vitest";
import { overpass } from "../src/gather";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Stands in for the map servers. Each answer is a status, or what they send back. */
function servers(...answers: Array<number | object>): string[] {
  const asked: string[] = [];
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(new URL(url).host);
    const answer = answers[asked.length - 1] ?? 504;
    return typeof answer === "number" ? new Response("busy", { status: answer }) : new Response(JSON.stringify(answer));
  });
  return asked;
}

test("when one map server is busy, the other gets asked", async () => {
  const asked = servers(504, { elements: [{ type: "way" }] });
  expect(await overpass("way;out;")).toHaveLength(1);
  expect(asked).toEqual(["overpass-api.de", "overpass.private.coffee"]);
});

test("half a town doesn't count as an answer", async () => {
  servers({ elements: [], remark: "runtime error: Query timed out" }, { elements: [{ type: "way" }] });
  expect(await overpass("way;out;")).toHaveLength(1);
});

test("it gives up in the end", async () => {
  const asked = servers();
  const answer = expect(overpass("way;out;")).rejects.toThrow("504");
  await vi.runAllTimersAsync();
  await answer;
  expect(asked).toHaveLength(6);
});
