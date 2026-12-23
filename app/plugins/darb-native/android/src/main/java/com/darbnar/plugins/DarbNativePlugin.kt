package com.darbnar.plugins

import android.Manifest
import android.content.ContentValues
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.KeyEvent
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.util.UUID

/**
 * إضافة ضرب نار الصغيرة. بتتنده من js/platform.js بس.
 *
 * الحفظ في الصور: الملف بيوصل قطع base64 (open ثم write كذا مرة ثم save)، عشان كليب دقيقة ممكن يبقى عشرات الميجا
 * ومايتحطّش في رسالة واحدة. أندرويد 10 وأحدث: MediaStore من غير أي إذن. أندرويد 8 و9: إذن التخزين
 * (WRITE_EXTERNAL_STORAGE بـmaxSdkVersion=28 في AndroidManifest بتاع التطبيق) بيتطلب أول مرة بس.
 *
 * زراير الصوت: MainActivity.dispatchKeyEvent بينده key(). لما keys({on:true}) (الإعداد مفتوح وإحنا في الماتش)
 * الزرار بيتبعت للعبة كـ«key» {down} ومابيوصلش للنظام، فالصوت مابيتغيّرش. غير كده النظام بياخده عادي.
 */
@CapacitorPlugin(
    name = "DarbNative",
    permissions = [Permission(alias = "storage", strings = [Manifest.permission.WRITE_EXTERNAL_STORAGE])]
)
class DarbNativePlugin : Plugin() {

    companion object {
        private const val ALBUM = "ضرب نار"

        @Volatile
        private var live: DarbNativePlugin? = null

        /** من MainActivity.dispatchKeyEvent. true = الزرار اتاخد للعبة والنظام مايشوفهوش. */
        @JvmStatic
        fun key(e: KeyEvent): Boolean = live?.onKey(e) ?: false
    }

    private val parts = HashMap<String, File>() // على خيط الإضافات بس
    private val held = HashSet<Int>() // زراير ضغطتها اتاخدت للعبة: رفعتها كمان للعبة، حتى لو المسك اتقفل في النص
    @Volatile
    private var keys = false

    override fun load() {
        live = this
        dir().listFiles()?.forEach { it.delete() } // قطع من مرة فاتت ماخلصتش
    }

    override fun handleOnDestroy() {
        if (live === this) live = null
    }

    // التطبيق راح الخلفية وزرار الصوت لسه مضغوط: الرفع بيروح للي قدّام (الرئيسية مثلًا) ومابيوصلناش،
    // فمن غير ده أول ضغطة بعد الرجوع كانت بتتحسب «تكرار» وتتبلع، لا ضرب ولا صوت. اللعبة نفسها بتسيب الضرب لوحدها
    // مع visibilitychange (js/ui/controls.js)، فمش محتاجين نبعت رفع
    override fun handleOnPause() {
        held.clear()
    }

    private fun dir() = File(context.cacheDir, "darb-save").apply { mkdirs() }

    // ---------- الحفظ في الصور ----------

    @PluginMethod
    fun open(call: PluginCall) {
        val ext = call.getString("ext", "bin")!!.filter { it in 'a'..'z' || it in 'A'..'Z' || it in '0'..'9' }.ifEmpty { "bin" }
        val id = UUID.randomUUID().toString()
        val f = File(dir(), "$id.$ext")
        try {
            if (!f.createNewFile()) throw IOException("exists")
        } catch (e: IOException) {
            call.reject("open failed", "FAILED")
            return
        }
        parts[id] = f
        call.resolve(JSObject().put("id", id))
    }

    @PluginMethod
    fun write(call: PluginCall) {
        val f = parts[call.getString("id", "")]
        val data = call.getString("data")
        if (f == null || data == null) {
            call.reject("no file", "FAILED")
            return
        }
        try {
            FileOutputStream(f, true).use { it.write(Base64.decode(data, Base64.DEFAULT)) }
            call.resolve()
        } catch (e: Exception) {
            call.reject("write failed", "FAILED")
        }
    }

    @PluginMethod
    fun drop(call: PluginCall) {
        parts.remove(call.getString("id", ""))?.delete()
        call.resolve()
    }

