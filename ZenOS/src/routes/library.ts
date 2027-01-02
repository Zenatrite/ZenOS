export const colors = ["#74e3c1", "#ffa6be", "#adabff", "#ffca81", "#8cd5ff"];
export const icons = ["folder", "book", "code", "star", "grid", "music", "pen", "play"] as const;
export type App = {
  id: string;
  title: string;
  file: Blob;
  filename: string;
  icon?: typeof icons[number];
  color?: string;
  group?: string;
  pinned?: boolean;
};
export type Group = { id: string; title: string; collapsed?: boolean };
export type Workspace = {
  title: string;
  color: string;
  icon: typeof icons[number];
  apps: App[];
  groups?: Group[];
};
type Library = { revision: number; items: Workspace[] };

export async function loadLibrary() {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("zenos-lite", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("library");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  const saved = await new Promise<Library | undefined>((resolve, reject) => {
    const read = db.transaction("library").objectStore("library").get("current");
    read.onsuccess = () => resolve(read.result);
    read.onerror = () => reject(read.error);
  });
  let revision = saved?.revision ?? 0;
  function save(items: Workspace[]) {
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction("library", "readwrite");
      const store = tx.objectStore("library");
      const read = store.get("current");
      read.onsuccess = () => {
        if ((read.result?.revision ?? 0) !== revision) {
          reject(new Error("Another window changed your library. Reload before editing."));
          tx.abort();
          return;
        }
        store.put({ revision: revision + 1, items }, "current");
      };
      tx.oncomplete = () => { revision++; resolve(); };
      tx.onabort = () => reject(new Error("Could not save. Check available storage and retry."));
    });
  }
  if (saved) return { items: saved.items, save };
  const legacy = localStorage.getItem("zenos-workspaces");
  const names = legacy === null ? ["Study", "Japanese", "Projects", "Personal"] : JSON.parse(legacy);
  if (!Array.isArray(names) || !names.every(name => typeof name === "string")) {
    throw new Error("Invalid workspace list");
  }
  const items: Workspace[] = names.map((title, i) => ({
    title, color: colors[i % colors.length], icon: "folder", apps: []
  }));
  await save(items);
  return { items, save };
}

export async function importFile(file: File): Promise<App> {
  if (!/\.html?$/i.test(file.name) || !file.size) throw new Error("Choose non-empty .html or .htm files.");
  // Template contents stay inert, including scripts and network resources.
  const template = document.createElement("template");
  template.innerHTML = await file.text();
  const title = template.content.querySelector("title")?.textContent?.trim()
    || file.name.replace(/\.html?$/i, "") || file.name;
  return { id: crypto.randomUUID(), title, filename: file.name, file: file.slice() };
}

// Attach the policy before any imported markup. The iframe also has an opaque origin.
export const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'">`;

// Insert relative to the visible rows of a single group, leaving all other groups ordered.
export function placeApp(w: Workspace, id: string, group: string, position: number) {
  const app = w.apps.find(a => a.id === id);
  if (!app) return w;
  const apps = w.apps.filter(a => a.id !== id);
  const before = apps.filter(a => (a.group ?? "") === group)[position];
  apps.splice(before ? apps.indexOf(before) : apps.length, 0, { ...app, group });
  return { ...w, apps, groups:w.groups?.map(g => g.id === group ? {...g, collapsed:false} : g) };
}
