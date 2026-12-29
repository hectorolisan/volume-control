import { beforeEach, expect, it, vi } from "vitest";
import type { TabVolume } from "./volume";

const track = Object.assign(new EventTarget(), { stop: vi.fn() });
const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
const getUserMedia = vi.fn();
const setTargetAtTime = vi.fn();
const limiter = { ratio: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() };
const gain = { gain: { setTargetAtTime }, connect: () => limiter };
let listener: (message: object, sender: object, respond: (value: unknown) => void) => unknown;

const ask = (message: object) =>
  new Promise<unknown>((respond) => listener({ target: "offscreen", tabId: 1, ...message }, {}, respond));
const set = (state: TabVolume, streamId?: string) => ask({ type: "set", state, streamId });

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  getUserMedia.mockResolvedValue(stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal("AudioContext", function () {
    return { currentTime: 0, createMediaStreamSource: () => ({ connect: () => gain }) };
  });
  vi.stubGlobal("GainNode", function () {
    return gain;
  });
  vi.stubGlobal("DynamicsCompressorNode", function () {
    return limiter;
  });
  vi.stubGlobal("chrome", {
    runtime: { onMessage: { addListener: (added: typeof listener) => (listener = added) } },
  });
  await import("./offscreen");
});

it("needs a stream the first time only", async () => {
  expect(await set({ volume: 200, muted: false })).toBe(false);
  expect(await set({ volume: 200, muted: false }, "id")).toBe(true);
  expect(await set({ volume: 300, muted: false })).toBe(true);
  expect(getUserMedia).toHaveBeenCalledOnce();
  expect(await ask({ type: "get" })).toEqual({ volume: 300, muted: false });
});

it("limits the sound only above 100 %", async () => {
  await set({ volume: 600, muted: false }, "id");
  // 6 without the makeup gain of the limiter
  expect(setTargetAtTime.mock.lastCall![0]).toBeCloseTo(4.928, 3);
  expect(limiter.ratio.value).toBe(20);
  await set({ volume: 50, muted: false });
  expect(setTargetAtTime.mock.lastCall![0]).toBe(0.5);
  expect(limiter.ratio.value).toBe(1);
});

it("mutes without forgetting the volume", async () => {
  await set({ volume: 300, muted: true }, "id");
  expect(setTargetAtTime.mock.lastCall![0]).toBe(0);
  expect(await ask({ type: "get" })).toEqual({ volume: 300, muted: true });
});

it("gives the sound back to Chrome when released", async () => {
  await set({ volume: 200, muted: false }, "id");
  expect(await ask({ type: "release" })).toBe(0);
  expect(track.stop).toHaveBeenCalled();
  expect(await ask({ type: "get" })).toBeUndefined();
});

it("forgets the tab when Chrome ends the capture", async () => {
  await set({ volume: 200, muted: false }, "id");
  track.dispatchEvent(new Event("ended"));
  expect(await ask({ type: "get" })).toBeUndefined();
});

it("answers false when the capture fails", async () => {
  getUserMedia.mockRejectedValue(new Error("no"));
  expect(await set({ volume: 200, muted: false }, "id")).toBe(false);
});