    @PluginMethod
    fun save(call: PluginCall) {
        if (!parts.containsKey(call.getString("id", ""))) {
            call.reject("no file", "FAILED")
            return
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "afterStorage")
            return
        }
        store(call)
    }

    @PermissionCallback
    private fun afterStorage(call: PluginCall) {
        if (getPermissionState("storage") != PermissionState.GRANTED) {
            parts.remove(call.getString("id", ""))?.delete()
            call.reject("denied", "DENIED")
            return
        }
        store(call)
    }

    private fun store(call: PluginCall) {
        val f = parts.remove(call.getString("id", ""))
        if (f == null) {
            call.reject("no file", "FAILED")
            return
        }
        val photo = call.getString("kind") == "photo"
        val name = call.getString("name", f.name)!!.replace(Regex("[/\\\\]"), "_")
        val mime = call.getString("mime", if (photo) "image/jpeg" else "video/mp4")!!
        try {
            val where = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) media(f, name, mime, photo) else legacy(f, name, mime, photo)
            call.resolve(JSObject().put("uri", where))
        } catch (e: Exception) {
            call.reject("save failed: ${e.message}", "FAILED")
        } finally {
            f.delete()
        }
    }

    // أندرويد 10 وأحدث: Pictures/ضرب نار للصور وMovies/ضرب نار للفيديو، ومن غير إذن
    private fun media(f: File, name: String, mime: String, photo: Boolean): String {
        val cr = context.contentResolver
        val to = if (photo) MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        else MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val v = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, name)
            put(MediaStore.MediaColumns.MIME_TYPE, mime)
            put(MediaStore.MediaColumns.RELATIVE_PATH, (if (photo) Environment.DIRECTORY_PICTURES else Environment.DIRECTORY_MOVIES) + "/" + ALBUM)
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = cr.insert(to, v) ?: throw IOException("insert")
        try {
            FileInputStream(f).use { input -> (cr.openOutputStream(uri) ?: throw IOException("stream")).use { input.copyTo(it, 1 shl 16) } }
        } catch (e: Exception) {
            cr.delete(uri, null, null)
            throw e
        }
        v.clear()
        v.put(MediaStore.MediaColumns.IS_PENDING, 0)
        cr.update(uri, v, null, null)
        return uri.toString()
    }

    // أندرويد 8 و9: نفس الفولدرات بالمسار، وبعدها الماسح يضيفها للمعرض
    @Suppress("DEPRECATION")
    private fun legacy(f: File, name: String, mime: String, photo: Boolean): String {
        val d = File(Environment.getExternalStoragePublicDirectory(if (photo) Environment.DIRECTORY_PICTURES else Environment.DIRECTORY_MOVIES), ALBUM)
        if (!d.isDirectory && !d.mkdirs()) throw IOException("mkdirs")
        var out = File(d, name)
        var i = 1
        while (out.exists()) out = File(d, "${i++}-$name")
        f.copyTo(out)
        MediaScannerConnection.scanFile(context, arrayOf(out.absolutePath), arrayOf(mime), null)
        return Uri.fromFile(out).toString()
    }

    // ---------- زراير الصوت ----------

    @PluginMethod
    fun keys(call: PluginCall) {
        keys = call.getBoolean("on", false) == true
        call.resolve()
    }

    private fun onKey(e: KeyEvent): Boolean {
        val c = e.keyCode
        if (c != KeyEvent.KEYCODE_VOLUME_UP && c != KeyEvent.KEYCODE_VOLUME_DOWN) return false
        return when (e.action) {
            KeyEvent.ACTION_DOWN -> when {
                c in held -> true // التكرار وإنت ماسك
                !keys -> false
                else -> { held.add(c); send(c, true); true }
            }
            KeyEvent.ACTION_UP -> if (held.remove(c)) { send(c, false); true } else false
            else -> c in held || keys
        }
    }

    private fun send(c: Int, down: Boolean) {
        notifyListeners("key", JSObject().put("down", down).put("key", if (c == KeyEvent.KEYCODE_VOLUME_UP) "up" else "down"))
    }
}
