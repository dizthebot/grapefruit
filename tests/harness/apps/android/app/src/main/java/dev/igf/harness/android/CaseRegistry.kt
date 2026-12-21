package dev.igf.harness.android

import android.content.Context

object CaseRegistry {
    val capabilities = listOf(
        "sharedpref",
        "clipboard",
        "intent",
        "webview",
        "dynamic-dex",
        "tls",
        "crypto",
        "http",
        "native",
        "privacy",
    )

    val cases = listOf(
        "android_rpc_inventory",
        "android_prepare_files",
        "android_sharedpref",
        "android_ipc_hooks",
        "android_runtime_hooks",
        "android_crypto",
        "android_http",
        "android_native",
        "android_privacy",
    )

    fun run(context: Context, id: String, params: Map<String, Any?>): Map<String, Any?> {
        return when (id) {
            "android_rpc_inventory" -> TriggerCases.rpcInventory(context)
            "android_prepare_files" -> TriggerCases.prepareFiles(context)
            "android_sharedpref" -> TriggerCases.sharedPrefs(context)
            "android_ipc_hooks" -> TriggerCases.ipcHooks(context)
            "android_runtime_hooks" -> TriggerCases.runtimeHooks(context, params)
            "android_crypto" -> TriggerCases.crypto()
            "android_http" -> TriggerCases.http(params)
            "android_native" -> TriggerCases.native()
            "android_privacy" -> TriggerCases.privacy(context)
            else -> error("Unknown case: $id")
        }
    }
}
