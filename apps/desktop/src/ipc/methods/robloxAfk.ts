// @effect-diagnostics nodeBuiltinImport:off -- The native helper releases its key when the desktop process closes the input pipe.
import * as NodeChildProcess from "node:child_process";
import * as NodePath from "node:path";
import * as NodeReadline from "node:readline";
import { RobloxSequence, type RobloxAfkStatus } from "@t3tools/contracts";
import * as Electron from "electron";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import * as DesktopEnvironment from "../../app/DesktopEnvironment.ts";
import * as DesktopIpc from "../DesktopIpc.ts";
import { ROBLOX_START_CHANNEL, ROBLOX_STOP_CHANNEL, ROBLOX_STATUS_CHANNEL } from "../channels.ts";

const encodeSequence = Schema.encodeEffect(Schema.fromJsonString(RobloxSequence));

let active: { owner: number; stop: () => void } | undefined;

export const startRoblox = DesktopIpc.makeIpcMethod({
  channel: ROBLOX_START_CHANNEL,
  payload: RobloxSequence,
  result: Schema.Void,
  handler: Effect.fn("desktop.ipc.roblox.start")(function* (steps, event) {
    const environment = yield* DesktopEnvironment.DesktopEnvironment;
    const encoded = yield* encodeSequence(steps);
    const sender = event && Electron.webContents.fromId(event.sender.id);
    if (!sender || sender.isDestroyed()) return;
    const send = (status: RobloxAfkStatus) => {
      if (!sender.isDestroyed()) sender.send(ROBLOX_STATUS_CHANNEL, status);
    };
    if (active) return send("busy");
    if (environment.platform !== "darwin") return send("failed");
    if (!Electron.systemPreferences.isTrustedAccessibilityClient(true)) return send("permission");
    const helper = NodePath.join(environment.resourcesPath, "roblox-afk", "t3-roblox-afk");
    const child = NodeChildProcess.spawn(helper, [encoded], {
      stdio: ["pipe", "pipe", "ignore"],
    });
    const stop = () => child.stdin.end();
    active = { owner: sender.id, stop };
    sender.once("destroyed", stop);
    sender.once("render-process-gone", stop);
    const navigation = (details: { isMainFrame: boolean; isSameDocument: boolean }) => {
      if (details.isMainFrame && !details.isSameDocument) stop();
    };
    sender.on("did-start-navigation", navigation);
    let finalStatus: RobloxAfkStatus = "stopped";
    NodeReadline.createInterface({ input: child.stdout }).on("line", (line) => {
      if (line === "permission" || line === "missing") finalStatus = line;
      if (line === "running" || line === "paused") send(line);
    });
    child.on("error", () => {
      finalStatus = "failed";
    });
    child.once("close", (code) => {
      sender.off("destroyed", stop);
      sender.off("render-process-gone", stop);
      sender.off("did-start-navigation", navigation);
      active = undefined;
      send(code === 0 ? finalStatus : "failed");
    });
  }),
});

export const stopRoblox = DesktopIpc.makeIpcMethod({
  channel: ROBLOX_STOP_CHANNEL,
  payload: Schema.Void,
  result: Schema.Void,
  handler: (_, event) =>
    Effect.sync(() => {
      if (active && active.owner === event?.sender.id) active.stop();
    }),
});
