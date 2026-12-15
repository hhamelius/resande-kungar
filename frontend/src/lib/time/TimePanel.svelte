<script lang="ts">
  import type { Ruler } from "../api/client";
  import { dateToTime, DAYS, displayMidpoint, timeToFractionalYear } from "../domain/dates";
  import { formatPeriod, periodBetweenHandles, type YearPeriod } from "../domain/period";
  import type { PlacedCharter } from "../domain/selection";
  import type { Playback } from "./playback.svelte";

  interface Props {
    rulers: Ruler[];
    allItems: PlacedCharter[];
    selectedItems: PlacedCharter[];
    selectedRulerIds: ReadonlySet<string>;
    rulerColors: ReadonlyMap<string, string>;
    wholePeriod: YearPeriod;
    period: YearPeriod;
    playback: Playback;
    onPeriodChange: (period: YearPeriod) => void;
    /** Click on a ruler's row: show only that ruler, or everyone if already alone. */
    onRulerRowClick: (rulerId: string) => void;
    /** false when the selection has no charters with a place, so there is nothing to play. */
    canPlay: boolean;
    onPlay: () => void;
  }

  let {
    rulers,
    allItems,
    selectedItems,
    selectedRulerIds,
    rulerColors,
    wholePeriod,
    period,
    playback,
    onPeriodChange,
    onRulerRowClick,
    canPlay,
    onPlay,
  }: Props = $props();

  const ROW_HEIGHT = 22;
  const AXIS_HEIGHT = 20;
  const THUMB_HALF_WIDTH = 9;
  const RIGHT_MARGIN = 8;

  let width = $state(0);
  const labelWidth = $derived(Math.min(150, width * 0.3));
  const height = $derived(rulers.length * ROW_HEIGHT + AXIS_HEIGHT + 6);

  /** The part of a known reign that lies on the axis, so the bar does not cover the names; null if none. */
  function reignWithinAxis(ruler: Ruler): { from: number; to: number } | null {
    if (ruler.reignStart == null || ruler.reignEnd == null) return null;
    const from = Math.max(wholePeriod.fromYear, ruler.reignStart);
    const to = Math.min(wholePeriod.toYear + 1, ruler.reignEnd + 1);
    return from < to ? { from, to } : null;
  }

  // The axis runs from the start of the first year to the end of the last.
  function x(fractionalYear: number): number {
    const span = wholePeriod.toYear + 1 - wholePeriod.fromYear;
    return labelWidth + ((fractionalYear - wholePeriod.fromYear) / span) * (width - RIGHT_MARGIN - labelWidth);
  }
  const ticks = $derived.by(() => {
    const step = width < 520 ? 25 : 10;
    const first = Math.ceil(wholePeriod.fromYear / step) * step;
    const values: number[] = [];
    for (let year = first; year <= wholePeriod.toYear + 1; year += step) values.push(year);
    return values;
  });

  const selectedIds = $derived(new Set(selectedItems.map((item) => item.charter.id)));
  const chartersByRuler = $derived.by(() => {
    const byRuler = new Map<string, PlacedCharter[]>();
    for (const item of allItems) {
      for (const rulerId of item.charter.issuers) {
        const list = byRuler.get(rulerId);
        if (list) list.push(item);
        else byRuler.set(rulerId, [item]);
      }
    }
    return byRuler;
  });

  const shownAlone = (rulerId: string) => selectedRulerIds.size === 1 && selectedRulerIds.has(rulerId);

  // The two handles mark year boundaries: the start of the first year and the end of the last.
  let firstHandle = $state(0);
  let secondHandle = $state(0);
  // Follow the period when it changes from outside (a ruler chosen, "Hela perioden"), but leave
  // the handles alone while they already describe it, so that a dragged handle does not jump.
  $effect.pre(() => {
    const shown = periodBetweenHandles(firstHandle, secondHandle, wholePeriod);
    if (shown.fromYear === period.fromYear && shown.toYear === period.toYear) return;
    firstHandle = period.fromYear;
    secondHandle = period.toYear + 1;
  });
  // A moved handle and the new period are set in one event handler. With bind:value the handle was
  // set in a listener of its own, and the effect above ran in between (before the period had
  // changed) and moved the handle back, so the sliders could not be moved (#57).
  function moveHandle(handle: "first" | "second", event: Event & { currentTarget: HTMLInputElement }) {
    const value = event.currentTarget.valueAsNumber;
    if (handle === "first") firstHandle = value;
    else secondHandle = value;
    onPeriodChange(periodBetweenHandles(firstHandle, secondHandle, wholePeriod));
  }

  const playLabel = $derived(
    playback.status === "playing"
      ? "Pausa"
      : playback.status === "paused"
        ? "Fortsätt"
        : !canPlay
          ? "Inget att spela upp"
          : selectedRulerIds.size === 1
          ? "Spela resan"
          : "Spela resorna",
  );
</script>

<div class="controls">
  <span class="buttons">
    <button
      class="play"
      disabled={!playback.isActive && !canPlay}
      onclick={() => (playback.isActive ? playback.togglePause() : onPlay())}>{playLabel}</button
    >
    <button class="link" onclick={() => onPeriodChange(wholePeriod)}>Hela perioden</button>
  </span>
  <output>{formatPeriod(period)}</output>
</div>

<div class="handles" style:margin-left="{labelWidth - THUMB_HALF_WIDTH}px" style:margin-right="{RIGHT_MARGIN - THUMB_HALF_WIDTH}px">
  <input
    type="range"
    aria-label="Från år"
    min={wholePeriod.fromYear}
    max={wholePeriod.toYear + 1}
    step="1"
    value={firstHandle}
    oninput={(event) => moveHandle("first", event)}
  />
  <input
    type="range"
    aria-label="Till år"
    min={wholePeriod.fromYear}
    max={wholePeriod.toYear + 1}
    step="1"
    value={secondHandle}
    oninput={(event) => moveHandle("second", event)}
  />
