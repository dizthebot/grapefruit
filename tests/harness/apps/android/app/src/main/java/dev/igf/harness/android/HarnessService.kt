package dev.igf.harness.android

import android.app.Service
import android.content.Intent
import android.os.IBinder
import android.util.Log

class HarnessService : Service() {
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        Log.i("IGFHarness", "service start ${intent?.getStringExtra("source")}")
        stopSelf(startId)
        return START_NOT_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
