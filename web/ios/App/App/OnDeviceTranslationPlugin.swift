import Capacitor
import SwiftUI
import UIKit
#if canImport(Translation)
import Translation
#endif

// «ترجمة فورية» (add-on 0072-add242 §2, add243 §2): Apple's own on-device translation of an Arabic explanation that
// stands in for the reader's language (web/src/native/ondevice-translate.ts, web/src/v2/pending/InstantTranslate.tsx).
// iOS 18 and later only; below it every method answers «unsupported» and the button never shows.
//   - availability: LanguageAvailability's status of the pair (ar → the interface language), asked at every open; it
//     never asks the person to download anything.
//   - translate: TranslationSession is reached only through SwiftUI's .translationTask, so a small clear SwiftUI view is
//     hosted in a UIHostingController over the web view while it runs; the system's own language-download sheet comes
//     through it the first time (prepareTranslation), then the lines are translated and returned to JS, and the host is
//     removed. Afterwards the pair works without the internet.
//   - supportedLanguages: the system's list, for the dev check of relay/w1/0072-review-queue/ondevice-translate-langs.md.
// No translation engine of ours, and no network call of ours or of anyone's: the system does it all. The SDK this app
// builds with (iOS 26.2) has no TranslationSession strategy (.highFidelity / .lowLatency) to choose, so the system's
// default is used; when an SDK brings it, the Configuration below is the one place to set .highFidelity.
// Registered in AppViewController.
@objc(OnDeviceTranslationPlugin)
public class OnDeviceTranslationPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OnDeviceTranslationPlugin"
    public let jsName = "OnDeviceTranslation"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "availability", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "translate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "supportedLanguages", returnType: CAPPluginReturnPromise),
    ]

    /// The hosting controller of the running translation (one at a time).
    private var host: UIViewController?

    /// `{ source: "ar", target: "ur" }` → `{ ios18, status: "installed" | "supported" | "unsupported" }`.
    @objc func availability(_ call: CAPPluginCall) {
        #if canImport(Translation)
        if #available(iOS 18.0, *) {
            guard let source = call.getString("source"), let target = call.getString("target"), !source.isEmpty, !target.isEmpty else {
                call.resolve(["ios18": true, "status": "unsupported"])
                return
            }
            Task {
                let status = await LanguageAvailability().status(from: Locale.Language(identifier: source), to: Locale.Language(identifier: target))
                call.resolve(["ios18": true, "status": Self.name(status)])
            }
            return
        }
        #endif
        call.resolve(["ios18": false, "status": "unsupported"])
    }

    /// `{ source, target, lines: [String] }` → `{ lines: [String] }`, in the same order; an empty line stays empty.
    /// Rejected with the code "unsupported", "busy", "cancelled" (the person closed the download sheet) or "failed".
    @objc func translate(_ call: CAPPluginCall) {
        #if canImport(Translation)
        if #available(iOS 18.0, *) {
            guard let source = call.getString("source"), let target = call.getString("target"),
                  let lines = call.getArray("lines", String.self), !lines.isEmpty else {
                call.reject("nothing to translate", "failed")
                return
            }
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                guard self.host == nil else {
                    call.reject("a translation is running", "busy")
                    return
                }
                guard let parent = self.bridge?.viewController, let over = parent.view else {
                    call.reject("no view", "failed")
                    return
                }
                let config = TranslationSession.Configuration(source: Locale.Language(identifier: source), target: Locale.Language(identifier: target))
                let view = TranslationHostView(configuration: config, lines: lines) { [weak self] result in
                    DispatchQueue.main.async {
                        self?.removeHost()
                        switch result {
                        case .success(let out): call.resolve(["lines": out])
                        case .failure(let error): call.reject(error.localizedDescription, Self.code(error))
                        }
                    }
                }
                let hc = UIHostingController(rootView: view)
                hc.view.backgroundColor = .clear
                hc.view.isOpaque = false
                // It draws nothing and takes no touch: the web view stays as it is under it; the system's sheet, when it
                // comes, is presented from this controller.
                hc.view.isUserInteractionEnabled = false
                hc.view.frame = over.bounds
                hc.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
                parent.addChild(hc)
                over.addSubview(hc.view)
                hc.didMove(toParent: parent)
                self.host = hc
            }
            return
        }
        #endif
        call.reject("iOS 18 or later", "unsupported")
    }

    /// `{ languages: [String] }`: the minimal identifiers the system can translate (e.g. "ar", "ur", "zh-Hans").
    @objc func supportedLanguages(_ call: CAPPluginCall) {
        #if canImport(Translation)
        if #available(iOS 18.0, *) {
            Task {
                let langs = await LanguageAvailability().supportedLanguages
                call.resolve(["languages": langs.map { $0.minimalIdentifier }.sorted()])
            }
            return
        }
        #endif
        call.resolve(["languages": []])
    }

    private func removeHost() {
        guard let hc = host else { return }
        hc.willMove(toParent: nil)
        hc.view.removeFromSuperview()
        hc.removeFromParent()
        host = nil
    }

    #if canImport(Translation)
    @available(iOS 18.0, *)
    private static func name(_ s: LanguageAvailability.Status) -> String {
        switch s {
        case .installed: return "installed"
        case .supported: return "supported"
        case .unsupported: return "unsupported"
        @unknown default: return "unsupported"
        }
    }
    #endif

    private static func code(_ error: Error) -> String {
        if error is CancellationError { return "cancelled" }
        #if canImport(Translation)
        if #available(iOS 18.0, *) {
            if TranslationError.unsupportedLanguagePairing ~= error || TranslationError.unsupportedSourceLanguage ~= error
                || TranslationError.unsupportedTargetLanguage ~= error { return "unsupported" }
        }
        #endif
        let ns = error as NSError
        if ns.domain == NSCocoaErrorDomain && ns.code == NSUserCancelledError { return "cancelled" }
        return "failed"
    }
}

#if canImport(Translation)
/// The clear SwiftUI view that holds the session: .translationTask runs once it appears, asks the system to prepare the
/// pair (its download sheet if the language is not on the device yet), translates every non-empty line in one batch and
/// answers once.
@available(iOS 18.0, *)
private struct TranslationHostView: View {
    let configuration: TranslationSession.Configuration
    let lines: [String]
    let done: (Result<[String], Error>) -> Void

    var body: some View {
        Color.clear
            .ignoresSafeArea()
            .translationTask(configuration) { session in
                do {
                    try await session.prepareTranslation()
                    let requests = lines.enumerated().compactMap { i, line -> TranslationSession.Request? in
                        line.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? nil : TranslationSession.Request(sourceText: line, clientIdentifier: String(i))
                    }
                    var out = lines.map { _ in "" }
                    if !requests.isEmpty {
                        for r in try await session.translations(from: requests) {
                            if let id = r.clientIdentifier, let i = Int(id), i < out.count { out[i] = r.targetText }
                        }
                    }
                    done(.success(out))
                } catch {
                    done(.failure(error))
                }
            }
    }
}
#endif
