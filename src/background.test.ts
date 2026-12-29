import { beforeEach, expect, it, vi } from "vitest";
import type { Message, TabVolume } from "./volume";

const loud: TabVolume = { volume: 300, muted: false };
const volumes = new Map<number, TabVolume>();
const getMediaStreamId = vi.fn();
const setBadgeText = vi.fn();
let open: boolean;
let listeners: Record<"message" | "removed" | "updated", (...args: any[]) => unknown>;

const ask = (message: object) =>
  new Promise<unknown>((respond) => listeners.message({ target: "background", tabId: 1, ...message }, {}, respond));

/** Stands in for offscreen.ts. */
async function offscreen(message: Message): Promise<unknown> {
  if (!open) throw new Error("Receiving end does not exist");
  const { tabId, type } = message;
  if (type === "get") return volumes.get(tabId);
  if (type === "release") {
    volumes.delete(tabId);
    return volumes.size;
  }
  if (!volumes.has(tabId) && !("streamId" in message)) return false;
  volumes.set(tabId, message.state);
  return true;
}

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  volumes.clear();
  open = false;
  getMediaStreamId.mockResolvedValue("id");
  setBadgeText.mockResolvedValue(undefined);
  listeners = {} as typeof listeners;
  const on = (name: keyof typeof listeners) => ({
    addListener: (listener: () => unknown) => (listeners[name] = listener),
  });
  vi.stubGlobal("chrome", {
    action: { setBadgeText, setBadgeBackgroundColor: vi.fn(), setBadgeTextColor: vi.fn() },
    offscreen: {
      Reason: { USER_MEDIA: "USER_MEDIA" },
      createDocument: async () => void (open = true),
      closeDocument: async () => void (open = false),
    },
    runtime: {
      ContextType: { OFFSCREEN_DOCUMENT: "OFFSCREEN_DOCUMENT" },
      getContexts: async () => (open ? [{}] : []),
      onMessage: on("message"),
      sendMessage: offscreen,
    },
    tabCapture: { getMediaStreamId },
    tabs: { onRemoved: on("removed"), onUpdated: on("updated") },
  });
  await import("./background");
});

it("captures the tab once, even with many changes at the same time", async () => {
  const changes = [150, 200, 250].map((volume) => ask({ type: "set", state: { volume, muted: false } }));
  expect(await Promise.all(changes)).toEqual([true, true, true]);
  expect(getMediaStreamId).toHaveBeenCalledOnce();
  expect(volumes.get(1)!.volume).toBe(250);
  expect(setBadgeText).toHaveBeenLastCalledWith({ tabId: 1, text: "250" });
});

it("closes the offscreen document with the last tab", async () => {
  await ask({ type: "set", state: loud });
  await ask({ type: "set", tabId: 2, state: loud });
  await ask({ type: "release" });
  expect(open).toBe(true);
  expect(setBadgeText).toHaveBeenLastCalledWith({ tabId: 1, text: "" });
  listeners.removed(2);
  await vi.waitFor(() => expect(open).toBe(false));
});

it("leaves nothing behind when Chrome refuses the capture", async () => {
  getMediaStreamId.mockRejectedValue(new Error("Chrome pages cannot be captured."));
  expect(await ask({ type: "set", state: loud })).toBe(false);
  expect(open).toBe(false);
});

it("shows the badge again after a navigation", async () => {
  await ask({ type: "set", state: { volume: 300, muted: true } });
  setBadgeText.mockClear();
  listeners.updated(1, { status: "loading" });
  await vi.waitFor(() => expect(setBadgeText).toHaveBeenCalledWith({ tabId: 1, text: "0" }));
});
