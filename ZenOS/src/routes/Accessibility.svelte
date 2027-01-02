<script lang="ts">
  import { onMount } from "svelte";
  import { icon } from "./Icons.svelte";

  const options = [
    ["contrast", "High contrast"],
    ["opaque", "Reduce transparency"],
    ["still", "Reduce motion"],
    ["roomy", "Larger controls"],
    ["focus", "Highlight focus"]
  ] as const;
  const key = "zenos-display";
  let settings = $state<Record<string, boolean>>({});
  let scale = $state(100);
  let panel: HTMLDialogElement;
  let warning = $state(false);

  function apply() {
    const page = document.documentElement;
    page.style.fontSize = scale + "%";
    page.classList.toggle("light", !!settings.light);
    for (const [id] of options) page.classList.toggle(id, !!settings[id]);
    try { localStorage.setItem(key, JSON.stringify({ scale, settings })); }
    catch { warning = true; }
  }

  onMount(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
      if (Number.isInteger(saved.scale) && saved.scale >= 80 && saved.scale <= 160) scale = saved.scale;
      if (saved.settings && typeof saved.settings === "object") settings = saved.settings;
    } catch { warning = true; }
    apply();
  });
  export function open() { panel.showModal(); }
</script>

<dialog bind:this={panel} aria-labelledby="display-title">
  <header>
    <h2 id="display-title">Accessibility</h2>
    <button aria-label="Close accessibility" onclick={() => panel.close()}>{@render icon("close")}</button>
  </header>
  <fieldset class="choices">
    <legend>Appearance</legend>
    <button aria-pressed={!settings.light} onclick={() => { settings.light = false; apply(); }}>
      {@render icon("moon")}Dark
    </button>
    <button aria-pressed={!!settings.light} onclick={() => { settings.light = true; apply(); }}>
      {@render icon("sun")}Light
    </button>
  </fieldset>
  <fieldset class="choices">
    <legend>Font size</legend>
    <button aria-label="Decrease font size" disabled={scale <= 80}
      onclick={() => { scale = Math.max(80, scale-10); apply(); }}>A−</button>
    <output aria-live="polite">{scale}%</output>
    <button aria-label="Increase font size" disabled={scale >= 160}
      onclick={() => { scale = Math.min(160, scale+10); apply(); }}>A+</button>
  </fieldset>
  {#each options as [id, label]}
    <button class="setting" role="switch" aria-checked={!!settings[id]}
      onclick={() => { settings[id] = !settings[id]; apply(); }}>
      {label}<span aria-hidden="true"></span>
    </button>
  {/each}
  <p>These settings affect ZenOS. Use the zoom controls for mini-app content.</p>
  {#if warning}<p role="alert">Display settings may not persist.</p>{/if}
  <div class="actions">
    <button onclick={() => { scale = 100; settings = {}; apply(); }}>Reset</button>
    <button class="primary" onclick={() => panel.close()}>Done</button>
  </div>
</dialog>

<style>
  .choices { gap:8px; align-items:center; margin-bottom:12px }
  .choices button { flex:1; min-width:60px; height:auto; padding:6px; gap:5px; background:var(--glass); border:1px solid var(--edge); font-weight:600 }
  .choices button[aria-pressed=true] { background:var(--active); outline-color:var(--mint) }
  output { text-align:center; font-variant-numeric:tabular-nums; min-width:4em }
  .setting { width:100%; text-align:left; justify-content:space-between; min-height:52px; border-bottom:1px solid var(--edge); border-radius:0 }
  .setting span { width:42px; height:25px; border-radius:30px; background:#5c6471; padding:3px; flex:none }
  .setting span::before { content:""; display:block; width:19px; height:19px; background:white; border-radius:50%; transition:transform .25s cubic-bezier(.2,.9,.3,1.3) }
  [aria-checked=true] span { background:var(--mint) }
  [aria-checked=true] span::before { transform:translateX(17px); background:#102c2b }
  p { margin:16px 0 }
</style>
