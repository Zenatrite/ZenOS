<script lang="ts">
  import { tick } from "svelte";
  import { icon } from "./Icons.svelte";
  import { drag, type Drop } from "./drag";
  import { placeApp, colors, icons, importFile, type App, type Workspace, type Group } from "./library";

  let { workspace, busy, update, launch, remove }: {
    workspace: Workspace; busy: boolean;
    update: (next: Workspace, replaced?: string) => Promise<void>;
    launch: (app: App) => void; remove: (app: App) => void;
  } = $props();

  let groups = $derived(workspace.groups ?? []);
  let pinned = $derived(workspace.apps.filter(a => a.pinned));
  let lanes = $derived([...groups, { id: "", title: groups.length ? "Ungrouped" : "Mini-apps", collapsed:false }]
    .map(g => ({...g, items:workspace.apps.filter(a => (a.group ?? "") === g.id)})));
  let panel: HTMLDialogElement = $state()!;
  let field: HTMLInputElement = $state()!;
  let app = $state.raw<App>();
  let group = $state.raw<Group>();
  let name = $state("");
  let glyph = $state<Workspace["icon"]>("code");
  let color = $state("");
  let parent = $state("");
  let pin = $state(false);
  let replacement = $state.raw<File>();
  let error = $state("");
  let message = $state("");
  let saving = $state(false);
  let mode = $state<"app" | "group" | "ungroup">("app");

  async function edit(item?: App, lane?: Group) {
    mode = item ? "app" : "group";
    app = item;
    group = lane;
    name = item?.title ?? lane?.title ?? "";
    glyph = item?.icon ?? "code";
    color = item?.color ?? workspace.color;
    parent = item?.group ?? "";
    pin = !!item?.pinned;
    replacement = undefined;
    error = "";
    await tick();
    panel.showModal();
    panel.scrollTop = 0;
    field.focus();
  }

  async function persist(next: Workspace, text: string, replaced?: string) {
    if (saving || busy) return;
    saving = true;
    error = "";
    try {
      await update(next, replaced);
      panel.close();
      message = text;
    } catch (e) { error = (e as Error).message; }
    finally { saving = false; }
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy || saving) return;
    const title = name.trim();
    if (mode === "ungroup" && group) {
      return persist({ ...workspace, groups: groups.filter(g => g.id !== group?.id),
        apps: workspace.apps.map(a => a.group === group?.id ? { ...a, group:"" } : a) }, "Group removed");
    }
    if (!title) return error = "Enter a name.";
    if (app) {
      let edited = { ...app, title, icon:glyph, color, pinned:pin, group:parent };
      if (replacement) {
        saving = true;
        try {
          const { file, filename } = await importFile(replacement);
          edited = { ...edited, file, filename };
        } catch (e) { error = (e as Error).message; return; }
        finally { saving = false; }
      }
      return persist({ ...workspace, apps:workspace.apps.map(a => a.id === edited.id ? edited : a),
        groups:groups.map(g => g.id === parent ? {...g, collapsed:false} : g) },
        "Saved " + title, replacement ? edited.id : undefined);
    }
    if (groups.some(g => g.id !== group?.id && g.title.toLowerCase() === title.toLowerCase())) {
      return error = "Choose a different group name.";
    }
    const next = group ? groups.map(g => g.id === group?.id ? {...g,title} : g)
      : [...groups, { id:crypto.randomUUID(), title }];
    await persist({ ...workspace, groups:next }, "Saved group " + title);
  }

  let mover: HTMLDialogElement;
  let moving = $state.raw<App | Group>();
  let movingGroup = $state(false);
  let destination = $state("");
  let position = $state(0);
  let choices = $derived((movingGroup ? groups : lanes.find(l => l.id === destination)?.items ?? [])
    .filter(entry => entry.id !== moving?.id));

  function choose(item: App | Group, isGroup: boolean) {
    moving = item;
    movingGroup = isGroup;
    destination = "file" in item ? item.group ?? "" : "";
    const rows = isGroup ? groups : lanes.find(l => l.id === destination)?.items ?? [];
    position = rows.findIndex(a => a.id === item.id);
    mover.showModal();
  }

  function place(id: string, isGroup: boolean, lane: string, at: number) {
    const next = groups.filter(g => g.id !== id);
    const source = groups.find(g => g.id === id);
    if (isGroup && source) {
      next.splice(at, 0, source);
      return persist({ ...workspace, groups:next }, source.title + " moved to position " + (at+1));
    }
    const name = workspace.apps.find(a => a.id === id)?.title;
    const title = lanes.find(l => l.id === lane)?.title;
    return persist(placeApp(workspace,id,lane,at), name + " moved to " + title + ", row " + (at+1));
  }

  function drop(id: string, isGroup: boolean, { target, after }: Drop) {
    const lane = target.closest<HTMLElement>("[data-lane]")?.dataset.lane ?? "";
    const anchor = isGroup ? target.dataset.group : target.dataset.item;
    if (anchor === id) return;
    const rows = (isGroup ? groups : lanes.find(l => l.id === lane)?.items ?? [])
      .filter(a => a.id !== id);
    const at = anchor ? rows.findIndex(a => a.id === anchor) + Number(after) : rows.length;
    place(id, isGroup, lane, at);
  }
