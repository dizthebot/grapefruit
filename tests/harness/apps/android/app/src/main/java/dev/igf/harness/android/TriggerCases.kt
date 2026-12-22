package dev.igf.harness.android

import android.Manifest
import android.app.PendingIntent
import android.bluetooth.BluetoothAdapter
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.sqlite.SQLiteDatabase
import android.hardware.Sensor
import android.hardware.SensorManager
import android.hardware.camera2.CameraManager
import android.location.LocationManager
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.WebView
import com.android.volley.Request
import com.android.volley.toolbox.StringRequest
import com.android.volley.toolbox.Volley
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

object TriggerCases {
    fun reset(context: Context) {
        context.getSharedPreferences("igf", Context.MODE_PRIVATE).edit().clear().commit()
        File(context.filesDir, "igf").deleteRecursively()
    }

    fun rpcInventory(context: Context): Map<String, Any?> {
        val pm = context.packageManager
        val info = pm.getPackageInfo(context.packageName, 0)
        JavaFixtures.staticEcho("inventory")
        return mapOf("package" to info.packageName, "version" to info.versionName)
    }

    fun prepareFiles(context: Context): Map<String, Any?> {
        val dir = File(context.filesDir, "igf").apply { mkdirs() }
        File(dir, "sample.txt").writeText("hello from android harness\n")
        File(dir, "sample.bin").writeBytes(byteArrayOf(0, 1, 2, 3, 4, 5))
        val db = SQLiteDatabase.openOrCreateDatabase(File(dir, "harness.db"), null)
        db.execSQL("create table if not exists items(id integer primary key, name text)")
        db.insert("items", null, ContentValues().apply { put("name", "android") })
        db.close()
        return mapOf("dir" to dir.absolutePath)
    }

    fun sharedPrefs(context: Context): Map<String, Any?> {
        val prefs = context.getSharedPreferences("igf", Context.MODE_PRIVATE)
        prefs.edit().putString("token", "android-secret").putInt("count", 7).commit()
        return mapOf("token" to prefs.getString("token", null))
    }

    fun ipcHooks(context: Context): Map<String, Any?> {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("igf", "clipboard-secret"))

        context.sendBroadcast(Intent("dev.igf.harness.android.TEST").setPackage(context.packageName))
        context.startService(Intent(context, HarnessService::class.java).putExtra("source", "harness"))
        context.startActivity(Intent(context, SecondActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

        val pending = PendingIntent.getActivity(
            context,
            42,
            Intent(context, SecondActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        pending.send()
        return mapOf("ok" to true)
    }

    fun runtimeHooks(context: Context, params: Map<String, Any?>): Map<String, Any?> {
        JavaFixtures().throwAndCatch()
        runCatching { Runtime.getRuntime().exec(arrayOf("sh", "-c", "echo igf-harness")).waitFor() }
        HarnessApp.activity?.webView?.loadData("<html><body>igf webview</body></html>", "text/html", "utf-8")
        val url = params["url"] as? String ?: "https://example.com/"
        Thread {
            try {
                (URL(url).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 3000
                    readTimeout = 3000
                    inputStream.use { it.readBytes() }
                    disconnect()
                }
            } catch (_: Throwable) {
            }
        }.start()
        return mapOf("url" to url)
    }

    fun crypto(): Map<String, Any?> {
        val digest = MessageDigest.getInstance("SHA-256").digest("igf".toByteArray())
        val key = SecretKeySpec(ByteArray(16) { it.toByte() }, "AES")
        val cipher = Cipher.getInstance("AES/ECB/PKCS5Padding")
        cipher.init(Cipher.ENCRYPT_MODE, key)
        cipher.doFinal("secret".toByteArray())
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec("key".toByteArray(), "HmacSHA256"))
        mac.doFinal("message".toByteArray())
        SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
            .generateSecret(PBEKeySpec("pass".toCharArray(), "salt".toByteArray(), 1000, 128))
        KeyGenerator.getInstance("AES").generateKey()
        return mapOf("sha256" to digest.size)
    }

    fun http(params: Map<String, Any?>): Map<String, Any?> {
        val base = params["baseUrl"] as? String ?: "http://10.0.2.2:47392"
        val client = OkHttpClient()
        Thread {
            try {
                client.newCall(okhttp3.Request.Builder().url("$base/okhttp").post("body".toRequestBody("text/plain".toMediaType())).build()).execute().close()
                (URL("$base/urlconnection").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    inputStream.use { it.readBytes() }
                    disconnect()
                }
                val queue = Volley.newRequestQueue(HarnessApp.activity ?: return@Thread)
                queue.add(StringRequest(Request.Method.GET, "$base/volley", {}, {}))
                val request = okhttp3.Request.Builder().url(base.replaceFirst("http", "ws") + "/ws").build()
                client.newWebSocket(request, object : WebSocketListener() {
                    override fun onOpen(webSocket: WebSocket, response: Response) {
                        webSocket.send("igf-echo")
                    }

                    override fun onMessage(webSocket: WebSocket, text: String) {
                        if (text == "igf-echo") webSocket.close(1000, "echo complete")
                        else webSocket.cancel()
                    }
                })
            } catch (_: Throwable) {
            }
        }.start()
        return mapOf("baseUrl" to base)
    }

    fun native(): Map<String, Any?> {
        val native = NativeFixtures()
        return mapOf("echo" to native.nativeEcho("hello"), "sum" to native.nativeAdd(2, 5))
    }

    fun privacy(context: Context): Map<String, Any?> {
        val location = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
        runCatching { location.isProviderEnabled(LocationManager.GPS_PROVIDER) }
        val cameras = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
        runCatching { cameras.cameraIdList.toList() }
        val sensors = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
        sensors.getSensorList(Sensor.TYPE_ALL)
        runCatching { BluetoothAdapter.getDefaultAdapter()?.name }
        runCatching { Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID) }
        runCatching {
            if (Build.VERSION.SDK_INT < 31 || context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                MediaRecorder()
            }
        }
        return mapOf("ok" to true)
    }
}
