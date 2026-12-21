package dev.igf.harness.android

import android.content.Context
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject

object ControlClient {
    private val client = OkHttpClient()
    private var socket: WebSocket? = null

    fun connect(context: Context, url: String, log: (String) -> Unit) {
        socket?.close(1000, "reconnect")
        val request = Request.Builder().url(url).build()
        socket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                log("control connected: $url")
                webSocket.send(hello())
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                handle(context, webSocket, text, log)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                log("control failure: ${t.message}")
            }
        })
    }

    private fun handle(context: Context, webSocket: WebSocket, text: String, log: (String) -> Unit) {
        val msg = JSONObject(text)
        when (msg.optString("type")) {
            "reset" -> {
                TriggerCases.reset(context)
                log("reset")
            }
            "setControlFilter" -> log("control filter: ${msg.optString("value")}")
            "run" -> {
                val id = msg.getString("id")
                val params = msg.optJSONObject("params") ?: JSONObject()
                val caseId = params.optString("caseId", id)
                try {
                    val detail = CaseRegistry.run(context, caseId, params.toMap())
                    webSocket.send(JSONObject(mapOf("type" to "result", "id" to id, "ok" to true, "detail" to detail)).toString())
                } catch (ex: Throwable) {
                    webSocket.send(JSONObject(mapOf("type" to "result", "id" to id, "ok" to false, "detail" to (ex.message ?: ex.toString()))).toString())
                }
            }
        }
    }

    private fun hello(): String {
        return JSONObject(
            mapOf(
                "type" to "hello",
                "platform" to "android",
                "appVersion" to BuildConfig.VERSION_NAME,
                "capabilities" to CaseRegistry.capabilities,
                "cases" to CaseRegistry.cases,
            ),
        ).toString()
    }
}

private fun JSONObject.toMap(): Map<String, Any?> {
    val out = mutableMapOf<String, Any?>()
    keys().forEach { key -> out[key] = get(key) }
    return out
}
