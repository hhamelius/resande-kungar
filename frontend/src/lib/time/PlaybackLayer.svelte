<script lang="ts">
  import { fade } from "svelte/transition";
  import { shortPlaceName } from "../domain/placeCertainty";
  import type { PlaybackLight } from "./playback.svelte";

  interface Props {
    lights: PlaybackLight[];
    project: (place: PlaybackLight["place"]) => [number, number];
    scale: number;
    rulerColors: ReadonlyMap<string, string>;
    /** Horizontal offset in pixels per ruler, so that rulers at the same place are told apart. */
    rulerOffsets: ReadonlyMap<string, number>;
  }

  let { lights, project, scale, rulerColors, rulerOffsets }: Props = $props();
</script>

{#each lights as light (light.key)}
  {@const [x, y] = project(light.place)}
  <g
    class="light {light.phase}"
    transform="translate({x + (rulerOffsets.get(light.rulerId) ?? 0) / scale},{y})"
    opacity={light.phase === "fading" ? 0 : 1}
    in:fade={{ duration: 250 }}
  >
    {#if light.uncertain}
      <!-- An uncertain place is drawn hollow and dashed, as on the map, so it does not look like a known position. -->
      <circle
        r={7 / scale}
        fill="#fff"
        fill-opacity="0.7"
        stroke={rulerColors.get(light.rulerId)}
        stroke-width={2.5 / scale}
        stroke-dasharray="{3 / scale} {2 / scale}"
      />
    {:else}
      <circle r={7 / scale} fill={rulerColors.get(light.rulerId)} stroke="#fff" stroke-width={1.5 / scale} />
    {/if}
    <text dx={10 / scale} dy={4 / scale} style:font-size="{13 / scale}px">{shortPlaceName(light.place.name)}</text>
  </g>
{/each}

<style>
  .light {
    pointer-events: none;
    transition: opacity 250ms;
  }
  .light.fading {
    transition: opacity 2500ms cubic-bezier(0.33, 1, 0.68, 1);
  }
  text {
    font-weight: 600;
  }
</style>
