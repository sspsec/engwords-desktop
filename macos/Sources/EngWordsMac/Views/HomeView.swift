import SwiftUI

struct HomeView: View {
    @EnvironmentObject var appState: AppState

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                headerSection

                if let ov = appState.home?.overview {
                    actionGrid(ov: ov)
                    statsSummary(ov: ov)
                }

                if let rep = appState.todayReport, !rep.stages.isEmpty {
                    todayStagesCard(rep: rep)
                }

                if let first = appState.home?.first {
                    quickExploreCard(word: first)
                }
            }
            .padding(28)
            .frame(maxWidth: 980)
        }
        .frame(maxWidth: .infinity)
        .task {
            await appState.refreshHome()
            await appState.refreshToday()
        }
    }

    private var headerSection: some View {
        HStack(alignment: .bottom) {
            VStack(alignment: .leading, spacing: 6) {
                Text("词根拼词")
                    .font(.system(size: 30, weight: .bold))
                if let ov = appState.home?.overview {
                    Text("\(ov.day) · 雅思 7.5 核心词库共 \(ov.words) 词")
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                }
            }
            Spacer()
            if appState.home?.met == true {
                Label("今日计划已完成", systemImage: "checkmark.seal.fill")
                    .font(.subheadline.weight(.semibold))
                    .foregroundColor(AppTheme.success)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 6)
                    .background(AppTheme.success.opacity(0.12))
                    .clipShape(Capsule())
            }
        }
    }

    private func actionGrid(ov: Overview) -> some View {
        HStack(spacing: 16) {
            // 主学习卡片
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Image(systemName: "sparkles")
                        .font(.title2)
                        .foregroundColor(.white)
                    Spacer()
                    if ov.session {
                        Text("进行中")
                            .font(.caption.bold())
                            .foregroundColor(.white)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 3)
                            .background(Color.white.opacity(0.24))
                            .clipShape(Capsule())
                    }
                }
                Text(ov.session ? "继续今日学习" : (ov.newLeft == 0 && ov.reviewLeft == 0 ? "加练一轮新词" : "开始智能学习"))
                    .font(.title2.bold())
                    .foregroundColor(.white)
                Text("新学 \(ov.newLeft) 词 · 待复习 \(ov.reviewLeft) 词")
                    .font(.subheadline)
                    .foregroundColor(.white.opacity(0.9))

                Spacer(minLength: 4)

                Button {
                    let more = (ov.newLeft == 0 && ov.reviewLeft == 0 && !ov.session)
                    Task { await appState.startStudy(mode: "smart", more: more) }
                } label: {
                    HStack {
                        Text(ov.session ? "继续训练" : "立即开始")
                            .font(.headline)
                        Image(systemName: "arrow.right")
                    }
                    .foregroundColor(AppTheme.prefix)
                    .padding(.horizontal, 18)
                    .padding(.vertical, 9)
                    .background(Color.white)
                    .clipShape(Capsule())
                }
                .buttonStyle(.plain)
            }
            .padding(22)
            .frame(maxWidth: .infinity, minHeight: 190, alignment: .leading)
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(
                        LinearGradient(
                            colors: [AppTheme.prefix, Color(red: 0.25, green: 0.34, blue: 0.88)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
            )
            .shadow(color: AppTheme.prefix.opacity(0.25), radius: 12, y: 4)

            // 副操作卡片
            VStack(spacing: 12) {
                Button {
                    Task { await appState.startStudy(mode: "review") }
                } label: {
                    HStack(spacing: 14) {
                        ZStack {
                            RoundedRectangle(cornerRadius: 10)
                                .fill(AppTheme.root.opacity(0.14))
                                .frame(width: 42, height: 42)
                            Image(systemName: "arrow.clockwise")
                                .font(.title3.weight(.semibold))
                                .foregroundColor(AppTheme.root)
                        }
                        VStack(alignment: .leading, spacing: 2) {
                            Text("专注复习")
                                .font(.headline)
                                .foregroundColor(.primary)
                            Text("当前到期 \(ov.due) 词（今日目标 \(ov.reviewGoal)）")
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                        Spacer()
                        Image(systemName: "chevron.right")
                            .foregroundColor(.secondary)
                    }
                    .cardSurface(padding: 16)
                }
                .buttonStyle(.plain)

                Button {
                    Task { await appState.startStudy(mode: "shuffle") }
                } label: {
                    HStack(spacing: 14) {
                        ZStack {
                            RoundedRectangle(cornerRadius: 10)
                                .fill(AppTheme.suffix.opacity(0.14))
                                .frame(width: 42, height: 42)
                            Image(systemName: "shuffle")
                                .font(.title3.weight(.semibold))
                                .foregroundColor(AppTheme.suffix)
                        }
                        VStack(alignment: .leading, spacing: 2) {
                            Text("随机刷词")
                                .font(.headline)
                                .foregroundColor(.primary)
                            Text("不改变 FSRS 复习排期，轻松巩固")
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                        Spacer()
                        Image(systemName: "chevron.right")
                            .foregroundColor(.secondary)
                    }
                    .cardSurface(padding: 16)
                }
                .buttonStyle(.plain)
            }
            .frame(maxWidth: .infinity)
        }
    }

    private func statsSummary(ov: Overview) -> some View {
        let brief = appState.home?.brief
        return HStack(spacing: 14) {
            statTile(
                title: "今日新学",
                value: "\(ov.newDone) / \(ov.newPerDay)",
                color: AppTheme.prefix,
                progress: Double(ov.newDone) / Double(max(1, ov.newPerDay))
            )
            statTile(
                title: "今日复习",
                value: "\(ov.reviewed) / \(max(ov.reviewGoal, ov.reviewed))",
                color: AppTheme.root,
                progress: ov.reviewGoal > 0 ? Double(ov.reviewed) / Double(ov.reviewGoal) : 0
            )
            statTile(
                title: "今日用时",
                value: AppTheme.formatDuration(brief?.ms ?? 0),
                color: AppTheme.success,
                progress: nil
            )
            statTile(
                title: "连续打卡",
                value: "\(brief?.streak ?? 0) 天",
                color: AppTheme.warning,
                progress: nil
            )
        }
    }

    private func statTile(title: String, value: String, color: Color, progress: Double?) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.caption)
                .foregroundColor(.secondary)
            Text(value)
                .font(.system(size: 20, weight: .bold).monospacedDigit())
                .foregroundColor(.primary)
            if let p = progress {
                SwiftUI.ProgressView(value: min(1, max(0, p)))
                    .tint(color)
            } else {
                Capsule()
                    .fill(color.opacity(0.2))
                    .frame(height: 4)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .cardSurface(padding: 16)
    }

    private func todayStagesCard(rep: TodayReport) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("今日训练明细")
                .font(.headline)
            Divider()
            ForEach(rep.stages) { st in
                HStack {
                    Text(AppTheme.partSectionLabel(for: st.part))
                        .font(.caption.weight(.medium))
                        .foregroundColor(.secondary)
                        .frame(width: 64, alignment: .leading)
                    Text(AppTheme.stepLabel(for: st.step))
                        .font(.subheadline.weight(.semibold))
                        .frame(width: 64, alignment: .leading)
                    Text("正确 \(st.ok) / \(st.n)")
                        .font(.subheadline.monospacedDigit())
                    Spacer()
                    if st.letters > 0 {
                        Text("错 \(st.letters) 字母")
                            .font(.caption)
                            .foregroundColor(AppTheme.danger)
                    }
                    Text(AppTheme.formatDuration(st.ms))
                        .font(.caption.monospacedDigit())
                        .foregroundColor(.secondary)
                        .frame(width: 72, alignment: .trailing)
                }
                .padding(.vertical, 2)
            }
        }
        .cardSurface()
    }

    private func quickExploreCard(word: String) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text("词根拆解示例")
                    .font(.headline)
                Text("看看单词如何拆成前缀、词根、后缀并引申出所有释义")
                    .font(.subheadline)
                    .foregroundColor(.secondary)
            }
            Spacer()
            Button("查看 \(word)") {
                appState.openWord(word)
            }
            .buttonStyle(.bordered)
        }
        .cardSurface()
    }
}
