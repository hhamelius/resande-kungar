<script lang="ts">
  /** The check boxes in the prototype's "Säkerhet och källa" and "Visning" panels. */
  interface Props {
    onlyInStromberg: boolean;
    onlyDayPrecision: boolean;
    showUncertainPlaces: boolean;
    showRoutes: boolean;
    showUncertaintyAreas: boolean;
    markPlacesToReview: boolean;
  }

  let {
    onlyInStromberg = $bindable(),
    onlyDayPrecision = $bindable(),
    showUncertainPlaces = $bindable(),
    showRoutes = $bindable(),
    showUncertaintyAreas = $bindable(),
    markPlacesToReview = $bindable(),
  }: Props = $props();
</script>

<div class="panel">
  <h2>Säkerhet och källa</h2>
  <label><input type="checkbox" bind:checked={onlyInStromberg} /> Bara brev som Strömbergs bok bekräftar</label>
  <label><input type="checkbox" bind:checked={onlyDayPrecision} /> Bara dagdaterade brev</label>
  <label><input type="checkbox" bind:checked={showUncertainPlaces} /> Visa gissade orter</label>
</div>

<div class="panel">
  <h2>Visning</h2>
  <label><input type="checkbox" bind:checked={showRoutes} /> Visa resvägar</label>
  <label><input type="checkbox" bind:checked={showUncertaintyAreas} /> Visa osäkerhetsområden</label>
  <label>
    <input type="checkbox" bind:checked={markPlacesToReview} />
    <span><span class="review-mark">?</span> Markera orter att se över</span>
  </label>
</div>

<style>
  label {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 14px;
    margin: 4px 0;
  }
</style>
