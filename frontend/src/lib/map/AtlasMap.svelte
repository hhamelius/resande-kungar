<script lang="ts">
  import { geoCentroid, geoCircle, geoConicConformal, geoPath } from "d3-geo";
  import { select } from "d3-selection";
  import { zoom, zoomIdentity, type ZoomTransform } from "d3-zoom";
  import type { MultiPoint, MultiPolygon } from "geojson";
  import type { Snippet } from "svelte";
  import type { Place } from "../api/client";
  import { routeSegments, type RouteSegment } from "../domain/journey";
  import { shortPlaceName } from "../domain/placeCertainty";
  import { hasLocation, type PlacedCharter } from "../domain/selection";
  import { kilometresToDegrees, placeMarkers, uncertaintyAreas, type PlaceMarker } from "./mapLayers";

  export interface Coastline {
    land: MultiPolygon;
    lakes: MultiPolygon;
  }

  interface Props {
    coastline: Coastline;
    /** All charters. The map is fitted to their places, so that it does not jump when filtering. */
    allItems: PlacedCharter[];
    /** The charters to draw. */
    items: PlacedCharter[];
    selectedRulerIds: ReadonlySet<string>;
    rulerColors: ReadonlyMap<string, string>;
    showRoutes: boolean;
    showUncertaintyAreas: boolean;
    markPlacesToReview: boolean;
    onSelectPlace?: (place: Place, charters: PlacedCharter[]) => void;
    /** Fades the ordinary layers, e.g. while a journey is played on top of them. */
    dimmed?: boolean;
    /** Extra SVG drawn on top of the map, in map coordinates. */
    overlay?: Snippet<[{ project: (place: PlaceMarker["place"]) => [number, number]; scale: number }]>;
    /** HTML laid over the map, e.g. a caption. */
    children?: Snippet;
  }

  let {
    coastline,
    allItems,
    items,
    selectedRulerIds,
    rulerColors,
    showRoutes,
    showUncertaintyAreas,
    markPlacesToReview,
    onSelectPlace,
    dimmed = false,
    overlay,
    children,
  }: Props = $props();

  let width = $state(0);
  let height = $state(0);
  let svgElement: SVGSVGElement;
  let transform = $state<ZoomTransform>(zoomIdentity);
  const scale = $derived(transform.k);

  const MARGIN_PX = 40;
  const SPACE_AROUND_PLACES = 0.8;
  const MARKER_SPACING_PX = 9;

  // Conic projection centred on Sweden, fitted to all places with some space around them.
  const projection = $derived.by(() => {
    const fitted = geoConicConformal().parallels([56, 62]).rotate([-15, 0]);
    const points: MultiPoint = {
      type: "MultiPoint",
      coordinates: allItems.filter(hasLocation).map(({ place }) => [place.location.longitude, place.location.latitude]),
    };
    if (width === 0 || height === 0 || points.coordinates.length === 0) return fitted;
    fitted.fitExtent([[MARGIN_PX, MARGIN_PX], [width - MARGIN_PX, height - MARGIN_PX]], points);
    fitted.scale(fitted.scale() * SPACE_AROUND_PLACES);
    const [centreX, centreY] = fitted(geoCentroid(points))!;
    const [translateX, translateY] = fitted.translate();
    fitted.translate([width / 2 - (centreX - translateX), height / 2 - (centreY - translateY)]);
    return fitted;
  });
  const path = $derived(geoPath(projection));

  function project(place: PlaceMarker["place"]): [number, number] {
    return projection([place.location.longitude, place.location.latitude]) ?? [0, 0];
  }

  const markers = $derived(placeMarkers(items, selectedRulerIds));
  const areas = $derived(showUncertaintyAreas ? uncertaintyAreas(markers) : []);
  const routes: RouteSegment[] = $derived(
    showRoutes ? [...selectedRulerIds].flatMap((rulerId) => routeSegments(items, rulerId)) : [],
  );

  // Rulers at the same place are drawn side by side; the name is written once, after the last dot.
  function markerX(marker: PlaceMarker): number {
    return project(marker.place)[0] + ((marker.indexAtPlace - (marker.countAtPlace - 1) / 2) * MARKER_SPACING_PX) / scale;
  }
  const isLastAtPlace = (marker: PlaceMarker) => marker.indexAtPlace === marker.countAtPlace - 1;
  const showsReviewBadge = (marker: PlaceMarker) =>
    markPlacesToReview && marker.place.reviewReason != null && marker.indexAtPlace === 0;

  // A slightly curved line, so that a route back and forth is drawn as two lines.
  function routePath(segment: RouteSegment): string {
    const [x1, y1] = project(segment.from.place as PlaceMarker["place"]);
    const [x2, y2] = project(segment.to.place as PlaceMarker["place"]);
    const controlX = (x1 + x2) / 2 - (y2 - y1) * 0.15;
    const controlY = (y1 + y2) / 2 + (x2 - x1) * 0.15;
    return `M${x1},${y1}Q${controlX},${controlY} ${x2},${y2}`;
  }

  function areaPath(marker: PlaceMarker): string {
    const { longitude, latitude } = marker.place.location;
    const circle = geoCircle().center([longitude, latitude]).radius(kilometresToDegrees(marker.place.uncertaintyRadiusKm ?? 0))();
    return path(circle) ?? "";
  }

  // Badges are drawn last so that they lie on top of neighbouring dots.
  const orderedMarkers = $derived([...markers].sort((a, b) => Number(showsReviewBadge(a)) - Number(showsReviewBadge(b))));

  $effect(() => {
    const behaviour = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.6, 12])
      .on("zoom", (event: { transform: ZoomTransform }) => (transform = event.transform));
    select(svgElement).call(behaviour);
    return () => select(svgElement).on(".zoom", null);
  });
