import SwiftUI

@MainActor
final class SituationViewModel: ObservableObject {
    @Published var words: [ProgressWord] = []
    @Published var isLoading = true
    @Published var filter = "all"
    @Published var query = ""

    private let api = BackendService.shared

    var filteredWords: [ProgressWord] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return words.filter { w in
            if !q.isEmpty && !w.word.lowercased().contains(q) { return false }
            switch filter {
            case "learning": return w.state == "learning" || w.state == "relearn"
            case "known": return w.state == "known"
            case "fav": return w.isFav
            case "miss": return (w.miss ?? 0) > 0 || (w.lapses ?? 0) > 0
            case "new": return w.state == "new"
            default: return true
            }
        }
    }

    func loadData() async {
        isLoading = true
        if let res: ProgressResponse = try? await api.get("/api/progress") {
            self.words = res.words
        }
        isLoading = false
    }
}

struct SituationView: View {
    @EnvironmentObject var appState: AppState
    @StateObject private var vm = SituationViewModel()

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 14) {
                Picker("筛选", selection: $vm.filter) {
                    Text("全部").tag("all")
                    Text("学习中").tag("learning")
                    Text("已掌握").tag("known")
                    Text("收藏").tag("fav")
                    Text("易错词").tag("miss")
                    Text("未学").tag("new")
                }
                .pickerStyle(.segmented)
                .frame(maxWidth: 480)

                Spacer()

                TextField("搜索单词…", text: $vm.query)
                    .textFieldStyle(.roundedBorder)
                    .frame(width: 180)

                Button("专项练习当前错词") {
                    let targets = vm.filteredWords.prefix(20).map { $0.word }
                    Task { await appState.practice(words: targets) }
                }
                .buttonStyle(.borderedProminent)
                .disabled(vm.filteredWords.isEmpty)
            }
            .padding(.horizontal, 22)
            .padding(.vertical, 12)
            .background(Color(nsColor: .controlBackgroundColor))

            Divider()

            if vm.isLoading {
                VStack(spacing: 10) {
                    ProgressView()
                    Text("正在统计学习记录…")
                        .foregroundColor(.secondary)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                List(vm.filteredWords.prefix(400)) { item in
                    Button {
                        appState.openWord(item.word)
                    } label: {
                        HStack(spacing: 14) {
                            HStack(spacing: 5) {
                                Text(item.word)
                                    .font(.system(size: 15, weight: .semibold, design: .rounded))
                                if item.isFav {
                                    Image(systemName: "star.fill")
                                        .font(.caption2)
                                        .foregroundColor(AppTheme.gold)
                                }
                            }
                            .frame(width: 150, alignment: .leading)

                            if let s = item.senses.first, s.count >= 2 {
                                Text("\(s[0]) \(s[1])")
                                    .font(.subheadline)
                                    .foregroundColor(.secondary)
                                    .lineLimit(1)
                            }

                            Spacer()

                            if let miss = item.miss, miss > 0 {
                                Text("错 \(miss) 字母")
                                    .font(.caption)
                                    .foregroundColor(AppTheme.danger)
                            }

                            if let acc = item.accuracy {
                                Text("\(Int(acc * 100))%")
                                    .font(.caption.monospacedDigit())
                                    .foregroundColor(.secondary)
                                    .frame(width: 44, alignment: .trailing)
                            }

                            if let due = item.due {
                                Text(due <= 0 ? "今天到期" : "\(due) 天后")
                                    .font(.caption.monospacedDigit())
                                    .foregroundColor(due <= 0 ? AppTheme.warning : .secondary)
                                    .frame(width: 64, alignment: .trailing)
                            }

                            Text(AppTheme.levelLabel(for: item.state))
                                .font(.caption2.weight(.semibold))
                                .foregroundColor(AppTheme.levelColor(for: item.state))
                                .padding(.horizontal, 7)
                                .padding(.vertical, 2)
                                .background(AppTheme.levelColor(for: item.state).opacity(0.12))
                                .clipShape(Capsule())
                                .frame(width: 58)
                        }
                        .padding(.vertical, 3)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .task {
            await vm.loadData()
        }
    }
}
