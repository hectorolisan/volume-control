import { level, type Message, type TabVolume } from "./volume";

interface Capture {
  state: TabVolume;
  stream: MediaStream;
  gain: GainNode;
  limiter: DynamicsCompressorNode;
}

const THRESHOLD = -3;
const RATIO = 20;
// the Web Audio spec makes a compressor louder by this factor, so the gain takes it away
const MAKEUP = 10 ** ((-THRESHOLD * (1 - 1 / RATIO) * 0.6) / 20);

const context = new AudioContext();
const captures = new Map<number, Capture>();

const limits = (state: TabVolume) => level(state) > 100;
const gainOf = (state: TabVolume) => level(state) / 100 / (limits(state) ? MAKEUP : 1);

async function capture(tabId: number, streamId: string, state: TabVolume): Promise<Capture> {
  const stream = await navigator.mediaDevices.getUserMedia({
    // Chrome only: these constraints are not in the standard types
    audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } } as MediaTrackConstraints,
  });
  const gain = new GainNode(context, { gain: gainOf(state) });
  const limiter = new DynamicsCompressorNode(context, { threshold: THRESHOLD, knee: 0, ratio: 1 });
  context.createMediaStreamSource(stream).connect(gain).connect(limiter).connect(context.destination);
  const entry = { state, stream, gain, limiter };
  captures.set(tabId, entry);
  stream.getAudioTracks()[0].addEventListener("ended", () => release(tabId));
  return entry;
}

function release(tabId: number): void {
  const entry = captures.get(tabId);
  entry?.stream.getTracks().forEach((track) => track.stop());
  entry?.limiter.disconnect();
  captures.delete(tabId);
}

/** False when the tab is not captured yet and there is no stream to do it. */
async function set(tabId: number, state: TabVolume, streamId?: string): Promise<boolean> {
  const entry = captures.get(tabId) ?? (streamId ? await capture(tabId, streamId, state) : undefined);
  if (!entry) return false;
  entry.state = state;
  // a ramp, because sudden jumps click
  entry.gain.gain.setTargetAtTime(gainOf(state), context.currentTime, 0.015);
  // ratio 1 leaves the sound as it is
  entry.limiter.ratio.value = limits(state) ? RATIO : 1;
  return true;
}

chrome.runtime.onMessage.addListener((message: Message, _sender, respond) => {
  if (message.target !== "offscreen") return;
  if (message.type === "get") respond(captures.get(message.tabId)?.state);
  if (message.type === "release") {
    release(message.tabId);
    respond(captures.size);
  }
  if (message.type === "set") {
    set(message.tabId, message.state, message.streamId).then(respond, () => respond(false));
    return true;
  }
});
