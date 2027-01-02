<script module lang="ts">
  const paths = {
    access: "M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M3 8q9 3 18 0M12 10v5m-5 7 5-7 5 7",
    expand: "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6",
    shrink: "M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6",
    layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
    grip: "M9 5v1m6-1v1M9 12v1m6-1v1M9 19v1m6-1v1",
    sun: "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
    moon: "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z",
    down: "M5 9l7 7 7-7",
    settings: "M3 6h5m4 0h9M8 4v4h4V4zM3 17h10m4 0h4m-8-2v4h4v-4z",
    pin: "M9 3h6v7l4 4H5l4-4zM12 14v7",
    check: "M4 12l5 5L20 6",
    music: "M9 17V5l12-2v12M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0m12-2a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    pen: "M4 16 17 3l4 4-13 13-5 1zM14 6l4 4",
    play: "M6 3v18l15-9z",
    code: "M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18",
    book: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
    star: "M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z",
    menu: "M3 6h18M3 12h18M3 18h18",
    close: "M5 5l14 14M5 19 19 5",
    home: "M3 10 12 3l9 7v10h-6v-7H9v7H3Z",
    plus: "M5 12h14M12 5v14",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6",
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    list: "M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12",
    arrow: "M5 12h14m-6-6 6 6-6 6",
    back: "M19 12H5m6-6-6 6 6 6",
    folder: "M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2ZM2 10h20"
  };
  export { icon };
</script>
{#snippet icon(id: keyof typeof paths, size = 18)}
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d={paths[id]} />
  </svg>
{/snippet}
