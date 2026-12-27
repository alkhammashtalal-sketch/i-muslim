import Foundation

// The suhoor's alarms the iPhone holds with the app closed (worker/test/eid-doubt-1224.test.ts), by the app's own SuhoorPlanCore: the
// page's slots, number and Eids kept as SuhoorAlarm.swift `configure` keeps them, then the server's answer the phone read since by
// itself as SuhoorGlobalOffset.refresh keeps it (or «-», none), then the days to set. The same standard input and output as
// java/EidDoubtMain.java, so a day is asked of both phones at once. The person's zones are the arguments.

let zones = Array(CommandLine.arguments.dropFirst())
let lines = String(decoding: FileHandle.standardInput.readDataToEndOfFile(), as: UTF8.self).components(separatedBy: "\n")
let now = Double(lines[0])!
let page = lines[3].components(separatedBy: " ").map { $0 == "-" ? nil : $0 }
let slots = lines.dropFirst(4).map { line -> SuhoorPlanCore.Slot in
    let f = line.components(separatedBy: "\t")
    return SuhoorPlanCore.Slot(day: f[0], at: Double(f[1])!, fajr: Double(f[2])!, sub: f[5], globals: f[3].components(separatedBy: ";").compactMap { Int($0) }, ramadan: f[4] == "r" ? true : nil)
}
let saved = SuhoorPlanCore.Saved(on: true, sound: "default", title: "", stop: "", snooze: "", channel: "", slots: Array(slots), global: Int(lines[2]), zone: zones.first)

let suite = "eid-doubt-\(getpid())"
let d = UserDefaults(suiteName: suite)!
d.removePersistentDomain(forName: suite)
SuhoorPlanCore.keepGlobal(saved.global, at: now - 1, d, now: now)
SuhoorPlanCore.keepEids(SuhoorPlanCore.Eids(fitr: page[0], adha: page[1]), at: now - 1, d, now: now)
if lines[1] != "-" {
    let answer = Data(lines[1].utf8)
    SuhoorPlanCore.keepGlobal(SuhoorPlanCore.parseGlobal(answer), at: now, d, now: now)
    SuhoorPlanCore.keepEids(SuhoorPlanCore.parseEids(answer, zones: zones), at: now, d, now: now)
    SuhoorPlanCore.keepRamadanOn(SuhoorPlanCore.parseRamadanOn(answer), at: now, d, now: now)
}
for s in SuhoorPlanCore.wanted(saved, now: now, defaults: d) { print("\(s.day)\t\(s.sub)") }
d.removePersistentDomain(forName: suite)
