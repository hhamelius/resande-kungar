<script lang="ts">
  import type { Ruler } from "../api/client";
  import { rulersAfterClick, rulersAfterDynastyClick } from "../domain/rulerSelection";

  interface Props {
    rulers: Ruler[];
    selectedRulerIds: ReadonlySet<string>;
    rulerColors: ReadonlyMap<string, string>;
    onChange: (rulerIds: Set<string>) => void;
  }

  let { rulers, selectedRulerIds, rulerColors, onChange }: Props = $props();

  const allIds = $derived(rulers.map((ruler) => ruler.id));

  // Grouped by dynasty in the order the rulers come (start of reign).
  const groups = $derived.by(() => {
    const byDynasty = new Map<string, Ruler[]>();
    for (const ruler of rulers) {
      const name = ruler.dynasty?.name ?? "Utan ätt";
      byDynasty.set(name, [...(byDynasty.get(name) ?? []), ruler]);
    }
    return [...byDynasty.entries()];
  });

  function isAddOrRemove(event: MouseEvent): boolean {
    return event.shiftKey || event.metaKey || event.ctrlKey;
  }

  function clickRuler(event: MouseEvent, rulerId: string) {
    onChange(rulersAfterClick(selectedRulerIds, rulerId, isAddOrRemove(event), allIds));
  }

  function clickDynasty(event: MouseEvent, dynastyRulers: Ruler[]) {
    const dynastyRulerIds = dynastyRulers.map((ruler) => ruler.id);
    onChange(rulersAfterDynastyClick(selectedRulerIds, dynastyRulerIds, isAddOrRemove(event)));
  }
</script>

<div class="panel">
  <div class="heading">
    <h2>Regenter</h2>
    <button class="link" onclick={() => onChange(new Set(allIds))}>Visa alla</button>
  </div>
  {#each groups as [dynastyName, dynastyRulers] (dynastyName)}
    <button class="dynasty" onclick={(event) => clickDynasty(event, dynastyRulers)}>{dynastyName}</button>
    <div class="chips">
      {#each dynastyRulers as ruler (ruler.id)}
        <button class="chip" aria-pressed={selectedRulerIds.has(ruler.id)} onclick={(event) => clickRuler(event, ruler.id)}>
          <i style:background={rulerColors.get(ruler.id)}></i>
          {ruler.name}
          {#if !ruler.isFormalRuler && ruler.role}
            <span class="note">({ruler.role})</span>
          {/if}
        </button>
      {/each}
    </div>
  {/each}
  <p class="note hint">Klicka på en regent eller en ätt för att visa bara den. Skift-klicka på en regent eller en ätt för att lägga till eller ta bort den.</p>
</div>

<style>
  .heading {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 5px 10px;
    cursor: pointer;
    user-select: none;
    font: inherit;
    font-size: 14px;
    background: transparent;
    color: var(--ink);
  }
  .chip[aria-pressed="false"] {
    opacity: 0.42;
  }
  .chip i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    display: inline-block;
  }
  .dynasty,
  .link {
    font: inherit;
    font-size: 13px;
    color: var(--muted);
    border: 0;
    background: none;
    cursor: pointer;
    padding: 0;
    text-align: left;
  }
  .dynasty {
    display: block;
    margin: 8px 0 4px;
  }
  .dynasty:hover,
  .link:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .hint {
    margin: 8px 0 0;
  }
</style>
