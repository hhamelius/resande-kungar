<script lang="ts">
  import { apiClient, type Ruler } from "./lib/api/client";

  // Placeholder until the map is ported (#19): shows that the typed client reaches the API.
  async function loadRulers(): Promise<Ruler[]> {
    const { data, error } = await apiClient.GET("/rulers");
    if (error || !data) throw new Error("Kunde inte läsa regenterna från API:t");
    return data;
  }
</script>

<main>
  <h1>Resande kungar</h1>
  {#await loadRulers()}
    <p>Laddar …</p>
  {:then rulers}
    <ul>
      {#each rulers as ruler (ruler.id)}
        <li>{ruler.name}{ruler.reignStart != null || ruler.reignEnd != null ? ` (${ruler.reignStart ?? "?"}–${ruler.reignEnd ?? "?"})` : ""}</li>
      {/each}
    </ul>
  {:catch error}
    <p>{error.message}</p>
  {/await}
</main>
