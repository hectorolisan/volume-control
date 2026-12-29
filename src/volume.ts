export interface TabVolume {
  volume: number;
  muted: boolean;
}

/** `set` changes the volume, `release` gives the sound back to Chrome, `get` reads the state. */
export type Message =
  | { target: "background"; type: "set"; tabId: number; state: TabVolume }
  | { target: "background"; type: "release"; tabId: number }
  | { target: "offscreen"; type: "set"; tabId: number; state: TabVolume; streamId?: string }
  | { target: "offscreen"; type: "release"; tabId: number }
  | { target: "offscreen"; type: "get"; tabId: number };

export const NORMAL: TabVolume = { volume: 100, muted: false };

export const level = ({ volume, muted }: TabVolume) => (muted ? 0 : volume);

export const send = <T>(message: Message): Promise<T> => chrome.runtime.sendMessage(message);

/** Nobody answers while the offscreen document is closed: no tab has been changed. */
export const getState = async (tabId: number): Promise<TabVolume> =>
  (await send<TabVolume | undefined>({ target: "offscreen", type: "get", tabId }).catch(() => undefined)) ?? NORMAL;
