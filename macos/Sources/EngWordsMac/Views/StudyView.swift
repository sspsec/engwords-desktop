import SwiftUI

@MainActor
final class StudyViewModel: ObservableObject {
    @Published var currentWord: WordPage?
    @Published var typedText = ""
    @Published var lastResult: AnswerDetail?
    @Published var pendingSession: StudySession?
    @Published var checkResults: [String: Bool] = [:]
    @Published var revealedCount = 0
    @Published var showHint = false
    @Published var itemStartTime = Date()
    @Published var isSubmitting = false
    @Published var localFav = false

    let api = BackendService.shared

    func loadCurrentItem(appState: AppState) {
        guard let item = appState.activeSession?.item else {
            currentWord = nil
            return
        }
        typedText = ""
        lastResult = nil
        pendingSession = nil
        checkResults = [:]
        revealedCount = 0
        showHint = false
        localFav = item.fav ?? false
        itemStartTime = Date()

        Task {
            do {
                let page: WordPage = try await api.get("/api/word", query: ["w": item.w])
                self.currentWord = page
                self.localFav = page.fav
                if appState.autoplayEnabled {
                    appState.speak(page.word)
                }
            } catch {
                appState.showToast(error.localizedDescription)
            }
        }
    }

    func submitTyped(session: StudySession, item: StudyItem, appState: AppState) async {
        let answer = typedText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !answer.isEmpty, !isSubmitting else { return }
        isSubmitting = true
        defer { isSubmitting = false }

        let ms = Int(Date().timeIntervalSince(itemStartTime) * 1000)
        do {
            let res: AnswerResponse = try await api.post("/api/answer", body: [
                "id": session.id,
                "turn": session.turn,
                "typed": answer,
                "ms": ms
            ])
            try? await api.postRaw("/api/time", body: ["ms": min(ms, 60000), "stage": stageName(session: session, item: item)])

            if let detail = res.result {
                if detail.ok {
                    appState.playEffect("right")
                    appState.activeSession = res.session
                } else {
                    appState.playEffect("wrong")
                    lastResult = detail
                    pendingSession = res.session
                }
            } else {
                appState.activeSession = res.session
            }
        } catch {
            appState.showToast(error.localizedDescription)
        }
    }

    func advanceAfterFeedback(appState: AppState) {
        if let next = pendingSession {
            pendingSession = nil
            lastResult = nil
            appState.activeSession = next
        } else {
            lastResult = nil
            loadCurrentItem(appState: appState)
        }
    }

    func submitCheck(session: StudySession, senses: [WordSense], appState: AppState) async {
        guard !isSubmitting else { return }
        isSubmitting = true
        defer { isSubmitting = false }

        let ms = Int(Date().timeIntervalSince(itemStartTime) * 1000)
        var payload: [String: Bool] = [:]
        for s in senses {
            payload[s.id] = checkResults[s.id] ?? false
        }
        do {
            let res: AnswerResponse = try await api.post("/api/answer", body: [
                "id": session.id,
                "turn": session.turn,
                "results": payload,
                "ms": ms
            ])
            try? await api.postRaw("/api/time", body: ["ms": min(ms, 60000), "stage": "check"])
            appState.activeSession = res.session
        } catch {
            appState.showToast(error.localizedDescription)
        }
    }

    func peekHint(session: StudySession) async {
        showHint = true
        _ = try? await api.postRaw("/api/peek", body: ["id": session.id, "turn": session.turn])
    }

    func markSlip(appState: AppState) async {
        guard let session = appState.activeSession else { return }
        do {
            struct Wrap: Codable { let session: StudySession }
            let res: Wrap = try await api.post("/api/slip", body: ["id": session.id, "turn": session.turn])
            pendingSession = nil
            lastResult = nil
            appState.activeSession = res.session
            appState.showToast("已按手误算作拼对")
        } catch {
            appState.showToast(error.localizedDescription)
        }
    }

    func skipItem(session: StudySession, appState: AppState) async {
        do {
            struct Wrap: Codable { let session: StudySession }
            let res: Wrap = try await api.post("/api/later", body: ["id": session.id, "turn": session.turn])
            pendingSession = nil
            lastResult = nil
            appState.activeSession = res.session
        } catch {
            appState.showToast(error.localizedDescription)
        }
    }