</div>

<!-- One row per ruler: the reign as a pale bar, each day-dated charter as a tick and each other
     charter as a box over its whole date range (bold/filled when the place is on the map, faint
     when outside the selection). -->
<div class="strip" bind:clientWidth={width}>
  {#if width > 0}
    <svg {height} viewBox="0 0 {width} {height}" role="group" aria-label="Tidslinje per regent">
      <rect
        x={x(period.fromYear)}
        y="0"
        width={x(period.toYear + 1) - x(period.fromYear)}
        height={height - AXIS_HEIGHT}
        fill="var(--ink)"
        opacity="0.06"
      />
      {#each ticks as year (year)}
        <line x1={x(year)} x2={x(year)} y1="0" y2={height - AXIS_HEIGHT} stroke="var(--line)" />
        <text x={x(year)} y={height - 5} text-anchor="middle" class="axis">{year}</text>
      {/each}
      {#each rulers as ruler, index (ruler.id)}
        {@const y = index * ROW_HEIGHT + 12}
        {@const color = rulerColors.get(ruler.id)}
        <g
          class="row"
          role="button"
          tabindex="0"
          aria-label={shownAlone(ruler.id) ? "Visa alla" : `Visa bara ${ruler.name}`}
          opacity={selectedRulerIds.has(ruler.id) ? 1 : 0.35}
          onclick={() => onRulerRowClick(ruler.id)}
          onkeydown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            onRulerRowClick(ruler.id);
          }}
        >
          <title>{shownAlone(ruler.id) ? "Visa alla" : `Visa bara ${ruler.name}`}</title>
          <rect class="row-background" x="0" y={y - ROW_HEIGHT / 2} {width} height={ROW_HEIGHT} fill="transparent" />
          {#if reignWithinAxis(ruler)}
            {@const reignOnAxis = reignWithinAxis(ruler)!}
            <rect
              x={x(reignOnAxis.from)}
              y={y - 5}
              width={x(reignOnAxis.to) - x(reignOnAxis.from)}
              height="10"
              fill={color}
              opacity="0.15"
              rx="2"
            />
          {/if}
          <text x="0" y={y + 4} class="axis" font-weight={shownAlone(ruler.id) ? 700 : 400}>{ruler.name}</text>
          {#each chartersByRuler.get(ruler.id) ?? [] as item (item.charter.id)}
            {@const date = item.charter.date}
            {@const opacity = selectedIds.has(item.charter.id) ? 1 : 0.25}
            {#if date.precision === "day"}
              {@const tickX = x(timeToFractionalYear(displayMidpoint(date)))}
              <line
                x1={tickX}
                x2={tickX}
                y1={y - 7}
                y2={y + 7}
                stroke={color}
                stroke-width={item.place?.location ? 2.5 : 1}
                {opacity}
              />
            {:else}
              <!-- Not dated to the day: the whole range is drawn, so that no exact day is implied. -->
              {@const startX = x(timeToFractionalYear(dateToTime(date.from)))}
              {@const endX = x(timeToFractionalYear(dateToTime(date.to) + DAYS(1)))}
              <rect
                x={startX}
                y={y - 3}
                width={Math.max(2, endX - startX)}
                height="6"
                fill={item.place?.location ? color : "none"}
                stroke={color}
                stroke-width="1"
                fill-opacity="0.35"
                {opacity}
              />
            {/if}
          {/each}
        </g>
      {/each}
      {#if playback.headTime != null}
        {@const headX = x(timeToFractionalYear(playback.headTime))}
        <line x1={headX} x2={headX} y1="0" y2={height - AXIS_HEIGHT} stroke="var(--ink)" stroke-width="2" />
      {/if}
    </svg>
  {/if}
</div>

<style>
  .controls {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: center;
    margin-bottom: 4px;
  }
  .buttons {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  output {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    white-space: nowrap;
    font-size: 20px;
  }
  .play {
    font: inherit;
    font-weight: 600;
    border: 1px solid var(--ink);
    background: var(--ink);
    color: var(--background);
    border-radius: 6px;
    padding: 8px 14px;
    cursor: pointer;
    min-height: 40px;
  }
  .play:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .link {
    font: inherit;
    font-size: 13px;
    color: var(--muted);
    border: 0;
    background: none;
    cursor: pointer;
    padding: 4px 0;
  }
  .link:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .handles {
    position: relative;
    height: 40px;
  }
  .handles::before {
    content: "";
    position: absolute;
    left: 9px;
    right: 9px;
    top: 50%;
    height: 4px;
    margin-top: -2px;
    border-radius: 2px;
    background: var(--line);
  }
  .handles input {
    position: absolute;
    inset: 0;
    width: 100%;
    pointer-events: none;
    appearance: none;
    background: none;
    margin: 0;
  }
  .handles input::-webkit-slider-thumb {
    pointer-events: auto;
    appearance: none;
    width: 18px;
    height: 28px;
    border-radius: 4px;
    background: var(--ink);
    cursor: ew-resize;
  }
  .handles input::-moz-range-thumb {
    pointer-events: auto;
    width: 18px;
    height: 28px;
    border-radius: 4px;
    background: var(--ink);
    border: 0;
    cursor: ew-resize;
  }
  .strip svg {
    width: 100%;
    display: block;
  }
  .row {
    cursor: pointer;
  }
  .row:hover .row-background,
  .row:focus-visible .row-background {
    fill: color-mix(in srgb, var(--ink) 7%, transparent);
  }
  .row:focus-visible {
    outline: none;
  }
  .axis {
    stroke: var(--background);
  }
</style>
