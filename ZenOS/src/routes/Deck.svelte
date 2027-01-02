<script lang="ts">
  import { tick } from "svelte";
  import { icon } from "./Icons.svelte";
  import { drag, type Drop } from "./drag";
  import { placeApp, policy, type App, type Workspace } from "./library";

  let { workspaces, update, active = $bindable(), select, accessibility, markRecent }:
    { workspaces: Workspace[]; update: (workspace:Workspace) => Promise<void>; active: string; select: (title: string) => void;
      accessibility: () => void; markRecent: (id: string) => void } = $props();
  type Tab = { id: string; html: string; zoom: number };
  let tabs = $state<Tab[]>([]);
  // Moving an iframe in the DOM reloads its document. Keep launch order
  // independent of the visual order of the buttons in the tab strip.
  let frameOrder = $state<string[]>([]);
  let frames = $derived(frameOrder.map(id => tabs.find(t => t.id === id)).filter((t): t is Tab => !!t));
  let full = $state(false);
  let switcher: HTMLDialogElement;
  let rail: HTMLDivElement = $state()!;
  let current = $derived(tabs.find(t => t.id === active));
  let index = $derived(tabs.findIndex(t => t.id === active));
  let owners = $derived(new Map(workspaces.flatMap(w =>
    w.apps.map(app => [app.id, { app, workspace: w }] as const))));
  let buttons = $derived(tabs.map(t => ({ tab:t, owner:owners.get(t.id) })));
  let notice = $state("");
  let request = 0;

  export function prune(items: Workspace[], replaced?: string) {
    const ids = new Set(items.flatMap(w => w.apps.map(a => a.id)));
    tabs = tabs.filter(t => ids.has(t.id) && t.id !== replaced);
    frameOrder = frameOrder.filter(id => ids.has(id) && id !== replaced);
    if (!tabs.some(t => t.id === active)) active = "";
  }

  export async function launch(app: App) {
    const token = ++request;
    if (!tabs.some(t => t.id === app.id)) {
      const html = await app.file.text();
      if (token !== request || owners.get(app.id)?.app.file !== app.file) return;
      frameOrder.push(app.id);
      tabs.push({ id: app.id, html: policy + html, zoom: 100 });
    }
    activate(app.id);
  }

  async function activate(id: string) {
    const owner = owners.get(id);
    if (!owner) return;
    request++;
    switcher.close();
    active = id;
    select(owner.workspace.title);
    markRecent(id);
    await tick();
    rail?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
  }

  function close(id: string) {
    const at = tabs.findIndex(t => t.id === id);
    frameOrder = frameOrder.filter(key => key !== id);
    tabs.splice(at, 1);
    if (id === active) {
      const next = tabs[Math.min(at, tabs.length - 1)];
      if (next) activate(next.id);
      else minimize();
    }
    if (!tabs.length) switcher.close();
  }

  export function minimize() {
    request++;
    active = "";
    if (full) exitFull();
  }

  let movePanel: HTMLDialogElement = $state()!;
  let moving = $state("");
  let position = $state(0);
  let destination = $state("");
  let source = $derived(owners.get(moving));
  let problem = $state("");

  function move(id: string, to: number) {
    const at = tabs.findIndex(t => t.id === id);
    if (at < 0 || at === to) return;
    const [tab] = tabs.splice(at, 1);
    tabs.splice(to, 0, tab);
    notice = (owners.get(id)?.app.title ?? "Tab") + " moved to position " + (to + 1);
  }

  function choose(id: string, i: number) {
    moving = id;
    position = i;
    destination = owners.get(id)?.app.group ?? "";
    problem = "";
    movePanel.showModal();
  }

  async function assign(id: string, group: string, at: number) {
    const owner = owners.get(id);
    if (!owner) return;
    problem = "";
    try {
      await update(placeApp(owner.workspace,id,group,at));
      notice = owner.app.title + " moved";
    } catch (e) { problem = (e as Error).message; }
  }

  function drop(id: string, { target, after }: Drop) {
    const anchor = target.dataset.tab;
    if (anchor) {
      if (anchor !== id) move(id, tabs.filter(t => t.id !== id).findIndex(t => t.id === anchor) + Number(after));
      return;
    }
    const owner = owners.get(id);
    const lane = target.closest<HTMLElement>("[data-lane]");
    if (!lane || !owner || lane.dataset.workspace !== owner.workspace.title) return;
    const group = lane.dataset.lane ?? "";
    const items = owner.workspace.apps.filter(a => (a.group ?? "") === group && a.id !== id);
    const before = items.findIndex(a => a.id === target.dataset.item);
    assign(id, group, before < 0 ? items.length : before + Number(after));
  }

  function groupName(id: string) {
    const owner = owners.get(id);
    return owner?.workspace.groups?.find(g => g.id === owner.app.group)?.title ?? "";
  }

  async function fullscreen() {
    full = true;
    await tick();
    document.querySelector<HTMLButtonElement>(".escape button:last-child")?.focus();
    try { await document.documentElement.requestFullscreen(); }
    catch { /* Keep the viewport-filling layout on browsers without fullscreen support. */ }
  }
  function exitFull() {
    full = false;
    tick().then(() => rail?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus());
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  function shortcuts(e: KeyboardEvent) {
    if (document.querySelector("dialog[open]") || !tabs.length) return;
    if (full) { if (e.key === "Escape") exitFull(); return; }
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.code === "BracketLeft" || e.code === "BracketRight") {
      const step = e.code === "BracketRight" ? 1 : -1;
      activate(tabs[(index < 0 ? 0 : (index + step + tabs.length) % tabs.length)].id);
    } else if (active && e.code === "KeyW") close(active);
    else return;
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={shortcuts}/>
<svelte:document onfullscreenchange={() => { if (!document.fullscreenElement) full = false; }}/>

{#if tabs.length}
  <div class={["deck", { full, viewing: !!current }]}>
    <div class="rail">
      <div role="tablist" tabindex="-1" aria-label="Open mini-apps" bind:this={rail}
        onkeydown={e => {
          const pos = tabs.findIndex(t => t.id === (e.target as HTMLElement).id.slice(4));
          if (e.altKey || pos < 0) return;
          const keys: Record<string, number> = {ArrowRight:(pos+1)%tabs.length, ArrowLeft:(pos+tabs.length-1)%tabs.length, Home:0, End:tabs.length-1};
          if (e.key === "Delete") close(tabs[pos].id);
          else if (Object.hasOwn(keys, e.key)) activate(tabs[keys[e.key]].id);
          else return;
          e.preventDefault();
        }}>
        {#each buttons as {tab,owner}, i (tab.id)}
          {#if owner}
            <button data-tab={tab.id}
              {@attach drag({label:owner.app.title, horizontal:true, selector:"[data-tab],[data-item],[data-lane]", drop:where => drop(tab.id,where)})}
              id={"tab-"+tab.id} role="tab" aria-selected={active === tab.id}
              aria-controls={"view-"+tab.id} tabindex={active === tab.id || (!active && !i) ? 0 : -1}
              title={owner.workspace.title + " / " + owner.app.title}
              onclick={() => activate(tab.id)}>
              <span style:color={owner.app.color ?? owner.workspace.color}>{@render icon(owner.app.icon ?? "code", 17)}</span>
              <span class="truncate">{#if groupName(tab.id)}<span class="group-name">{groupName(tab.id)}</span>{/if}{owner.app.title}</span>
            </button>
          {/if}
        {/each}
      </div>
      <button title="Manage open tabs" aria-label="Manage open tabs" onclick={() => switcher.showModal()}>{@render icon("layers")}{tabs.length}</button>
    </div>
    {#if current}
      <div class="bar" role="group" aria-label="Mini-app controls">
        <button aria-label="Minimize" title="Return to workspace" onclick={minimize}>{@render icon("back")}</button>
        <button aria-label="Zoom out" disabled={current.zoom <= 50} onclick={() => current && (current.zoom -= 10)}>−</button>
        <button aria-label="Reset app zoom" onclick={() => current && (current.zoom = 100)}>{current.zoom}%</button>
        <button aria-label="Zoom in" disabled={current.zoom >= 200} onclick={() => current && (current.zoom += 10)}>{@render icon("plus")}</button>
        <button aria-label="Fullscreen" title="Fullscreen" onclick={fullscreen}>{@render icon("expand")}</button>
        <button aria-label="Close application" title="Close application" onclick={() => close(active)}>{@render icon("close")}</button>
      </div>
    {/if}
    {#each frames as tab (tab.id)}
      <div role="tabpanel" aria-labelledby={"tab-"+tab.id} id={"view-"+tab.id} hidden={active !== tab.id}>
        <iframe title={owners.get(tab.id)?.app.title ?? "Mini-app"} sandbox="allow-scripts"
          style:zoom={tab.zoom / 100} referrerpolicy="no-referrer" srcdoc={tab.html}></iframe>
      </div>
    {/each}
    {#if full}
      <div class="escape">
        <button aria-label="Accessibility" onclick={accessibility}>{@render icon("access")}</button>
        <button aria-label="Exit fullscreen" title="Exit fullscreen" onclick={exitFull}>{@render icon("shrink")}</button>
      </div>
    {/if}
  </div>
{/if}

{#if problem && !movePanel?.open}<p role="alert">{problem}</p>{/if}
<dialog bind:this={movePanel} aria-labelledby="move-tab-title">
  <form onsubmit={async e => {
    e.preventDefault();
    if (destination !== (source?.app.group ?? "")) await assign(moving,destination,Infinity);
    if (!problem) { move(moving,position); movePanel.close(); }
  }}>
    <h2 id="move-tab-title">Move {source?.app.title}</h2>
    <label for="tab-group">App group</label>
    <select id="tab-group" bind:value={destination}>
      <option value="">Ungrouped</option>
      {#each source?.workspace.groups ?? [] as g}<option value={g.id}>{g.title}</option>{/each}
    </select>
    <label for="tab-order">Tab position</label>
    <select id="tab-order" bind:value={position}>
      {#each tabs.filter(t => t.id !== moving) as other, i}
        <option value={i}>Before {owners.get(other.id)?.app.title}</option>
      {/each}
      <option value={tabs.length-1}>At the end</option>
    </select>
    <div role="alert">{problem}</div>
    <div class="actions">
      <button type="button" onclick={() => movePanel.close()}>Cancel</button>
      <button class="primary">Move</button>
    </div>
  </form>
</dialog>

<dialog bind:this={switcher} aria-label="Open tabs">
  <header><h2>Open tabs</h2><button aria-label="Done" onclick={() => switcher.close()}>{@render icon("close")}</button></header>
  {#each buttons as {tab,owner}, i (tab.id)}
    <div class="manager" data-tab={tab.id}>
      <button class="grip" aria-label={"Move tab "+owner?.app.title} title="Drag or choose group and position"
        {@attach drag({label:owner?.app.title ?? "Tab", selector:".manager", drop:where => drop(tab.id,where)})}
        onclick={() => choose(tab.id,i)}>{@render icon("grip",21)}</button>
      <button class="tab-name" onclick={() => activate(tab.id)}>
        <span>{#if groupName(tab.id)}<span class="group-name">{groupName(tab.id)}</span>{/if}{owner?.app.title}</span>
      </button>
      <button aria-label={"Close "+owner?.app.title} onclick={() => close(tab.id)}>{@render icon("close")}</button>
    </div>
  {/each}
  <p role="status">{notice}</p>
  <p>Drag tabs to reorder, or tap a grip to change the group or position.</p>
  <p>With ZenOS focused, Alt + [ or ] switches tabs. Alt + W closes the active tab.</p>
</dialog>

<style>
  .deck { margin-bottom:22px; min-width:0 }
  .rail,.bar,.manager,.escape { display:flex; align-items:center; gap:4px }
  .rail,.escape { border:1px solid var(--edge); border-radius:22px; background:var(--glass); padding:3px; box-shadow:var(--rim) }
  [role=tablist] { min-width:0; flex:1; display:flex; gap:4px; overflow-x:auto; padding:4px; scrollbar-width:thin }
  [role=tab] { flex:none; max-width:180px; border-radius:16px; gap:6px }
  [role=tab] span:first-child { display:flex }
  [aria-selected=true] { background:var(--active); box-shadow:var(--rim); font-weight:650 }
  .bar { justify-content:flex-end; margin:6px 0; flex-wrap:wrap }
  .bar button:first-child { margin-right:auto }
  .bar button,.manager button { min-width:44px; padding:0 8px; justify-content:center }
  .manager .tab-name { flex:1; justify-content:flex-start; text-align:left; overflow-wrap:anywhere }
  .group-name { display:block; text-align:left; font-size:.74rem; color:var(--mint); overflow:hidden; text-overflow:ellipsis }
  .manager { border-bottom:1px solid var(--edge); padding:6px 0; flex-wrap:wrap }
  [role=tabpanel] { min-height:0; flex:1; overflow:hidden; border-radius:16px; background:white }
  iframe { display:block; border:0; width:100%; height:100%; color-scheme:light }
  .viewing { height:calc(100dvh - 64px); min-height:350px; display:flex; flex-direction:column; margin:0 }
  .full { position:fixed; inset:0; height:100dvh; min-height:0; z-index:50; background:#101418 }
  .full .rail,.full .bar { display:none }

  .full [role=tabpanel] { border-radius:0 }
  .escape { position:absolute; right:max(8px,env(safe-area-inset-right)); bottom:max(8px,env(safe-area-inset-bottom)); background:#152531ee; color:white }
  @media(max-width:740px),(max-height:420px) {
    .viewing:not(.full) { height:calc(100dvh - 85px); min-height:210px }
    .bar { gap:0 }
  }
</style>
