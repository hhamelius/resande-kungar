<script lang="ts">
  import { onMount } from "svelte";
  import { loadAtlasData, type AtlasData } from "./lib/data/loadAtlasData";
  import { rulerColors } from "./lib/domain/colors";
  import { yearOf } from "./lib/domain/dates";
  import { hasLocation, selectCharters, withPlaces, type Selection } from "./lib/domain/selection";
  import AtlasMap, { type Coastline } from "./lib/map/AtlasMap.svelte";

  let data = $state<AtlasData | null>(null);
  let coastline = $state<Coastline | null>(null);
  let loadError = $state<string | null>(null);

  onMount(async () => {
    try {
      const [atlasData, coastlineResponse] = await Promise.all([loadAtlasData(), fetch(import.meta.env.BASE_URL + "coastline.json")]);
      if (!coastlineResponse.ok) throw new Error("Kunde inte läsa kustlinjen.");
      coastline = await coastlineResponse.json();
      data = atlasData;
    } catch (error) {
      loadError = error instanceof Error ? error.message : String(error);
    }
  });

  const allItems = $derived(data ? withPlaces(data.charters, data.placesById) : []);
  const colors = $derived(rulerColors(data?.rulers ?? []));

  // Until the side panel and time strip exist (#40, #41): everything is selected.
  const selection: Selection | null = $derived(
    data && allItems.length > 0
      ? {
          rulerIds: new Set(data.rulers.map((ruler) => ruler.id)),
          fromYear: Math.min(...allItems.map((item) => yearOf(item.charter.date.from))),
          toYear: Math.max(...allItems.map((item) => yearOf(item.charter.date.to))),
          onlyInStromberg: false,
          onlyDayPrecision: false,
          showUncertainPlaces: true,
        }
      : null,
  );
  const selectedItems = $derived(selection ? selectCharters(allItems, selection) : []);
  const locatedItems = $derived(selectedItems.filter(hasLocation));
  const placeCount = $derived(new Set(locatedItems.map((item) => item.place.id)).size);
</script>

<header class="band">
  <h1>Resande kungar</h1>
  <p>
    {#if loadError}
      Kunde inte läsa data: {loadError}
    {:else if !data}
      Laddar brev …
    {:else}
      {selectedItems.length} brev i urvalet, {locatedItems.length} med plats på kartan. {placeCount} orter.
    {/if}
  </p>
</header>

<main class="band">
  {#if selection && coastline}
    <AtlasMap
      {coastline}
      {allItems}
      items={selectedItems}
      selectedRulerIds={selection.rulerIds}
      rulerColors={colors}
      showRoutes={false}
      showUncertaintyAreas={true}
      markPlacesToReview={true}
    />
  {/if}
  <p class="note">
    Data: SDHK (Riksarkivet, via Språkbanken, CC BY 4.0) och Strömbergs bok. Kustlinje: Natural Earth (nutida, inte medeltida
    strandlinje).
  </p>
</main>

<style>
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
</style>
