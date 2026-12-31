import { createFileRoute } from "@tanstack/react-router";
import { ROBLOX_KEYS } from "@t3tools/contracts";

import {
  ArrowDownIcon,
  ArrowUpIcon,
  FootprintsIcon,
  PlayIcon,
  PlusIcon,
  SquareIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AppRouteModal, AppRouteModalClose } from "../components/AppRouteModal";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { randomUUID } from "../lib/utils";
import {
  defaults,
  isSequence,
  sequenceSteps,
  runRoblox,
  stopRoblox,
  useRobloxDraft,
  useRobloxStatus,
  runningSequence,
} from "../components/games/robloxSequence";

export const Route = createFileRoute("/_chat/roblox-afk")({ component: RobloxAfkPage });

const keys = Object.entries(ROBLOX_KEYS).toSorted(
  ([a], [b]) => Number(/^\d$/.test(a)) - Number(/^\d$/.test(b)),
);
const messages = {
  invalid: "Check step timing before running.",
  stopped: "Ready",
  starting: "Opening Roblox Player…",
  running: "Running · Stop before typing or opening chat",
  paused: "Paused · Return to Roblox Player to resume",
  missing: "Join a game in Roblox Player on this Mac, then press Run again.",
  permission:
    "Allow T3 Code in System Settings → Privacy & Security → Accessibility, then press Run again.",
  failed: "Could not run the script. Check that you have the latest Mac desktop build.",
  busy: "A sequence is already running in another window.",
};

