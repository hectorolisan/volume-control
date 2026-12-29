// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { initPopup } from "./popup";
import type { Message, TabVolume } from "./volume";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const text = (selector: string) => $(selector).textContent;

async function open(
  volumes: Record<number, TabVolume> = {},
  { allowed = true, audible = [{ id: 1 }] as object[] } = {},
) {
  const sent = vi.fn();
  const update = vi.fn();
  vi.stubGlobal("chrome", {
    runtime: {
      sendMessage: async (message: Message) => {
        if (message.type === "get") return volumes[message.tabId];
        sent(message);
        return allowed;
      },
    },
    tabs: {
      query: async (query: object) => ("audible" in query ? audible : [{ id: 1, title: "<b>Song</b>" }]),
      update,
    },
    windows: { update: vi.fn() },
  });
  vi.stubGlobal("close", vi.fn());
  document.body.innerHTML = readFileSync("index.html", "utf8");
  await initPopup();
  return { sent, update };
}

function slide(value: number, drop = false) {
  const slider = $<HTMLInputElement>("#volume");
  slider.value = String(value);
  slider.dispatchEvent(new Event("input"));
  if (drop) slider.dispatchEvent(new Event("change"));
}

it("changes the volume with the slider", async () => {
  const { sent } = await open();
  expect([text("#title"), text("#value")]).toEqual(["<b>Song</b>", "100 %"]);
  slide(350, true);
  expect(text("#value")).toBe("350 %");
  expect(sent.mock.calls).toEqual([
    [{ target: "background", type: "set", tabId: 1, state: { volume: 350, muted: false } }],
  ]);
});

it("releases the tab at 100 % only when the slider is dropped", async () => {
  const { sent } = await open({ 1: { volume: 200, muted: false } });
  slide(100);
  expect(sent.mock.lastCall![0].type).toBe("set");
  slide(100, true);
  expect(sent.mock.lastCall![0].type).toBe("release");
});

it("mutes and goes back to the same volume", async () => {
  const { sent } = await open({ 1: { volume: 200, muted: false } });
  $("#mute").click();
  expect([text("#value"), $("#mute").getAttribute("aria-pressed")]).toEqual(["0 %", "true"]);
  $("#mute").click();
  expect(text("#value")).toBe("200 %");
  expect(sent.mock.lastCall![0]).toMatchObject({ type: "set", state: { volume: 200, muted: false } });
});

it("resets to 100 %", async () => {
  const { sent } = await open({ 1: { volume: 200, muted: true } });
  $("#reset").click();
  expect(text("#value")).toBe("100 %");
  expect(sent.mock.lastCall![0].type).toBe("release");
  expect($<HTMLButtonElement>("#reset").disabled).toBe(true);
});

it("explains the pages it cannot change", async () => {
  await open({}, { allowed: false });
  slide(300);
  await vi.waitFor(() => expect(text("#status")).toContain("no permite"));
  expect(text("#value")).toBe("100 %");
});

it("lists the other tabs with sound and jumps to them", async () => {
  const audible = [{ id: 1 }, { id: 2, title: "<i>Radio</i>", windowId: 9 }];
  const { update } = await open({ 2: { volume: 50, muted: false } }, { audible });
  expect($("#others").hidden).toBe(false);
  expect([text("#tabs [data-title]"), text("#tabs [data-volume]")]).toEqual(["<i>Radio</i>", "50 %"]);
  $("#tabs button").click();
  await vi.waitFor(() => expect(close).toHaveBeenCalled());
  expect(update).toHaveBeenCalledWith(2, { active: true });
  expect(chrome.windows.update).toHaveBeenCalledWith(9, { focused: true });
});

it("hides the list when nothing else sounds", async () => {
  await open();
  expect($("#others").hidden).toBe(true);
});
