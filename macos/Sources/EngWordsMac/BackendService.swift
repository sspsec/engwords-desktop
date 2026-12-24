import Foundation
import AVFoundation
import AppKit

enum BackendError: LocalizedError {
    case notReady
    case serverError(String)
    case pythonNotFound
    case backendScriptNotFound
    case invalidResponse

    var errorDescription: String? {
        switch self {
        case .notReady: return "核心引擎尚未就绪，请稍候重试"
        case .serverError(let msg): return msg
        case .pythonNotFound: return "未找到 Python 3 环境，请先安装 Python 3.9+"
        case .backendScriptNotFound: return "未找到内置词库引擎文件"
        case .invalidResponse: return "返回数据格式异常"
        }
    }
}

final class AudioEngine: NSObject, AVAudioPlayerDelegate {
    static let shared = AudioEngine()

    private var player: AVAudioPlayer?
    private var effectPlayer: AVAudioPlayer?
    private let synthesizer = AVSpeechSynthesizer()
    private var soundDir: URL?

    func configure(soundDir: URL?) {
        self.soundDir = soundDir
    }

    func playSoundEffect(_ name: String, enabled: Bool) {
        guard enabled, let dir = soundDir else { return }
        let candidates = ["\(name).wav", "\(name).mp3"]
        for file in candidates {
            let url = dir.appendingPathComponent(file)
            if FileManager.default.fileExists(atPath: url.path) {
                DispatchQueue.global(qos: .userInteractive).async {
                    if let p = try? AVAudioPlayer(contentsOf: url) {
                        p.volume = name == "right" || name == "wrong" ? 0.6 : 0.35
                        p.prepareToPlay()
                        DispatchQueue.main.async {
                            self.effectPlayer = p
                            p.play()
                        }
                    }
                }
                return
            }
        }
    }

    func speak(text: String, accent: String, rate: Double, baseURL: URL?) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }

        if let baseURL = baseURL {
            var comps = URLComponents(url: baseURL.appendingPathComponent("api/audio"), resolvingAgainstBaseURL: false)
            comps?.queryItems = [
                URLQueryItem(name: "t", value: trimmed),
                URLQueryItem(name: "a", value: accent)
            ]
            if let url = comps?.url {
                var req = URLRequest(url: url, timeoutInterval: 4.0)
                req.cachePolicy = .returnCacheDataElseLoad
                URLSession.shared.dataTask(with: req) { [weak self] data, resp, _ in
                    if let http = resp as? HTTPURLResponse, http.statusCode == 200,
                       let data = data, !data.isEmpty,
                       let p = try? AVAudioPlayer(data: data) {
                        p.enableRate = true
                        p.rate = Float(max(0.6, min(1.5, rate)))
                        p.prepareToPlay()
                        DispatchQueue.main.async {
                            self?.player = p
                            p.play()
                        }
                    } else {
                        DispatchQueue.main.async {
                            self?.speakOffline(text: trimmed, accent: accent, rate: rate)
                        }
                    }
                }.resume()
                return
            }
        }

        speakOffline(text: trimmed, accent: accent, rate: rate)
    }

    /// 离线系统发音兜底（断网或有道接口不可用时自动切换）
    func speakOffline(text: String, accent: String, rate: Double) {
        if synthesizer.isSpeaking {
            synthesizer.stopSpeaking(at: .immediate)
        }
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = AVSpeechSynthesisVoice(language: accent == "us" ? "en-US" : "en-GB")
        utterance.rate = Float(max(0.35, min(0.62, 0.48 * rate)))
        synthesizer.speak(utterance)
    }
}

final class BackendService {
    static let shared = BackendService()

    private(set) var baseURL: URL?
    private var process: Process?
    private let session: URLSession
    private var isStarting = false
    private let decoder = JSONDecoder()

    private init() {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 15
        config.timeoutIntervalForResource = 30
        self.session = URLSession(configuration: config)
    }

    private func findPython() -> String? {
        let candidates = [
            "/usr/bin/python3",
            "/opt/homebrew/bin/python3",
            "/usr/local/bin/python3",
            NSHomeDirectory() + "/.pyenv/shims/python3"
        ]
        for path in candidates {
            if FileManager.default.isExecutableFile(atPath: path) {
                return path
            }
        }
        return nil
    }

    private func findBackendRoot() -> URL? {
        // 1. 优先使用 .app/Contents/Resources/backend
        if let res = Bundle.main.resourceURL?.appendingPathComponent("backend"),
           FileManager.default.fileExists(atPath: res.appendingPathComponent("server.py").path) {
            return res
        }
        // 2. 开发调试时回退到 scratch/engWords
        let devPath = URL(fileURLWithPath: "/Users/spe4r/.gemini/antigravity/scratch/engWords")
        if FileManager.default.fileExists(atPath: devPath.appendingPathComponent("server.py").path) {
            return devPath
        }
        return nil
    }

