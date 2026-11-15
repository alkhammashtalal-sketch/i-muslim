import Capacitor
import Photos

// «حفظ فيديو» of «شارك العلم» (add-on 0072-add169 §٢): web/src/v2/cards/video/export.ts hands the fan's pictures to this
// plugin, which writes the clip with AVAssetWriter (CardsVideoWriter.swift) into the app's cache folder; then the clips
// are added to Photos, add-only (NSPhotoLibraryAddUsageDescription, as «احفظ الكل»: PhotoSavePlugin.swift), and shared as
// files through the system's share sheet (@capacitor/share). No server, no sound. Registered in AppViewController.
//   start  { width, height, fps, name, fresh } → { id }   (fresh: the folder's earlier clips removed first)
//   frame  { id, data: base64 JPEG, count }  → { frames }
//   finish { id }                            → { uri, frames }
//   cancel { id }
//   save   { paths: [file URL of each clip] } → { saved }; rejects with "denied" when the person said no.
// Photos: https://developer.apple.com/documentation/photos/phphotolibrary/requestauthorization(for:handler:) ,
// https://developer.apple.com/documentation/photos/phassetcreationrequest/addresource(with:fileurl:options:)
@objc(CardsVideoPlugin)
public class CardsVideoPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CardsVideoPlugin"
    public let jsName = "CardsVideo"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "frame", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
    ]

    /// The writing's own queue: the frames wait for the encoder there, never on the bridge's.
    private let queue = DispatchQueue(label: "muslim.cards-video", qos: .userInitiated)
    /// Touched on `queue` only.
    private var writers: [String: CardsVideoWriter] = [:]

    private var folder: URL {
        FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("cards-video", isDirectory: true)
    }

    @objc func start(_ call: CAPPluginCall) {
        let width = call.getInt("width") ?? 1080
        let height = call.getInt("height") ?? 1920
        let fps = Int32(call.getInt("fps") ?? 30)
        let fresh = call.getBool("fresh") ?? false
        // the name alone, never a path
        let name = (call.getString("name") ?? "video.mp4").replacingOccurrences(of: "/", with: "-")
        queue.async {
            let fm = FileManager.default
            if fresh {
                for w in self.writers.values { w.cancel() }
                self.writers.removeAll()
                try? fm.removeItem(at: self.folder)
            }
            do {
                try fm.createDirectory(at: self.folder, withIntermediateDirectories: true)
                let w = try CardsVideoWriter(url: self.folder.appendingPathComponent(name), width: width, height: height, fps: fps)
                let id = UUID().uuidString
                self.writers[id] = w
                call.resolve(["id": id])
            } catch {
                call.reject("not started: \(error)")
            }
        }
    }

    @objc func frame(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let b64 = call.getString("data"), let data = Data(base64Encoded: b64) else {
            call.reject("no frame")
            return
        }
        let count = call.getInt("count") ?? 1
        queue.async {
            guard let w = self.writers[id] else {
                call.reject("no video")
                return
            }
            do {
                try w.append(image: data, count: count)
                call.resolve(["frames": w.frames])
            } catch {
                w.cancel()
                self.writers[id] = nil
                call.reject("frame: \(error)")
            }
        }
    }

    @objc func finish(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else {
            call.reject("no video")
            return
        }
        queue.async {
            guard let w = self.writers.removeValue(forKey: id) else {
                call.reject("no video")
                return
            }
            w.finish { error in
                if let error = error {
                    try? FileManager.default.removeItem(at: w.url)
                    call.reject("not finished: \(error)")
                } else {
                    call.resolve(["uri": w.url.absoluteString, "frames": w.frames])
                }
            }
        }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        queue.async {
            self.writers.removeValue(forKey: id)?.cancel()
            call.resolve()
        }
    }

    @objc func save(_ call: CAPPluginCall) {
        let paths = call.getArray("paths", String.self) ?? []
        let urls = paths.compactMap { p -> URL? in
            if let u = URL(string: p), u.isFileURL { return u }
            return p.hasPrefix("/") ? URL(fileURLWithPath: p) : nil
        }
        guard !urls.isEmpty, urls.count == paths.count else {
            call.reject("no files")
            return
        }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                call.reject("denied")
                return
            }
            PHPhotoLibrary.shared().performChanges({
                // one request a clip, in order
                for url in urls {
                    PHAssetCreationRequest.forAsset().addResource(with: .video, fileURL: url, options: nil)
                }
            }) { ok, error in
                if ok { call.resolve(["saved": urls.count]) } else { call.reject(error?.localizedDescription ?? "not saved") }
            }
        }
    }
}
