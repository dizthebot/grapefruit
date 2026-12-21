import Foundation

final class ControlClient {
    static let shared = ControlClient()

    private var task: URLSessionWebSocketTask?
    private var log: ((String) -> Void)?

    func connect(url: String, log: @escaping (String) -> Void) {
        self.log = log
        task?.cancel(with: .goingAway, reason: nil)
        guard let endpoint = URL(string: url) else {
            log("invalid control url: \(url)")
            return
        }
        let task = URLSession.shared.webSocketTask(with: endpoint)
        self.task = task
        task.resume()
        log("control connecting: \(url)")
        send(hello())
        receive()
    }

    private func receive() {
        task?.receive { [weak self] result in
            guard let self else { return }
            switch result {
            case .success(.string(let text)):
                self.handle(text)
                self.receive()
            case .success:
                self.receive()
            case .failure(let error):
                self.log?("control failure: \(error.localizedDescription)")
            }
        }
    }

    private func handle(_ text: String) {
        guard let data = text.data(using: .utf8),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let type = json["type"] as? String else {
            log?("invalid control message")
            return
        }

        if type == "reset" {
            TriggerCases.reset()
            log?("reset")
        } else if type == "setControlFilter" {
            log?("control filter: \(json["value"] ?? "")")
        } else if type == "run", let id = json["id"] as? String {
            let params = json["params"] as? [String: Any] ?? [:]
            let caseId = params["caseId"] as? String ?? id
            do {
                let detail = try CaseRegistry.runThrowing(id: caseId, params: params)
                send(["type": "result", "id": id, "ok": true, "detail": detail])
            } catch {
                send(["type": "result", "id": id, "ok": false, "detail": String(describing: error)])
            }
        }
    }

    private func hello() -> [String: Any] {
        [
            "type": "hello",
            "platform": "ios",
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0",
            "capabilities": CaseRegistry.capabilities,
            "cases": CaseRegistry.cases
        ]
    }

    private func send(_ object: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: object),
              let text = String(data: data, encoding: .utf8) else { return }
        task?.send(.string(text)) { [weak self] error in
            if let error {
                self?.log?("send failed: \(error.localizedDescription)")
            }
        }
    }
}