    func toggleFav(_ word: String, appState: AppState) async {
        let next = !localFav
        localFav = next
        await appState.toggleFavorite(word: word, on: next)
    }

    private func stageName(session: StudySession, item: StudyItem) -> String {
        if session.part == "review" { return "review" }
        if session.part == "practice" { return "practice" }
        if item.step == "dictate" { return "dictate" }
        if item.step == "recall" { return "recall" }
        if item.step == "check" { return "check" }
        return "learn"
    }
}

struct StudyView: View {
    @EnvironmentObject var appState: AppState
    @StateObject private var vm = StudyViewModel()
    @FocusState private var inputFocused: Bool

    var body: some View {
        Group {
            if let session = appState.activeSession, let item = session.item {
                activeStudyBody(session: session, item: item)
            } else {
                emptyOrCompletedView
            }
        }
        .onAppear {
            vm.loadCurrentItem(appState: appState)
            inputFocused = true
        }
        .onChange(of: appState.activeSession?.turn) { _ in
            vm.loadCurrentItem(appState: appState)
            inputFocused = true
        }
    }

    private func activeStudyBody(session: StudySession, item: StudyItem) -> some View {
        VStack(spacing: 0) {
            topBar(session: session, item: item)
            Divider()

            ScrollView {
                VStack(spacing: 24) {
                    if let word = vm.currentWord {
                        if item.step == "check" {
                            checkCard(session: session, item: item, word: word)
                        } else {
                            typingCard(session: session, item: item, word: word)
                        }
                    } else {
                        ProgressView("正在加载单词…")
                            .padding(.top, 80)
                    }
                }
                .padding(.horizontal, 36)
                .padding(.vertical, 28)
                .frame(maxWidth: 780)
            }
            .frame(maxWidth: .infinity)

            Divider()
            bottomShortcutsBar(item: item)
        }
    }

    private func topBar(session: StudySession, item: StudyItem) -> some View {
        HStack(spacing: 16) {
            HStack(spacing: 6) {
                Text(AppTheme.partSectionLabel(for: session.part))
                    .font(.caption.weight(.semibold))
                    .foregroundColor(.white)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(AppTheme.prefix)
                    .clipShape(Capsule())
                Text(AppTheme.stepLabel(for: item.step))
                    .font(.subheadline.bold())
                if item.redo == true || session.isDrillActive {
                    Text("错词重练")
                        .font(.caption2.weight(.semibold))
                        .foregroundColor(AppTheme.danger)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(AppTheme.danger.opacity(0.12))
                        .clipShape(Capsule())
                }
            }

            if let track = session.track, !track.isEmpty {
                HStack(spacing: 6) {
                    ForEach(track) { t in
                        HStack(spacing: 3) {
                            Circle()
                                .fill(t.now ? AppTheme.prefix : (t.of > 0 && Int(t.done) >= t.of ? AppTheme.success : Color.secondary.opacity(0.3)))
                                .frame(width: 7, height: 7)
                            Text(AppTheme.stepLabel(for: t.name))
                                .font(.caption2)
                                .foregroundColor(t.now ? .primary : .secondary)
                        }
                    }
                }
            }

            Spacer()

            Text("\(session.answered) / \(session.total)")
                .font(.subheadline.monospacedDigit().weight(.medium))
                .foregroundColor(.secondary)

            Button {
                Task { await vm.toggleFav(item.w, appState: appState) }
            } label: {
                Image(systemName: vm.localFav ? "star.fill" : "star")
                    .foregroundColor(vm.localFav ? AppTheme.gold : .secondary)
            }
            .buttonStyle(.plain)
            .help("收藏 / 取消收藏")

            Button {
                appState.openWord(item.w)
            } label: {
                Image(systemName: "info.circle")
            }
            .buttonStyle(.plain)
            .help("查看完整词卡")

            Button {
                Task { await vm.skipItem(session: session, appState: appState) }
            } label: {
                Text("跳过")
                    .font(.caption)
            }
            .buttonStyle(.bordered)
            .controlSize(.small)
        }
        .padding(.horizontal, 22)
        .padding(.vertical, 12)
        .background(Color(nsColor: .controlBackgroundColor))
    }

