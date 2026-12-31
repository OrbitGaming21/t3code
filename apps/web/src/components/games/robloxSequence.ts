import { RobloxSequence, RobloxStep, type RobloxAfkStatus } from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import { create } from "zustand";
import { readLocalStorageValue, useLocalStorage } from "../../hooks/useLocalStorage";

const Draft = Schema.Array(
  Schema.Struct({
    id: Schema.String,
    key: RobloxStep.fields.key,
    hold: Schema.String,
    wait: Schema.String,
  }),
).check(Schema.isMinLength(1), Schema.isMaxLength(64));
export const defaults: typeof Draft.Type = ([13, 2, 0, 1] as const).map((key) => ({
  id: String(key),
  key,
  hold: "5",
  wait: "0",
}));
export const isSequence = Schema.is(RobloxSequence);

const storageKey = "t3.roblox.sequence";
export const useRobloxDraft = () => useLocalStorage(storageKey, defaults, Draft);
export const useRobloxStatus = create<RobloxAfkStatus>(() => "stopped");
export function runningSequence(status: RobloxAfkStatus) {
  return status === "running" || status === "paused" || status === "starting";
}

export function sequenceSteps(draft: typeof Draft.Type) {
  return draft.map(({ key, hold, wait }) => ({
    key,
    hold: Number(hold),
    wait: wait === "" ? NaN : Number(wait),
  }));
}

export function runRoblox() {
  const bridge = window.desktopBridge?.robloxAfk;
  if (!bridge || runningSequence(useRobloxStatus.getState())) return;
  const steps = sequenceSteps(readLocalStorageValue(storageKey, defaults, Draft));
  if (!isSequence(steps)) return useRobloxStatus.setState("invalid");
  useRobloxStatus.setState("starting");
  void bridge.start(steps).catch(() => useRobloxStatus.setState("failed"));
}

export function stopRoblox() {
  void window.desktopBridge?.robloxAfk?.stop().catch(() => useRobloxStatus.setState("failed"));
}
