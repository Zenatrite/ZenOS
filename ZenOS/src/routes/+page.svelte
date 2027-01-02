<script lang="ts">
  import "./shell.css";
  import Deck from "./Deck.svelte";
  import Accessibility from "./Accessibility.svelte";
  import Timeline from "./Timeline.svelte";
  import { icon } from "./Icons.svelte";
  import { onMount, tick } from "svelte";

  import { colors, icons, importFile, loadLibrary, type Workspace, type App } from "./library";
  let workspaces = $state.raw<Workspace[]>([]);
  let library = $state.raw<Awaited<ReturnType<typeof loadLibrary>>>();

  let busy = $state(false);
  let color = $state(colors[0]);
  let symbol = $state<Workspace["icon"]>("folder");
  let mode = $state<"create" | "edit" | "delete" | "remove">("create");
  let target = $state.raw<App>();
  let deck: Deck;
  let accessibility: Accessibility;
  let active = $state("");
  let recent = $state<string[]>([]);
  let apps = $derived(workspaces.flatMap(w => w.apps));
  let recentApps = $derived(recent.map(id => apps.find(a => a.id === id)).filter((a): a is App => !!a));
  function markRecent(id: string) {
    recent = [id, ...recent.filter(key => key !== id)].slice(0, 5);
    try { localStorage.setItem("zenos-recent", JSON.stringify(recent)); } catch { /* session only */ }
  }
  let picker: HTMLInputElement = $state()!;
  let dragging = $state(false);
  let selected = $state("Home");
  let current = $derived(workspaces.find(w => w.title === selected));
  let query = $state("");
  let list = $state(false);
  let menuOpen = $state(false);
  let menuButton: HTMLButtonElement;
  let name = $state("");
  let error = $state("");
  let loadFailed = $state(false);
  let dialog: HTMLDialogElement = $state()!;
  let input: HTMLInputElement = $state()!;
  let heading = $state<HTMLHeadingElement>();
  let matches = $derived(workspaces.map((workspace, i) => ({ ...workspace, i }))
    .filter(({ title }) => title.toLowerCase().includes(query.trim().toLowerCase())));

  onMount(() => {
    try {
      const ids = JSON.parse(localStorage.getItem("zenos-recent") ?? "[]");
      if (Array.isArray(ids)) recent = ids.slice(0,5);
    } catch { /* Ignore unavailable history. */ }
    loadLibrary().then(result => {
      library = result;
      workspaces = result.items;
    }).catch(() => loadFailed = true);
  });

  async function openWorkspace(title: string) {
    deck.minimize();
    error = "";
    dragging = false;
    selected = title;
    menuOpen = false;
    await tick();
    heading?.focus();
  }

  async function edit(action: typeof mode, app?: App) {
    mode = action;
    target = app;
    error = "";
    name = current?.title ?? "";
    symbol = current?.icon ?? "folder";
    color = current?.color ?? colors[workspaces.length % colors.length];
    await tick();
    dialog.showModal();
    if (action === "create" || action === "edit") input.focus();
  }

  async function save(next: Workspace[]) {
    if (!library) return false;
    await library.save(next);
    workspaces = next;
    deck.prune(next);
    return true;
  }

  function replace(updated: Workspace) {
    return workspaces.map(w => w === current ? updated : w);
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    error = "";
    let next: Workspace[];
    let title = name.trim();
    if (mode === "delete") {
      next = workspaces.filter(w => w !== current);
      title = "Home";
    } else if (mode === "remove" && current) {
      next = replace({ ...current, apps: current.apps.filter(a => a.id !== target?.id) });
      title = selected;
    } else {
      if (!title) return error = "Enter a workspace name.";
      if (title.toLowerCase() === "home" || workspaces.some(w =>
        w !== current && w.title.toLowerCase() === title.toLowerCase())) {
        return error = "That name is already in use. Choose another.";
      }
      const updated = { ...current, title, color, icon: symbol, apps: current?.apps ?? [] };
      next = current ? replace(updated) : [...workspaces, updated];
    }
    busy = true;
    try {
      if (await save(next)) {
        dialog.close();
        query = "";
        await openWorkspace(title);
      }
    } catch (e) { error = (e as Error).message; }
    finally { busy = false; }
  }

  async function addFiles(files: File[]) {
    if (!current || !files.length || busy || dialog.open) return;
    busy = true;
    error = "";
    const workspace = current;
    try {
      const apps = [...workspace.apps];
      for (const file of files) apps.push(await importFile(file));
      await save(workspaces.map(w => w === workspace ? { ...w, apps } : w));
    } catch (e) { error = (e as Error).message; }
    finally { busy = false; }
  }

  async function update(next: Workspace, replaced?: string) {
    if (busy || !library) throw new Error("Wait for the previous change to finish.");
    busy = true;
    try {
      const items = workspaces.map(w => w.title === next.title ? next : w);
      await save(items);
      if (replaced) deck.prune(items, replaced);
    } finally { busy = false; }
  }

  async function launch(app: App) {
    try { await deck.launch(app); }
    catch { error = "Unable to read this application."; }
  }

  function select(title: string) {
    selected = title;
    menuOpen = false;
    window.scrollTo(0,0);
  }
