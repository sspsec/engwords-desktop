import SwiftUI

struct WordDetailView: View {
    @EnvironmentObject var appState: AppState
    let word: WordPage
    let onClose: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            // 顶部标题栏
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 10) {
                        Text(word.word)
                            .font(.system(size: 32, weight: .bold, design: .rounded))
                        Text(AppTheme.levelLabel(for: word.level))
                            .font(.caption.weight(.semibold))
                            .foregroundColor(AppTheme.levelColor(for: word.level))
                            .padding(.horizontal, 8)
                            .padding(.vertical, 3)
                            .background(AppTheme.levelColor(for: word.level).opacity(0.12))
                            .clipShape(Capsule())
                        if word.kind == "whole" {
                            Text("整词")
                                .font(.caption.weight(.medium))
                                .foregroundColor(AppTheme.whole)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 3)
                                .background(AppTheme.whole.opacity(0.12))
                                .clipShape(Capsule())
                        }
                    }

                    // 音标 + 发音按钮
                    HStack(spacing: 12) {
                        if let uk = word.senses.first?.uk, !uk.isEmpty {
                            Button {
                                appState.speak(word.word, accent: "uk")
                            } label: {
                                Label("英 /\(uk)/", systemImage: "speaker.wave.2.fill")
                                    .font(.caption)
                            }
                            .buttonStyle(.bordered)
                            .controlSize(.small)
                        }
                        if let us = word.senses.first?.us, !us.isEmpty {
                            Button {
                                appState.speak(word.word, accent: "us")
                            } label: {
                                Label("美 /\(us)/", systemImage: "speaker.wave.2.fill")
                                    .font(.caption)
                            }
                            .buttonStyle(.bordered)
                            .controlSize(.small)
                        }
                    }
                }

                Spacer()

                HStack(spacing: 8) {
                    Button {
                        Task { await appState.toggleFavorite(word: word.word, on: !word.fav) }
                    } label: {
                        Image(systemName: word.fav ? "star.fill" : "star")
                            .foregroundColor(word.fav ? AppTheme.gold : .secondary)
                    }
                    .buttonStyle(.bordered)
                    .help(word.fav ? "取消收藏" : "收藏单词")

                    Button {
                        Task { await appState.markKnown(word: word.word, on: word.state != "known") }
                    } label: {
                        Text(word.state == "known" ? "取消已掌握" : "标为已掌握")
                    }
                    .buttonStyle(.bordered)

                    Button {
                        onClose()
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .font(.title3)
                            .foregroundColor(.secondary)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(20)

            Divider()

            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    // 词根拆分
                    if !word.slots.isEmpty {
                        slotsSection
                    }

                    // 释义与搭配
                    sensesSection

                    // 词源与辨析
                    if !word.origin.isEmpty || (word.analysis?.isEmpty == false) || (word.tip?.isEmpty == false) {
                        etymologySection
                    }

                    // 词族
                    if let family = word.family, !family.isEmpty {
                        familySection(family)
                    }
                }
                .padding(20)
            }
        }
        .onAppear {
            if appState.autoplayEnabled {
                appState.speak(word.word)
            }
        }
    }

    private var slotsSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("构词拆解")
                .font(.headline)

            HStack(spacing: 10) {
                ForEach(Array(word.slots.enumerated()), id: \.element.id) { idx, slot in
                    if idx > 0 {
                        Text("+")
                            .font(.title3.bold())
                            .foregroundColor(.secondary)
                    }
                    let color = AppTheme.partColor(for: slot.kind)
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(spacing: 6) {
                            Text(slot.form)
                                .font(.system(size: 18, weight: .bold, design: .rounded))
                                .foregroundColor(color)
                            Text(AppTheme.partLabel(for: slot.kind))
                                .font(.caption2.weight(.semibold))
                                .foregroundColor(color)
                                .padding(.horizontal, 5)
                                .padding(.vertical, 2)
                                .background(color.opacity(0.14))
                                .clipShape(Capsule())
                        }
                        if let meanings = slot.meanings, !meanings.isEmpty {
                            Text(meanings.prefix(2).joined(separator: "；"))
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                        if slot.changed == true, let main = slot.main {
                            Text("原形 \(main)")
                                .font(.caption2)
                                .foregroundColor(.secondary.opacity(0.8))
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 10)
                    .background(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .fill(color.opacity(0.08))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .strokeBorder(color.opacity(0.25), lineWidth: 1)
                    )
                }
            }
        }
        .cardSurface(padding: 16)
    }

    private var sensesSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("释义与搭配")
                .font(.headline)

            ForEach(word.senses) { sense in
                VStack(alignment: .leading, spacing: 8) {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text(sense.pos)
                            .font(.subheadline.bold().italic())
                            .foregroundColor(AppTheme.prefix)
                        Text(sense.zh)
                            .font(.system(size: 15, weight: .semibold))
                        if !sense.core {
                            Text("扩展义")
                                .font(.caption2)
                                .foregroundColor(.secondary)
                                .padding(.horizontal, 5)
                                .padding(.vertical, 1)
                                .background(Color.secondary.opacity(0.12))
                                .clipShape(Capsule())
                        }
                    }

                    if let derive = sense.derive, !derive.isEmpty {
                        HStack(spacing: 6) {
                            Image(systemName: "arrow.turn.down.right")
                                .font(.caption)
                                .foregroundColor(AppTheme.root)
                            Text(derive)
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                    }

                    if !sense.coll.isEmpty {
                        VStack(alignment: .leading, spacing: 4) {
                            ForEach(sense.coll.prefix(4)) { c in
                                Button {
                                    appState.speak(c.en)
                                } label: {
                                    HStack(spacing: 6) {
                                        Image(systemName: "speaker.wave.1")
                                            .font(.caption2)
                                            .foregroundColor(AppTheme.prefix)
                                        Text(c.en)
                                            .font(.subheadline.weight(.medium))
                                            .foregroundColor(.primary)
                                        Text(c.zh)
                                            .font(.caption)
                                            .foregroundColor(.secondary)
                                        Spacer()
                                    }
                                    .padding(.vertical, 2)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .padding(.leading, 8)
                    }

                    if !sense.syn.isEmpty || !sense.ant.isEmpty {
                        HStack(spacing: 12) {
                            if !sense.syn.isEmpty {
                                HStack(spacing: 4) {
                                    Text("近:")
                                        .font(.caption2.bold())
                                        .foregroundColor(AppTheme.success)
                                    ForEach(sense.syn.prefix(3)) { s in
                                        Button(s.w) { appState.openWord(s.w) }
                                            .buttonStyle(.link)
                                            .font(.caption)
                                    }
                                }
                            }
                            if !sense.ant.isEmpty {
                                HStack(spacing: 4) {
                                    Text("反:")
                                        .font(.caption2.bold())
                                        .foregroundColor(AppTheme.danger)
                                    ForEach(sense.ant.prefix(3)) { a in
                                        Button(a.w) { appState.openWord(a.w) }
                                            .buttonStyle(.link)
                                            .font(.caption)
                                    }
                                }
                            }
                        }
                    }
                }
                .padding(.vertical, 4)

                if sense.id != word.senses.last?.id {
                    Divider()
                }
            }
        }
        .cardSurface(padding: 16)
    }

    private var etymologySection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("词源与助记")
                .font(.headline)
            if !word.origin.isEmpty {
                Text(word.origin)
                    .font(.subheadline)
                    .foregroundColor(.primary)
            }
            if let analysis = word.analysis, !analysis.isEmpty {
                Text(analysis)
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
            if let tip = word.tip, !tip.isEmpty {
                HStack(spacing: 6) {
                    Image(systemName: "lightbulb.fill")
                        .foregroundColor(AppTheme.warning)
                        .font(.caption)
                    Text(tip)
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
            }
        }
        .cardSurface(padding: 16)
    }

    private func familySection(_ family: [FamilyWord]) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("同族词汇")
                .font(.headline)
            FlowLayout(spacing: 8) {
                ForEach(family.prefix(18)) { item in
                    Button {
                        appState.openWord(item.word)
                    } label: {
                        HStack(spacing: 4) {
                            Text(item.word)
                                .font(.caption.weight(.semibold))
                            if let pos = item.pos, !pos.isEmpty {
                                Text(pos)
                                    .font(.caption2)
                                    .foregroundColor(.secondary)
                            }
                        }
                        .padding(.horizontal, 9)
                        .padding(.vertical, 4)
                        .background(AppTheme.levelColor(for: item.level ?? "new").opacity(0.1))
                        .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .cardSurface(padding: 16)
    }
}

/// 简单的自适应换行标签布局
struct FlowLayout: Layout {
    var spacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let maxWidth = proposal.width ?? .infinity
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x + size.width > maxWidth, x > 0 {
                x = 0
                y += rowHeight + spacing
                rowHeight = 0
            }
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
        }
        return CGSize(width: maxWidth, height: y + rowHeight)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX
        var y = bounds.minY
        var rowHeight: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x + size.width > bounds.maxX, x > bounds.minX {
                x = bounds.minX
                y += rowHeight + spacing
                rowHeight = 0
            }
            subview.place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
            x += size.width + spacing
            rowHeight = max(rowHeight, size.height)
        }
    }
}
