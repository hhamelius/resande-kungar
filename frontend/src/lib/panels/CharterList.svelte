<script lang="ts">
  import type { Ruler } from "../api/client";
  import { issuerNames, sourceReference } from "../domain/charterText";
  import { SOURCE_STATUS_LABEL } from "../domain/labels";
  import { formatDateRange } from "../domain/dates";
  import type { PlacedCharter } from "../domain/selection";

  interface Props {
    items: PlacedCharter[];
    rulersById: ReadonlyMap<string, Ruler>;
    onSelect: (item: PlacedCharter) => void;
  }

  let { items, rulersById, onSelect }: Props = $props();

  // Only the first charters are drawn, so that a large selection does not build thousands of rows.
  const PAGE_SIZE = 200;
  let shownCount = $state(PAGE_SIZE);
  $effect.pre(() => {
    void items;
    shownCount = PAGE_SIZE;
  });
  const shownItems = $derived(items.slice(0, shownCount));
</script>

<div class="panel">
  <h2>Brev i perioden ({items.length})</h2>
  <ol>
    {#each shownItems as item (item.charter.id)}
      {@const { charter, place } = item}
      <li>
        <button onclick={() => onSelect(item)}>
          <span class="date">{formatDateRange(charter.date)}</span>
          <span>{place?.name ?? "utan ort"} · {issuerNames(charter, rulersById)}</span>
          <span class="secondary">
            {sourceReference(charter)} · bok: {SOURCE_STATUS_LABEL[charter.inStromberg]}{place && !place.location ? " · koordinat saknas" : ""}
          </span>
        </button>
      </li>
    {/each}
  </ol>
  {#if items.length > shownCount}
    <button class="more" onclick={() => (shownCount += PAGE_SIZE)}>
      Visa fler ({items.length - shownCount} till)
    </button>
  {/if}
</div>

<style>
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    max-height: 330px;
    overflow: auto;
    font-size: 14px;
  }
  li {
    border-top: 1px solid var(--line);
  }
  li button {
    all: unset;
    box-sizing: border-box;
    width: 100%;
    padding: 7px 0;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 4px 10px;
    cursor: pointer;
  }
  li button:hover,
  li button:focus-visible {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .more {
    font: inherit;
    font-size: 13px;
    color: var(--muted);
    border: 0;
    background: none;
    cursor: pointer;
    padding: 8px 0 0;
  }
  .more:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .date {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: var(--muted);
  }
  .secondary {
    grid-column: 2;
    color: var(--muted);
    font-size: 13px;
  }
</style>
