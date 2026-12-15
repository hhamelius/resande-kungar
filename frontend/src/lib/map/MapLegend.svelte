<script lang="ts">
  // What the shapes on the map mean.
</script>

<div class="legend">
  <span><svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="currentColor" /></svg> ort och koordinat säkra</span>
  <span>
    <svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="2" /></svg>
    ungefärlig (socken, härad, trolig ort)
  </span>
  <span>
    <svg width="14" height="14">
      <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2" />
    </svg>
    ort gissad, bara landskap eller område
  </span>
  <span>
    <svg width="18" height="14">
      <circle cx="9" cy="7" r="6" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-dasharray="2 2" />
    </svg>
    osäkerhetsområde
  </span>
  <span>
    <svg width="26" height="10"><path d="M1 5h24" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3" /></svg>
    resväg med osäker datering eller plats
  </span>
</div>

<style>
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin-top: 8px;
    font-size: 13px;
    color: var(--muted);
  }
  svg {
    vertical-align: middle;
  }
</style>
