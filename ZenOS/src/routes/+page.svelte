
<script lang="ts">
  import { onMount } from "svelte";

  let workspaces = $state<string[]>([
    "Study",
    "Japanese",
    "Projects",
    "Personal"
  ]);

  let selected = $state("Home");
  let newName = $state("");

  const colors = [
    "#818cf8",
    "#f472b6",
    "#34d399",
    "#fbbf24"
  ];

  // Load saved workspaces when ZenOS starts.
  onMount(() => {
    try {
      const saved = localStorage.getItem("zenos-workspaces");

      if (saved) {
        const data = JSON.parse(saved);
        if (
          Array.isArray(data) &&
          data.every(item => typeof item === "string")
        ) {
          workspaces = data;
        }
      }
    } catch {
      console.warn("Could not load workspaces.");
    }
  });

  function createWorkspace(event: Event) {
    event.preventDefault();

    const name = newName.trim();

    if (!name || name === "Home" || workspaces.includes(name)) {
      return;
    }

    workspaces = [...workspaces, name];

    localStorage.setItem(
      "zenos-workspaces",
      JSON.stringify(workspaces)
    );

    newName = "";
  }
</script>

<svelte:head>
  <title>ZenOS Lite</title>
</svelte:head>

<div class="shell">

  <aside class="sidebar">

    <h2 class="brand">◈ ZenOS</h2>

    <button
      class:active={selected === "Home"}
      onclick={() => selected = "Home"}
    >
      Home
    </button>

    <p class="section-label">WORKSPACES</p>

    {#each workspaces as workspace}
      <button
        class:active={selected === workspace}
        onclick={() => selected = workspace}
      >
        ▸ {workspace}
      </button>
    {/each}

    <small class="version">ZenOS Lite v0.1</small>

  </aside>

  <main class="content">

    {#if selected === "Home"}

      <h1>Your workspaces</h1>
      <p class="muted">Organize your personal applications.</p>

      <div class="workspace-grid">

        {#each workspaces as workspace, index}
          <button
            class="workspace-card"
            onclick={() => selected = workspace}
          >
            <span
              class="workspace-icon"
              style:color={colors[index % colors.length]}
            >
              ▰
            </span>

            <strong>{workspace}</strong>

            <small>0 applications</small>
          </button>
        {/each}

      </div>

      <form onsubmit={createWorkspace}>
        <input
          bind:value={newName}
          placeholder="New workspace name"
          aria-label="New workspace name"
        />

        <button
          class="primary"
          type="submit"
          disabled={!newName.trim()
            || workspaces.includes(newName.trim())
            || newName.trim() === "Home"}
        >
          + Create workspace
        </button>
      </form>

    {:else}

      <button
        class="back"
        onclick={() => selected = "Home"}
      >
        ← All workspaces
      </button>

      <h1>{selected}</h1>

      <div class="empty">
        <h2>No micro-apps yet</h2>
        <p class="muted">
          HTML importing is coming next.
        </p>
      </div>

    {/if}

  </main>

</div>

<style>
  :global(*) {
    box-sizing: border-box;
  }

  :global(body) {
    margin: 0;
    font-family: Inter, system-ui, sans-serif;
    background: #111318;
    color: #f2f3f5;
  }

  .shell {
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr);
    min-height: 100vh;
  }

  .sidebar {
    background: #1a1d25;
    padding: 20px 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    border-right: 1px solid #292d38;
  }

  .brand {
    color: #a5b4fc;
    margin: 0 8px 24px;
  }

  button, input {
    font: inherit;
    border: 1px solid transparent;
    border-radius: 10px;
    padding: 12px;
    color: inherit;
    background: #242833;
  }

  button {
    cursor: pointer;
    text-align: left;
  }

  button:hover {
    background: #303646;
  }

  button:focus-visible, input:focus-visible {
    outline: 2px solid #818cf8;
    outline-offset: 2px;
  }

  button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .sidebar button {
    background: transparent;
  }

  .sidebar button.active {
    background: #343950;
    color: #c7d2fe;
  }

  .section-label {
    font-size: 11px;
    color: #9298a8;
    letter-spacing: 1px;
    margin: 22px 8px 8px;
  }

  .version {
    margin-top: auto;
    padding: 12px 8px;
    color: #9298a8;
  }

  .content {
    padding: 32px;
    max-width: 1100px;
    width: 100%;
  }

  h1 {
    margin: 0 0 8px;
  }

  .muted, small {
    color: #a1a6b4;
  }

  .workspace-grid {
    display: grid;
    grid-template-columns:
      repeat(auto-fit, minmax(155px, 1fr));
    gap: 14px;
    margin: 28px 0;
  }

  .workspace-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 20px;
    min-height: 145px;
    border: 1px solid #303541;
  }

  .workspace-icon {
    font-size: 28px;
  }

  form {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  input {
    flex: 1;
    min-width: 150px;
    border-color: #353a48;
  }

  .primary {
    background: #6366f1;
    color: white;
    font-weight: 600;
  }

  .primary:hover {
    background: #4f46e5;
  }

  .back {
    margin-bottom: 24px;
  }

  .empty {
    text-align: center;
    border: 1px dashed #353a48;
    border-radius: 14px;
    padding: 40px 20px;
    margin-top: 24px;
  }

  @media (max-width: 600px) {
    .shell {
      grid-template-columns: 1fr;
    }

    .sidebar {
      border-right: none;
      border-bottom: 1px solid #292d38;
    }

    .content {
      padding: 20px;
    }

    .workspace-grid {
      grid-template-columns:
        repeat(auto-fit, minmax(130px, 1fr));
    }
  }
</style>
