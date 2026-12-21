package dev.igf.harness.android

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

class HarnessReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Log.i("IGFHarness", "received ${intent.action}")
    }
}
