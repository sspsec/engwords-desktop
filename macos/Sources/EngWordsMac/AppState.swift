import Foundation
import SwiftUI

enum NavTab: String, CaseIterable, Identifiable {
    case home = "home"
    case study = "study"
    case library = "library"
    case progress = "progress"
    case settings = "settings"

    var id: String { rawValue }

    var title: String {
        switch self {
        case .home: return "今日学习"
        case .study: return "背词训练"
        case .library: return "词根词库"
        case .progress: return "学习情况"
        case .settings: return "设置"
        }
    }

    var icon: String {
        switch self {
        case .home: return "sun.max.fill"
        case .study: return "keyboard.fill"
        case .library: return "books.vertical.fill"
        case .progress: return "chart.bar.xaxis"
        case .settings: return "gearshape.fill"
        }
    }
}

@MainActor
final class AppState: ObservableObject {
    @Published var selectedTab: NavTab = .home
    @Published var isLoading = true
    @Published var errorMessage: String?

    @Published var home: HomeResponse?
    @Published var activeSession: StudySession?
    @Published var todayReport: TodayReport?

    @Published var selectedWord: String?
    @Published var wordDetail: WordPage?
    @Published var isLoadingWord = false

    @Published var searchQuery = ""
    @Published var searchHits: [String] = []
    @Published var showSearchSheet = false

    @Published var toastMessage: String?

    private let api = BackendService.shared
    private var toastTask: Task<Void, Never>?

    var accent: String { home?.settings.accent ?? "uk" }
    var rate: Double { home?.settings.rate ?? 1.0 }
    var keySoundEnabled: Bool { home?.settings.keySound ?? true }
    var autoplayEnabled: Bool { home?.settings.autoplay ?? true }

    func showToast(_ msg: String) {
        toastTask?.cancel()
        toastMessage = msg
        toastTask = Task {
            try? await Task.sleep(nanoseconds: 2_200_000_000)
            if !Task.isCancelled {
                self.toastMessage = nil
            }
        }
    }

    func bootstrap() async {
        isLoading = true
        errorMessage = nil
        do {
            _ = try await api.startIfNeeded()
            await refreshHome()
        } catch {
            errorMessage = error.localizedDescription
        }
        isLoading = false
    }

    func refreshHome() async {
        do {
            let res: HomeResponse = try await api.get("/api/home")
            self.home = res
            self.activeSession = res.session
            self.errorMessage = nil
        } catch {
            self.errorMessage = error.localizedDescription
        }
    }

    func refreshToday() async {
        do {
            let rep: TodayReport = try await api.get("/api/today")
            self.todayReport = rep
        } catch {
            showToast(error.localizedDescription)
        }
    }

    func startStudy(mode: String = "smart", more: Bool = false) async {
        do {
            let res: StartResponse = try await api.post("/api/start", body: ["mode": mode, "more": more])
            self.activeSession = res.session
            if let _ = res.session {
                self.selectedTab = .study
            } else {
                await refreshToday()
                showToast(mode == "review" ? "今天暂无到期复习的单词" : "今日学习任务已全部完成 🎉")
            }
            await refreshHome()
        } catch {
            showToast(error.localizedDescription)
        }
    }

    func practice(words: [String]) async {
        guard !words.isEmpty else { return }
        do {
            struct Wrap: Codable { let session: StudySession? }
            let res: Wrap = try await api.post("/api/practice", body: ["words": words])
            if let s = res.session {
                self.activeSession = s
                self.selectedTab = .study
            }
        } catch {
            showToast(error.localizedDescription)
        }
    }

    func openWord(_ word: String) {
        selectedWord = word
        isLoadingWord = true
        Task {
            do {
                let page: WordPage = try await api.get("/api/word", query: ["w": word])
                if self.selectedWord == word {
                    self.wordDetail = page
                }
            } catch {
                showToast(error.localizedDescription)
            }
            if self.selectedWord == word {
                self.isLoadingWord = false
            }
        }
    }

    func closeWordDetail() {
        selectedWord = nil
        wordDetail = nil
    }

    func toggleFavorite(word: String, on: Bool) async {
        do {
            try await api.postRaw("/api/favorite", body: ["word": word, "on": on])
            if wordDetail?.word == word {
                openWord(word)
            }
            showToast(on ? "已收藏 \(word)" : "已取消收藏 \(word)")
        } catch {
            showToast(error.localizedDescription)
        }
    }

    func markKnown(word: String, on: Bool) async {
        do {
            struct Wrap: Codable { let session: StudySession? }
            let res: Wrap = try await api.post("/api/known", body: ["word": word, "on": on])
            if let s = res.session {
                self.activeSession = s
            }
            if wordDetail?.word == word {
                openWord(word)
            }
            await refreshHome()
            showToast(on ? "已将 \(word) 标为掌握" : "已恢复 \(word) 为未掌握")
        } catch {
            showToast(error.localizedDescription)
        }
    }

    func performSearch(_ text: String) {
        let q = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else {
            searchHits = []
            return
        }
        Task {
            if let hits: [String] = try? await api.get("/api/search", query: ["q": q]) {
                if self.searchQuery.trimmingCharacters(in: .whitespacesAndNewlines) == q {
                    self.searchHits = hits
                }
            }
        }
    }

    func speak(_ text: String, accent override: String? = nil) {
        AudioEngine.shared.speak(
            text: text,
            accent: override ?? accent,
            rate: rate,
            baseURL: api.baseURL
        )
    }

    func playEffect(_ name: String) {
        AudioEngine.shared.playSoundEffect(name, enabled: keySoundEnabled)
    }
}
