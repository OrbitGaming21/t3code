import AppKit
import ApplicationServices

struct Step: Decodable {
    let key: CGKeyCode
    let hold: Double
    let wait: Double
}

func report(_ message: String) {
    FileHandle.standardOutput.write(Data((message + "\n").utf8))
}

// The desktop process closes stdin on Stop, window close, or shutdown.
func stopped() -> Bool {
    var input = pollfd(fd: STDIN_FILENO, events: Int16(POLLIN), revents: 0)
    return poll(&input, 1, 0) != 0
}

func run(_ steps: [Step]) {
    let preview = CommandLine.arguments.contains("--preview")
    let game = preview ? nil : NSRunningApplication.runningApplications(withBundleIdentifier: "com.roblox.RobloxPlayer").first
    guard preview || game != nil else { report("missing"); return }
    guard preview || AXIsProcessTrusted() else { report("permission"); return }
    if stopped() { return }
    game?.activate(options: [.activateIgnoringOtherApps])
    let activity = ProcessInfo.processInfo.beginActivity(options: [.idleSystemSleepDisabled, .idleDisplaySleepDisabled], reason: "Roblox AFK script")
    defer { ProcessInfo.processInfo.endActivity(activity) }

    func inFront() -> Bool {
        guard let game else { return preview }
        return game.isActive && NSWorkspace.shared.frontmostApplication?.processIdentifier == game.processIdentifier
    }

    // Always balance a posted key-down, including after a focus change or Player exit.
    func press(_ key: CGKeyCode, _ down: Bool) -> Bool {
        if preview { return down }
        guard let event = CGEvent(keyboardEventSource: nil, virtualKey: key, keyDown: down) else { return false }
        if down && (!inFront() || stopped()) { return false }
        event.flags = []
        event.post(tap: .cghidEventTap)
        return down
    }

    var paused = !inFront()
    func play(_ seconds: Double, key: CGKeyCode? = nil) -> Bool {
        var remaining = seconds
        var held = false
        defer { if held, let key { _ = press(key, false) } }
        while remaining > 0 {
            if stopped() || game?.isTerminated == true { return false }
            var active = inFront()
            if active != held, let key {
                held = press(key, active)
                active = held
            }
            if active == paused {
                paused = !active
                report(paused ? "paused" : "running")
            }
            let before = ProcessInfo.processInfo.systemUptime
            let interval = active ? min(0.025, remaining) : 0.1
            autoreleasepool { RunLoop.current.run(until: Date(timeIntervalSinceNow: interval)) }
            if active { remaining -= ProcessInfo.processInfo.systemUptime - before }
        }
        return true
    }

    report(paused ? "paused" : "running")
    if !preview && !play(1) { return }
    repeat {
        for step in steps {
            if preview { report("key \(step.key)") }
            if !play(step.hold, key: step.key) || !play(step.wait) { return }
        }
    } while !preview
}

if let input = CommandLine.arguments.dropFirst().first,
   let steps = try? JSONDecoder().decode([Step].self, from: Data(input.utf8)),
   !steps.isEmpty, steps.allSatisfy({ $0.hold >= 0.05 && $0.hold <= 600 && $0.wait >= 0 && $0.wait <= 600 }) {
    run(steps)
} else {
    exit(1)
}