    var dataDirectory: URL {
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let dir = appSupport.appendingPathComponent("EngWords", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    func startIfNeeded() async throws -> URL {
        if let url = baseURL, await ping(url: url) {
            return url
        }
        guard !isStarting else {
            for _ in 0..<60 {
                try await Task.sleep(nanoseconds: 150_000_000)
                if let url = baseURL, await ping(url: url) {
                    return url
                }
            }
            throw BackendError.notReady
        }
        isStarting = true
        defer { isStarting = false }

        // 先检测本地 8765..8774 是否已有同根实例在运行
        for port in 8765..<8775 {
            let candidate = URL(string: "http://127.0.0.1:\(port)")!
            if await ping(url: candidate) {
                self.baseURL = candidate
                if let root = findBackendRoot() {
                    await AudioEngine.shared.configure(soundDir: root.appendingPathComponent("web/sound"))
                }
                return candidate
            }
        }

        guard let pythonPath = findPython() else {
            throw BackendError.pythonNotFound
        }
        guard let root = findBackendRoot() else {
            throw BackendError.backendScriptNotFound
        }

        await AudioEngine.shared.configure(soundDir: root.appendingPathComponent("web/sound"))

        let port = pickFreePort(from: 8765..<8775) ?? 8765
        let serverURL = URL(string: "http://127.0.0.1:\(port)")!

        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: pythonPath)
        proc.arguments = [root.appendingPathComponent("server.py").path, "--port", "\(port)"]
        proc.currentDirectoryURL = root

        var env = ProcessInfo.processInfo.environment
        env["WORDS_DATA"] = dataDirectory.path
        env["PYTHONUNBUFFERED"] = "1"
        proc.environment = env

        let devNull = FileHandle.nullDevice
        proc.standardOutput = devNull
        proc.standardError = devNull

        try proc.run()
        self.process = proc

        for _ in 0..<100 {
            if await ping(url: serverURL) {
                self.baseURL = serverURL
                return serverURL
            }
            if !proc.isRunning {
                break
            }
            try await Task.sleep(nanoseconds: 120_000_000)
        }

        throw BackendError.notReady
    }

    private func pickFreePort(from range: Range<Int>) -> Int? {
        for port in range {
            var addr = sockaddr_in()
            addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
            addr.sin_family = sa_family_t(AF_INET)
            addr.sin_port = in_port_t(port).bigEndian
            addr.sin_addr = in_addr(s_addr: inet_addr("127.0.0.1"))
            let sock = socket(AF_INET, SOCK_STREAM, 0)
            if sock < 0 { continue }
            defer { close(sock) }
            let bound = withUnsafePointer(to: &addr) {
                $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                    Darwin.bind(sock, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
                }
            }
            if bound == 0 {
                return port
            }
        }
        return nil
    }

    func shutdown() {
        if let proc = process, proc.isRunning {
            proc.terminate()
        }
        process = nil
        baseURL = nil
    }

    private func ping(url: URL) async -> Bool {
        var req = URLRequest(url: url.appendingPathComponent("api/ping"), timeoutInterval: 0.6)
        req.httpMethod = "GET"
        do {
            let (data, resp) = try await session.data(for: req)
            guard let http = resp as? HTTPURLResponse, http.statusCode == 200 else { return false }
            if let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
               obj["app"] as? String == "engwords" {
                return true
            }
            return false
        } catch {
            return false
        }
    }

    // MARK: - HTTP Helpers

    func get<T: Decodable>(_ path: String, query: [String: String] = [:]) async throws -> T {
        let base = try await startIfNeeded()
        var comps = URLComponents(url: base.appendingPathComponent(path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))), resolvingAgainstBaseURL: false)!
        if !query.isEmpty {
            comps.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        }
        var req = URLRequest(url: comps.url!)
        req.httpMethod = "GET"
        let (data, resp) = try await session.data(for: req)
        return try decodeResponse(data: data, resp: resp)
    }

    func post<T: Decodable>(_ path: String, body: [String: Any]) async throws -> T {
        let base = try await startIfNeeded()
        let url = base.appendingPathComponent(path.trimmingCharacters(in: CharacterSet(charactersIn: "/")))
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("1", forHTTPHeaderField: "X-Words")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, resp) = try await session.data(for: req)
        return try decodeResponse(data: data, resp: resp)
    }

    func postRaw(_ path: String, body: [String: Any]) async throws {
        let base = try await startIfNeeded()
        let url = base.appendingPathComponent(path.trimmingCharacters(in: CharacterSet(charactersIn: "/")))
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("1", forHTTPHeaderField: "X-Words")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, resp) = try await session.data(for: req)
        if let http = resp as? HTTPURLResponse, http.statusCode >= 400 {
            if let err = try? decoder.decode(APIErrorResponse.self, from: data) {
                throw BackendError.serverError(err.error)
            }
            throw BackendError.serverError("操作失败 (\(http.statusCode))")
        }
    }

    private func decodeResponse<T: Decodable>(data: Data, resp: URLResponse) throws -> T {
        guard let http = resp as? HTTPURLResponse else {
            throw BackendError.invalidResponse
        }
        if http.statusCode >= 400 {
            if let err = try? decoder.decode(APIErrorResponse.self, from: data) {
                throw BackendError.serverError(err.error)
            }
            throw BackendError.serverError("请求失败 (\(http.statusCode))")
        }
        do {
            return try decoder.decode(T.self, from: data)
        } catch let DecodingError.keyNotFound(key, ctx) {
            throw BackendError.serverError("数据缺少字段 \(key.stringValue)（\(ctx.codingPath.map(\.stringValue).joined(separator: "."))）")
        } catch let DecodingError.typeMismatch(type, ctx) {
            throw BackendError.serverError("数据格式不匹配 \(type)（\(ctx.codingPath.map(\.stringValue).joined(separator: "."))）")
        } catch let DecodingError.valueNotFound(type, ctx) {
            throw BackendError.serverError("数据值为空 \(type)（\(ctx.codingPath.map(\.stringValue).joined(separator: "."))）")
        } catch {
            throw BackendError.serverError("解析数据失败：\(error.localizedDescription)")
        }
    }
}
