<script lang="ts" module>
  import type { Place } from "../api/client";
  import type { PlacedCharter } from "../domain/selection";

  /** What the details panel shows: one place (or "Utan ort") and some of its charters. */
  export interface DetailsContent {
    title: string;
    place: Place | null;
    charters: PlacedCharter[];
  }
</script>

<script lang="ts">
  import type { Ruler } from "../api/client";
  import { certaintyDescription, issuerNames, placeDescription, sourceReference } from "../domain/charterText";
  import { formatDateRange } from "../domain/dates";

  interface Props {
    content: DetailsContent | null;
    rulersById: ReadonlyMap<string, Ruler>;
  }

  let { content, rulersById }: Props = $props();
</script>

<div class="panel details" aria-live="polite">
  {#if !content}
    <span class="note">Klicka på en ort eller ett brev.</span>
  {:else}
    <b class="title">{content.title}</b>
    {#if content.place}
      <p class="note">{placeDescription(content.place)}{content.place.comment ? ` ${content.place.comment}` : ""}</p>
      {#if content.place.reviewReason}
        <p class="note review"><span class="review-mark">?</span> Att se över: {content.place.reviewReason}</p>
      {/if}
    {/if}
    {#each content.charters as { charter } (charter.id)}
      <p class="charter">
        <span class="date">{formatDateRange(charter.date)}</span> · {issuerNames(charter, rulersById)} · {sourceReference(charter)}
        <br />
        <span class="note">{certaintyDescription(charter)}</span>
        {#if charter.placeSourceText}
          <!-- Source text, shown as written. -->
          <br /><span class="note">Ort enligt källan: {charter.placeSourceText}</span>
        {/if}
        {#if charter.note}
          <br /><span class="note">{charter.note}</span>
        {/if}
      </p>
    {/each}
  {/if}
</div>

<style>
  .details {
    min-height: 60px;
    font-size: 14px;
  }
  .title {
    font-size: 16px;
  }
  p {
    margin: 6px 0 0;
  }
  .charter {
    margin-top: 8px;
  }
  .date {
    font-variant-numeric: tabular-nums;
  }
  .review {
    color: var(--review-text);
  }
</style>
