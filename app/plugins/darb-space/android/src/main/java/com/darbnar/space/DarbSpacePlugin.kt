package com.darbnar.space

import android.Manifest
import android.graphics.BitmapFactory
import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLContext
import android.opengl.EGLDisplay
import android.opengl.EGLSurface
import android.opengl.GLES11Ext
import android.opengl.GLES20
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.SystemClock
import android.util.Base64
import android.view.Surface
import android.webkit.WebView
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.WebViewListener
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.google.ar.core.Anchor
import com.google.ar.core.ArCoreApk
import com.google.ar.core.AugmentedImage
import com.google.ar.core.AugmentedImageDatabase
import com.google.ar.core.Config
import com.google.ar.core.Coordinates2d
import com.google.ar.core.Frame
import com.google.ar.core.Plane
import com.google.ar.core.Pose
import com.google.ar.core.Session
import com.google.ar.core.TrackingFailureReason
import com.google.ar.core.TrackingState
import com.google.ar.core.exceptions.CameraNotAvailableException
import com.google.ar.core.exceptions.ImageInsufficientQualityException
import com.google.ar.core.exceptions.NotYetAvailableException
import com.google.ar.core.exceptions.SessionPausedException
import com.google.ar.core.exceptions.UnavailableApkTooOldException
import com.google.ar.core.exceptions.UnavailableArcoreNotInstalledException
import com.google.ar.core.exceptions.UnavailableDeviceNotCompatibleException
import com.google.ar.core.exceptions.UnavailableSdkTooOldException
import com.google.ar.core.exceptions.UnavailableUserDeclinedInstallationException
import java.nio.ByteOrder
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.round
import kotlin.math.sqrt

/**
 * معمل مكان الموبايل (WHO_PLAN 12، م0). بتتنده من space.html بس، واللعبة مابتنادهاش.
 *
 * ARCore بياخد الكاميرا الخلفية. الصورة مابتترسمش ولا بتطلع من هنا: ARCore بيكتبها في texture على سياق GL برّه الشاشة
 * (pbuffer 1×1) على خيط لوحده، واللي بيطلع للصفحة أرقام بس: مكان الموبايل واتجاهه، وحالة التتبع، و«علامة البداية»، والأرضيات، والعمق عند نقطة.
 *
 * الإحداثيات زي ARCore: بالمتر، Y لفوق (عكس الجاذبية)، والكاميرا بتبص ناحية -Z. الاتجاه quaternion [x,y,z,w].
 * «p» و«q» للموبايل: getDisplayOrientedPose (زي الشاشة). العلامة: X يمين الصورة، Z لتحت الصورة، Y طالع من الورقة.
 *
 * الأحداث: «frame» كل كادر (حوالي 30 في الثانية)، و«state» لما حاجة تقع (الكاميرا راحت مثلًا).
 * الموبايل اللي مالوش ARCore: check() بيقول السبب ومفيش حاجة بتقع، والتطبيق كله شغّال عادي.
 */
@CapacitorPlugin(
    name = "DarbSpace",
    permissions = [Permission(alias = "camera", strings = [Manifest.permission.CAMERA])]
)
class DarbSpacePlugin : Plugin() {

    companion object {
        private const val MARKER = "start"
        private const val KEEP_MS = 1500.0 // mark() بياخد متوسط آخر ثانية ونص من «شايف العلامة كاملة»
        private const val MIN_SEEN = 8
    }

    private class Seen(val t: Double, val p: FloatArray, val q: FloatArray)
    private class Flat(val type: String, val p: FloatArray, val q: FloatArray, val w: Float, val d: Float, val area: Float, val y: Float, val poly: FloatArray)

    private var thread: HandlerThread? = null
    private var h: Handler? = null
    private val main = Handler(Looper.getMainLooper())

    // على الخيط بتاعنا بس
    private var session: Session? = null
    private var gl: Gl? = null
    private var origin: Anchor? = null
    private val seen = ArrayDeque<Seen>()
    private var depthOn = false
    private var frames = 0
    private var errors = 0
    private var geoSet: IntArray? = null
    private val vin = FloatArray(2)
    private val vout = FloatArray(2)

