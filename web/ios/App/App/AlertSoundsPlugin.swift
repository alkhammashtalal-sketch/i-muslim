import AVFoundation
import Capacitor
import CryptoKit
import Foundation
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
        call.resolve(["ready": Self.ready(), "bundled": Self.bundled()])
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

    /// «استمع» in the settings: a kept file of Library/Sounds (`name`) or the bundle's calm tone (`calm`), at `volume`.
    @objc func preview(_ call: CAPPluginCall) {
        let volume = Float(min(1, max(0, call.getDouble("volume") ?? 1)))
        var url: URL?
        if call.getBool("calm") == true {
            url = Bundle.main.url(forResource: "muslim-calm", withExtension: "caf")
        } else if let name = call.getString("name"), Self.pattern.firstMatch(in: name, range: NSRange(name.startIndex..., in: name)) != nil {
            // A kept file of Library/Sounds, else the same name carried in the bundle (bundled()).
            if let dir = Self.dir, FileManager.default.fileExists(atPath: dir.appendingPathComponent(name).path) {
                url = dir.appendingPathComponent(name)
            } else {
                url = Bundle.main.url(forResource: (name as NSString).deletingPathExtension, withExtension: (name as NSString).pathExtension)
            }
        }
        DispatchQueue.main.async {
            guard let url = url, let p = try? AVAudioPlayer(contentsOf: url) else {
                call.resolve(["ok": false])
                return
            }
            try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.duckOthers])
            try? AVAudioSession.sharedInstance().setActive(true)
            Self.player?.stop()
            p.volume = volume
            Self.player = p
            call.resolve(["ok": p.play()])
        }
    }

    @objc func stopPreview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            Self.player?.stop()
            Self.player = nil
            call.resolve()
        }
    }
}

/// The spoken reminder is a notification's sound: under Apple's 30 seconds.
let MAX_SPOKEN_SECONDS = 30
