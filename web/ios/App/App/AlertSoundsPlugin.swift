import AVFoundation
import AudioToolbox
import Capacitor
import CryptoKit
import Foundation
import UIKit
import UserNotifications

// The alerts' recorded sounds (add-ons 0072-add18 §1, 0072-add20 §1): downloaded from our own server (the Worker's
// static /sounds/…, listed in /sounds/manifest.json) into the app container's Library/Sounds, where
// UNNotificationSound(named:) looks first (then the App Group container's Library/Sounds, then the bundle:
// developer.apple.com/documentation/usernotifications/unnotificationsound). A file is kept only when its SHA-256 is the
// manifest's, it is one of the formats the system plays for an alert (Linear PCM, IMA4, µLaw, aLaw in CAF/WAV/AIFF) and
// it lasts less than 30 seconds (Apple: «If the sound file is longer than 30 seconds, the system plays the default
// sound instead»). On any failure nothing is kept and the app rings the phone's own sound (alert-sounds.ts soundFor).
// The Doha adhan's opening (the regular and the Fajr clip) is also carried in the bundle (bundled(), add-on
// 0072-add245 §1.3), so the default adhan rings offline on a fresh install; the download stays for the other recordings.
// The folder is left out of the backup: everything in it can be downloaded again. Used by
// web/src/native/alert-sounds-device.ts; registered in AppViewController.
@objc(AlertSoundsPlugin)
public class AlertSoundsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AlertSoundsPlugin"
    public let jsName = "AlertSounds"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "prepare", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "channels", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "timeSensitive", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "voices", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "synthesize", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "preview", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopPreview", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "testAlert", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "diagnose", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
    ]

    static let maxBytes = 5_000_000
    static let pattern = try! NSRegularExpression(pattern: "^muslim-([a-z0-9-]+)-([0-9a-f]{12})\\.(caf|wav|aiff?)$")
    static let formats: Set<AudioFormatID> = [kAudioFormatLinearPCM, kAudioFormatAppleIMA4, kAudioFormatULaw, kAudioFormatALaw]

    static var dir: URL? {
        guard let lib = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first else { return nil }
        var d = lib.appendingPathComponent("Sounds", isDirectory: true)
        try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        var v = URLResourceValues()
        v.isExcludedFromBackup = true
        try? d.setResourceValues(v)
        return d
    }

    /// slot id → file name, for the files already checked and kept.
    static func ready() -> [String: String] {
        guard let d = dir, let names = try? FileManager.default.contentsOfDirectory(atPath: d.path) else { return [:] }
        var out: [String: String] = [:]
        for n in names.sorted() {
            let r = NSRange(n.startIndex..., in: n)
            guard let m = pattern.firstMatch(in: n, range: r), let id = Range(m.range(at: 1), in: n) else { continue }
            out[String(n[id])] = n
        }
        return out
    }

    /// slot id → file name, for the recordings carried inside the app (add-on 0072-add245 §1.3: the Doha adhan's
    /// opening, the regular clip and the Fajr clip, muslim-<id>-<sha12>.caf at the bundle's root, the same bytes as the
    /// server's /sounds files). UNNotificationSound(named:) finds them in the main bundle when Library/Sounds has no file
    /// of that name, so they ring on a fresh install with no connection; nothing is downloaded for them.
    static func bundled() -> [String: String] {
        var out: [String: String] = [:]
        for path in Bundle.main.paths(forResourcesOfType: "caf", inDirectory: nil).sorted() {
            let n = (path as NSString).lastPathComponent
            let r = NSRange(n.startIndex..., in: n)
            guard let m = pattern.firstMatch(in: n, range: r), let id = Range(m.range(at: 1), in: n) else { continue }
            out[String(n[id])] = n
        }
        return out
    }

    @objc func status(_ call: CAPPluginCall) {
        // A carried file's old download goes first (AdhanAlarmConfig.dedupe, add-on 0072-add284).
        AdhanAlarmConfig.dedupe()
        call.resolve(["ready": Self.ready(), "bundled": Self.bundled()])
    }

    /// «فحص الأذان» (add-on 0072-add284): the app's own page in the system settings, its notifications when iOS offers
    /// that page (UIApplication.openNotificationSettingsURLString, iOS 16), from the person's tap only.
    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            var text = UIApplication.openSettingsURLString
            if call.getBool("notifications") == true, #available(iOS 16.0, *) { text = UIApplication.openNotificationSettingsURLString }
            guard let url = URL(string: text) else { call.resolve(["ok": false]); return }
            UIApplication.shared.open(url, options: [:]) { ok in call.resolve(["ok": ok]) }
        }
    }

    /// Android only (one notification channel per sound); on iOS the sound is the notification's own.
    @objc func channels(_ call: CAPPluginCall) {
        call.resolve(["ready": [:]])
    }

    /// «حساس للوقت» (add-on 0072-add34 §ب5): the system's Time Sensitive setting for the app (iOS 15+, the deployment
    /// target). `notSupported` while the app does not carry com.apple.developer.usernotifications.time-sensitive, so the
    /// settings hide the switch and the alerts never ask for the level (alert-sounds.ts timeSensitiveFor).
    static func timeSensitiveName(_ s: UNNotificationSetting) -> String {
        switch s {
        case .enabled: return "enabled"
        case .disabled: return "disabled"
        case .notSupported: return "notSupported"
        default: return "notDetermined"
        }
    }

    @objc func timeSensitive(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            call.resolve(["setting": Self.timeSensitiveName(settings.timeSensitiveSetting)])
        }
    }

    /// Why a downloaded file may not ring an alert, or nil.
    static func problem(_ file: URL, sha256: String, maxSeconds: Double) -> String? {
        guard let data = try? Data(contentsOf: file), !data.isEmpty, data.count <= maxBytes else { return "bytes" }
        let hex = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
        guard hex == sha256.lowercased() else { return "sha256" }
        guard let audio = try? AVAudioFile(forReading: file) else { return "format" }
        let id = audio.fileFormat.streamDescription.pointee.mFormatID
        guard formats.contains(id) else { return "format" }
        let seconds = Double(audio.length) / audio.fileFormat.sampleRate
        guard seconds > 0, seconds < maxSeconds else { return "too_long" }
        return nil
    }

    @objc func prepare(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let urlText = call.getString("url"), let url = URL(string: urlText),
              url.scheme == "https", let sha = call.getString("sha256"), let name = call.getString("name"),
              let dir = Self.dir, Self.pattern.firstMatch(in: name, range: NSRange(name.startIndex..., in: name)) != nil,
              name.hasPrefix("muslim-\(id)-")
        else {
            call.resolve(["ok": false, "error": "input"])
            return
        }
        let maxSeconds = call.getDouble("maxSeconds") ?? 30
        let target = dir.appendingPathComponent(name)
        if FileManager.default.fileExists(atPath: target.path), Self.problem(target, sha256: sha, maxSeconds: maxSeconds) == nil {
            call.resolve(["ok": true])
            return
        }
        let task = URLSession.shared.downloadTask(with: url) { tmp, response, error in
            guard error == nil, let tmp = tmp, (response as? HTTPURLResponse)?.statusCode == 200 else {
                call.resolve(["ok": false, "error": "download"])
                return
            }
            // The audio reader wants the file's own extension.
            let checked = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            try? FileManager.default.removeItem(at: checked)
            do { try FileManager.default.moveItem(at: tmp, to: checked) } catch {
                call.resolve(["ok": false, "error": "move"])
                return
            }
            if let p = Self.problem(checked, sha256: sha, maxSeconds: maxSeconds) {
                try? FileManager.default.removeItem(at: checked)
                call.resolve(["ok": false, "error": p])
                return
            }
            // The older editions of this sound go; then the new one takes its place.
            for (k, old) in Self.ready() where k == id { try? FileManager.default.removeItem(at: dir.appendingPathComponent(old)) }
            do { try FileManager.default.moveItem(at: checked, to: target) } catch {
                call.resolve(["ok": false, "error": "move"])
                return
            }
            call.resolve(["ok": true])
        }
        task.resume()
    }

    // MARK: - «لكل صلاة صوتها» (add-on 0072-add163 §٣.6; web/src/native/adhan-device.ts)

    /// The phone's voices for a language: id, name (never shown: the settings call a voice by its kind, CLAUDE.md §14),
    /// gender and quality (AVSpeechSynthesisVoice: developer.apple.com/documentation/avfaudio/avspeechsynthesisvoice).
    @objc func voices(_ call: CAPPluginCall) {
        let lang = (call.getString("lang") ?? "ar").lowercased()
        let list = AVSpeechSynthesisVoice.speechVoices().filter { v in
            let l = v.language.lowercased()
            return l == lang || l.hasPrefix(lang + "-")
        }
        call.resolve(["voices": list.map { v -> [String: Any] in
            let g: String
            switch v.gender {
            case .male: g = "male"
            case .female: g = "female"
            default: g = "unspecified"
            }
            let q: String
            switch v.quality {
            case .enhanced: q = "enhanced"
            case .premium: q = "premium"
            default: q = "default"
            }
            return ["id": v.identifier, "name": v.name, "lang": v.language, "gender": g, "quality": q]
        }])
    }

    static let spokenID = try! NSRegularExpression(pattern: "^spoken-(fajr|dhuhr|asr|maghrib|isha)-[a-z]{2,3}$")
    /// Kept while it writes: AVSpeechSynthesizer must outlive its callbacks.
    static var synth: AVSpeechSynthesizer?

    /// The spoken reminder made on the phone, by its own voice, into a sound file the notification plays (add-on
    /// 0072-add163 §٣.6): AVSpeechSynthesizer
    ///   func write(_ utterance: AVSpeechUtterance, toBufferCallback bufferCallback: @escaping AVSpeechSynthesizer.BufferCallback)
    /// («Generates speech for the utterance and invokes the callback with the audio buffer», iOS 13.0+:
    /// developer.apple.com/documentation/avfaudio/avspeechsynthesizer/write(_:tobuffercallback:)), written as 16-bit
    /// Linear PCM in CAF (one of UNNotificationSound's formats), under 30 seconds, into Library/Sounds as
    /// muslim-<id>-<hash>.caf; the hash is of the words, the language and the voice, so a change makes a new file and the
    /// older editions go. A language with no voice on the phone answers `noVoice` (the calm tone stands in).
    @objc func synthesize(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), Self.spokenID.firstMatch(in: id, range: NSRange(id.startIndex..., in: id)) != nil,
              let text = call.getString("text"), !text.isEmpty, text.count < 200, let lang = call.getString("lang"), let dir = Self.dir
        else {
            call.resolve(["ok": false, "error": "input"])
            return
        }
        let voiceId = call.getString("voice")
        let voice = voiceId.flatMap { AVSpeechSynthesisVoice(identifier: $0) } ?? AVSpeechSynthesisVoice(language: lang)
        guard let voice = voice, voice.language.lowercased().hasPrefix(lang.lowercased()) else {
            call.resolve(["ok": false, "error": "noVoice"])
            return
        }
        let digest = SHA256.hash(data: Data("\(text)|\(lang)|\(voice.identifier)".utf8)).map { String(format: "%02x", $0) }.joined()
        let name = "muslim-\(id)-\(digest.prefix(12)).caf"
        let target = dir.appendingPathComponent(name)
        if FileManager.default.fileExists(atPath: target.path) {
            call.resolve(["ok": true, "name": name])
            return
        }
        let tmp = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        try? FileManager.default.removeItem(at: tmp)
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = voice
        let synth = AVSpeechSynthesizer()
        Self.synth = synth
        var file: AVAudioFile?
        var finished = false
        let finish: (String?) -> Void = { error in
            DispatchQueue.main.async {
                guard !finished else { return }
                finished = true
                file = nil
                Self.synth = nil
                if let error = error {
                    try? FileManager.default.removeItem(at: tmp)
                    call.resolve(["ok": false, "error": error])
                    return
                }
                guard let audio = try? AVAudioFile(forReading: tmp), audio.length > 0,
                      Double(audio.length) / audio.fileFormat.sampleRate < Double(MAX_SPOKEN_SECONDS)
                else {
                    try? FileManager.default.removeItem(at: tmp)
                    call.resolve(["ok": false, "error": "format"])
                    return
                }
                for (k, old) in Self.ready() where k == id { try? FileManager.default.removeItem(at: dir.appendingPathComponent(old)) }
                do { try FileManager.default.moveItem(at: tmp, to: target) } catch {
                    call.resolve(["ok": false, "error": "move"])
                    return
                }
                call.resolve(["ok": true, "name": name])
            }
        }
        synth.write(utterance) { buffer in
            guard let pcm = buffer as? AVAudioPCMBuffer else { return }
            // The last buffer is empty: the utterance is written.
            if pcm.frameLength == 0 {
                finish(file == nil ? "empty" : nil)
                return
            }
            do {
                if file == nil {
                    let settings: [String: Any] = [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: pcm.format.sampleRate,
                                                   AVNumberOfChannelsKey: Int(pcm.format.channelCount), AVLinearPCMBitDepthKey: 16,
                                                   AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false]
                    file = try AVAudioFile(forWriting: tmp, settings: settings, commonFormat: pcm.format.commonFormat, interleaved: pcm.format.isInterleaved)
                }
                try file?.write(from: pcm)
            } catch {
                finish("write")
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { finish(file == nil ? "timeout" : nil) }
    }

    static var player: AVAudioPlayer?
    /// Each preview's own number: a recording that arrives after another preview (or a stop) is not played.
    static var streamToken = 0
    static let finished = PreviewEnd()

    /// Our server's recording (`url`, https) as a file in Caches/adhan-preview, fetched whole the first time (the
    /// server does not honour byte ranges, which AVFoundation's streaming needs). Checked as audio before it is kept.
    static func fetch(_ url: URL, done: @escaping (URL?, String?) -> Void) {
        guard let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else { return done(nil, "caches") }
        let dir = caches.appendingPathComponent("adhan-preview", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let name = url.lastPathComponent
        guard name.range(of: "^[a-z0-9-]+\\.(m4a|caf|mp3)$", options: .regularExpression) != nil else { return done(nil, "name") }
        let target = dir.appendingPathComponent(name)
        if FileManager.default.fileExists(atPath: target.path) { return done(target, nil) }
        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 12
        URLSession(configuration: cfg).downloadTask(with: url) { tmp, response, error in
            guard error == nil, let tmp = tmp, (response as? HTTPURLResponse)?.statusCode == 200 else { return done(nil, error.map { "\($0)" } ?? "status") }
            let checked = dir.appendingPathComponent("tmp-" + name)
            try? FileManager.default.removeItem(at: checked)
            do { try FileManager.default.moveItem(at: tmp, to: checked) } catch { return done(nil, "move") }
            guard (try? AVAudioFile(forReading: checked)) != nil else {
                try? FileManager.default.removeItem(at: checked)
                return done(nil, "format")
            }
            try? FileManager.default.removeItem(at: target)
            do { try FileManager.default.moveItem(at: checked, to: target) } catch { return done(nil, "move") }
            done(target, nil)
        }.resume()
    }

    /// Where the sound goes now, for the log (add-on 0072-add248 §3.2): «Speaker», «Headphones», «BluetoothA2DPOutput»…
    static func route() -> String {
        AVAudioSession.sharedInstance().currentRoute.outputs.map { $0.portType.rawValue }.joined(separator: ",")
    }

    /// «استمع» and the in-app adhan play under .playback (add-on 0072-add248 §1.1, §2.1): the ring/silent switch does not
    /// mute them, as it mutes the default (soloAmbient) session that a web view's <audio> plays in.
    static func startSession() {
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.duckOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
    }

    /// The other apps' sound comes back once ours ends.
    static func endSession() {
        try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
    }

    static func stopAll() {
        streamToken += 1
        player?.stop()
        player = nil
    }

    /// The phone's notification sound as a file the player can read, when iOS keeps it where it has (none on the simulator).
    static func systemSound() -> URL? {
        for p in ["/System/Library/Audio/UISounds/sms-received1.caf", "/System/Library/Audio/UISounds/Modern/sms_alert_note.caf"] {
            if FileManager.default.isReadableFile(atPath: p) { return URL(fileURLWithPath: p) }
        }
        return nil
    }

    /// A kept file of Library/Sounds, else the same name carried in the bundle (bundled()), with where it was found.
    static func soundFile(_ name: String) -> (url: URL, from: String)? {
        guard pattern.firstMatch(in: name, range: NSRange(name.startIndex..., in: name)) != nil else { return nil }
        if let d = dir, FileManager.default.fileExists(atPath: d.appendingPathComponent(name).path) {
            return (d.appendingPathComponent(name), "library")
        }
        if let u = Bundle.main.url(forResource: (name as NSString).deletingPathExtension, withExtension: (name as NSString).pathExtension) {
            return (u, "bundle")
        }
        return nil
    }

    /// «استمع» in the settings and the adhan inside the app (add-on 0072-add248 §2.1): a kept or carried file (`name`),
    /// the bundle's calm tone (`calm`), or a recording of our own server (`url`, https: the full adhan, fetched), at
    /// `volume`, natively under .playback, so it plays with the silent switch on and, for a file, with no connection.
    /// Answers `seconds` (how long it lasts, 0 when unknown) and `route` (where it plays).
    @objc func preview(_ call: CAPPluginCall) {
        let volume = Float(min(1, max(0, call.getDouble("volume") ?? 1)))
        var url: URL?
        var from = "none"
        var stream: URL?
        if call.getBool("calm") == true {
            url = Bundle.main.url(forResource: "muslim-calm", withExtension: "caf")
            from = "bundle"
        } else if call.getBool("system") == true {
            // «صوت النظام» heard from the settings (add-on 0072-add267 §3): the phone's own notification sound file, read
            // where iOS keeps it (Tri-tone, what UNNotificationSound.default has long been), under .playback like the
            // rest, so the silent switch does not mute it. If iOS keeps it elsewhere, the system sound itself (it
            // follows the switch).
            if let f = Self.systemSound() {
                url = f
                from = "system"
            } else {
                DispatchQueue.main.async {
                    Self.stopAll()
                    AudioServicesPlaySystemSound(1007)
                    NSLog("[adhan] preview system=id1007")
                    call.resolve(["ok": true, "seconds": 1.5, "route": Self.route(), "from": "systemSound"])
                }
                return
            }
        } else if let name = call.getString("name"), let f = Self.soundFile(name) {
            url = f.url
            from = f.from
        } else if let text = call.getString("url"), let u = URL(string: text), u.scheme == "https" {
            stream = u
            from = "stream"
        }
        DispatchQueue.main.async {
            Self.stopAll()
            let token = Self.streamToken
            if let stream = stream {
                // Our server answers a byte range with the whole file (HTTP 200, no 206), and AVFoundation streams only
                // from a server that honours ranges (AVFoundationErrorDomain -11850 / -12939, seen on the simulator 24
                // November), the same in a web view's <audio>. So the recording is fetched whole once, kept in Caches,
                // and played from the file: the next «استمع» plays at once, also with no connection.
                let started = Date()
                Self.fetch(stream) { file, error in
                    DispatchQueue.main.async {
                        guard Self.streamToken == token else { call.resolve(["ok": false, "from": "stream"]); return }
                        guard let file = file, let p = try? AVAudioPlayer(contentsOf: file) else {
                            NSLog("[adhan] preview stream failed url=%@ error=%@", stream.absoluteString, error ?? "player")
                            call.resolve(["ok": false, "from": "stream"])
                            return
                        }
                        Self.startSession()
                        p.volume = volume
                        p.delegate = Self.finished
                        Self.player = p
                        let ok = p.play()
                        NSLog("[adhan] preview stream file=%@ ok=%@ seconds=%.1f waited=%.1f category=%@ route=%@", file.lastPathComponent, ok ? "true" : "false", p.duration, Date().timeIntervalSince(started), AVAudioSession.sharedInstance().category.rawValue, Self.route())
                        call.resolve(["ok": ok, "seconds": p.duration, "route": Self.route(), "from": "stream"])
                    }
                }
                return
            }
            guard let url = url, let p = try? AVAudioPlayer(contentsOf: url) else {
                NSLog("[adhan] preview missing name=%@", call.getString("name") ?? (call.getBool("calm") == true ? "calm" : "-"))
                call.resolve(["ok": false, "from": from])
                return
            }
            Self.startSession()
            p.volume = volume
            p.delegate = Self.finished
            Self.player = p
            let ok = p.play()
            NSLog("[adhan] preview file=%@ from=%@ ok=%@ seconds=%.1f category=%@ route=%@", url.lastPathComponent, from, ok ? "true" : "false", p.duration, AVAudioSession.sharedInstance().category.rawValue, Self.route())
            call.resolve(["ok": ok, "seconds": p.duration, "route": Self.route(), "from": from])
        }
    }

    @objc func stopPreview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            Self.stopAll()
            Self.endSession()
            call.resolve()
        }
    }

    // MARK: - «جرّب الأذان الآن» (add-on 0072-add248 §2.4) and what the phone holds (§1.3)

    static let testID = "muslim-adhan-test"

    static func authName(_ s: UNAuthorizationStatus) -> String {
        switch s {
        case .authorized: return "authorized"
        case .denied: return "denied"
        case .provisional: return "provisional"
        case .ephemeral: return "ephemeral"
        default: return "notDetermined"
        }
    }

    static func settingName(_ s: UNNotificationSetting) -> String { timeSensitiveName(s) }

    /// A real local notification in `seconds` (10 by default) with the sound the prayers ring (`sound`, a kept or carried
    /// file), so the person hears on the phone exactly what the prayer time will play. Its own identifier, which the
    /// alerts' reschedule never cancels (notify.ts cancels by the numeric ids it reads back). `extra` rides as the
    /// plugin's own (cap_extra), so a tap on it leads where a prayer's does.
    @objc func testAlert(_ call: CAPPluginCall) {
        let seconds = min(60, max(5, call.getDouble("seconds") ?? 10))
        let name = call.getString("sound") ?? ""
        let found = Self.soundFile(name)
        let content = UNMutableNotificationContent()
        content.title = call.getString("title") ?? ""
        content.body = call.getString("body") ?? ""
        // "none": the adhan's alarm rings this test (add-on 0072-add284), so the notification beside it has no sound.
        content.sound = name == "none" ? nil : found != nil ? UNNotificationSound(named: UNNotificationSoundName(name)) : .default
        // An absolute date like every alert since build 42 (AlertPlan.swift), its time in `extra.at`.
        let at = (Date().timeIntervalSince1970 + seconds) * 1000
        var extra = (call.getObject("extra").flatMap { AlertPlanner.plist($0) as? [String: Any] }) ?? [:]
        extra["at"] = at
        content.userInfo = ["cap_extra": extra, "muslim_plan": AlertPlanCore.version]
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { s in
            let auth = Self.authName(s.authorizationStatus)
            let sound = Self.settingName(s.soundSetting)
            guard s.authorizationStatus == .authorized || s.authorizationStatus == .provisional || s.authorizationStatus == .ephemeral else {
                NSLog("[adhan] test refused auth=%@", auth)
                call.resolve(["ok": false, "error": "denied", "auth": auth, "sound": sound])
                return
            }
            let req = UNNotificationRequest(identifier: Self.testID, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: AlertPlanCore.components(at), repeats: false))
            // On the one line of every change of the alerts (AlertSerial, AlertPlan.swift).
            Task { @MainActor in
                let err: String? = await AlertSerial.run {
                    do { try await center.add(req); return nil } catch { return "\(error)" }
                }
                AlertLogStore.event("test notification in \(Int(seconds))s sound=\(name) error=\(err ?? "-")")
                NSLog("[adhan] test scheduled in %.0fs sound=%@ found=%@ auth=%@ soundSetting=%@ timeSensitive=%@ error=%@", seconds, name, found?.from ?? "none", auth, sound, Self.timeSensitiveName(s.timeSensitiveSetting), err ?? "-")
                call.resolve(["ok": err == nil, "error": err == nil ? "" : "failed", "found": found?.from ?? "none", "auth": auth, "sound": sound])
            }
        }
    }

    /// The system's notification settings for the app and the pending requests with their sounds (add-on 0072-add248
    /// §1.3), written to the log and answered; the settings read `sound` to say when the app's sounds are off.
    @objc func diagnose(_ call: CAPPluginCall) {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { s in
            center.getDeliveredNotifications { delivered in
                for n in delivered.prefix(6) { NSLog("[adhan] delivered id=%@ at=%@ sound=%@", n.request.identifier, "\(n.date)", n.request.content.sound.map { "\($0)" } ?? "none") }
                center.getPendingNotificationRequests { reqs in
                    let fmt = ISO8601DateFormatter()
                    let items: [[String: Any]] = reqs.prefix(80).map { r in
                        // The time the app gave (`extra.at`), the only one ever read: a trigger's next date is «now +
                        // interval» for a time-interval trigger (build 41's fault, Talal 7 Dec); an older request without
                        // it says so.
                        let extra = r.content.userInfo["cap_extra"] as? [String: Any]
                        let at = AlertPlanner.number(extra?["at"]).map { fmt.string(from: Date(timeIntervalSince1970: $0 / 1000)) } ?? "unknown"
                        // The name the app gave (notify.ts puts a prayer's sound in its extra, add-on 0072-add284): the
                        // system's UNNotificationSound does not say its file's name.
                        let named = extra?["sound"] as? String
                        // The date the system holds for it (Talal 20 Dec, «الأذان القادم»): its absolute trigger's own
                        // components (AlertPlanCore.fireDate); none for any other trigger.
                        let fire = (r.trigger as? UNCalendarNotificationTrigger).flatMap { AlertPlanCore.fireDate($0.dateComponents) }
                            .map { fmt.string(from: Date(timeIntervalSince1970: $0 / 1000)) } ?? "unknown"
                        return ["id": r.identifier, "at": at, "fire": fire, "sound": named ?? (r.content.sound == nil ? "none" : "set"), "kind": extra?["kind"] as? String ?? ""]
                    }
                    let out: [String: Any] = ["auth": Self.authName(s.authorizationStatus), "sound": Self.settingName(s.soundSetting),
                                              "alert": Self.settingName(s.alertSetting), "timeSensitive": Self.timeSensitiveName(s.timeSensitiveSetting),
                                              "count": reqs.count, "items": items, "bundled": Self.bundled(), "ready": Self.ready()]
                    NSLog("[adhan] diagnose auth=%@ sound=%@ alert=%@ timeSensitive=%@ pending=%ld bundled=%@", out["auth"] as! String, out["sound"] as! String, out["alert"] as! String, out["timeSensitive"] as! String, reqs.count, "\(Self.bundled())")
                    for i in items.prefix(6) { NSLog("[adhan] pending id=%@ at=%@ sound=%@", i["id"] as! String, i["at"] as! String, i["sound"] as! String) }
                    call.resolve(out)
                }
            }
        }
    }
}

/// The preview's file ended: the session goes, so the other apps' sound comes back.
final class PreviewEnd: NSObject, AVAudioPlayerDelegate {
    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        if AlertSoundsPlugin.player === player {
            AlertSoundsPlugin.player = nil
            AlertSoundsPlugin.endSession()
        }
    }
}

/// The spoken reminder is a notification's sound: under Apple's 30 seconds.
let MAX_SPOKEN_SECONDS = 30
