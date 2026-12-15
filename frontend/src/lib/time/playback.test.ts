import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { visitDurationMs, type Visit } from "../domain/journey";
import type { LocatedPlace } from "../domain/selection";
import { charter, place } from "../domain/testFixtures";
import { Playback } from "./playback.svelte";

/** Animation frames run only when the test advances the clock. */
let now = 0;
let pendingFrames: FrameRequestCallback[] = [];

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

/** Moves the clock forward one frame at a time and runs the frames waiting at each step. */
async function advance(milliseconds: number, frameMs = 50): Promise<void> {
  for (let passed = 0; passed < milliseconds; passed += frameMs) {
    now += frameMs;
    const frames = pendingFrames;
    pendingFrames = [];
    for (const frame of frames) frame(now);
    await settle();
  }
}

function visitAt(placeId: number, day: number): Visit {
  const located = place({ id: placeId, name: `Ort ${placeId}` }) as LocatedPlace;
  const time = Date.UTC(1280, 4, day);
  return {
    rulerId: "magnus_ladulas",
    place: located,
    charters: [{ charter: charter({ placeId }), place: located }],
    startTime: time,
    endTime: time,
  };
}

beforeEach(() => {
  now = 0;
  pendingFrames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    pendingFrames.push(callback);
    return pendingFrames.length;
  });
  vi.spyOn(performance, "now").mockImplementation(() => now);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Playback", () => {
  const journey = [visitAt(1, 1), visitAt(2, 3), visitAt(1, 5)];
  const visitMs = visitDurationMs(journey[0]!);

  it("plays every visit and counts the places at the end", async () => {
    const playback = new Playback();
    const finished = playback.start(journey, false);
    expect(playback.status).toBe("playing");
    expect(playback.visitIndex).toBe(0);

    await advance(visitMs);
    expect(playback.visitIndex).toBe(1);
    expect(playback.lights.map((light) => [light.place.id, light.phase])).toEqual([
      [1, "fading"],
      [2, "on"],
    ]);

    await advance(visitMs * 2);
    await finished;
    expect(playback.status).toBe("stopped");
    expect(playback.finishedPlaceCount).toBe(2);
    expect(playback.headTime).toBeNull();
  });

  it("stands still while paused", async () => {
    const playback = new Playback();
    void playback.start(journey, false);
    await advance(visitMs / 2);
    playback.togglePause();
    await advance(visitMs * 3);
    expect(playback.status).toBe("paused");
    expect(playback.visitIndex).toBe(0);

    playback.togglePause();
    await advance(visitMs);
    expect(playback.visitIndex).toBe(1);
  });

  it("stops in the middle of a visit and changes nothing afterwards", async () => {
    const playback = new Playback();
    const finished = playback.start(journey, false);
    await advance(visitMs / 2);
    playback.stop();
    await advance(visitMs * 3);
    await finished;
    expect(playback.status).toBe("stopped");
    expect(playback.visit).toBeNull();
    expect(playback.lights).toEqual([]);
    expect(playback.finishedPlaceCount).toBeNull();
  });

  it("lets a new run take over from one that was interrupted", async () => {
    const playback = new Playback();
    const first = playback.start(journey, false);
    await advance(visitMs / 2);
    const second = playback.start([visitAt(3, 10)], false);
    await advance(visitMs * 3);
    await Promise.all([first, second]);
    expect(playback.finishedPlaceCount).toBe(1);
    expect(playback.lights.map((light) => light.place.id)).toEqual([3]);
  });

  it("does nothing without visits", async () => {
    const playback = new Playback();
    await playback.start([], false);
    expect(playback.status).toBe("stopped");
    expect(pendingFrames).toEqual([]);
  });
});
