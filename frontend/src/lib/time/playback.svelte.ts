import { visitDurationMs, type Visit } from "../domain/journey";
import { isPlaceUncertain } from "../domain/placeCertainty";
import type { LocatedPlace } from "../domain/selection";

/** A place lit up on the map while the journey is played. */
export interface PlaybackLight {
  key: string;
  rulerId: string;
  place: LocatedPlace;
  /** `on` while the ruler is there, `fading` once the ruler has left. */
  phase: "on" | "fading";
  uncertain: boolean;
}

/**
 * Plays one or more rulers' journeys as a sequence of visits, as in the prototype. Each visit is
 * shown for `visitDurationMs`; meanwhile the playhead on the time strip moves across the stay.
 * The place lights up when the ruler arrives and fades when the ruler leaves.
 */
export class Playback {
  status = $state<"stopped" | "playing" | "paused">("stopped");
  visit = $state<Visit | null>(null);
  visitIndex = $state(0);
  visitCount = $state(0);
  multipleRulers = $state(false);
  /**
   * Position of the playhead on the time strip, moving between the display midpoints of the
   * visit's first and last charter. For drawing only: never shown or stored as a date.
   */
  headTime = $state<number | null>(null);
  lights = $state<PlaybackLight[]>([]);
  /** Number of places visited, set when the journey has been played to the end. */
  finishedPlaceCount = $state<number | null>(null);

  #run = 0;

  get isActive(): boolean {
    return this.status !== "stopped";
  }

  async start(visits: Visit[], multipleRulers: boolean): Promise<void> {
    this.stop();
    if (visits.length === 0) return;
    const run = this.#run;
    this.status = "playing";
    this.visitCount = visits.length;
    this.multipleRulers = multipleRulers;
    const visitedPlaces = new Set<number>();

    for (const [index, visit] of visits.entries()) {
      this.visit = visit;
      this.visitIndex = index;
      visitedPlaces.add(visit.place.id);
      const light = this.#lightUp(visit);
      const completed = await this.#animate(run, visitDurationMs(visit), (progress) => {
        this.headTime = visit.startTime + (visit.endTime - visit.startTime) * progress;
      });
      if (!completed) return;
      light.phase = "fading";
    }

    this.status = "stopped";
    this.headTime = null;
    this.finishedPlaceCount = visitedPlaces.size;
  }

  togglePause(): void {
    if (this.status === "playing") this.status = "paused";
    else if (this.status === "paused") this.status = "playing";
  }

  stop(): void {
    this.#run++;
    this.status = "stopped";
    this.visit = null;
    this.headTime = null;
    this.lights = [];
    this.finishedPlaceCount = null;
  }

  #lightUp(visit: Visit): PlaybackLight {
    const key = `${visit.rulerId}|${visit.place.id}`;
    const uncertain = visit.charters.some(({ charter, place }) => isPlaceUncertain(charter, place));
    let light = this.lights.find((existing) => existing.key === key);
    if (!light) {
      this.lights.push({ key, rulerId: visit.rulerId, place: visit.place, phase: "on", uncertain });
      light = this.lights[this.lights.length - 1]!;
    }
    light.phase = "on";
    light.uncertain = uncertain;
    return light;
  }

  /**
   * Calls `onProgress` with 0–1 on each frame, pausing when paused. false if stopped meanwhile.
   * A stopped run notices it on its next frame, which a hidden browser tab can delay; `#run`
   * keeps it from changing anything after a new run has started.
   */
  #animate(run: number, durationMs: number, onProgress: (progress: number) => void): Promise<boolean> {
    return new Promise((resolve) => {
      let elapsed = 0;
      let previousFrame = performance.now();
      const frame = (now: number) => {
        if (run !== this.#run) return resolve(false);
        if (this.status === "playing") elapsed += now - previousFrame;
        previousFrame = now;
        const progress = Math.min(1, elapsed / durationMs);
        onProgress(progress);
        if (progress < 1) requestAnimationFrame(frame);
        else resolve(true);
      };
      requestAnimationFrame(frame);
    });
  }
}
