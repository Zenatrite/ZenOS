<script lang="ts">
  import { onMount, tick } from "svelte";

  const key = "zenos-workspaces";
  const colors = ["#74e3c1", "#ffa6be", "#adabff", "#ffca81", "#8cd5ff"];
  const paths = {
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
  let workspaces = $state(["Study", "Japanese", "Projects", "Personal"]);
  let selected = $state("Home");
  let query = $state("");
  let list = $state(false);
  let menuOpen = $state(false);
  let menuButton: HTMLButtonElement;
  let name = $state("");
  let error = $state("");
  let loadFailed = $state(false);
  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;
  let heading = $state<HTMLHeadingElement>();
  let matches = $derived(workspaces.map((title, i) => ({ title, i }))
    .filter(({ title }) => title.toLowerCase().includes(query.trim().toLowerCase())));

  onMount(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved === null) return;
      const data = JSON.parse(saved);
      if (!Array.isArray(data) || !data.every(item => typeof item === "string")) {
        throw new Error("Invalid workspace list");
      }
      workspaces = data;
    } catch {
      loadFailed = true;
    }
  });

  async function openWorkspace(title: string) {
    selected = title;
    menuOpen = false;
    await tick();
    heading?.focus();
  }

  function create(event: SubmitEvent) {
    event.preventDefault();
    const title = name.trim();
    if (!title) return error = "Enter a workspace name.";
    if (["Home", ...workspaces].some(item => item.toLowerCase() === title.toLowerCase())) {
      return error = "That name is already in use. Choose another.";
    }
    const next = [...workspaces, title];
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      return error = "Could not save. Check available storage and try again.";
    }
    workspaces = next;
    query = "";
    dialog.close();
    openWorkspace(title);
  }
</script>

<svelte:head><title>{selected} · ZenOS Lite</title></svelte:head>

