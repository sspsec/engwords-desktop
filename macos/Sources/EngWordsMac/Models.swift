import Foundation

// MARK: - Home & Overview

struct HomeResponse: Codable {
    let overview: Overview
    let met: Bool
    let settings: UserSettings
    let session: StudySession?
    let brief: BriefStats
    let first: String?
}

struct Overview: Codable {
    let day: String
    let due: Int
    let reviewLeft: Int
    let reviewed: Int
    let reviewGoal: Int
    let backlog: Int
    let relearnWaiting: Int
    let relearned: Int
    let newDone: Int
    let newLeft: Int
    let newPerDay: Int
    let reviewCap: Int
    let session: Bool
    let words: Int
    let unlearned: Int

    enum CodingKeys: String, CodingKey {
        case day, due, reviewed, backlog, relearned, session, words, unlearned
        case reviewLeft = "review_left"
        case reviewGoal = "review_goal"
        case relearnWaiting = "relearn_waiting"
        case newDone = "new_done"
        case newLeft = "new_left"
        case newPerDay = "new_per_day"
        case reviewCap = "review_cap"
    }
}

struct BriefStats: Codable {
    let ms: Int
    let totalMs: Int
    let streak: Int
    let learned: Int
    let words: Int

    enum CodingKeys: String, CodingKey {
        case ms, streak, learned, words
        case totalMs = "total_ms"
    }
}

// MARK: - Settings

struct UserSettings: Codable, Equatable {
    var newPerDay: Int
    var reviewCap: Int
    var backlogLimit: Int?
    var mix: String
    var dictation: Bool
    var autoplay: Bool
    var collPlay: Bool
    var keySound: Bool
    var keyVoice: String
    var effects: Bool
    var accent: String
    var rate: Double
    var dictationPlays: Int
    var retention: Double
    var dayStart: Int
    var backupEvery: Int
    var backupKeep: Int
    var backupDir: String?

    enum CodingKeys: String, CodingKey {
        case mix, dictation, autoplay, effects, accent, rate, retention
        case newPerDay = "new_per_day"
        case reviewCap = "review_cap"
        case backlogLimit = "backlog_limit"
        case collPlay = "coll_play"
        case keySound = "key_sound"
        case keyVoice = "key_voice"
        case dictationPlays = "dictation_plays"
        case dayStart = "day_start"
        case backupEvery = "backup_every"
        case backupKeep = "backup_keep"
        case backupDir = "backup_dir"
    }
}

struct PhoneAccessInfo: Codable {
    let on: Bool
    let urls: [String]
    let error: String
}

struct BackupItem: Codable, Identifiable {
    let name: String
    let size: Int?
    let time: String?

    var id: String { name }

    init(from decoder: Decoder) throws {
        if let container = try? decoder.container(keyedBy: CodingKeys.self) {
            name = (try? container.decode(String.self, forKey: .name)) ?? ""
            size = try? container.decode(Int.self, forKey: .size)
            time = try? container.decode(String.self, forKey: .time)
        } else {
            let single = try decoder.singleValueContainer()
            name = (try? single.decode(String.self)) ?? ""
            size = nil
            time = nil
        }
    }

    enum CodingKeys: String, CodingKey {
        case name, size, time
    }
}

struct SettingsPageResponse: Codable {
    let values: UserSettings
    let base: UserSettings
    let todayOnly: [String]
    let backups: [BackupItem]
    let days: Int
    let left: Int
    let folder: String
    let folderError: String?
    let phone: PhoneAccessInfo

    enum CodingKeys: String, CodingKey {
        case values, base, backups, days, left, folder, phone
        case todayOnly = "today_only"
        case folderError = "folder_error"
    }
}

// MARK: - Study Session

struct StudySession: Codable {
    let id: String
    let mode: String
    let part: String
    let new: Int?
    let review: Int?
    let turn: Int
    let item: StudyItem?
    let answered: Int
    let total: Int
    let skipped: [String]?
    let drill: [String: Int]?
    let peeked: [String]?
    let track: [TrackItem]?

    var isDrillActive: Bool {
        guard let drill = drill else { return false }
        return drill.values.contains(where: { $0 > 0 })
    }
}

struct StudyItem: Codable {
    let w: String
    let step: String
    let redo: Bool?
    let g: Int?
    let fav: Bool?
}

struct TrackItem: Codable, Identifiable {
    let done: Double
    let ok: Int
    let bad: Int
    let of: Int
    let name: String
    let now: Bool

    var id: String { name }
}

struct StartResponse: Codable {
    let session: StudySession?
    let overview: Overview
}

struct LetterResult: Codable, Identifiable {
    let c: String
    let ok: Bool

    var id: String { "\(UUID().uuidString)-\(c)" }

    enum CodingKeys: String, CodingKey {
        case c, ok
    }
}

struct PartResult: Codable, Identifiable {
    let part: String
    let kind: String
    let form: String
    let input: String
    let ok: Bool
    let hint: String

    var id: String { "\(part)-\(form)" }
}

struct AnswerDetail: Codable {
    let ok: Bool
    let typed: String?
    let letters: [LetterResult]?
    let parts: [PartResult]?
    let peeked: Bool?
    let misses: [Int]?
}

struct AnswerResponse: Codable {
    let result: AnswerDetail?
    let session: StudySession
    let track: [TrackItem]?
}

// MARK: - Word Detail