</script>

{#if pinned.length}
  <div class="pins">
    {#each pinned as item}
      <button onclick={() => launch(item)}>{@render icon("pin",16)}{item.title}</button>
    {/each}
  </div>
{/if}
<header>
  <h2>App stack</h2>
  <button class="secondary" disabled={busy} onclick={() => edit()}>{@render icon("plus",16)}New group</button>
</header>
<div role="status" class="sr">{message}</div>
{#if error && !panel?.open}<p role="alert">{error}</p>{/if}
{#each lanes as lane (lane.id)}
  <section class="lane" data-lane={lane.id} data-workspace={workspace.title} aria-label={lane.title}>
    <div class="row" data-group={lane.id || undefined}>
      {#if lane.id}
        <button class="grip" disabled={busy} title="Drag or choose group position" aria-label={"Move group " + lane.title}
          {@attach drag({ label:lane.title, selector:"[data-group]", drop:where => drop(lane.id,true,where) })}
          onclick={() => choose(lane,true)}>{@render icon("grip",21)}</button>
        <button class="toggle" aria-expanded={!lane.collapsed} disabled={busy}
          onclick={() => persist({...workspace, groups:groups.map(g => g.id === lane.id ? {...g,collapsed:!g.collapsed} : g)}, "")}>
          {@render icon(lane.collapsed ? "arrow" : "down", 16)}{lane.title} ({lane.items.length})
        </button>
        <button aria-label={"Edit group "+lane.title} disabled={busy} onclick={() => edit(undefined,lane)}>{@render icon("pen",16)}</button>
      {:else}
        <h3>{lane.title} ({lane.items.length})</h3>
      {/if}
    </div>
    {#if !lane.collapsed}
      {#each lane.items as item (item.id)}
        <div class="track" data-item={item.id} style:--accent={item.color ?? workspace.color}>
          <button class="grip" disabled={busy} aria-label={"Move "+item.title} title="Drag or choose a group and position"
            {@attach drag({ label:item.title, selector:"[data-item],[data-lane]", drop:where => drop(item.id,false,where) })}
            onclick={() => choose(item,false)}>{@render icon("grip",21)}</button>
          <button class="launch" onclick={() => launch(item)}>
            <span class="badge">{@render icon(item.icon ?? "code",21)}</span>
            <span class="details"><strong>{item.title}</strong>{item.filename}</span>
          </button>
          <div class="buttons">
            <button aria-label={"Customize "+item.title} title="Customize mini-app" disabled={busy} onclick={() => edit(item)}>{@render icon("settings")}</button>
          </div>
        </div>
      {:else}
        <p>{lane.id ? "Drop a mini-app or tab here." : groups.length ? "Drop here to ungroup." : "Import an HTML file to add your first mini-app."}</p>
      {/each}
    {/if}
  </section>
{/each}

<dialog bind:this={mover} aria-labelledby="move-title">
  <form onsubmit={event => {
    event.preventDefault();
    mover.close();
    if (moving) place(moving.id, movingGroup, destination, position);
  }}>
    <h2 id="move-title">Move {moving?.title}</h2>
    {#if !movingGroup}
      <label for="move-group">Group</label>
      <select id="move-group" bind:value={destination} onchange={() => position = 0}>
        {#each lanes as lane}<option value={lane.id}>{lane.title}</option>{/each}
      </select>
    {/if}
    <label for="position">Position</label>
    <select id="position" bind:value={position}>
      {#each choices as other, i}<option value={i}>Before {other.title}</option>{/each}
      <option value={choices.length}>At the end</option>
    </select>
    <div class="actions" style="margin-top:20px">
      <button type="button" onclick={() => mover.close()}>Cancel</button>
      <button class="primary" disabled={busy}>Move</button>
    </div>
  </form>
</dialog>

<dialog bind:this={panel} aria-labelledby="editor-title" oncancel={e => { if (saving) e.preventDefault(); }} onclose={() => error = ""}>
  <form onsubmit={submit}>
    <h2 id="editor-title">{mode === "ungroup" ? "Remove group?" : app ? "Customize mini-app" : group ? "Edit group" : "New group"}</h2>
    {#if mode === "ungroup"}
      <p>The mini-apps in {group?.title} will move to Ungrouped.</p>
    {:else}
      <label for="item-name">{app ? "App name" : "Group name"}</label>
      <input id="item-name" bind:this={field} bind:value={name} aria-describedby="editor-error"/>
      {#if app}
        <label for="group">Group</label>
        <select id="group" bind:value={parent}>
          <option value="">Ungrouped</option>
          {#each groups as g}<option value={g.id}>{g.title}</option>{/each}
        </select>
        <fieldset><legend>Icon</legend>
          {#each icons as sym}
            <button type="button" aria-label={sym} aria-pressed={glyph === sym} style:color onclick={() => glyph = sym}>{@render icon(sym,21)}</button>
          {/each}
        </fieldset>
        <fieldset><legend>Color</legend>
          {#each colors as tone, i}
            <button type="button" aria-label={["Mint","Rose","Lavender","Amber","Blue"][i]} aria-pressed={color === tone} onclick={() => color = tone}>
              <span class="dot" style:background={tone}></span>
            </button>
          {/each}
        </fieldset>
        <label class="pin"><input type="checkbox" bind:checked={pin}/>Pin to workspace</label>
        <label for="replacement">Replace HTML file (optional)</label>
        <input type="file" id="replacement" accept=".html,.htm" onchange={e => replacement = e.currentTarget.files?.[0]}/>
        {#if replacement}<p>Saving will close the open tab and replace its contents.</p>{/if}
      {/if}
    {/if}
    <div id="editor-error" role="alert">{error}</div>
    <div class="actions">
      {#if app}
        <button class="danger" type="button" disabled={saving} onclick={() => {panel.close(); if (app) remove(app);}}>Remove</button>
      {:else if group && mode !== "ungroup"}
        <button class="danger" type="button" disabled={saving} onclick={() => mode = "ungroup"}>Ungroup</button>
      {/if}
      <button type="button" disabled={saving} onclick={() => panel.close()}>Cancel</button>
      <button class="primary" disabled={busy || saving}>{mode === "ungroup" ? "Remove group" : "Save"}</button>
    </div>
  </form>
</dialog>

<style>
  header { margin:24px 0 12px }
  .lane { margin:12px 0; border-radius:20px; padding:6px; border:1px solid var(--edge); background:var(--glass); box-shadow:var(--rim) }
  h3 { font-size:.88rem; margin:12px; color:var(--muted) }
  .lane p { margin:6px 12px 16px }
  .row,.track,.buttons,.pins,.pin { display:flex; align-items:center }
  .pins { flex-wrap:wrap; gap:6px }
  .pins button { border:1px solid var(--edge); color:var(--mint); overflow-wrap:anywhere }
  .row button,.buttons button { padding:0 10px; min-width:44px; justify-content:center }
  .row .toggle,.launch { flex:1; text-align:left; justify-content:flex-start; min-width:0; overflow-wrap:anywhere }
  .toggle { font-weight:650 }
  .track { border-radius:15px; background:linear-gradient(100deg,color-mix(in srgb,var(--accent) 15%,transparent),transparent),var(--panel); margin-top:4px; box-shadow:inset 3px 0 var(--accent); flex-wrap:wrap }
  .launch { padding:12px 4px; color:var(--muted); flex-basis:125px }
  .badge { flex:none }
  .buttons { margin-left:auto }
  .pin { gap:10px }
  .pin input { width:22px; height:22px; accent-color:var(--mint) }
  input[type=file] { padding:8px; height:auto }
  select { font:inherit; width:100%; min-height:44px; border-radius:12px; padding:0 9px; color:white; background:#182329; border:1px solid var(--edge) }
</style>
