import SwiftUI
import AppKit

@MainActor
final class SettingsViewModel: ObservableObject {
    @Published var page: SettingsPageResponse?
    @Published var values: UserSettings?
    @Published var phonePassword = ""
    @Published var isSaving = false

    let api = BackendService.shared

    func loadSettings(appState: AppState) async {
        do {
            let res: SettingsPageResponse = try await api.get("/api/settings")
            self.page = res
            self.values = res.values
        } catch {
            appState.showToast(error.localizedDescription)
        }
    }

    func save(_ changes: [String: Any], appState: AppState) async {
        isSaving = true
        defer { isSaving = false }
        do {
            let res: SettingsPageResponse = try await api.post("/api/settings", body: ["changes": changes])
            self.page = res
            self.values = res.values
            await appState.refreshHome()
            appState.showToast("设置已保存")
        } catch {
            appState.showToast(error.localizedDescription)
        }
    }

    func createBackup(appState: AppState) async {
        do {
            struct BackupResp: Codable { let name: String }
            let res: BackupResp = try await api.post("/api/backup", body: [:])
            await loadSettings(appState: appState)
            appState.showToast("备份完成：\(res.name)")
        } catch {
            appState.showToast(error.localizedDescription)
        }
    }

    func togglePhone(off: Bool, appState: AppState) async {
        do {
            let body: [String: Any] = off ? ["off": true] : ["password": phonePassword]
            let res: SettingsPageResponse = try await api.post("/api/phone-access", body: body)
            self.page = res
            phonePassword = ""
            appState.showToast(off ? "已关闭手机访问" : "已开启手机访问")
        } catch {
            appState.showToast(error.localizedDescription)
        }
    }
}

struct SettingsView: View {
    @EnvironmentObject var appState: AppState
    @StateObject private var vm = SettingsViewModel()

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text("偏好设置")
                    .font(.system(size: 28, weight: .bold))

