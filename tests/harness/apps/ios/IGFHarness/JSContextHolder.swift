import JavaScriptCore

final class JSContextHolder {
    let context = JSContext()

    init() {
        context?.evaluateScript("var igfHarnessValue = 41; function igfHarnessAdd(x) { return x + 1; }")
    }
}
