<script lang="ts">
  import { onMount } from "svelte";
  import type { Place } from "./lib/api/client";
  import { loadAtlasData, type AtlasData } from "./lib/data/loadAtlasData";
  import { rulerColors } from "./lib/domain/colors";
  import { yearRange } from "./lib/domain/dates";
  import { combinedVisits } from "./lib/domain/journey";
  import { periodForRulers, type YearPeriod } from "./lib/domain/period";
  import { rulersAfterClick } from "./lib/domain/rulerSelection";
  import {
    hasLocation,
    passesSourceFilters,
    selectCharters,
    withPlaces,
    type PlacedCharter,
    type Selection,
  } from "./lib/domain/selection";
  import AtlasMap from "./lib/map/AtlasMap.svelte";
  import { loadCoastline, type Coastline } from "./lib/map/coastline";
  import MapLegend from "./lib/map/MapLegend.svelte";
  import CharterList from "./lib/panels/CharterList.svelte";
  import FilterPanels from "./lib/panels/FilterPanels.svelte";
  import PlaceDetails, { type DetailsContent } from "./lib/panels/PlaceDetails.svelte";
  import ReviewList from "./lib/panels/ReviewList.svelte";
  import RulerPicker from "./lib/panels/RulerPicker.svelte";
  import { Playback } from "./lib/time/playback.svelte";
  import PlaybackCaption from "./lib/time/PlaybackCaption.svelte";
  import PlaybackLayer from "./lib/time/PlaybackLayer.svelte";
  import TimePanel from "./lib/time/TimePanel.svelte";

  let data = $state<AtlasData | null>(null);
  let coastline = $state<Coastline | null>(null);
  let loadError = $state<string | null>(null);
  /** Why a journey could not be played, shown next to the selection summary. */
  let playbackMessage = $state<string | null>(null);

  onMount(async () => {
    try {
      const [atlasData, loadedCoastline] = await Promise.all([loadAtlasData(), loadCoastline()]);
      coastline = loadedCoastline;
      data = atlasData;
      selectedRulerIds = new Set(atlasData.rulers.map((ruler) => ruler.id));
      period = wholePeriodOf(atlasData);
    } catch (error) {
      loadError = error instanceof Error ? error.message : String(error);
    }
  });

  const allItems = $derived(data ? withPlaces(data.charters, data.placesById) : []);
  const rulersById = $derived(new Map(data?.rulers.map((ruler) => [ruler.id, ruler]) ?? []));
  const colors = $derived(rulerColors(data?.rulers ?? []));

  // What the user has chosen. Defaults as in the prototype.
  let selectedRulerIds = $state<Set<string>>(new Set());
  let onlyInStromberg = $state(false);
  let onlyDayPrecision = $state(false);
  let showUncertainPlaces = $state(true);
  let showRoutes = $state(false);
  let showUncertaintyAreas = $state(true);
  let markPlacesToReview = $state(true);
  let details = $state<DetailsContent | null>(null);

  let period = $state<YearPeriod | null>(null);
  const playback = new Playback();

  /** The years the data covers, null when there are no charters. */
  function wholePeriodOf(atlasData: AtlasData): YearPeriod | null {
    return yearRange(atlasData.charters.map((charter) => charter.date));
  }
  const wholePeriod = $derived(data ? wholePeriodOf(data) : null);

  const selection: Selection | null = $derived(
    period
      ? {
          rulerIds: selectedRulerIds,
          fromYear: period.fromYear,
          toYear: period.toYear,
          onlyInStromberg,
          onlyDayPrecision,
          showUncertainPlaces,
        }
      : null,
  );

  // The details panel shows charters from the selection it was opened in, so it is closed when the selection
  // changes. A message about an earlier playback no longer applies either.
  $effect.pre(() => {
    void selection;
    details = null;
    playbackMessage = null;
  });
  const selectedItems = $derived(selection ? selectCharters(allItems, selection) : []);
  const locatedItems = $derived(selectedItems.filter(hasLocation));
  const placeCount = $derived(new Set(locatedItems.map((item) => item.place.id)).size);

  /** Choosing rulers stops a journey being played and shows their reigns, as in the prototype. */
  function chooseRulers(rulerIds: Set<string>) {
    playback.stop();
    playbackMessage = null;
    selectedRulerIds = rulerIds;
    if (data && wholePeriod) period = periodForRulers(data.rulers, rulerIds, wholePeriod);
  }

  /** Plays the selected rulers' journeys. The source filters apply, but not the period. */
  function playJourneys() {
    if (!data || !selection) return;
    const rulerIds = data.rulers.map((ruler) => ruler.id).filter((id) => selectedRulerIds.has(id));
    const items = allItems.filter((item) => passesSourceFilters(item, selection));
    const visitsToPlay = combinedVisits(items, rulerIds);
    if (visitsToPlay.length === 0) {
      playbackMessage = "Urvalet har inga brev med plats att spela upp.";
      return;
    }
    playbackMessage = null;
    playback.start(visitsToPlay, rulerIds.length > 1).catch((error: unknown) => {
      playback.stop();
      playbackMessage = `Uppspelningen avbröts: ${error instanceof Error ? error.message : String(error)}`;
    });
  }

  // Rulers at the same place are drawn side by side while their journeys are played together.
  const PLAYBACK_RULER_SPACING_PX = 8;
  const playbackRulerOffsets = $derived.by(() => {
    const ids = data?.rulers.map((ruler) => ruler.id).filter((id) => selectedRulerIds.has(id)) ?? [];
    const offsets = new Map<string, number>();
    if (ids.length > 1) ids.forEach((id, index) => offsets.set(id, (index - (ids.length - 1) / 2) * PLAYBACK_RULER_SPACING_PX));
    return offsets;
  });

  function showPlace(place: Place, charters: PlacedCharter[]) {
    details = { title: place.name, place, charters };
  }

  function showCharter(item: PlacedCharter) {
    details = { title: item.place?.name ?? "Utan ort", place: item.place, charters: [item] };
  }
