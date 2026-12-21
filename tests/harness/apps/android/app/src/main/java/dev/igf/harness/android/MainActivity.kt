package dev.igf.harness.android

import android.app.Activity
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebView
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class MainActivity : Activity() {
    private lateinit var log: TextView
    lateinit var webView: WebView
        private set

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        HarnessApp.activity = this
        webView = WebView(this)
        log = TextView(this)

        val control = EditText(this).apply {
            hint = "ws://127.0.0.1:47391/control"
            setText(controlUrlFromIntent() ?: "ws://127.0.0.1:47391/control")
        }
        val connect = Button(this).apply {
            text = "Connect"
            setOnClickListener {
                ControlClient.connect(this@MainActivity, control.text.toString()) { append(it) }
            }
        }
        val runSmoke = Button(this).apply {
            text = "Run local smoke"
            setOnClickListener {
                CaseRegistry.run(this@MainActivity, "android_prepare_files", emptyMap())
                CaseRegistry.run(this@MainActivity, "android_sharedpref", emptyMap())
                append("local smoke complete")
            }
        }

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(control)
            addView(connect)
            addView(runSmoke)
            addView(webView, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 320))
            addView(log)
        }
        setContentView(ScrollView(this).apply { addView(body) })

        ControlClient.connect(this, control.text.toString()) { append(it) }
    }

    override fun onNewIntent(intent: android.content.Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        controlUrlFromIntent()?.let {
            ControlClient.connect(this, it) { append(it) }
        }
    }

    private fun append(text: String) {
        runOnUiThread {
            log.append("$text\n")
        }
    }

    private fun controlUrlFromIntent(): String? {
        return intent.getStringExtra("control_url") ?: intent.data?.getQueryParameter("url")
    }
}
