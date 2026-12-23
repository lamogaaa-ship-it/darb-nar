import Foundation
import Photos
import Capacitor

// إضافة ضرب نار الصغيرة على iPhone. بتتنده من js/platform.js بس.
// الحفظ في الصور: الملف بيوصل قطع base64 (open ثم write كذا مرة ثم save) في ملف مؤقت، وبعدها بيتنقل للصور
// بإذن «إضافة بس» (NSPhotoLibraryAddUsageDescription في Info.plist). اللعبة مابتقراش أي صورة من الموبايل.
// زراير الصوت مش هنا: على iPhone مفيش طريقة من غير ما الصوت يتغيّر أو من غير كاميرا أصلية (APP.md).
@objc(DarbNativePlugin)
public class DarbNativePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DarbNativePlugin"
    public let jsName = "DarbNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "drop", returnType: CAPPluginReturnPromise)
    ]

    private let queue = DispatchQueue(label: "com.darbnar.save")
    private var parts: [String: URL] = [:] // على queue بس

    // ملفات مؤقتة من مرة فاتت ماخلصتش (التطبيق اتقفل وسط الحفظ): darb-*.mp4 وdarb-*.jpg، زي أندرويد
    override public func load() {
        queue.async {
            let fm = FileManager.default, tmp = fm.temporaryDirectory
            for f in (try? fm.contentsOfDirectory(at: tmp, includingPropertiesForKeys: nil)) ?? [] where f.lastPathComponent.hasPrefix("darb-") {
                try? fm.removeItem(at: f)
            }
        }
    }

    @objc func open(_ call: CAPPluginCall) {
        let ext = String((call.getString("ext") ?? "bin").filter { $0.isASCII && ($0.isLetter || $0.isNumber) })
        queue.async {
            let id = UUID().uuidString
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("darb-\(id).\(ext.isEmpty ? "bin" : ext)")
            guard FileManager.default.createFile(atPath: url.path, contents: nil) else {
                call.reject("open failed", "FAILED")
                return
            }
            self.parts[id] = url
            call.resolve(["id": id])
        }
    }

    @objc func write(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let b64 = call.getString("data"), let data = Data(base64Encoded: b64) else {
            call.reject("bad chunk", "FAILED")
            return
        }
        queue.async {
            guard let url = self.parts[id], let h = try? FileHandle(forWritingTo: url) else {
                call.reject("no file", "FAILED")
                return
            }
            defer { try? h.close() }
            do {
                _ = try h.seekToEnd()
                try h.write(contentsOf: data)
                call.resolve()
            } catch {
                call.reject("write failed", "FAILED")
            }
        }
    }

    @objc func drop(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        queue.async {
            if let url = self.parts.removeValue(forKey: id) { try? FileManager.default.removeItem(at: url) }
            call.resolve()
        }
    }

    @objc func save(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        let photo = call.getString("kind") == "photo"
        let name = call.getString("name")
        queue.async {
            guard let url = self.parts.removeValue(forKey: id) else {
                call.reject("no file", "FAILED")
                return
            }
            let done = { try? FileManager.default.removeItem(at: url) }
            PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
                guard status == .authorized || status == .limited else {
                    done()
                    call.reject("denied", "DENIED")
                    return
                }
                PHPhotoLibrary.shared().performChanges({
                    let req = PHAssetCreationRequest.forAsset()
                    let opt = PHAssetResourceCreationOptions()
                    opt.originalFilename = name
                    req.addResource(with: photo ? .photo : .video, fileURL: url, options: opt)
                }, completionHandler: { ok, err in
                    done()
                    if ok {
                        call.resolve(["uri": "photos"])
                    } else {
                        call.reject("save failed: \(err?.localizedDescription ?? "")", "FAILED")
                    }
                })
            }
        }
    }
}
