<script lang="ts">
  import type { Ruler } from "../api/client";
  import { formatDateRange } from "../domain/dates";
  import { isPlaceUncertain, shortPlaceName } from "../domain/placeCertainty";
  import type { Playback } from "./playback.svelte";

  interface Props {
    playback: Playback;
    rulersById: ReadonlyMap<string, Ruler>;
    rulerColors: ReadonlyMap<string, string>;
  }

  let { playback, rulersById, rulerColors }: Props = $props();

  const visit = $derived(playback.visit);
  const first = $derived(visit?.charters[0]);
  const last = $derived(visit?.charters[visit.charters.length - 1]);
  const uncertain = $derived(visit?.charters.some(({ charter, place }) => isPlaceUncertain(charter, place)) ?? false);
</script>

{#if visit && first && last}
  <div class="caption" aria-live="polite">
    {#if playback.multipleRulers}
      <span style:color={rulerColors.get(visit.rulerId)}>●</span> {rulersById.get(visit.rulerId)?.name}<br />
    {/if}
    <b>
      {formatDateRange(first.charter.date)}{visit.charters.length > 1 ? ` – ${formatDateRange(last.charter.date)}` : ""}
    </b>
    · {shortPlaceName(visit.place.name)}{visit.charters.length > 1 ? ` · ${visit.charters.length} brev` : ""}{uncertain
      ? " · osäker ort"
      : ""}
    <br />
    <span class="note">Besök {playback.visitIndex + 1} av {playback.visitCount}</span>
    {#if playback.finishedPlaceCount != null}
      <br /><span class="note">Slut · {playback.finishedPlaceCount} orter</span>
    {/if}
  </div>
{/if}

<style>
  .caption {
    position: absolute;
    top: 12px;
    left: 12px;
    max-width: calc(100% - 24px);
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 8px 12px;
    font-size: 15px;
    pointer-events: none;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }
  b {
    font-variant-numeric: tabular-nums;
  }
</style>
