import AVFoundation
import CoreBluetooth
import CoreLocation
import Foundation
import HealthKit
import JavaScriptCore
import LocalAuthentication
import Photos
import Security
import SQLite3
import UIKit
import WebKit

enum TriggerCases {
    static func reset() {
        UserDefaults.standard.removeObject(forKey: "igf.token")
        try? FileManager.default.removeItem(at: fixtureDir())
    }

    static func rpcInventory() -> [String: Any] {
        let objc = HarnessObjC.fixtureEcho("inventory") ?? ""
        return [
            "bundle": Bundle.main.bundleIdentifier ?? "",
            "objc": objc
        ]
    }

    static func prepareStorage() -> [String: Any] {
        let dir = fixtureDir()
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        try? "hello from ios harness\n".write(to: dir.appendingPathComponent("sample.txt"), atomically: true, encoding: .utf8)
        try? Data([0, 1, 2, 3, 4, 5]).write(to: dir.appendingPathComponent("sample.bin"))
        UserDefaults.standard.set("ios-secret", forKey: "igf.token")
        createSqlite(at: dir.appendingPathComponent("harness.sqlite"))
        addKeychainItem()
        HTTPCookieStorage.shared.setCookie(HTTPCookie(properties: [
            .domain: "127.0.0.1",
            .path: "/",
            .name: "igf",
            .value: "cookie"
        ])!)
        return ["dir": dir.path]
    }

    static func uiWebJsc() -> [String: Any] {
        DispatchQueue.main.async {
            HarnessState.shared.viewController?.webView.loadHTMLString("<html><body>IGF WebView</body></html>", baseURL: nil)
        }
        let value = HarnessState.shared.viewController?.jsContext.context?.evaluateScript("igfHarnessAdd(41)")?.toInt32() ?? 0
        return ["js": value]
    }

    static func objcNative() -> [String: Any] {
        let obj = HarnessObjC.fixtureEcho("objc") ?? ""
        let inst = HarnessObjC().instanceEcho("objc") ?? ""
        let sum = igf_harness_add(2, 5)
        return ["objc": obj, "instance": inst, "sum": sum]
    }

    static func http(params: [String: Any]) -> [String: Any] {
        let base = params["baseUrl"] as? String ?? "http://127.0.0.1:47392"
        if let url = URL(string: "\(base)/urlsession") {
            URLSession.shared.dataTask(with: url).resume()
        }
        if let url = URL(string: "\(base)/upload") {
            var request = URLRequest(url: url)
            request.httpMethod = "POST"
            URLSession.shared.uploadTask(with: request, from: Data("igf-upload".utf8)) { _, _, _ in }.resume()
        }
        if let url = URL(string: "\(base)/download") {
            URLSession.shared.downloadTask(with: url) { _, _, _ in }.resume()
        }
        if let url = URL(string: "\(base)/nsurlconnection") {
            _ = try? NSURLConnection.sendSynchronousRequest(URLRequest(url: url), returning: nil)
        }
        if let url = URL(string: base.replacingOccurrences(of: "http", with: "ws") + "/ws") {
            let task = URLSession.shared.webSocketTask(with: url)
            task.resume()
            task.send(.string("igf-echo")) { error in
                guard error == nil else { return task.cancel() }
                task.receive { result in
                    guard case .success(.string("igf-echo")) = result else { return task.cancel() }
                    task.send(.data(Data([0, 1, 2, 255]))) { error in
                        guard error == nil else { return task.cancel() }
                        task.receive { _ in task.cancel(with: .normalClosure, reason: nil) }
                    }
                }
            }
        }
        return ["baseUrl": base]
    }

    static func crypto() -> [String: Any] {
        var bytes = [UInt8](repeating: 0, count: 32)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        let digest = igf_harness_sha256("igf") ?? ""
        addKeychainItem()
        return ["random": bytes.count, "digest": digest]
    }

    static func storageHooks() -> [String: Any] {
        UIPasteboard.general.string = "ios-clipboard-secret"
        let dir = fixtureDir()
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let file = dir.appendingPathComponent("hook-file.txt")
        FileManager.default.createFile(atPath: file.path, contents: Data("fileops".utf8))
        createSqlite(at: dir.appendingPathComponent("hooks.sqlite"))
        return ["file": file.path]
    }

    static func deviceBiometric() -> [String: Any] {
        let vendor = UIDevice.current.identifierForVendor?.uuidString ?? ""
        var error: NSError?
        let available = LAContext().canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error)
        return ["vendor": vendor, "biometric": available]
    }

    static func privacy() -> [String: Any] {
        _ = CLLocationManager.authorizationStatus()
        _ = AVCaptureDevice.authorizationStatus(for: .video)
        _ = AVCaptureDevice.authorizationStatus(for: .audio)
        _ = PHPhotoLibrary.authorizationStatus()
        _ = CBCentralManager(delegate: nil, queue: nil)
        if HKHealthStore.isHealthDataAvailable() {
            _ = HKHealthStore()
        }
        return ["ok": true]
    }

    static func xpcLifecycle() -> [String: Any] {
        NotificationCenter.default.post(name: UIApplication.didEnterBackgroundNotification, object: nil)
        NotificationCenter.default.post(name: UIApplication.willEnterForegroundNotification, object: nil)
        return ["posted": true]
    }

    private static func fixtureDir() -> URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("igf")
    }

    private static func createSqlite(at url: URL) {
        var db: OpaquePointer?
        if sqlite3_open(url.path, &db) == SQLITE_OK {
            sqlite3_exec(db, "create table if not exists items(id integer primary key, name text);", nil, nil, nil)
            sqlite3_exec(db, "insert into items(name) values('ios');", nil, nil, nil)
        }
        sqlite3_close(db)
    }

    private static func addKeychainItem() {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "dev.igf.harness",
            kSecAttrAccount as String: "token",
            kSecValueData as String: Data("ios-secret".utf8)
        ]
        SecItemDelete(query as CFDictionary)
        SecItemAdd(query as CFDictionary, nil)
    }
}