</script>

<svelte:head><title>{selected} · ZenOS Lite</title></svelte:head>

<svelte:window ondragover={e => e.preventDefault()} ondrop={e => { e.preventDefault(); dragging = false; }} onkeydown={(event) => {
  if (event.key === "Escape" && menuOpen && !dialog.open) {
    menuOpen = false;
    menuButton.focus();
  }
}}/>

<Accessibility bind:this={accessibility}/>
<div class={["shell", { viewing: !!active }]}>
  <aside>
    <div class="brand">
      <svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true">
        <path fill="var(--mint)" d="M6 3h22L14 17H6l9-9H2zM24 27H2l14-14h8l-9 9h13z"/>
      </svg>
      ZenOS
      <button class="access" title="Accessibility" aria-label="Accessibility" onclick={() => accessibility.open()}>{@render icon("access",22)}</button>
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
      {#each workspaces as { title, color, icon: glyph }}
        <button aria-current={selected === title ? "page" : undefined} onclick={() => openWorkspace(title)}>
          <span style:color={color}>{@render icon(glyph)}</span>
          <span class="truncate">{title}</span>
        </button>
      {/each}
    </nav>
    <footer>ZenOS Lite <span>v0.3</span></footer>
  </aside>

  <main>
    {#if loadFailed}
      <p role="alert">Saved workspaces couldn't be read. Creation is paused to protect your data.</p>
    {/if}
    <Deck bind:this={deck} bind:active {workspaces} {update} {select} {markRecent} accessibility={() => accessibility.open()}/>
    {#if !active}
    {#if selected === "Home"}
      <header>
        <h1 tabindex="-1" bind:this={heading}>Workspaces</h1>
        <button class="primary" disabled={!library || busy} onclick={() => edit("create")}>{@render icon("plus")}New workspace</button>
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
        {#each matches as { title, i, color, icon: glyph, apps }}
          <button class="card" style:--accent={color} onclick={() => openWorkspace(title)}>
            {#if !list}
              <svg class="waves" viewBox="0 0 180 100" aria-hidden="true">
                {#each Array(15) as _, j}
                  <path d={`M0 ${50+j*4} C65 ${115-j*5} 95 ${-65+i%4*20+j*5} 185 ${12+j*5}`}/>
                {/each}
              </svg>
            {/if}
            <span class="badge">{@render icon(glyph, 23)}</span>
            <span class="details"><strong>{title}</strong><span>{apps.length} {apps.length === 1 ? "application" : "applications"}</span></span>
            {@render icon("arrow")}
          </button>
        {:else}
          <p role="status">{!library ? (loadFailed ? "" : "Loading…") : query ? "No matching workspaces." : "Create your first workspace to get started."}</p>
        {/each}
      </div>
      {#if recentApps.length && !query}
        <section class="recent">
          <h2>Recently opened</h2>
          <div>
            {#each recentApps as app (app.id)}
              <button class="secondary" onclick={() => launch(app)}>
                <span style:color={app.color ?? "var(--mint)"}>{@render icon(app.icon ?? "code")}</span>{app.title}
              </button>
            {/each}
          </div>
        </section>
      {/if}
    {:else if current}
      <button class="back" onclick={() => openWorkspace("Home")}>{@render icon("back")}All workspaces</button>
      <header>
        <h1 tabindex="-1" bind:this={heading} style:color={current.color}>{@render icon(current.icon, 25)} {selected}</h1>
        <button class="secondary" disabled={busy} onclick={() => edit("edit")}>Edit workspace</button>
      </header>
      <input hidden type="file" multiple accept=".html,.htm" bind:this={picker}
        onchange={() => { addFiles(Array.from(picker.files ?? [])); picker.value = ""; }}/>
      <button class={["drop", { dragging }]} disabled={busy} onclick={() => picker.click()}
        ondragover={event => { event.preventDefault(); dragging = true; }}
        ondragleave={() => dragging = false}
        ondrop={event => {
          event.preventDefault();
          dragging = false;
          addFiles(Array.from(event.dataTransfer?.files ?? []));
        }}>
        <strong>{@render icon("plus")} {busy ? "Saving…" : "Import HTML"}</strong>
        <span>Choose or drop standalone .html files here</span>
      </button>
      {#if error && !dialog?.open}<p role="alert">{error}</p>{/if}
      {#key selected}
        <Timeline workspace={current} {busy} {launch} {update} remove={app => edit("remove",app)}/>
      {/key}
    {/if}
    {/if}
  </main>
</div>

<dialog bind:this={dialog} aria-labelledby="new-title" oncancel={event => { if (busy) event.preventDefault(); }}
  onclose={() => error = ""}>
  <form onsubmit={submit}>
    {#if mode === "delete" || mode === "remove"}
      <h2 id="new-title">{mode === "delete" ? "Delete workspace?" : "Remove application?"}</h2>
      <p>{mode === "delete" ? "Delete “" + selected + "” and all its imported applications?" :
        "Remove “" + target?.title + "” from this workspace?"} Original files will stay on your device.</p>
    {:else}
      <h2 id="new-title">{mode === "edit" ? "Edit workspace" : "New workspace"}</h2>
      <label for="name">Workspace name</label>
      <input id="name" bind:this={input} bind:value={name} oninput={() => error = ""}
        aria-invalid={!!error} aria-describedby="error" placeholder="e.g. Research"/>
      <fieldset>
        <legend>Icon</legend>
        {#each icons as glyph}
          <button type="button" aria-label={glyph} aria-pressed={symbol === glyph}
            style:color onclick={() => symbol = glyph}>{@render icon(glyph, 21)}</button>
        {/each}
      </fieldset>
      <fieldset>
        <legend>Color</legend>
        {#each colors as tone, i}
          <button type="button" aria-label={["Mint","Rose","Lavender","Amber","Blue"][i]}
            aria-pressed={color === tone} onclick={() => color = tone}>
            <span class="dot" style:background={tone}></span>
          </button>
        {/each}
      </fieldset>
    {/if}
    <div role="alert" id="error">{error}</div>
    <div class="actions">
      {#if mode === "edit"}
        <button type="button" class="danger" disabled={busy} onclick={() => { error = ""; mode = "delete"; }}>Delete</button>
      {/if}
      <button type="button" disabled={busy} onclick={() => dialog.close()}>Cancel</button>
      <button disabled={busy} class={mode === "delete" || mode === "remove" ? "confirm" : "primary"}>
        {{create:"Create workspace", edit:"Save", delete:"Delete workspace", remove:"Remove"}[mode]}
      </button>
    </div>
  </form>
</dialog>
