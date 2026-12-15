<script lang="ts">
  import type { Place } from "../api/client";
  import type { PlacedCharter } from "../domain/selection";

  interface Props {
    /** All charters. The list does not follow the filters, so that nothing to review is hidden. */
    allItems: PlacedCharter[];
    onSelect: (place: Place, charters: PlacedCharter[]) => void;
  }

  let { allItems, onSelect }: Props = $props();

  const placesToReview = $derived.by(() => {
    const byPlace = new Map<number, { place: Place; charters: PlacedCharter[] }>();
    for (const item of allItems) {
      if (!item.place?.reviewReason) continue;
      const entry = byPlace.get(item.place.id) ?? { place: item.place, charters: [] };
      entry.charters.push(item);
      byPlace.set(item.place.id, entry);
    }
    return [...byPlace.values()].sort((a, b) => a.place.name.localeCompare(b.place.name, "sv"));
  });
</script>

<div class="panel">
  <h2>Att se över ({placesToReview.length})</h2>
  <ul>
    {#each placesToReview as { place, charters } (place.id)}
      <li>
        <button onclick={() => onSelect(place, charters)}>
          <span><b>{place.name}</b>{place.location ? "" : " · saknar plats"}</span>
          <span class="secondary">{place.reviewReason}</span>
        </button>
      </li>
    {/each}
  </ul>
</div>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    max-height: 260px;
    overflow: auto;
    font-size: 14px;
  }
  li {
    border-top: 1px solid var(--line);
  }
  button {
    all: unset;
    box-sizing: border-box;
    width: 100%;
    padding: 6px 0;
    display: grid;
    gap: 2px;
    cursor: pointer;
  }
  button:hover,
  button:focus-visible {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  b {
    font-weight: 600;
  }
  .secondary {
    color: var(--muted);
    font-size: 13px;
  }
</style>
