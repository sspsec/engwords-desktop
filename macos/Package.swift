// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "EngWordsMac",
    platforms: [
        .macOS(.v13)
    ],
    products: [
        .executable(name: "EngWordsMac", targets: ["EngWordsMac"])
    ],
    targets: [
        .executableTarget(
            name: "EngWordsMac",
            path: "Sources/EngWordsMac"
        )
    ]
)