    private func typingCard(session: StudySession, item: StudyItem, word: WordPage) -> some View {
        VStack(spacing: 22) {
            VStack(spacing: 14) {
                if item.step == "follow" {
                    Text(word.word)
                        .font(.system(size: 46, weight: .bold, design: .rounded))
                        .foregroundColor(.primary)

                    if !word.slots.isEmpty {
                        HStack(spacing: 8) {
                            ForEach(word.slots) { slot in
                                let c = AppTheme.partColor(for: slot.kind)
                                VStack(spacing: 2) {
                                    Text(slot.form)
                                        .font(.system(size: 16, weight: .bold, design: .rounded))
                                        .foregroundColor(c)
                                    Text(slot.meanings?.first ?? AppTheme.partLabel(for: slot.kind))
                                        .font(.caption2)
                                        .foregroundColor(.secondary)
                                }
                                .padding(.horizontal, 10)
                                .padding(.vertical, 6)
                                .background(c.opacity(0.09))
                                .cornerRadius(8)
                            }
                        }
                    }
                } else if item.step == "dictate" {
                    Button {
                        appState.speak(word.word)
                    } label: {
                        HStack(spacing: 10) {
                            Image(systemName: "speaker.wave.3.fill")
                                .font(.title2)
                            Text("点击播放发音（⌃P）")
                                .font(.headline)
                        }
                        .foregroundColor(AppTheme.prefix)
                        .padding(.horizontal, 22)
                        .padding(.vertical, 14)
                        .background(AppTheme.prefix.opacity(0.1))
                        .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)

                    if vm.showHint {
                        partHintsRow(word: word)
                    }
                } else {
                    if vm.showHint {
                        Text(word.word)
                            .font(.system(size: 32, weight: .bold, design: .rounded))
                            .foregroundColor(AppTheme.prefix.opacity(0.7))
                    }
                    if !word.slots.isEmpty && (item.step == "spell" || vm.showHint) {
                        partHintsRow(word: word, hideForm: !vm.showHint)
                    }
                }

                if item.step != "dictate", let uk = word.senses.first?.uk, !uk.isEmpty {
                    Button {
                        appState.speak(word.word)
                    } label: {
                        Label("/\(uk)/", systemImage: "speaker.wave.2")
                            .font(.subheadline)
                            .foregroundColor(.secondary)
                    }
                    .buttonStyle(.plain)
                }

                if item.step != "dictate" || vm.lastResult != nil || vm.showHint {
                    VStack(spacing: 6) {
                        ForEach(word.senses.prefix(3)) { s in
                            HStack(spacing: 6) {
                                Text(s.pos)
                                    .font(.subheadline.bold().italic())
                                    .foregroundColor(AppTheme.prefix)
                                Text(s.zh)
                                    .font(.system(size: 17, weight: .medium))
                            }
                        }
                    }
                    .padding(.top, 4)
                }
            }
            .frame(maxWidth: .infinity)
            .cardSurface(padding: 26)

            VStack(spacing: 14) {
                if let res = vm.lastResult {
                    resultFeedbackView(res: res, word: word)
                } else {
                    TextField("在此输入单词，回车提交…", text: $vm.typedText)
                        .textFieldStyle(.plain)
                        .font(.system(size: 28, weight: .semibold, design: .monospaced))
                        .multilineTextAlignment(.center)
                        .padding(.vertical, 14)
                        .padding(.horizontal, 20)
                        .background(
                            RoundedRectangle(cornerRadius: 12, style: .continuous)
                                .fill(Color(nsColor: .textBackgroundColor))
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 12, style: .continuous)
                                .strokeBorder(AppTheme.prefix.opacity(0.6), lineWidth: 1.5)
                        )
                        .focused($inputFocused)
                        .onChange(of: vm.typedText) { _ in
                            appState.playEffect("mech2")
                        }
                        .onSubmit {
                            Task { await vm.submitTyped(session: session, item: item, appState: appState) }
                        }

                    HStack(spacing: 12) {
                        Button {
                            Task { await vm.peekHint(session: session) }
                        } label: {
                            Label(vm.showHint ? "已显示提示" : "提示", systemImage: "lightbulb")
                        }
                        .buttonStyle(.bordered)
                        .disabled(vm.showHint)

                        Button {
                            Task { await vm.submitTyped(session: session, item: item, appState: appState) }
                        } label: {
                            Text("提交")
                                .frame(minWidth: 100)
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(vm.typedText.trimmingCharacters(in: .whitespaces).isEmpty || vm.isSubmitting)
                    }
                }
            }
            .frame(maxWidth: 520)
        }
    }

