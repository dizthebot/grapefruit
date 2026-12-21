package dev.igf.harness.android

class NativeFixtures {
    external fun nativeEcho(input: String): String
    external fun nativeAdd(a: Int, b: Int): Int

    companion object {
        init {
            System.loadLibrary("igfharness")
        }
    }
}