</script>

<div class="figure" bind:clientWidth={width} bind:clientHeight={height}>
  <svg bind:this={svgElement} role="group" aria-label="Karta över utfärdandeorter och resvägar">
    <g transform={transform.toString()}>
      <path d={path(coastline.land)} fill="var(--land)" stroke="var(--coast)" stroke-width="0.8" vector-effect="non-scaling-stroke" />
      <path d={path(coastline.lakes)} fill="var(--lake)" stroke="var(--coast)" stroke-width="0.5" vector-effect="non-scaling-stroke" />

      <g class="layer" opacity={dimmed ? 0.35 : 1}>
        {#each areas as marker (marker.place.id)}
          <!-- The radius belongs to the place, so a place shared by several rulers gets a neutral colour. -->
          {@const color = marker.countAtPlace > 1 ? "var(--muted)" : rulerColors.get(marker.rulerId)}
          <path
            d={areaPath(marker)}
            fill={color}
            fill-opacity={marker.certainty === "uncertain" ? 0.07 : 0.14}
            stroke={color}
            stroke-opacity="0.6"
            stroke-dasharray="3 3"
            vector-effect="non-scaling-stroke"
          />
        {/each}
      </g>

      <g class="layer" opacity={dimmed ? 0.1 : 1}>
        {#each routes as segment (`${segment.rulerId}|${segment.from.charter.id}|${segment.to.charter.id}`)}
          <path
            d={routePath(segment)}
            fill="none"
            stroke={rulerColors.get(segment.rulerId)}
            stroke-width="2"
            opacity="0.75"
            stroke-dasharray={segment.uncertain ? "5 4" : undefined}
            vector-effect="non-scaling-stroke"
          />
        {/each}
      </g>

      <g class="layer" opacity={dimmed ? 0.25 : 1}>
        {#each orderedMarkers as marker (marker.key)}
          {@const color = rulerColors.get(marker.rulerId)}
          <g
            class="marker"
            transform="translate({markerX(marker)},{project(marker.place)[1]})"
            role="button"
            tabindex="0"
            aria-label={marker.place.name}
            onclick={() => onSelectPlace?.(marker.place, marker.charters)}
            onkeydown={(event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              onSelectPlace?.(marker.place, marker.charters);
            }}
          >
            <circle
              r={6 / scale}
              stroke-width={2 / scale}
              fill={marker.certainty === "firm" ? color : "var(--land)"}
              stroke={color}
              stroke-dasharray={marker.certainty === "uncertain" ? `${2 / scale} ${2 / scale}` : undefined}
            />
            {#if isLastAtPlace(marker)}
              <text dx={9 / scale} dy={4 / scale} style:font-size="{12 / scale}px">{shortPlaceName(marker.place.name)}</text>
            {/if}
            {#if showsReviewBadge(marker)}
              <g class="review-badge" transform="translate({-7 / scale},{-8 / scale})">
                <title>Att se över: {marker.place.reviewReason}</title>
                <circle r={6 / scale} fill="var(--review)" stroke="#fff" stroke-width={1 / scale} />
                <text text-anchor="middle" dy={3.6 / scale} style:font-size="{10 / scale}px">?</text>
              </g>
            {/if}
          </g>
        {/each}
      </g>

      {@render overlay?.({ project, scale })}
    </g>
  </svg>
  {@render children?.()}
</div>

<style>
  .figure {
    position: relative;
    min-height: 420px;
    height: min(68vh, 640px);
    background: var(--sea);
    border-radius: 6px;
    overflow: hidden;
    border: 1px solid var(--line);
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    cursor: grab;
  }
  .marker {
    cursor: pointer;
  }
  .layer {
    transition: opacity 1s;
  }
  .marker:focus-visible {
    outline: none;
  }
  .marker:focus-visible > circle {
    stroke: var(--ink);
  }
  .review-badge text {
    fill: #fff;
    stroke: none;
    font-weight: 700;
    pointer-events: none;
  }
</style>
