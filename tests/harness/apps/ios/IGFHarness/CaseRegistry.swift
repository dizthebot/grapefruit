import Foundation

enum HarnessError: Error {
    case unknownCase(String)
}

enum CaseRegistry {
    static let capabilities = [
        "objc",
        "native",
        "http",
        "crypto",
        "fileops",
        "sqlite",
        "pasteboard",
        "deviceid",
        "biometric",
        "privacy",
        "xpc"
    ]

    static let cases = [
        "ios_rpc_inventory",
        "ios_prepare_storage",
        "ios_ui_web_jsc",
        "ios_objc_native",
        "ios_http",
        "ios_crypto",
        "ios_storage_hooks",
        "ios_device_biometric",
        "ios_privacy",
        "ios_xpc_lifecycle"
    ]

    static func run(id: String, params: [String: Any]) -> [String: Any] {
        (try? runThrowing(id: id, params: params)) ?? ["error": "failed"]
    }

    static func runThrowing(id: String, params: [String: Any]) throws -> [String: Any] {
        switch id {
        case "ios_rpc_inventory": return TriggerCases.rpcInventory()
        case "ios_prepare_storage": return TriggerCases.prepareStorage()
        case "ios_ui_web_jsc": return TriggerCases.uiWebJsc()
        case "ios_objc_native": return TriggerCases.objcNative()
        case "ios_http": return TriggerCases.http(params: params)
        case "ios_crypto": return TriggerCases.crypto()
        case "ios_storage_hooks": return TriggerCases.storageHooks()
        case "ios_device_biometric": return TriggerCases.deviceBiometric()
        case "ios_privacy": return TriggerCases.privacy()
        case "ios_xpc_lifecycle": return TriggerCases.xpcLifecycle()
        default: throw HarnessError.unknownCase(id)
        }
    }
}
