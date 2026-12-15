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
    opacity={light.phase === "fading" ? 0 : light.uncertain ? 0.6 : 1}
    in:fade={{ duration: 250 }}
  >
    <circle r={7 / scale} fill={rulerColors.get(light.rulerId)} stroke="#fff" stroke-width={1.5 / scale} />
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
