// Open panels (Profile, Add Friends, Settings, a friend's page, an enlarged photo) and the browser history.
// Each panel adds a history entry, so Back on the phone closes the top panel instead of leaving the page.

type Panel = { id: string; close: () => void };

const open: Panel[] = [];
let opened = 0;
let leaving: ReturnType<typeof setTimeout> | undefined; // set while our own history.go() is on its way

function closeDownTo(count: number) {
  clearTimeout(leaving);
  leaving = undefined;
  open.splice(count).reverse().forEach((panel) => panel.close());
}

function onPopState(event: PopStateEvent) {
  // Keep the panel this entry belongs to and everything below it.
  closeDownTo(open.findIndex((panel) => panel.id === event.state?.unreelPanel) + 1);
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === "Escape" && !event.defaultPrevented) closePanels();
}

/** Call when a panel opens. Returns the clean-up for when it is gone from the page. */
export function openPanel(close: () => void): () => void {
  // The same function twice is added once.
  window.addEventListener("popstate", onPopState);
  window.addEventListener("keydown", onKeyDown);
  const panel = { id: `${Date.now()}-${++opened}`, close };
  open.push(panel);
  window.history.pushState({ unreelPanel: panel.id }, "");
  return () => {
    const index = open.indexOf(panel);
    if (index >= 0) open.splice(index, 1);
    if (!open.length) {
      clearTimeout(leaving);
      leaving = undefined;
    }
  };
}

export function anyPanelOpen(): boolean {
  return open.length > 0;
}

/** Closes the top panel, or the top `count` panels, and takes their history entries away. */
export function closePanels(count = 1) {
  if (!open.length || leaving) return; // a second tap on X must not leave the page
  const keep = Math.max(0, open.length - count);
  if (window.history.state?.unreelPanel !== open[open.length - 1].id) return closeDownTo(keep);
  // The panel closes on popstate; the timer is only for a browser that never sends it.
  leaving = setTimeout(() => closeDownTo(keep), 500);
  window.history.go(keep - open.length);
}