                if let v = vm.values {
                    learningCard(v)
                    audioCard(v)
                    backupCard()
                    phoneCard()
                    dataFolderCard()
                } else {
                    ProgressView("正在读取设置…")
                        .padding(.top, 40)
                }
            }
            .padding(28)
            .frame(maxWidth: 780, alignment: .leading)
        }
        .frame(maxWidth: .infinity)
        .task {
            await vm.loadSettings(appState: appState)
        }
    }

    private func learningCard(_ v: UserSettings) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("学习计划")
                .font(.headline)
            Divider()

            Stepper(value: Binding(
                get: { vm.values?.newPerDay ?? v.newPerDay },
                set: { val in
                    vm.values?.newPerDay = val
                    Task { await vm.save(["new_per_day": val], appState: appState) }
                }
            ), in: 5...200, step: 5) {
                HStack {
                    Text("每日新词数量")
                    Spacer()
                    Text("\(v.newPerDay) 词")
                        .foregroundColor(.secondary)
                        .monospacedDigit()
                }
            }

            Stepper(value: Binding(
                get: { vm.values?.reviewCap ?? v.reviewCap },
                set: { val in
                    vm.values?.reviewCap = val
                    Task { await vm.save(["review_cap": val], appState: appState) }
                }
            ), in: 0...300, step: 10) {
                HStack {
                    Text("每日复习上限（0 为不限）")
                    Spacer()
                    Text("\(v.reviewCap) 词")
                        .foregroundColor(.secondary)
                        .monospacedDigit()
                }
            }

            Picker("词汇搭配", selection: Binding(
                get: { vm.values?.mix ?? v.mix },
                set: { val in
                    vm.values?.mix = val
                    Task { await vm.save(["mix": val], appState: appState) }
                }
            )) {
                Text("词根 + 整词混合（7:3）").tag("both")
                Text("只学可拆分词").tag("split")
                Text("只学整词").tag("whole")
            }

            if let page = vm.page, page.days > 0 {
                Text("按当前进度，剩余 \(page.left) 词预计约 \(page.days) 天学完。")
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
        }
        .cardSurface()
    }

    private func audioCard(_ v: UserSettings) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("发音与音效")
                .font(.headline)
            Divider()

            Picker("发音口音", selection: Binding(
                get: { vm.values?.accent ?? v.accent },
                set: { val in
                    vm.values?.accent = val
                    Task { await vm.save(["accent": val], appState: appState) }
                }
            )) {
                Text("英式发音 (UK)").tag("uk")
                Text("美式发音 (US)").tag("us")
            }
            .pickerStyle(.segmented)

            HStack {
                Text("语速")
                Slider(value: Binding(
                    get: { vm.values?.rate ?? v.rate },
                    set: { vm.values?.rate = $0 }
                ), in: 0.7...1.3, step: 0.1) { editing in
                    if !editing, let r = vm.values?.rate {
                        Task { await vm.save(["rate": r], appState: appState) }
                    }
                }
                Text(String(format: "%.1fx", v.rate))
                    .monospacedDigit()
                    .foregroundColor(.secondary)
                    .frame(width: 42)
            }

            Toggle("自动播放单词发音", isOn: Binding(
                get: { vm.values?.autoplay ?? v.autoplay },
                set: { val in
                    vm.values?.autoplay = val
                    Task { await vm.save(["autoplay": val], appState: appState) }
                }
            ))

            Toggle("按键与答题音效", isOn: Binding(
                get: { vm.values?.keySound ?? v.keySound },
                set: { val in
                    vm.values?.keySound = val
                    Task { await vm.save(["key_sound": val], appState: appState) }
                }
            ))

            Text("提示：当网络断开或有道接口不可用时，App 会自动使用 macOS 系统语音合成离线朗读。")
                .font(.caption)
                .foregroundColor(.secondary)
        }
        .cardSurface()
    }

    private func backupCard() -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("数据备份")
                    .font(.headline)
                Spacer()
                Button("立即备份") {
                    Task { await vm.createBackup(appState: appState) }
                }
                .buttonStyle(.borderedProminent)
            }
            Divider()

            if let list = vm.page?.backups, !list.isEmpty {
                ForEach(list.prefix(5)) { item in
                    HStack {
                        Image(systemName: "externaldrive.fill.badge.checkmark")
                            .foregroundColor(AppTheme.success)
                        Text(item.name)
                            .font(.subheadline.monospaced())
                        Spacer()
                        if let t = item.time {
                            Text(t)
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                    }
                }
            } else {
                Text("暂无备份记录，每天学习时会自动备份一次。")
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
        }
        .cardSurface()
    }

    private func phoneCard() -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("局域网手机刷词")
                .font(.headline)
            Divider()

            if let phone = vm.page?.phone, phone.on {
                Label("已开启手机访问", systemImage: "iphone.radiowaves.left.and.right")
                    .foregroundColor(AppTheme.success)
                ForEach(phone.urls, id: \.self) { url in
                    Text(url)
                        .font(.subheadline.monospaced())
                        .textSelection(.enabled)
                        .padding(8)
                        .background(Color.secondary.opacity(0.1))
                        .cornerRadius(6)
                }
                Button("关闭手机访问") {
                    Task { await vm.togglePhone(off: true, appState: appState) }
                }
                .buttonStyle(.bordered)
            } else {
                Text("设置密码后，同一 Wi-Fi 下的手机可以通过浏览器刷词（仅支持信任的局域网）。")
                    .font(.caption)
                    .foregroundColor(.secondary)
                HStack {
                    SecureField("设置 6 位以上访问密码", text: $vm.phonePassword)
                        .textFieldStyle(.roundedBorder)
                        .frame(width: 240)
                    Button("开启") {
                        Task { await vm.togglePhone(off: false, appState: appState) }
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(vm.phonePassword.count < 4)
                }
            }
        }
        .cardSurface()
    }

    private func dataFolderCard() -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text("学习记录目录")
                    .font(.headline)
                Text(vm.api.dataDirectory.path)
                    .font(.caption.monospaced())
                    .foregroundColor(.secondary)
                    .textSelection(.enabled)
            }
            Spacer()
            Button("在访达中打开") {
                NSWorkspace.shared.open(vm.api.dataDirectory)
            }
            .buttonStyle(.bordered)
        }
        .cardSurface()
    }
}
