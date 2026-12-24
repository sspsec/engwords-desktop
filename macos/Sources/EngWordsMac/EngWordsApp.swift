import SwiftUI
import AppKit

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationWillTerminate(_ notification: Notification) {
        BackendService.shared.shutdown()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }
}

final class TrafficLightAligner: NSObject {
    weak var window: NSWindow?
    private let titlebarHeight: CGFloat = 48

    init(window: NSWindow) {
        self.window = window
        super.init()
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(layoutButtons),
            name: NSWindow.didResizeNotification,
            object: window
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(layoutButtons),
            name: NSWindow.didEndLiveResizeNotification,
            object: window
        )
        DispatchQueue.main.async { [weak self] in
            self?.layoutButtons()
        }
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc func layoutButtons() {
        guard let window = window,
              let close = window.standardWindowButton(.closeButton),
              let mini = window.standardWindowButton(.miniaturizeButton),
              let zoom = window.standardWindowButton(.zoomButton),
              let container = close.superview else { return }

        // 让三个红绿灯在 48pt 顶栏内垂直精确居中，左侧起始 16pt，间距 20pt
        let btnHeight = close.frame.height
        let targetY = container.bounds.height - (titlebarHeight + btnHeight) / 2.0
        close.setFrameOrigin(NSPoint(x: 16, y: targetY))
        mini.setFrameOrigin(NSPoint(x: 36, y: targetY))
        zoom.setFrameOrigin(NSPoint(x: 56, y: targetY))
    }
}

struct WindowConfigurator: NSViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeNSView(context: Context) -> NSView {
        let view = NSView()
        DispatchQueue.main.async {
            if let window = view.window {
                window.titleVisibility = .hidden
                window.titlebarAppearsTransparent = true
                window.styleMask.insert(.fullSizeContentView)
                window.isMovableByWindowBackground = true
                window.backgroundColor = .clear
                // 用空的 NSToolbar 将系统标题栏区域拉高到和 48pt 顶栏一致
                if window.toolbar == nil {
                    let tb = NSToolbar(identifier: "EngWordsUnifiedToolbar")
                    tb.showsBaselineSeparator = false
                    window.toolbar = tb
                    window.toolbarStyle = .unifiedCompact
                }
                context.coordinator.aligner = TrafficLightAligner(window: window)
            }
        }
        return view
    }

    func updateNSView(_ nsView: NSView, context: Context) {
        context.coordinator.aligner?.layoutButtons()
    }

    final class Coordinator {
        var aligner: TrafficLightAligner?
    }
}

@main
struct EngWordsApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @StateObject private var appState = AppState()

    var body: some Scene {
        WindowGroup("词根拼词") {
            MainView()
                .environmentObject(appState)
                .background(WindowConfigurator())
                .ignoresSafeArea(.all, edges: .top)
                .frame(minWidth: 1020, minHeight: 680)
                .task {
                    await appState.bootstrap()
                }
        }
        .windowStyle(.hiddenTitleBar)
        .defaultSize(width: 1280, height: 840)
        .commands {
            CommandGroup(after: .newItem) {
                Button("打开数据与备份目录") {
                    NSWorkspace.shared.open(BackendService.shared.dataDirectory)
                }
                .keyboardShortcut("d", modifiers: [.command, .shift])
            }
        }
    }
}
