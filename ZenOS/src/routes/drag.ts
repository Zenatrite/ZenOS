// Pointer capture supports touch and mouse without interfering with HTML file drops.
export type Drop = { target: HTMLElement; after: boolean };
type Options = {
  label: string;
  selector: string;
  horizontal?: boolean;
  drop: (where: Drop) => void;
};

export function drag(options: Options) {
  return (node: HTMLElement) => attachDrag(node, options);
}

function attachDrag(node: HTMLElement, options: Options) {
  let start: PointerEvent | undefined;
  let ghost: HTMLElement | undefined;
  let hit: Drop | undefined;
  let blockClick = false;
  let frame = 0;
  let x = 0, y = 0;
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    blockClick = false;
    start = e;
    node.setPointerCapture(e.pointerId);
  }
  function locate() {
    if (!ghost) return;
    ghost.style.left = Math.max(4, Math.min(x+12, innerWidth-ghost.offsetWidth-6)) + "px";
    ghost.style.top = Math.max(4, Math.min(y+12, innerHeight-ghost.offsetHeight-6)) + "px";
    const target = document.elementFromPoint(x,y)?.closest<HTMLElement>(options.selector);
    hit?.target.removeAttribute("data-drop");
    hit = undefined;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const horizontal = options.horizontal && target.hasAttribute("data-tab");
    const after = horizontal ? x >= rect.left + rect.width/2 : y >= rect.top + rect.height/2;
    hit = { target, after };
    target.dataset.drop = target.hasAttribute("data-lane") ? "inside" :
      horizontal ? (after ? "right" : "left") : (after ? "bottom" : "top");
  }
  function scroll() {
    if (!ghost) return;
    const box = node.closest("dialog") ?? document.scrollingElement;
    if (box) {
      const bounds = box.getBoundingClientRect();
      const top = box === document.scrollingElement ? 0 : bounds.top;
      const bottom = box === document.scrollingElement ? innerHeight : bounds.bottom;
      const dy = y < top+35 ? -9 : y > bottom-35 ? 9 : 0;
      if (dy) { box.scrollTop += dy; locate(); }
    }
    const strip = node.closest("[role=tablist]");
    if (strip) {
      const r = strip.getBoundingClientRect();
      const dx = x < r.left+24 ? -8 : x > r.right-24 ? 8 : 0;
      if (dx) { strip.scrollLeft += dx; locate(); }
    }
    frame = requestAnimationFrame(scroll);
  }
  function move(e: PointerEvent) {
    if (start?.pointerId !== e.pointerId) return;
    x = e.clientX;
    y = e.clientY;
    if (!ghost) {
      if (Math.hypot(x-start.clientX,y-start.clientY) < 5) return;
      blockClick = true;
      ghost = document.createElement("div");
      ghost.className = "drag-label";
      ghost.textContent = options.label;
      ghost.setAttribute("aria-hidden","true");
      (node.closest("dialog") ?? document.body).append(ghost);
      document.body.classList.add("dragging-item");
      frame = requestAnimationFrame(scroll);
    }
    locate();
  }
  function cancel() {
    if (!start) return;
    const id = start.pointerId;
    start = undefined;
    if (node.hasPointerCapture(id)) node.releasePointerCapture(id);
    cancelAnimationFrame(frame);
    ghost?.remove();
    ghost = undefined;
    hit?.target.removeAttribute("data-drop");
    hit = undefined;
    document.body.classList.remove("dragging-item");
  }
  function end(e: PointerEvent) {
    if (start?.pointerId !== e.pointerId) return;
    const where = hit;
    cancel();
    if (where) options.drop(where);
  }
  function click(e: MouseEvent) {
    if (blockClick && e.detail) { e.preventDefault(); e.stopImmediatePropagation(); }
    blockClick = false;
  }
  function escape(e: KeyboardEvent) {
    if (start && e.key === "Escape") { e.preventDefault(); cancel(); }
  }
  const controller = new AbortController();
  const signal = controller.signal;
  node.addEventListener("pointerdown",down,{signal});
  node.addEventListener("pointermove",move,{signal});
  node.addEventListener("pointerup",end,{signal});
  node.addEventListener("lostpointercapture",cancel,{signal});
  node.addEventListener("pointercancel",cancel,{signal});
  node.addEventListener("click",click,{signal,capture:true});
  window.addEventListener("keydown",escape,{signal});
  return () => { cancel(); controller.abort(); };
}