function RobloxAfkPage() {
  const bridge = window.desktopBridge?.robloxAfk;
  const [draft, setDraft] = useRobloxDraft();
  const status = useRobloxStatus();
  const [preview, setPreview] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const steps = sequenceSteps(draft);
  const valid = isSequence(steps);
  const running = runningSequence(status);
  const locked = running || preview !== null;
  const duration = steps.reduce((total, step) => total + step.hold + step.wait, 0);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- The preview timer belongs to the editor, the native run belongs to the app.
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function update(index: number, patch: Partial<(typeof draft)[number]>) {
    setDraft(draft.map((step, i) => (i === index ? { ...step, ...patch } : step)));
  }
  function move(index: number, delta: number) {
    const next = [...draft];
    const [step] = next.splice(index, 1);
    if (!step) return;
    next.splice(index + delta, 0, step);
    setDraft(next);
  }
  function previewStep(index: number) {
    const step = steps[index];
    if (!step) {
      setPreview(null);
      return;
    }
    setPreview(index);
    timer.current = window.setTimeout(() => previewStep(index + 1), (step.hold + step.wait) * 1000);
  }
  function stop() {
    window.clearTimeout(timer.current);
    setPreview(null);
    if (running) stopRoblox();
  }
  return (
    <AppRouteModal label="Roblox AFK script">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b ps-5 pe-2">
        <FootprintsIcon className="size-4 text-primary" />
        <h1 className="flex-1 text-sm font-medium">Roblox AFK script</h1>
        <AppRouteModalClose />
      </header>
      <div className="scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-5 px-5 py-7 text-sm">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">Movement sequence</h2>
              <Button
                size="sm"
                variant="ghost"
                disabled={locked}
                onClick={() => setDraft(defaults)}
              >
                Reset to defaults
              </Button>
            </div>
            <p className="text-muted-foreground">
              Choose a key, how long to hold it, and how long to wait after releasing it. The
              sequence repeats until you stop it.
            </p>
          </div>
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_5rem_5rem_6rem] items-center gap-2 border-b bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground max-sm:hidden">
              <span>#</span>
              <span>Key or direction</span>
              <span>Hold (s)</span>
              <span>Wait (s)</span>
            </div>
            {draft.map((step, index) => (
              <div
                key={step.id}
                className={`grid grid-cols-[1.5rem_minmax(0,1fr)_6rem] items-center gap-2 border-b px-3 py-3 sm:grid-cols-[1.5rem_minmax(0,1fr)_5rem_5rem_6rem] ${preview === index ? "bg-primary/10" : ""}`}
              >
                <span className="text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                <select
                  aria-label={`Key ${index + 1}`}
                  className="h-8 min-w-0 rounded-md border bg-background px-2"
                  value={step.key}
                  disabled={locked}
                  onChange={(event) => {
                    const key = keys.find(([, code]) => String(code) === event.target.value)?.[1];
                    if (key !== undefined) update(index, { key });
                  }}
                >
                  {keys.map(([name, code]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
                {(["hold", "wait"] as const).map((field) => (
                  <label
                    key={field}
                    className={`min-w-0 max-sm:row-start-2 ${field === "hold" ? "max-sm:col-start-2" : ""}`}
                  >
                    <span className="text-xs text-muted-foreground sm:hidden">
                      {field === "hold" ? "Hold" : "Wait"} (s)
                    </span>
                    <Input
                      nativeInput
                      type="number"
                      font="mono"
                      aria-label={`${field === "hold" ? "Hold" : "Wait"} seconds ${index + 1}`}
                      min={field === "hold" ? 0.05 : 0}
                      max={600}
                      step="any"
                      disabled={locked}
                      value={step[field]}
                      onChange={(event) => update(index, { [field]: event.target.value })}
                    />
                  </label>
                ))}
                <div className="flex justify-end gap-1 max-sm:col-start-3 max-sm:row-start-1">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Move step ${index + 1} up`}
                    disabled={locked || index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUpIcon />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Move step ${index + 1} down`}
                    disabled={locked || index === draft.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDownIcon />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Remove step ${index + 1}`}
                    disabled={locked || draft.length === 1}
                    onClick={() => setDraft(draft.filter((_, i) => index !== i))}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2 p-3">
              <Button
                variant="outline"
                size="sm"
                disabled={locked || draft.length >= 64}
                onClick={() =>
                  setDraft([...draft, { id: randomUUID(), key: 13, hold: "5", wait: "0" }])
                }
              >
                <PlusIcon />
                Add direction
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={locked || draft.length >= 64}
                onClick={() =>
                  setDraft([...draft, { id: randomUUID(), key: 49, hold: "0.2", wait: "0" }])
                }
              >
                <PlusIcon />
                Add key
              </Button>
              {valid && (
                <span className="ms-auto text-xs tabular-nums text-muted-foreground">
                  {Number(duration.toFixed(2))} s per loop
                </span>
              )}
            </div>
          </section>
          {!valid && (
            <p role="alert" className="text-destructive">
              Hold for 0.05 to 600 seconds and wait for 0 to 600 seconds.
            </p>
          )}
          <div className="space-y-2 text-muted-foreground">
            <p>
              Join a game with chat closed. Run sends Mac keyboard events while Roblox Player is in
              front and keeps your Mac awake. Switching apps pauses movement. Closing this page
              keeps the loop active. Stop it here or from T3 Code in the Mac menu bar.
            </p>
            <p>
              Roblox may still disconnect idle players. Use only where macros are allowed. Your
              sequence is saved on this device.
            </p>
          </div>
        </div>
      </div>
      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-5 py-4 text-sm">
          <p role="status" className="min-w-40 flex-1">
            {preview !== null
              ? `Preview · Step ${preview + 1} of ${steps.length} · No keys sent`
              : !bridge
                ? "Run is available in the Mac desktop app."
                : messages[valid && status === "invalid" ? "stopped" : status]}
          </p>
          {locked ? (
            <Button variant="destructive" onClick={stop}>
              <SquareIcon />
              Stop
            </Button>
          ) : (
            <>
              <Button variant="outline" disabled={!valid} onClick={() => previewStep(0)}>
                Preview
              </Button>
              <Button disabled={!bridge || !valid} onClick={runRoblox}>
                <PlayIcon />
                Run
              </Button>
            </>
          )}
        </div>
      </footer>
    </AppRouteModal>
  );
}
