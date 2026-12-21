#include <jni.h>
#include <string>
#include <android/log.h>

extern "C" JNIEXPORT jstring JNICALL
Java_dev_igf_harness_android_NativeFixtures_nativeEcho(JNIEnv *env, jobject, jstring input) {
    const char *chars = env->GetStringUTFChars(input, nullptr);
    std::string out = "native:";
    out += chars;
    env->ReleaseStringUTFChars(input, chars);
    __android_log_print(ANDROID_LOG_INFO, "IGFHarness", "%s", out.c_str());
    return env->NewStringUTF(out.c_str());
}

extern "C" JNIEXPORT jint JNICALL
Java_dev_igf_harness_android_NativeFixtures_nativeAdd(JNIEnv *, jobject, jint a, jint b) {
    return a + b;
}

extern "C" jint igf_harness_exported_add(jint a, jint b) {
    return a + b;
}
