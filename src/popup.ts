import { getState, level, NORMAL, send, type TabVolume } from "./volume";

const percent = (value: number) => `${value} %`;

async function showOtherTabs(currentId: number): Promise<void> {
  const tabs = (await chrome.tabs.query({ audible: true })).filter(({ id }) => id !== undefined && id !== currentId);
  const items = tabs.map(async (tab) => {
    const item = document.querySelector<HTMLTemplateElement>("#tab")!.content.cloneNode(true) as DocumentFragment;
    item.querySelector("[data-title]")!.textContent = tab.title ?? "";
    item.querySelector("[data-volume]")!.textContent = percent(level(await getState(tab.id!)));
    item.querySelector("button")!.addEventListener("click", async () => {
      await chrome.tabs.update(tab.id!, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      window.close();
    });
    return item;
  });
  document.querySelector("#tabs")!.replaceChildren(...(await Promise.all(items)));
  document.querySelector<HTMLElement>("#others")!.hidden = tabs.length === 0;
}

export async function initPopup(): Promise<void> {
  const slider = document.querySelector<HTMLInputElement>("#volume")!;
  const mute = document.querySelector<HTMLButtonElement>("#mute")!;
  const reset = document.querySelector<HTMLButtonElement>("#reset")!;
  const status = document.querySelector("#status")!;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const tabId = tab.id!;
  let state = await getState(tabId);

  const show = () => {
    slider.value = String(level(state));
    slider.setAttribute("aria-valuetext", percent(level(state)));
    document.querySelector("#value")!.textContent = percent(level(state));
    mute.setAttribute("aria-pressed", String(state.muted));
    reset.disabled = level(state) === 100;
  };

  const apply = async (next: TabVolume, release = false) => {
    state = next;
    status.textContent = "";
    show();
    const type = release && level(next) === 100 ? "release" : "set";
    if (await send<boolean>({ target: "background", type, tabId, state })) return;
    state = NORMAL;
    show();
    status.textContent = "Chrome no permite cambiar el volumen de esta página.";
  };

  document.querySelector("#title")!.textContent = tab.title ?? "";
  show();
  await showOtherTabs(tabId);

  slider.addEventListener("input", () => apply({ volume: slider.valueAsNumber, muted: false }));
  // only when the slider is dropped: releasing while it goes past 100 would cut the sound
  slider.addEventListener("change", () => slider.valueAsNumber === 100 && apply(NORMAL, true));
  mute.addEventListener("click", () => apply({ ...state, muted: !state.muted }, true));
  reset.addEventListener("click", () => apply(NORMAL, true));
}
