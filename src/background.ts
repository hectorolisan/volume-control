import { getState, level, type Message, NORMAL, send, type TabVolume } from "./volume";

const hasOffscreen = async () =>
  (await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT] })).length > 0;

async function showBadge(tabId: number, state: TabVolume): Promise<void> {
  const text = level(state) === 100 ? "" : String(level(state));
  // the tab may be closed by now
  await chrome.action.setBadgeText({ tabId, text }).catch(() => {});
}

async function release(tabId: number): Promise<void> {
  if (!(await hasOffscreen())) return;
  const left = await send<number>({ target: "offscreen", type: "release", tabId });
  if (left === 0) await chrome.offscreen.closeDocument();
  await showBadge(tabId, NORMAL);
}

/** False when Chrome does not let us capture the tab. */
async function set(tabId: number, state: TabVolume): Promise<boolean> {
  const message = { target: "offscreen", type: "set", tabId, state } as const;
  try {
    if (!(await hasOffscreen())) {
      await chrome.offscreen.createDocument({
        url: "offscreen.html",
        reasons: [chrome.offscreen.Reason.USER_MEDIA],
        justification: "Change the volume of the sound of a tab",
      });
    }
    if (!(await send<boolean>(message))) {
      const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
      if (!(await send<boolean>({ ...message, streamId }))) throw new Error("tab not captured");
    }
    await showBadge(tabId, state);
    return true;
  } catch {
    await release(tabId);
    return false;
  }
}

// one at a time: the slider sends many changes before the first capture is ready
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const result = queue.then(job);
  queue = result.catch(() => {});
  return result;
}

chrome.runtime.onMessage.addListener((message: Message, _sender, respond) => {
  if (message.target !== "background") return;
  const { tabId } = message;
  const job = message.type === "set" ? () => set(tabId, message.state) : () => release(tabId).then(() => true);
  enqueue(job).then(respond, () => respond(false));
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => void enqueue(() => release(tabId)));

// Chrome clears the badge of a tab on every navigation, but the capture goes on
chrome.tabs.onUpdated.addListener((tabId, { status }) => {
  if (status) void enqueue(async () => showBadge(tabId, await getState(tabId)));
});

void chrome.action.setBadgeBackgroundColor({ color: "#333b4b" });
void chrome.action.setBadgeTextColor({ color: "#ffffff" });