    @Volatile private var live = false // فيه جلسة شغّالة
    @Volatile private var paused = false // التطبيق في الخلفية
    @Volatile private var aimX = .5f
    @Volatile private var aimY = .5f
    @Volatile private var geo = intArrayOf(Surface.ROTATION_90, 1920, 1080) // الدوران والعرض والطول، من خيط الواجهة
    @Volatile private var flats: List<Flat> = emptyList()

    override fun load() {
        // الصفحة اتقفلت أو اتغيّرت (رجوع للعبة مثلًا): الكاميرا ترجع للعبة على طول
        bridge.addWebViewListener(object : WebViewListener() {
            override fun onPageStarted(webView: WebView) {
                if (live || session != null) h?.post { close() }
            }
        })
    }

    override fun handleOnPause() {
        paused = true
        h?.post { try { session?.pause() } catch (_: Throwable) { } }
    }

    override fun handleOnResume() {
        if (!paused) return
        paused = false
        h?.post {
            val s = session ?: return@post
            try {
                s.resume()
                go()
            } catch (e: Throwable) {
                live = false
                state("camera")
            }
        }
    }

    override fun handleOnDestroy() {
        h?.post { close() }
        thread?.quitSafely()
    }

    private fun worker(): Handler = h ?: HandlerThread("darb-space").let { t -> t.start(); thread = t; Handler(t.looper).also { h = it } }

    // ---------- الموبايل بيدعم؟ ----------

    @PluginMethod
    fun check(call: PluginCall) {
        val out = JSObject().put("platform", "android").put("sdk", Build.VERSION.SDK_INT).put("apk", apk())
        val done = AtomicBoolean(false)
        val end = { a: String, ok: Boolean, why: String, install: Boolean ->
            if (done.compareAndSet(false, true)) call.resolve(out.put("arcore", a).put("ok", ok).put("why", why).put("install", install))
        }
        main.post {
            try {
                ArCoreApk.getInstance().checkAvailabilityAsync(context) { a ->
                    val why = when (a) {
                        ArCoreApk.Availability.SUPPORTED_INSTALLED -> ""
                        ArCoreApk.Availability.SUPPORTED_NOT_INSTALLED -> "install"
                        ArCoreApk.Availability.SUPPORTED_APK_TOO_OLD -> "update"
                        ArCoreApk.Availability.UNSUPPORTED_DEVICE_NOT_CAPABLE -> "device"
                        else -> "unknown"
                    }
                    end(a.name, a == ArCoreApk.Availability.SUPPORTED_INSTALLED, why, why == "install" || why == "update")
                }
            } catch (e: Throwable) {
                end(e.javaClass.simpleName, false, "error", false)
            }
        }
        main.postDelayed({ end("TIMEOUT", false, "unknown", false) }, 12000)
    }

    // نسخة «Google Play Services for AR» المتسطّبة (للتقرير بس)
    private fun apk(): String = try {
        context.packageManager.getPackageInfo("com.google.ar.core", 0).versionName ?: ""
    } catch (_: Throwable) {
        ""
    }

    @PluginMethod
    fun install(call: PluginCall) {
        val act = activity ?: return call.reject("no activity", "FAILED")
        main.post {
            try {
                val st = ArCoreApk.getInstance().requestInstall(act, true)
                call.resolve(JSObject().put("status", if (st == ArCoreApk.InstallStatus.INSTALLED) "installed" else "requested"))
            } catch (e: UnavailableDeviceNotCompatibleException) {
                call.reject("device", "DEVICE")
            } catch (e: UnavailableUserDeclinedInstallationException) {
                call.reject("declined", "DECLINED")
            } catch (e: Throwable) {
                call.reject(e.javaClass.simpleName, "FAILED")
            }
        }
    }

    // ---------- الجلسة ----------

