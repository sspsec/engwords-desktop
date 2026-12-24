import SwiftUI

enum AppTheme {
    // 语义色彩：前缀、词根、后缀、基词
    static let prefix = Color(red: 0.17, green: 0.45, blue: 0.85)
    static let root = Color(red: 0.85, green: 0.48, blue: 0.08)
    static let suffix = Color(red: 0.56, green: 0.28, blue: 0.82)
    static let base = Color(red: 0.09, green: 0.60, blue: 0.55)
    static let whole = Color(red: 0.42, green: 0.47, blue: 0.55)

    static let success = Color(red: 0.12, green: 0.66, blue: 0.36)
    static let danger = Color(red: 0.86, green: 0.24, blue: 0.24)
    static let warning = Color(red: 0.90, green: 0.58, blue: 0.10)
    static let gold = Color(red: 0.92, green: 0.68, blue: 0.12)

    static func partColor(for kind: String) -> Color {
        switch kind {
        case "prefix": return prefix
        case "root": return root
        case "suffix": return suffix
        case "base": return base
        default: return whole
        }
    }

    static func partLabel(for kind: String) -> String {
        switch kind {
        case "prefix": return "前缀"
        case "root": return "词根"
        case "suffix": return "后缀"
        case "base": return "基词"
        default: return "整词"
        }
    }

    static func levelLabel(for level: String) -> String {
        switch level {
        case "known": return "已掌握"
        case "learning": return "学习中"
        case "relearn": return "待重学"
        default: return "未学"
        }
    }

    static func levelColor(for level: String) -> Color {
        switch level {
        case "known": return success
        case "learning": return prefix
        case "relearn": return warning
        default: return .secondary
        }
    }

    static func stepLabel(for step: String) -> String {
        switch step {
        case "follow": return "跟写"
        case "spell": return "拼写"
        case "dictate": return "听写"
        case "recall": return "默写"
        case "check": return "辨义"
        default: return step
        }
    }

    static func partSectionLabel(for part: String) -> String {
        switch part {
        case "new": return "新词"
        case "review": return "复习"
        case "redo": return "错词重练"
        case "phone": return "手机刷词"
        case "practice": return "自由练习"
        default: return part
        }
    }

    static func formatDuration(_ ms: Int) -> String {
        let totalSec = max(0, ms / 1000)
        if totalSec < 60 { return "\(totalSec) 秒" }
        let mins = totalSec / 60
        if mins < 60 { return "\(mins) 分钟" }
        let hrs = mins / 60
        let rem = mins % 60
        return rem > 0 ? "\(hrs) 小时 \(rem) 分钟" : "\(hrs) 小时"
    }
}

struct CardSurface: ViewModifier {
    var padding: CGFloat = 18
    var cornerRadius: CGFloat = 14

    func body(content: Content) -> some View {
        content
            .padding(padding)
            .background(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .fill(Color(nsColor: .controlBackgroundColor))
            )
            .overlay(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .strokeBorder(Color(nsColor: .separatorColor).opacity(0.45), lineWidth: 0.75)
            )
            .shadow(color: .black.opacity(0.04), radius: 8, y: 2)
    }
}

extension View {
    func cardSurface(padding: CGFloat = 18, cornerRadius: CGFloat = 14) -> some View {
        modifier(CardSurface(padding: padding, cornerRadius: cornerRadius))
    }
}
