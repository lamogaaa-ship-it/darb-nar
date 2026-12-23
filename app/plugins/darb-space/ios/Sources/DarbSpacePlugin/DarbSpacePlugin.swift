import Foundation
import ARKit
import AVFoundation
import ImageIO
import UIKit
import Capacitor

// معمل مكان الموبايل على iPhone (WHO_PLAN 12، م0)، بنفس أسامي وأرقام نسخة أندرويد (ARCore). بتتنده من space.html بس.
// ARKit بياخد الكاميرا الخلفية في ARSession من غير أي view: الصورة مابتترسمش ولا بتطلع من هنا، واللي بيطلع للصفحة أرقام بس.
// الإحداثيات زي ARCore: بالمتر، Y لفوق (worldAlignment = .gravity)، والكاميرا بتبص ناحية -Z، والاتجاه [x,y,z,w].
// «علامة البداية»: ARReferenceImage من الـPNG اللي الصفحة رسمتها، وARImageAnchor (X يمين الصورة، Z لتحت، Y طالع من الورقة).
// مااتبناش لسه: محتاج Xcode (APP.md). اتراجع بـtools/app/swift-check.mjs على عناوين ARKit وUIKit الحقيقية (Mac Catalyst) وCapacitor متقلّد.
@objc(DarbSpacePlugin)
public class DarbSpacePlugin: CAPPlugin, CAPBridgedPlugin, ARSessionDelegate {
    public let identifier = "DarbSpacePlugin"
    public let jsName = "DarbSpace"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "install", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "mark", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unmark", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "aim", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "planes", returnType: CAPPluginReturnPromise)
    ]

    private static let marker = "start"
    private let q = DispatchQueue(label: "com.darbnar.space") // كل اللي تحت على q بس، وهي كمان delegateQueue بتاعة الجلسة
    private var session: ARSession?
    private var origin: ARAnchor?
    private var seen: [(t: TimeInterval, m: simd_float4x4)] = []
    private var flats: [[String: Any]] = []
    private var frames = 0
    private var gen = 0 // كل start أو stop بيزوّده: علامة اتأكدت بعد stop مابتفتحش جلسة
    private var sent: TimeInterval = 0
    private var depthOn = false
    private var aimAt = CGPoint(x: 0.5, y: 0.5)
    private var orient: UIInterfaceOrientation = .landscapeRight
    private var viewport = CGSize(width: 844, height: 390)
    private var urlWatch: NSKeyValueObservation? // على main
    private var geoTimer: Timer? // على main

    override public func load() {
        // الصفحة اتغيّرت (رجوع للعبة مثلًا): الكاميرا ترجع للعبة على طول
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let web = self.bridge?.webView else { return }
            self.urlWatch = web.observe(\.url, options: [.new]) { [weak self] _, change in
                let path = (change.newValue ?? nil)?.path ?? ""
                if !path.hasSuffix("space.html") { self?.q.async { self?.close() } }
            }
        }
    }

    // ---------- الموبايل بيدعم؟ ----------

    @objc func check(_ call: CAPPluginCall) {
        let ok = ARWorldTrackingConfiguration.isSupported
        call.resolve([
            "platform": "ios", "ok": ok, "why": ok ? "" : "device", "install": false, "arcore": "", "apk": "",
            "depth": ok && ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth)
        ])
    }

    // ARKit جزء من النظام: مفيش حاجة تتسطّب
    @objc func install(_ call: CAPPluginCall) {
        call.reject("ios", "DEVICE")
    }

    // ---------- الجلسة ----------

    @objc func start(_ call: CAPPluginCall) {
        guard ARWorldTrackingConfiguration.isSupported else {
            call.reject("device", "DEVICE")
            return
        }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            begin(call)
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { ok in
                if ok { self.begin(call) } else { call.reject("camera denied", "DENIED") }
            }
        default:
            call.reject("camera denied", "DENIED")
        }
    }

    private func begin(_ call: CAPPluginCall) {
        let marker = call.getString("marker") ?? ""
        let width = call.getDouble("width") ?? 0
        let planes = call.getBool("planes") ?? true
        let depth = call.getBool("depth") ?? true
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.readGeo()
            self.geoTimer?.invalidate()
            self.geoTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.readGeo() }
        }
        q.async {
            self.close(timer: false)
            let g = self.gen
            let cfg = ARWorldTrackingConfiguration()
            cfg.worldAlignment = .gravity
            cfg.isLightEstimationEnabled = false
            cfg.planeDetection = planes ? [.horizontal, .vertical] : []
            self.depthOn = depth && ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth)
            if self.depthOn { cfg.frameSemantics.insert(.sceneDepth) }
            guard !marker.isEmpty else { return self.run(cfg, call, mk: "none", planes: planes) }
            guard let img = Self.image(marker) else { return self.run(cfg, call, mk: "bad", planes: planes) }
            // ARKit لازم يعرف العرض الحقيقي. لو الصفحة مابعتتهوش: 18 سم (ورقة A4 بهوامش)
            let ref = ARReferenceImage(img, orientation: .up, physicalWidth: CGFloat(width > 0.01 ? width : 0.18))
            ref.name = Self.marker
            // صورة فقيرة في التفاصيل بتوقّع الجلسة كلها: نتأكد الأول، ولو ضعيفة نكمّل من غير علامة
            ref.validate { err in
                self.q.async {
                    guard g == self.gen else { return call.reject("stopped", "IDLE") }
                    if err == nil {
                        cfg.detectionImages = [ref]
                        cfg.maximumNumberOfTrackedImages = 1
                    }
                    self.run(cfg, call, mk: err == nil ? "ok" : "weak", planes: planes)
                }
            }
        }
    }

    private func run(_ cfg: ARWorldTrackingConfiguration, _ call: CAPPluginCall, mk: String, planes: Bool) {
        let s = ARSession()
        s.delegate = self
        s.delegateQueue = q
        s.run(cfg, options: [.resetTracking, .removeExistingAnchors])
        session = s
        frames = 0
        sent = 0
        seen = []
        flats = []
        call.resolve(["ok": true, "depth": depthOn, "marker": mk, "planes": planes, "apk": ""])
    }

    private static func image(_ b64: String) -> CGImage? {
        let raw = b64.firstIndex(of: ",").map { String(b64[b64.index(after: $0)...]) } ?? b64
        guard let data = Data(base64Encoded: raw), let src = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        return CGImageSourceCreateImageAtIndex(src, 0, nil)
    }

    public func session(_ session: ARSession, didUpdate frame: ARFrame) {
        guard session === self.session else { return }
        let t0 = CACurrentMediaTime(), t = frame.timestamp
        frames += 1
        if t - sent < 0.030 { return } // ARKit بيبعت 60 في الثانية، والصفحة محتاجة 30 بالكتير
        sent = t
        let cam = frame.camera
        var o: [String: Any] = ["t": r(t * 1000, 1)]
        var tracking = false
        switch cam.trackingState {
        case .normal:
            tracking = true
            o["track"] = "tracking"
            o["why"] = ""
        case .limited(let why):
            o["track"] = "paused"
            o["why"] = Self.reason(why)
        case .notAvailable:
            o["track"] = "stopped"
            o["why"] = "state"
        }
        if tracking {
            let m = cam.viewMatrix(for: orient).inverse // زي getDisplayOrientedPose في ARCore
            o["p"] = pos(m)
            o["q"] = quat(m)
        }
        for a in frame.anchors {
            if let img = a as? ARImageAnchor, img.referenceImage.name == Self.marker {
                if img.isTracked { seen.append((t, img.transform)) }
                let size = img.referenceImage.physicalSize
                o["m"] = ["state": "tracking", "full": img.isTracked, "p": pos(img.transform), "q": quat(img.transform), "w": r(Double(size.width), 3), "h": r(Double(size.height), 3)]
            } else if let og = origin, a.identifier == og.identifier {
                o["o"] = ["p": pos(a.transform), "q": quat(a.transform), "track": "tracking"]
            }
        }
        seen.removeAll { t - $0.t > 1.5 }
        if seen.count > 90 { seen.removeFirst(seen.count - 90) }
        if depthOn, tracking, let d = depth(frame) { o["d"] = r(d, 3) }
        if frames % 15 == 1 { flats = snap(frame) }
        o["n"] = flats.count
        o["ms"] = r((CACurrentMediaTime() - t0) * 1000, 1)
        notifyListeners("frame", data: o)
    }

    public func session(_ session: ARSession, didFailWithError error: Error) {
        guard session === self.session else { return }
        notifyListeners("state", data: ["state": "error \((error as NSError).code)"])
        close()
    }

    // العمق عند نقطة واحدة على الشاشة (0..1 من فوق على الشمال)، بالمتر. sceneDepth = موبايل فيه LiDAR بس
    private func depth(_ frame: ARFrame) -> Double? {
        guard let map = frame.sceneDepth?.depthMap else { return nil }
        let uv = aimAt.applying(frame.displayTransform(for: orient, viewportSize: viewport).inverted())
        let w = CVPixelBufferGetWidth(map), h = CVPixelBufferGetHeight(map)
        let x = min(max(Int(uv.x * CGFloat(w)), 0), w - 1), y = min(max(Int(uv.y * CGFloat(h)), 0), h - 1)
        CVPixelBufferLockBaseAddress(map, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(map, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(map) else { return nil }
        let v = base.advanced(by: y * CVPixelBufferGetBytesPerRow(map)).assumingMemoryBound(to: Float32.self)[x]
        return v.isFinite && v > 0 ? Double(v) : nil
    }

    private func snap(_ frame: ARFrame) -> [[String: Any]] {
        var out: [(area: Float, v: [String: Any])] = []
        for case let pl as ARPlaneAnchor in frame.anchors {
            var type = "up"
            if pl.alignment == .vertical {
                type = "wall"
            } else if case .ceiling = pl.classification {
                type = "down"
            }
            let ctr = pl.transform * simd_float4(pl.center, 1)
            var c = pl.transform
            c.columns.3 = ctr
            let b = pl.geometry.boundaryVertices, n = b.count, step = max(1, n / 48)
            var area: Float = 0
            var poly: [Double] = []
            for i in 0..<n {
                let a = b[i], z = b[(i + 1) % n]
                area += a.x * z.z - z.x * a.z
                if i % step == 0 {
                    let w = pl.transform * simd_float4(a, 1)
                    poly += [r(Double(w.x), 4), r(Double(w.y), 4), r(Double(w.z), 4)]
                }
            }
            area = abs(area) / 2
            out.append((area, [
                "type": type, "p": pos(c), "q": quat(c), "w": r(Double(pl.planeExtent.width), 3), "d": r(Double(pl.planeExtent.height), 3),
                "area": r(Double(area), 3), "y": r(Double(ctr.y), 3), "poly": poly
            ]))
        }
        return out.sorted { $0.area > $1.area }.prefix(32).map { $0.v }
    }

    // ---------- علامة البداية ----------

    @objc func mark(_ call: CAPPluginCall) {
        q.async {
            guard let s = self.session else { return call.reject("not started", "IDLE") }
            guard self.seen.count >= 8 else { return call.reject("marker not seen", "NOMARKER") }
            let n = Float(self.seen.count)
            var p = simd_float3(0, 0, 0)
            for x in self.seen { p += simd_make_float3(x.m.columns.3) / n }
            let q0 = Self.rotation(self.seen[self.seen.count - 1].m).vector
            var acc = simd_float4(0, 0, 0, 0)
            for x in self.seen {
                let v = Self.rotation(x.m).vector
                acc += simd_dot(v, q0) < 0 ? -v : v
            }
            let mq = simd_quatf(vector: simd_normalize(acc))
            var sum: Float = 0, ang: Float = 0
            for x in self.seen {
                sum += simd_length_squared(simd_make_float3(x.m.columns.3) - p)
                ang = max(ang, 2 * acos(min(1, abs(simd_dot(Self.rotation(x.m).vector, mq.vector)))) * 180 / .pi)
            }
            var m = simd_float4x4(mq)
            m.columns.3 = simd_float4(p, 1)
            if let old = self.origin { s.remove(anchor: old) }
            let a = ARAnchor(name: "darb-origin", transform: m)
            s.add(anchor: a)
            self.origin = a
            call.resolve(["ok": true, "n": Int(n), "spread": self.r(Double(sqrt(sum / n)), 4), "ang": self.r(Double(ang), 2), "p": self.pos(m), "q": self.quat(m)])
        }
    }

    @objc func unmark(_ call: CAPPluginCall) {
        q.async {
            if let old = self.origin { self.session?.remove(anchor: old) }
            self.origin = nil
            call.resolve()
        }
    }

    @objc func aim(_ call: CAPPluginCall) {
        let x = min(max(call.getDouble("x") ?? 0.5, 0), 1), y = min(max(call.getDouble("y") ?? 0.5, 0), 1)
        q.async {
            self.aimAt = CGPoint(x: x, y: y)
            call.resolve()
        }
    }

    @objc func planes(_ call: CAPPluginCall) {
        q.async { call.resolve(["list": self.flats]) }
    }

    @objc func stop(_ call: CAPPluginCall) {
        q.async {
            self.close()
            call.resolve()
        }
    }

    // على q بس
    private func close(timer: Bool = true) {
        gen += 1
        session?.pause()
        session?.delegate = nil
        session = nil
        origin = nil
        seen = []
        flats = []
        if timer {
            DispatchQueue.main.async {
                self.geoTimer?.invalidate()
                self.geoTimer = nil
            }
        }
    }

    // على main: اتجاه الشاشة ومقاسها (للاتجاه زي الشاشة وللعمق عند النقطة)
    private func readGeo() {
        let o = bridge?.viewController?.view.window?.windowScene?.interfaceOrientation ?? .landscapeRight
        let size = bridge?.webView?.bounds.size ?? CGSize(width: 844, height: 390)
        q.async {
            self.orient = o == .unknown ? .landscapeRight : o
            if size.width > 0, size.height > 0 { self.viewport = size }
        }
    }

    // ---------- أرقام ----------

    private static func reason(_ r: ARCamera.TrackingState.Reason) -> String {
        switch r {
        case .initializing: return "init"
        case .excessiveMotion: return "motion"
        case .insufficientFeatures: return "features"
        case .relocalizing: return "reloc"
        @unknown default: return "state"
        }
    }

    private static func rotation(_ m: simd_float4x4) -> simd_quatf {
        simd_quatf(simd_float3x3(simd_make_float3(m.columns.0), simd_make_float3(m.columns.1), simd_make_float3(m.columns.2)))
    }

    private func r(_ v: Double, _ d: Int) -> Double {
        guard v.isFinite else { return 0 }
        let k = pow(10, Double(d))
        return (v * k).rounded() / k
    }

    private func pos(_ m: simd_float4x4) -> [Double] {
        [r(Double(m.columns.3.x), 4), r(Double(m.columns.3.y), 4), r(Double(m.columns.3.z), 4)]
    }

    private func quat(_ m: simd_float4x4) -> [Double] {
        let v = Self.rotation(m).vector
        return [r(Double(v.x), 4), r(Double(v.y), 4), r(Double(v.z), 4), r(Double(v.w), 4)]
    }
}