struct WordPage: Codable, Identifiable {
    let word: String
    let kind: String
    let freq: Double
    let topic: String
    let parts: [WordPartRef]
    let senses: [WordSense]
    let origin: String
    let background: String?
    let analysis: String?
    let tip: String?
    let confuse: [ConfuseItem]?
    let slots: [SlotInfo]
    let same: [RelatedWord]?
    let family: [FamilyWord]?
    let level: String
    let state: String
    let fav: Bool

    var id: String { word }
}

struct WordPartRef: Codable, Identifiable {
    let part: String
    let form: String

    var id: String { "\(part)-\(form)" }
}

struct WordSense: Codable, Identifiable {
    let id: String
    let pos: String
    let zh: String
    let uk: String?
    let us: String?
    let derive: String?
    let core: Bool
    let linked: Bool
    let coll: [Collocation]
    let syn: [NearWord]
    let ant: [NearWord]
    let forms: [String]?
}

struct Collocation: Codable, Identifiable {
    let en: String
    let zh: String

    var id: String { en }
}

struct NearWord: Codable, Identifiable {
    let w: String
    let pos: String?
    let zh: String?

    var id: String { "\(w)-\(pos ?? "")" }
}

struct ConfuseItem: Codable, Identifiable {
    let w: String
    let note: String?

    var id: String { w }
}

struct SlotInfo: Codable, Identifiable {
    let kind: String
    let part: String?
    let form: String
    let note: String?
    let main: String?
    let changed: Bool?
    let meanings: [String]?
    let origin: String?

    var id: String { "\(kind)-\(part ?? "none")-\(form)" }
}

struct RelatedWord: Codable, Identifiable {
    let word: String
    let pos: String?
    let zh: String?

    var id: String { word }

    init(from decoder: Decoder) throws {
        if let container = try? decoder.container(keyedBy: CodingKeys.self) {
            word = (try? container.decode(String.self, forKey: .word)) ?? ""
            pos = try? container.decode(String.self, forKey: .pos)
            zh = try? container.decode(String.self, forKey: .zh)
        } else {
            let single = try decoder.singleValueContainer()
            word = (try? single.decode(String.self)) ?? ""
            pos = nil
            zh = nil
        }
    }

    enum CodingKeys: String, CodingKey {
        case word, pos, zh
    }
}

struct FamilyWord: Codable, Identifiable {
    struct SimpleSense: Codable {
        let pos: String
        let zh: String
    }
    let word: String
    let senses: [SimpleSense]?
    let level: String?

    var id: String { word }
    var pos: String? { senses?.first?.pos }
    var zh: String? { senses?.first?.zh }
}

// MARK: - Today Report

struct TodayReport: Codable {
    let new: Int
    let relearned: Int
    let reviewed: Int
    let met: Bool
    let more: Bool
    let all: Bool
    let ms: Int
    let stages: [TodayStage]
    let words: [TodayBadWord]
}

struct TodayStage: Codable, Identifiable {
    let part: String
    let step: String
    let ms: Int
    let letters: Int
    let n: Int
    let ok: Int

    var id: String { "\(part)-\(step)" }
}

struct TodayBadWord: Codable, Identifiable {
    let word: String
    let pos: String
    let zh: String
    let fav: Bool
    let steps: [String]

    var id: String { word }
}

// MARK: - Word Library Table

struct TableCounts: Codable {
    let prefix: Int
    let root: Int
    let suffix: Int
    let whole: Int
    let word: Int
}

struct PartRow: Codable, Identifiable {
    let main: String
    let forms: [String]
    let meanings: [String]
    let words: [PartWordEntry]

    var id: String { main + meanings.joined(separator: ",") }
}

struct PartWordEntry: Codable, Identifiable {
    let word: String
    let pos: Int
    let len: Int
    let changed: Bool

    var id: String { word }

    init(from decoder: Decoder) throws {
        var container = try decoder.unkeyedContainer()
        word = try container.decode(String.self)
        pos = try container.decode(Int.self)
        len = try container.decode(Int.self)
        changed = try container.decode(Bool.self)
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.unkeyedContainer()
        try container.encode(word)
        try container.encode(pos)
        try container.encode(len)
        try container.encode(changed)
    }
}

struct WholeWordRow: Codable, Identifiable {
    let word: String
    let senses: [[String]]
    let topic: String
    let freq: Double

    var id: String { word }
}

struct TableColumns: Codable {
    let prefix: [PartRow]
    let root: [PartRow]
    let suffix: [PartRow]
    let whole: [WholeWordRow]
}

struct TableResponse: Codable {
    let counts: TableCounts
    let columns: TableColumns
    let levels: [String: String]
    let zh: [String: String]
}

// MARK: - Progress / Situation

struct ProgressWord: Codable, Identifiable {
    let word: String
    let senses: [[String]]
    let kind: String
    let freq: Double
    let state: String
    let last: String?
    let ago: Int?
    let ok: Int?
    let n: Int?
    let miss: Int?
    let fav: Int?
    let d: Double?
    let lapses: Int?
    let due: Int?

    var id: String { word }
    var isFav: Bool { (fav ?? 0) == 1 }
    var accuracy: Double? {
        guard let ok, let n, n > 0 else { return nil }
        return Double(ok) / Double(n)
    }
}

struct ProgressResponse: Codable {
    let words: [ProgressWord]
}

// MARK: - API Error

struct APIErrorResponse: Codable {
    let error: String
}