    private func partHintsRow(word: WordPage, hideForm: Bool = false) -> some View {
        HStack(spacing: 8) {
            ForEach(word.slots) { slot in
                let c = AppTheme.partColor(for: slot.kind)
                VStack(spacing: 2) {
                    Text(hideForm ? String(repeating: "_", count: max(2, slot.form.count)) : slot.form)
                        .font(.system(size: 14, weight: .bold, design: .monospaced))
                        .foregroundColor(c)
                    Text(slot.meanings?.first ?? AppTheme.partLabel(for: slot.kind))
                        .font(.caption2)
                        .foregroundColor(.secondary)
                }
                .padding(.horizontal, 9)
                .padding(.vertical, 5)
                .background(c.opacity(0.08))
                .cornerRadius(7)
            }
        }
    }

    private func resultFeedbackView(res: AnswerDetail, word: WordPage) -> some View {
        VStack(spacing: 14) {
            HStack(spacing: 8) {
                Image(systemName: res.ok ? "checkmark.circle.fill" : "xmark.circle.fill")
                    .font(.title2)
                    .foregroundColor(res.ok ? AppTheme.success : AppTheme.danger)
                Text(res.ok ? "拼写正确！" : "拼写有误")
                    .font(.title3.bold())
                    .foregroundColor(res.ok ? AppTheme.success : AppTheme.danger)
            }

            if let letters = res.letters, !letters.isEmpty {
                HStack(spacing: 3) {
                    ForEach(letters) { l in
                        Text(l.c)
                            .font(.system(size: 26, weight: .bold, design: .monospaced))
                            .foregroundColor(l.ok ? AppTheme.success : AppTheme.danger)
                            .padding(.horizontal, 3)
                            .padding(.vertical, 2)
                            .background(
                                RoundedRectangle(cornerRadius: 4)
                                    .fill((l.ok ? AppTheme.success : AppTheme.danger).opacity(0.1))
                            )
                    }
                }
            }

            if !res.ok {
                Text("正确拼写：\(word.word)")
                    .font(.subheadline.weight(.semibold))
                    .foregroundColor(.secondary)
            }

            HStack(spacing: 12) {
                if !res.ok {
                    Button("手误，算我拼对") {
                        Task { await vm.markSlip(appState: appState) }
                    }
                    .buttonStyle(.bordered)
                }
                Button("下一个 →") {
                    vm.advanceAfterFeedback(appState: appState)
                }
                .buttonStyle(.borderedProminent)
                .keyboardShortcut(.return, modifiers: [])
            }
        }
        .cardSurface(padding: 20)
    }

