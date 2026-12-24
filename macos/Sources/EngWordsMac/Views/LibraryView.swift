import SwiftUI

@MainActor
final class LibraryViewModel: ObservableObject {
    @Published var table: TableResponse?
    @Published var isLoading = true
    @Published var category: String = "root"
    @Published var query = ""

    private let api = BackendService.shared

    func loadTable() async {
        isLoading = true
        if let res: TableResponse = try? await api.get("/api/table") {
            self.table = res
        }
        isLoading = false
    }
}

struct LibraryView: View {
    @EnvironmentObject var appState: AppState
    @StateObject private var vm = LibraryViewModel()

    var body: some View {
        VStack(spacing: 0) {
            header
            Divider()

            if vm.isLoading {
                VStack(spacing: 10) {
                    ProgressView()
                    Text("正在整理词根与 11,697 个词条…")
                        .foregroundColor(.secondary)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let table = vm.table {
                contentList(table: table)
            }
        }
        .task {
            await vm.loadTable()
        }
    }

    private var header: some View {
        HStack(spacing: 16) {
            Picker("分类", selection: $vm.category) {
                Text("词根 (\(vm.table?.counts.root ?? 0))").tag("root")
                Text("前缀 (\(vm.table?.counts.prefix ?? 0))").tag("prefix")
                Text("后缀 (\(vm.table?.counts.suffix ?? 0))").tag("suffix")
                Text("整词 (\(vm.table?.counts.whole ?? 0))").tag("whole")
            }
            .pickerStyle(.segmented)
            .frame(maxWidth: 420)

            Spacer()

            HStack(spacing: 6) {
                Image(systemName: "magnifyingglass")
                    .foregroundColor(.secondary)
                TextField("筛选词根、释义或单词…", text: $vm.query)
                    .textFieldStyle(.plain)
                    .frame(width: 220)
                if !vm.query.isEmpty {
                    Button { vm.query = "" } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundColor(.secondary)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(Color(nsColor: .textBackgroundColor))
            .cornerRadius(8)
        }
        .padding(.horizontal, 22)
        .padding(.vertical, 12)
        .background(Color(nsColor: .controlBackgroundColor))
    }

    @ViewBuilder
    private func contentList(table: TableResponse) -> some View {
        let q = vm.query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()

        if vm.category == "whole" {
            let filtered = table.columns.whole.filter { row in
                q.isEmpty || row.word.lowercased().contains(q) || row.senses.contains(where: { $0.joined().lowercased().contains(q) })
            }
            List(filtered.prefix(400)) { row in
                Button {
                    appState.openWord(row.word)
                } label: {
                    HStack(spacing: 12) {
                        Text(row.word)
                            .font(.system(size: 15, weight: .semibold, design: .rounded))
                            .frame(width: 150, alignment: .leading)
                        if let first = row.senses.first, first.count >= 2 {
                            Text("\(first[0]) \(first[1])")
                                .font(.subheadline)
                                .foregroundColor(.secondary)
                                .lineLimit(1)
                        }
                        Spacer()
                        let lvl = table.levels[row.word] ?? "new"
                        Text(AppTheme.levelLabel(for: lvl))
                            .font(.caption2)
                            .foregroundColor(AppTheme.levelColor(for: lvl))
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(AppTheme.levelColor(for: lvl).opacity(0.1))
                            .clipShape(Capsule())
                    }
                    .padding(.vertical, 3)
                }
                .buttonStyle(.plain)
            }
        } else {
            let rows: [PartRow] = {
                switch vm.category {
                case "prefix": return table.columns.prefix
                case "suffix": return table.columns.suffix
                default: return table.columns.root
                }
            }()
            let filtered = rows.filter { r in
                q.isEmpty
                    || r.main.lowercased().contains(q)
                    || r.meanings.contains(where: { $0.lowercased().contains(q) })
                    || r.words.contains(where: { $0.word.lowercased().contains(q) })
            }
            let partColor = AppTheme.partColor(for: vm.category)

            List(filtered) { row in
                VStack(alignment: .leading, spacing: 8) {
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        Text(row.main)
                            .font(.system(size: 18, weight: .bold, design: .rounded))
                            .foregroundColor(partColor)
                        Text(row.meanings.prefix(3).joined(separator: "；"))
                            .font(.subheadline.weight(.medium))
                        if !row.forms.isEmpty {
                            Text("变体: \(row.forms.prefix(4).joined(separator: ", "))")
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                        Spacer()
                        Text("\(row.words.count) 词")
                            .font(.caption.monospacedDigit())
                            .foregroundColor(.secondary)
                    }

                    FlowLayout(spacing: 6) {
                        ForEach(row.words.prefix(16)) { w in
                            let lvl = table.levels[w.word] ?? "new"
                            Button {
                                appState.openWord(w.word)
                            } label: {
                                Text(w.word)
                                    .font(.caption.weight(.medium))
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 3)
                                    .background(AppTheme.levelColor(for: lvl).opacity(0.1))
                                    .foregroundColor(lvl == "new" ? .primary : AppTheme.levelColor(for: lvl))
                                    .clipShape(Capsule())
                            }
                            .buttonStyle(.plain)
                        }
                        if row.words.count > 16 {
                            Text("+\(row.words.count - 16)")
                                .font(.caption2)
                                .foregroundColor(.secondary)
                                .padding(.vertical, 3)
                        }
                    }
                }
                .padding(.vertical, 6)
            }
        }
    }
}
