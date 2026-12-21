import UIKit
import WebKit

final class HarnessViewController: UIViewController {
    private let control = UITextField()
    private let logView = UITextView()
    let webView = WKWebView(frame: .zero)
    let jsContext = JSContextHolder()

    override func viewDidLoad() {
        super.viewDidLoad()
        HarnessState.shared.viewController = self
        view.backgroundColor = .systemBackground
        control.borderStyle = .roundedRect
        control.text = "ws://127.0.0.1:47391/control"
        control.autocapitalizationType = .none
        control.autocorrectionType = .no

        let connect = UIButton(type: .system)
        connect.setTitle("Connect", for: .normal)
        connect.addTarget(self, action: #selector(connectTapped), for: .touchUpInside)

        let smoke = UIButton(type: .system)
        smoke.setTitle("Run local smoke", for: .normal)
        smoke.addTarget(self, action: #selector(smokeTapped), for: .touchUpInside)

        logView.isEditable = false
        webView.loadHTMLString("<html><body>IGF Harness</body></html>", baseURL: nil)

        let stack = UIStackView(arrangedSubviews: [control, connect, smoke, webView, logView])
        stack.axis = .vertical
        stack.spacing = 8
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)

        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 12),
            stack.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -12),
            stack.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 12),
            stack.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -12),
            webView.heightAnchor.constraint(equalToConstant: 240)
        ])
    }

    func connect(url: String) {
        control.text = url
        ControlClient.shared.connect(url: url) { [weak self] line in
            self?.append(line)
        }
    }

    func append(_ text: String) {
        DispatchQueue.main.async {
            self.logView.text.append("\(text)\n")
        }
    }

    @objc private func connectTapped() {
        connect(url: control.text ?? "ws://127.0.0.1:47391/control")
    }

    @objc private func smokeTapped() {
        _ = CaseRegistry.run(id: "ios_prepare_storage", params: [:])
        _ = CaseRegistry.run(id: "ios_storage_hooks", params: [:])
        append("local smoke complete")
    }
}

final class HarnessState {
    static let shared = HarnessState()
    weak var viewController: HarnessViewController?
}