    private func checkCard(session: StudySession, item: StudyItem, word: WordPage) -> some View {
        let coreSenses = word.senses.filter { $0.core }
        let displaySenses = coreSenses.isEmpty ? word.senses : coreSenses

        return VStack(spacing: 18) {
            VStack(spacing: 10) {
                Text(word.word)
                    .font(.system(size: 40, weight: .bold, design: .rounded))
                Button {
                    appState.speak(word.word)
                } label: {
                    Label(word.senses.first?.uk.map { "/\($0)/" } ?? "播放发音", systemImage: "speaker.wave.2.fill")
                        .font(.subheadline)
                }
                .buttonStyle(.bordered)
                .controlSize(.small)
            }
            .frame(maxWidth: .infinity)
            .cardSurface(padding: 22)

            VStack(spacing: 12) {
                ForEach(Array(displaySenses.enumerated()), id: \.element.id) { idx, sense in
                    let isRevealed = idx < vm.revealedCount
                    let picked = vm.checkResults[sense.id]

                    VStack(alignment: .leading, spacing: 10) {
                        if let firstColl = sense.coll.first {
                            Text(firstColl.en)
                                .font(.headline)
                                .foregroundColor(.primary)
                        } else {
                            Text("词义 \(idx + 1)")
                                .font(.headline)
                                .foregroundColor(.secondary)
                        }

                        if isRevealed {
                            HStack(spacing: 8) {
                                Text(sense.pos)
                                    .font(.subheadline.bold().italic())
                                    .foregroundColor(AppTheme.prefix)
                                Text(sense.zh)
                                    .font(.title3.weight(.semibold))
                            }
                            if let d = sense.derive, !d.isEmpty {
                                Text(d)
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }

                            HStack(spacing: 10) {
                                Button {
                                    vm.checkResults[sense.id] = true
                                } label: {
                                    Label("记得", systemImage: "checkmark")
                                }
                                .buttonStyle(.borderedProminent)
                                .tint(picked == true ? AppTheme.success : AppTheme.success.opacity(0.65))

                                Button {
                                    vm.checkResults[sense.id] = false
                                } label: {
                                    Label("不记得", systemImage: "xmark")
                                }
                                .buttonStyle(.bordered)
                                .tint(picked == false ? AppTheme.danger : .secondary)

                                Spacer()
                                if let picked = picked {
                                    Text(picked ? "已标记：记得" : "已标记：不记得")
                                        .font(.caption.weight(.semibold))
                                        .foregroundColor(picked ? AppTheme.success : AppTheme.danger)
                                }
                            }
                        } else {
                            Button("显示词性与意思") {
                                vm.revealedCount = max(vm.revealedCount, idx + 1)
                            }
                            .buttonStyle(.bordered)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .cardSurface(padding: 16)
                }
            }

            HStack(spacing: 12) {
                if vm.revealedCount < displaySenses.count {
                    Button("显示全部答案") {
                        vm.revealedCount = displaySenses.count
                    }
                    .buttonStyle(.bordered)
                }
                Button("提交本题") {
                    Task { await vm.submitCheck(session: session, senses: displaySenses, appState: appState) }
                }
                .buttonStyle(.borderedProminent)
                .disabled(vm.checkResults.count < displaySenses.count || vm.isSubmitting)
            }
        }
    }

    private var emptyOrCompletedView: some View {
        VStack(spacing: 16) {
            Image(systemName: "checkmark.seal.fill")
                .font(.system(size: 56))
                .foregroundColor(AppTheme.success)
            Text("当前没有进行中的学习轮次")
                .font(.title2.bold())
            Text("点击下方按钮开始新词学习或复习到期单词。")
                .foregroundColor(.secondary)
            HStack(spacing: 12) {
                Button("开始智能学习") {
                    Task { await appState.startStudy(mode: "smart") }
                }
                .buttonStyle(.borderedProminent)
                Button("专注复习") {
                    Task { await appState.startStudy(mode: "review") }
                }
                .buttonStyle(.bordered)
                Button("返回首页") {
                    appState.selectedTab = .home
                }
                .buttonStyle(.plain)
            }
        }
        .padding()
    }

    private func bottomShortcutsBar(item: StudyItem) -> some View {
        HStack(spacing: 18) {
            shortcutHint("Enter", item.step == "check" ? "提交 / 确认" : "提交拼写 / 下一个")
            shortcutHint("⌃P", "重播发音")
            shortcutHint("⌘K", "快速查词")
            Spacer()
            Button("播放发音") {
                appState.speak(item.w)
            }
            .keyboardShortcut("p", modifiers: .control)
            .buttonStyle(.plain)
            .font(.caption)
            .foregroundColor(AppTheme.prefix)
        }
        .padding(.horizontal, 22)
        .padding(.vertical, 8)
        .background(Color(nsColor: .controlBackgroundColor))
    }

    private func shortcutHint(_ key: String, _ desc: String) -> some View {
        HStack(spacing: 5) {
            Text(key)
                .font(.caption2.monospaced().weight(.semibold))
                .padding(.horizontal, 5)
                .padding(.vertical, 2)
                .background(Color.secondary.opacity(0.14))
                .cornerRadius(4)
            Text(desc)
                .font(.caption)
                .foregroundColor(.secondary)
        }
    }
}