{#snippet icon(id: keyof typeof paths, size = 18)}
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d={paths[id]} />
  </svg>
{/snippet}

<svelte:window onkeydown={(event) => {
  if (event.key === "Escape" && menuOpen && !dialog.open) {
    menuOpen = false;
    menuButton.focus();
  }
}}/>

<div class="shell">
  <aside>
    <div class="brand">
      <svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true">
        <path fill="var(--mint)" d="M6 3h22L14 17H6l9-9H2zM24 27H2l14-14h8l-9 9h13z"/>
      </svg>
      ZenOS
      <button class="menu" bind:this={menuButton} aria-label="Workspace menu"
        aria-expanded={menuOpen} aria-controls="navigation"
        onclick={() => menuOpen = !menuOpen}>
        {@render icon(menuOpen ? "close" : "menu", 22)}
      </button>
    </div>
    <nav id="navigation" aria-label="Workspace navigation">
      <button aria-current={selected === "Home" ? "page" : undefined}
        onclick={() => { query = ""; openWorkspace("Home"); }}>{@render icon("home")}Home</button>
      <small>Workspaces</small>
      {#each workspaces as title, i}
        <button aria-current={selected === title ? "page" : undefined} onclick={() => openWorkspace(title)}>
          <span style:color={colors[i % colors.length]}>{@render icon("folder")}</span>
          <span class="truncate">{title}</span>
        </button>
      {/each}
    </nav>
    <footer>ZenOS Lite <span>v0.1</span></footer>
  </aside>

  <main>
    {#if loadFailed}
      <p role="alert">Saved workspaces couldn't be read. Creation is paused to protect your data.</p>
    {/if}
    {#if selected === "Home"}
      <header>
        <h1 tabindex="-1" bind:this={heading}>Workspaces</h1>
        <button class="primary" disabled={loadFailed} onclick={() => {
          error = ""; name = ""; dialog.showModal(); input.focus();
        }}>{@render icon("plus")}New workspace</button>
      </header>
      <div class="tools">
        <label>{@render icon("search")}
          <input type="search" aria-label="Search workspaces" placeholder="Search" bind:value={query}/>
        </label>
        <div class="views">
          <button aria-label="Grid view" aria-pressed={!list} onclick={() => list = false}>{@render icon("grid")}</button>
          <button aria-label="List view" aria-pressed={list} onclick={() => list = true}>{@render icon("list")}</button>
        </div>
      </div>
      <div class={["cards", { list }]}>
        {#each matches as { title, i }}
          <button class="card" style:--accent={colors[i % colors.length]} onclick={() => openWorkspace(title)}>
            {#if !list}
              <svg class="waves" viewBox="0 0 180 100" aria-hidden="true">
                {#each Array(15) as _, j}
                  <path d={`M0 ${50+j*4} C65 ${115-j*5} 95 ${-65+i%4*20+j*5} 185 ${12+j*5}`}/>
                {/each}
              </svg>
            {/if}
            <span class="badge">{@render icon("folder", 23)}</span>
            <span class="details"><strong>{title}</strong><span>0 applications</span></span>
            {@render icon("arrow")}
          </button>
        {:else}
          <p role="status">{query ? "No matching workspaces." : "Create your first workspace to get started."}</p>
        {/each}
      </div>
    {:else}
      <button class="back" onclick={() => openWorkspace("Home")}>{@render icon("back")}All workspaces</button>
      <h1 tabindex="-1" bind:this={heading}>{selected}</h1>
      <section>
        {@render icon("folder", 40)}
        <h2>No applications yet</h2>
        <p>HTML importing is coming soon.</p>
      </section>
    {/if}
  </main>
</div>

<dialog bind:this={dialog} aria-labelledby="new-title">
  <form onsubmit={create}>
    <h2 id="new-title">New workspace</h2>
    <label for="name">Workspace name</label>
    <input id="name" bind:this={input} bind:value={name} oninput={() => error = ""}
      aria-invalid={!!error} aria-describedby="error" placeholder="e.g. Research"/>
    <div role="alert" id="error">{error}</div>
    <div class="actions">
      <button type="button" onclick={() => dialog.close()}>Cancel</button>
      <button class="primary">Create workspace</button>
    </div>
  </form>
</dialog>

<style>
  :global(*) { box-sizing:border-box }
  :global(body) {
    margin:0; color-scheme:dark; background:#101214; color:#f4f6f7;
    font:14px/1.45 "Segoe UI",system-ui,sans-serif;
    --mint:#75e4c2; --edge:#303438; --panel:#1a1d20; --muted:#abb2bb;
  }
  button,input { font:inherit; color:inherit; background:none; border:0; min-width:0 }
  button,.brand,.tools label,.views,.actions,header,.tools,footer {
    display:flex; align-items:center; gap:10px;
  }
  button { padding:0 12px; min-height:42px; border-radius:9px; cursor:pointer; transition:background .16s,border-color .16s }
  button:hover { background:#262b30 }
  button:disabled { opacity:.55; cursor:default }
  button:focus-visible,input:focus-visible,.tools label:focus-within { outline:2px solid var(--mint); outline-offset:2px }
  svg { flex:none }
  .shell { display:grid; grid-template-columns:clamp(186px,22vw,244px) minmax(0,1fr) }
  aside { position:sticky; top:0; height:100dvh; display:flex; flex-direction:column; background:#16191b; border-right:1px solid var(--edge); padding:0 14px }
  .brand { font-size:22px; font-weight:700; letter-spacing:-.9px; margin:30px 10px 28px }
  nav { overflow:auto; padding:5px; margin:0 -5px }
  nav button { width:100%; color:#c6cbd1; gap:12px; font-weight:500 }
  [aria-current] { color:var(--mint); background:#203630 }
  nav span:first-child { display:flex }
  .truncate { white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
  small { display:block; text-transform:uppercase; letter-spacing:1.5px; font-size:11px; font-weight:600; margin:30px 12px 10px; color:var(--muted) }
  footer { margin-top:auto; padding:19px 10px; border-top:1px solid var(--edge); font-size:12px; color:var(--muted) }
  main { padding:clamp(24px,4.5vw,70px); max-width:1320px; width:100%; margin:auto; margin-top:0 }
  header,.tools,footer { justify-content:space-between }
  header { flex-wrap:wrap }
  h1,h2,p { margin:0; overflow-wrap:anywhere }
  h1 { font-size:clamp(26px,3.4vw,36px); letter-spacing:-1px; outline:none }
  h2 { font-size:20px; letter-spacing:-.4px }
  .primary { background:var(--mint); color:#09251d; font-weight:650; padding:0 15px; gap:6px }
  .primary:hover { background:#9cefd5 }
  .tools { margin:26px 0 20px; gap:14px }
  .tools label,.views,form input { border:1px solid var(--edge); border-radius:10px; background:#16191c; color:var(--muted) }
  .tools label { flex:1; min-width:0; padding:0 13px }
  input { width:100%; height:42px; color:white }
  input::placeholder { color:#9ba4ae }
  .tools input { outline:none }
  .views { padding:3px; gap:2px }
  .views button { min-height:36px; padding:0 10px; border-radius:7px }
  [aria-pressed=true] { background:#31373b; color:white }
  .cards { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(227px,100%),1fr)); gap:16px }
  .card,section { background:var(--panel); border:1px solid var(--edge); border-radius:15px; padding:20px }
  .card { position:relative; overflow:hidden; display:grid; grid-template-columns:1fr auto; gap:20px; text-align:left; color:var(--muted) }
  .waves { position:absolute; width:68%; max-width:215px; right:0; top:0; stroke:var(--accent); fill:none; opacity:.28; mask-image:linear-gradient(35deg,transparent 32%,black 90%) }
  .card:hover,.card:focus-visible { background:#202529; border-color:var(--accent) }
  .badge { display:grid; place-items:center; color:var(--accent); width:44px; height:44px; border-radius:12px; background:color-mix(in srgb,var(--accent) 13%,transparent) }
  .details { grid-column:1; position:relative; font-size:13px; overflow-wrap:anywhere }
  strong { display:block; color:#f6f7f8; font-size:18px; letter-spacing:-.35px; margin-bottom:3px }
  .list { grid-template-columns:100%; gap:9px }
  .list .card { grid-template-columns:auto 1fr auto; padding:13px 18px }
  .list .details { grid-column:2 }
  .back { margin:0 0 20px -10px; color:var(--mint) }
  section { text-align:center; padding:60px 16px; margin-top:28px; color:var(--mint) }
  section h2 { margin:14px 0 5px; color:white }
  p { color:var(--muted) }
  dialog { width:min(400px,94vw); background:var(--panel); border:1px solid #40474d; border-radius:16px; padding:24px }
  dialog::backdrop { background:#000a }
  form label { display:block; margin:20px 0 7px }
  form input { color:white; padding:0 12px }
  [role=alert] { color:#ffa9b4; min-height:32px; padding:5px 0; font-size:13px }
  .actions { justify-content:flex-end; flex-wrap:wrap }
  .menu { display:none }
  .shell { padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left) }
  dialog { max-height:90dvh; overflow:auto }
  @media(pointer:coarse), (max-width:740px) {
    button { min-height:44px }
    .views button { min-height:44px; min-width:44px; justify-content:center }
    input { font-size:16px; height:50px }
  }
  @media(max-width:1024px) {
    main { padding:clamp(20px,3.5vw,36px) }
    .cards:not(.list) { grid-template-columns:repeat(auto-fill,minmax(min(210px,100%),1fr)) }
  }
  @media(max-width:740px), (max-height:420px) {
    .shell { display:block }
    aside { position:static; height:auto; border:0; border-bottom:1px solid var(--edge) }
    .brand { margin:8px 0 8px 4px }
    .menu { display:flex; margin-left:auto; min-height:44px }
    aside:has([aria-expanded=false]) nav { display:none }
    nav { max-height:55dvh; margin-bottom:8px }
    small,footer { display:none }
    main { padding:22px 16px }
    .tools { margin:18px 0 }
  }
  @media(max-width:520px) {
    header .primary { font-size:13px; padding:0 10px }
    .tools { gap:8px }
    .tools label { padding:0 9px; gap:6px }
    .cards:not(.list) { grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px }
    .card { padding:15px; gap:16px }
    .cards:not(.list) .card { grid-template-columns:100% }
    .cards:not(.list) .card > svg:last-child { display:none }
    strong { font-size:16px }
    .list .card { padding:12px; gap:12px }
    dialog { padding:18px }
  }
  @media(max-width:365px) {
    header .primary { width:100%; justify-content:center }
    .cards:not(.list) { grid-template-columns:100% }
    .tools { flex-wrap:wrap }
    .tools label { min-width:min(145px,100%) }
  }
  @media(max-height:420px) {
    main { padding-block:12px }
    .tools { margin:10px 0 }
    .brand { margin-block:2px }
    section { padding-block:18px; margin-top:12px }
  }
  @media(prefers-reduced-motion:reduce) { button { transition:none } }
</style>