    /** marker: PNG base64 لعلامة البداية (الصفحة بترسمها). width: عرضها الحقيقي بالمتر. planes وdepth: افتراضيًا شغّالين. */
    @PluginMethod
    fun start(call: PluginCall) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "afterCamera")
            return
        }
        begin(call)
    }

    @PermissionCallback
    private fun afterCamera(call: PluginCall) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            call.reject("camera denied", "DENIED")
            return
        }
        begin(call)
    }

    private fun begin(call: PluginCall) {
        val marker = call.getString("marker")
        val width = (call.getDouble("width") ?: 0.0).toFloat()
        val planes = call.getBoolean("planes", true) == true
        val depth = call.getBoolean("depth", true) == true
        readGeo()
        worker().post { open(call, marker, width, planes, depth) }
    }

    private fun open(call: PluginCall, marker: String?, width: Float, planes: Boolean, depth: Boolean) {
        close()
        val s = try {
            Session(context)
        } catch (e: UnavailableArcoreNotInstalledException) {
            return call.reject("install", "INSTALL")
        } catch (e: UnavailableApkTooOldException) {
            return call.reject("update", "UPDATE")
        } catch (e: UnavailableSdkTooOldException) {
            return call.reject("sdk", "SDK")
        } catch (e: UnavailableDeviceNotCompatibleException) {
            return call.reject("device", "DEVICE")
        } catch (e: Throwable) {
            return call.reject(e.javaClass.simpleName, "FAILED")
        }
        val cfg = Config(s)
            .setUpdateMode(Config.UpdateMode.BLOCKING)
            .setFocusMode(Config.FocusMode.AUTO)
            .setLightEstimationMode(Config.LightEstimationMode.DISABLED)
            .setPlaneFindingMode(if (planes) Config.PlaneFindingMode.HORIZONTAL_AND_VERTICAL else Config.PlaneFindingMode.DISABLED)
        depthOn = depth && s.isDepthModeSupported(Config.DepthMode.AUTOMATIC)
        cfg.setDepthMode(if (depthOn) Config.DepthMode.AUTOMATIC else Config.DepthMode.DISABLED)
        var mk = "none"
        if (!marker.isNullOrEmpty()) {
            mk = try {
                val bytes = Base64.decode(marker.substringAfter(','), Base64.DEFAULT)
                val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: throw IllegalArgumentException("png")
                val db = AugmentedImageDatabase(s)
                if (width > .01f) db.addImage(MARKER, bmp, width) else db.addImage(MARKER, bmp)
                cfg.setAugmentedImageDatabase(db)
                "ok"
            } catch (e: ImageInsufficientQualityException) {
                "weak" // ARCore شايف الصورة فقيرة في التفاصيل: الجلسة تكمّل من غير علامة
            } catch (e: Throwable) {
                "bad"
            }
        }
        try {
            s.configure(cfg)
        } catch (e: Throwable) {
            depthOn = false
            cfg.setDepthMode(Config.DepthMode.DISABLED)
            try {
                s.configure(cfg)
            } catch (e2: Throwable) {
                s.close()
                return call.reject("config " + e2.javaClass.simpleName, "CONFIG")
            }
        }
        val g = try {
            Gl()
        } catch (e: Throwable) {
            s.close()
            return call.reject("gl " + (e.message ?: ""), "GL")
        }
        s.setCameraTextureName(g.tex)
        geoSet = null
        applyGeo(s)
        try {
            s.resume()
        } catch (e: Throwable) {
            g.release()
            s.close()
            return call.reject(if (e is CameraNotAvailableException) "camera busy" else e.javaClass.simpleName, "CAMERA")
        }
        session = s
        gl = g
        frames = 0
        errors = 0
        live = true
        call.resolve(JSObject().put("ok", true).put("depth", depthOn).put("marker", mk).put("planes", planes).put("apk", apk()))
        go()
    }

    private fun go() {
        val w = h ?: return
        w.removeCallbacks(loop)
        if (live && !paused) w.post(loop)
    }

    private val loop: Runnable = object : Runnable {
        override fun run() {
            val s = session ?: return
            if (!live || paused) return
            try {
                if (frames % 30 == 0) readGeo()
                applyGeo(s)
                val f = s.update() // BLOCKING: بيستنى الكادر الجاي (سرعة الكاميرا)
                frame(s, f, SystemClock.elapsedRealtimeNanos())
                errors = 0
            } catch (e: SessionPausedException) {
                return // handleOnResume بيرجّعها
            } catch (e: CameraNotAvailableException) {
                live = false
                state("camera")
                return
            } catch (e: Throwable) {
                if (++errors > 30) {
                    live = false
                    state("error " + e.javaClass.simpleName)
                    return
                }
            }
            h?.post(this)
        }
    }

    private fun frame(s: Session, f: Frame, t0: Long) {
        val cam = f.camera
        val st = cam.trackingState
        val ms = f.timestamp / 1e6
        val o = JSObject().put("t", r(ms, 1)).put("track", name(st)).put("why", why(cam.trackingFailureReason))
        if (st == TrackingState.TRACKING) {
            val p = cam.displayOrientedPose
            o.put("p", arr(p.translation)).put("q", arr(p.rotationQuaternion))
        }
        for (img in s.getAllTrackables(AugmentedImage::class.java)) {
            if (img.name != MARKER || img.trackingState == TrackingState.STOPPED) continue
            val c = img.centerPose
            val full = img.trackingState == TrackingState.TRACKING && img.trackingMethod == AugmentedImage.TrackingMethod.FULL_TRACKING
            if (full) seen.addLast(Seen(ms, c.translation, c.rotationQuaternion))
            o.put("m", JSObject().put("state", name(img.trackingState)).put("full", full).put("p", arr(c.translation)).put("q", arr(c.rotationQuaternion)).put("w", r(img.extentX.toDouble(), 3)).put("h", r(img.extentZ.toDouble(), 3)))
        }
        while (seen.isNotEmpty() && (ms - seen.first().t > KEEP_MS || seen.size > 90)) seen.removeFirst()
        origin?.let { a ->
            val ap = a.pose
            o.put("o", JSObject().put("p", arr(ap.translation)).put("q", arr(ap.rotationQuaternion)).put("track", name(a.trackingState)))
        }
        if (depthOn && st == TrackingState.TRACKING) depthAt(f)?.let { o.put("d", r(it, 3)) }
        if (frames++ % 15 == 0) flats = snapPlanes(s)
        o.put("n", flats.size)
        o.put("ms", r((SystemClock.elapsedRealtimeNanos() - t0) / 1e6, 1)) // شغلنا على الكادر (من غير انتظار الكاميرا)
        notifyListeners("frame", o)
    }

    // العمق عند نقطة واحدة على الشاشة (0..1 من فوق على الشمال): بالمتر، أو null لو مش معروف
    private fun depthAt(f: Frame): Double? = try {
        f.acquireDepthImage16Bits().use { img ->
            vin[0] = aimX
            vin[1] = aimY
            f.transformCoordinates2d(Coordinates2d.VIEW_NORMALIZED, vin, Coordinates2d.IMAGE_NORMALIZED, vout)
            val x = (vout[0] * img.width).toInt().coerceIn(0, img.width - 1)
            val y = (vout[1] * img.height).toInt().coerceIn(0, img.height - 1)
            val pl = img.planes[0]
            val mm = pl.buffer.order(ByteOrder.LITTLE_ENDIAN).getShort(x * pl.pixelStride + y * pl.rowStride).toInt() and 0xFFFF
            if (mm == 0) null else mm / 1000.0
        }
    } catch (e: NotYetAvailableException) {
        null
    } catch (e: Throwable) {
        null
    }

    private fun snapPlanes(s: Session): List<Flat> = s.getAllTrackables(Plane::class.java)
        .filter { it.trackingState == TrackingState.TRACKING && it.subsumedBy == null }
        .map { pl ->
            val c = pl.centerPose
            val poly = pl.polygon
            val n = poly.limit() / 2
            val step = max(1, n / 48) // لحد 48 نقطة للأرضية الواحدة
            val pts = ArrayList<Float>()
            var area = 0f
            for (i in 0 until n) {
                val x0 = poly.get(2 * i)
                val z0 = poly.get(2 * i + 1)
                val x1 = poly.get(2 * ((i + 1) % n))
                val z1 = poly.get(2 * ((i + 1) % n) + 1)
                area += x0 * z1 - x1 * z0
                if (i % step == 0) {
                    val w = c.transformPoint(floatArrayOf(x0, 0f, z0))
                    pts.add(w[0]); pts.add(w[1]); pts.add(w[2])
                }
            }
            val type = when (pl.type) {
                Plane.Type.HORIZONTAL_UPWARD_FACING -> "up"
                Plane.Type.HORIZONTAL_DOWNWARD_FACING -> "down"
                else -> "wall"
            }
            Flat(type, c.translation, c.rotationQuaternion, pl.extentX, pl.extentZ, abs(area) / 2, c.ty(), pts.toFloatArray())
        }
        .sortedByDescending { it.area }
        .take(32)

    // ---------- علامة البداية ----------

    /** بيثبّت «نقطة الأصل» على متوسط مكان العلامة في آخر ثانية ونص (anchor في خريطة الموبايل). */
    @PluginMethod
    fun mark(call: PluginCall) {
        val w = h ?: return call.reject("not started", "IDLE")
        w.post {
            val s = session
            if (s == null || !live) return@post call.reject("not started", "IDLE")
            if (seen.size < MIN_SEEN) return@post call.reject("marker not seen", "NOMARKER")
            val all = seen.toList()
            val n = all.size
            val mp = FloatArray(3)
            for (x in all) for (i in 0..2) mp[i] += x.p[i] / n
            val q0 = all.last().q
            val mq = FloatArray(4)
            for (x in all) {
                val sg = if (dot(x.q, q0) < 0) -1f else 1f
                for (i in 0..3) mq[i] += sg * x.q[i]
            }
            val len = sqrt(dot(mq, mq))
            for (i in 0..3) mq[i] /= len
            var sum = 0.0
            var ang = 0.0
            for (x in all) {
                var d2 = 0.0
                for (i in 0..2) d2 += ((x.p[i] - mp[i]) * (x.p[i] - mp[i])).toDouble()
                sum += d2
                ang = max(ang, Math.toDegrees(2 * acos(min(1.0, abs(dot(x.q, mq).toDouble())))))
            }
            origin?.detach()
            origin = s.createAnchor(Pose(mp, mq))
            call.resolve(JSObject().put("ok", true).put("n", n).put("spread", r(sqrt(sum / n), 4)).put("ang", r(ang, 2)).put("p", arr(mp)).put("q", arr(mq)))
        }
    }

    @PluginMethod
    fun unmark(call: PluginCall) {
        val w = h ?: return call.resolve()
        w.post {
            origin?.detach()
            origin = null
            call.resolve()
        }
    }

    /** النقطة اللي العمق بيتقاس عندها: 0..1 من فوق على الشمال (الافتراضي نص الشاشة، مكان العلامة). */
    @PluginMethod
    fun aim(call: PluginCall) {
        aimX = (call.getFloat("x") ?: .5f).coerceIn(0f, 1f)
        aimY = (call.getFloat("y") ?: .5f).coerceIn(0f, 1f)
        call.resolve()
    }

    /** الأرضيات والحيطان اللي ARCore لاقاها (لحد 32، الأكبر الأول). poly: نقط الحدود في خريطة الموبايل [x,y,z,...]. */
    @PluginMethod
    fun planes(call: PluginCall) {
        val list = JSArray()
        for (f in flats) list.put(JSObject().put("type", f.type).put("p", arr(f.p)).put("q", arr(f.q)).put("w", r(f.w.toDouble(), 3)).put("d", r(f.d.toDouble(), 3)).put("area", r(f.area.toDouble(), 3)).put("y", r(f.y.toDouble(), 3)).put("poly", arr(f.poly)))
        call.resolve(JSObject().put("list", list))
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        val w = h ?: return call.resolve()
        w.post {
            close()
            call.resolve()
        }
    }

    // على الخيط بتاعنا بس
    private fun close() {
        live = false
        h?.removeCallbacks(loop)
        try { origin?.detach() } catch (_: Throwable) { }
        origin = null
        session?.let {
            try { it.pause() } catch (_: Throwable) { }
            try { it.close() } catch (_: Throwable) { }
        }
        session = null
        gl?.release()
        gl = null
        seen.clear()
        flats = emptyList()
    }

    private fun state(why: String) = notifyListeners("state", JSObject().put("state", why))

    // ---------- الشاشة ----------

    private fun readGeo() {
        val act = activity ?: return
        main.post {
            val v = bridge?.webView
            val rot = if (Build.VERSION.SDK_INT >= 30) act.display?.rotation ?: Surface.ROTATION_90 else @Suppress("DEPRECATION") act.windowManager.defaultDisplay.rotation
            geo = intArrayOf(rot, max(1, v?.width ?: 1), max(1, v?.height ?: 1))
        }
    }

    private fun applyGeo(s: Session) {
        val g = geo
        if (geoSet?.contentEquals(g) == true) return
        s.setDisplayGeometry(g[0], g[1], g[2])
        geoSet = g
    }

    // ---------- أرقام ----------

    private fun r(v: Double, d: Int): Double {
        if (!v.isFinite()) return 0.0
        val k = when (d) { 1 -> 10.0; 2 -> 100.0; 3 -> 1000.0; else -> 10000.0 }
        return round(v * k) / k
    }

    private fun arr(v: FloatArray): JSArray = JSArray().apply { for (x in v) put(r(x.toDouble(), 4)) }

    private fun dot(a: FloatArray, b: FloatArray): Float {
        var s = 0f
        for (i in a.indices) s += a[i] * b[i]
        return s
    }

    private fun name(t: TrackingState) = when (t) {
        TrackingState.TRACKING -> "tracking"
        TrackingState.PAUSED -> "paused"
        else -> "stopped"
    }

    private fun why(r: TrackingFailureReason) = when (r) {
        TrackingFailureReason.NONE -> ""
        TrackingFailureReason.INSUFFICIENT_LIGHT -> "light"
        TrackingFailureReason.EXCESSIVE_MOTION -> "motion"
        TrackingFailureReason.INSUFFICIENT_FEATURES -> "features"
        TrackingFailureReason.CAMERA_UNAVAILABLE -> "camera"
        else -> "state"
    }

    // سياق GL برّه الشاشة: ARCore محتاج texture يكتب فيه الكاميرا، وإحنا مابنرسمهوش
    private class Gl {
        private val dpy: EGLDisplay = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
        private var ctx: EGLContext = EGL14.EGL_NO_CONTEXT
        private var surf: EGLSurface = EGL14.EGL_NO_SURFACE
        var tex = 0
            private set

        init {
            try {
                val v = IntArray(2)
                check(EGL14.eglInitialize(dpy, v, 0, v, 1)) { "init" }
                val cfgs = arrayOfNulls<EGLConfig>(1)
                val num = IntArray(1)
                val want = intArrayOf(
                    EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_PBUFFER_BIT,
                    EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8, EGL14.EGL_NONE
                )
                check(EGL14.eglChooseConfig(dpy, want, 0, cfgs, 0, 1, num, 0) && num[0] > 0) { "config" }
                ctx = EGL14.eglCreateContext(dpy, cfgs[0], EGL14.EGL_NO_CONTEXT, intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0)
                check(ctx != EGL14.EGL_NO_CONTEXT) { "context" }
                surf = EGL14.eglCreatePbufferSurface(dpy, cfgs[0], intArrayOf(EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE), 0)
                check(surf != EGL14.EGL_NO_SURFACE) { "surface" }
                check(EGL14.eglMakeCurrent(dpy, surf, surf, ctx)) { "current" }
                val t = IntArray(1)
                GLES20.glGenTextures(1, t, 0)
                tex = t[0]
                GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex)
                GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
                GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
                GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
                GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
            } catch (e: Throwable) {
                drop()
                throw e
            }
        }

        fun release() {
            try { GLES20.glDeleteTextures(1, intArrayOf(tex), 0) } catch (_: Throwable) { }
            drop()
        }

        private fun drop() {
            EGL14.eglMakeCurrent(dpy, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
            if (surf != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(dpy, surf)
            if (ctx != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(dpy, ctx)
            surf = EGL14.EGL_NO_SURFACE
            ctx = EGL14.EGL_NO_CONTEXT
            EGL14.eglReleaseThread()
        }
    }
}