</script>

<header class="band">
  <h1>Resande kungar</h1>
  <p>
    {#if loadError}
      Kunde inte läsa data: {loadError}
    {:else if !data}
      Laddar brev …
    {:else if data.charters.length === 0}
      Det finns inga brev att visa än.
    {:else}
      {selectedItems.length} brev i urvalet, {locatedItems.length} med plats på kartan. {placeCount} orter.
      {#if playbackMessage}<span class="playback-message">{playbackMessage}</span>{/if}
    {/if}
  </p>
</header>

<main class="band">
  {#if data && selection && period && wholePeriod && coastline}
    <div class="layout">
      <div class="column">
        <AtlasMap
          {coastline}
          {allItems}
          items={selectedItems}
          selectedRulerIds={selection.rulerIds}
          rulerColors={colors}
          {showRoutes}
          {showUncertaintyAreas}
          {markPlacesToReview}
          onSelectPlace={showPlace}
          dimmed={playback.isActive}
        >
          {#snippet overlay({ project, scale })}
            <PlaybackLayer lights={playback.lights} {project} {scale} rulerColors={colors} rulerOffsets={playbackRulerOffsets} />
          {/snippet}
          <PlaybackCaption {playback} {rulersById} rulerColors={colors} />
        </AtlasMap>
        <div class="panel">
          <TimePanel
            rulers={data.rulers}
            {allItems}
            {selectedItems}
            {selectedRulerIds}
            rulerColors={colors}
            {wholePeriod}
            {period}
            {playback}
            onPeriodChange={(chosen) => (period = chosen)}
            onRulerRowClick={(rulerId) =>
              chooseRulers(rulersAfterClick(selectedRulerIds, rulerId, false, data?.rulers.map((ruler) => ruler.id) ?? []))}
            onPlay={playJourneys}
          />
          <MapLegend />
        </div>
      </div>
      <aside class="column">
        <RulerPicker
          rulers={data.rulers}
          {selectedRulerIds}
          rulerColors={colors}
          onChange={chooseRulers}
        />
        <FilterPanels
          bind:onlyInStromberg
          bind:onlyDayPrecision
          bind:showUncertainPlaces
          bind:showRoutes
          bind:showUncertaintyAreas
          bind:markPlacesToReview
        />
        <ReviewList {allItems} onSelect={showPlace} />
        <PlaceDetails content={details} {rulersById} />
        <CharterList items={selectedItems} {rulersById} onSelect={showCharter} />
      </aside>
    </div>
  {/if}
  <p class="note">
    Data: SDHK (Riksarkivet, via Språkbanken, CC BY 4.0) och Strömbergs bok. Kustlinje: Natural Earth (nutida, inte medeltida
    strandlinje).
  </p>
</main>

<style>
  .playback-message {
    margin-left: 0.5em;
    color: var(--review-text);
  }
  header h1 {
    font-weight: 300;
    font-size: clamp(30px, 4.4vw, 46px);
    line-height: 1.05;
    letter-spacing: -0.02em;
    margin: 0 0 6px;
  }
  header p {
    margin: 0;
    color: var(--muted);
    max-width: 70ch;
  }
  main {
    padding-top: 0;
  }
  /* Laptop: map 2/3 to the left, panels to the right. Phone: one column. */
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  @media (min-width: 900px) {
    .layout {
      grid-template-columns: minmax(0, 2.1fr) minmax(0, 1fr);
    }
  }
  .column {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
</style>
