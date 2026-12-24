import AppKit
import CoreGraphics

let size = CGSize(width: 1024, height: 1024)
let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: Int(size.width),
    pixelsHigh: Int(size.height),
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
)!

NSGraphicsContext.saveGraphicsState()
let ctx = NSGraphicsContext(bitmapImageRep: rep)!
NSGraphicsContext.current = ctx
let cg = ctx.cgContext

let rect = CGRect(x: 92, y: 92, width: 840, height: 840)
let path = CGPath(roundedRect: rect, cornerWidth: 190, cornerHeight: 190, transform: nil)
cg.saveGState()
cg.addPath(path)
cg.clip()

// TokenTracker 风格：极简深炭黑底色 (#0d0f0e)
let cs = CGColorSpaceCreateDeviceRGB()
let bgGrad = CGGradient(colorsSpace: cs, colors: [
    NSColor(red: 0.08, green: 0.09, blue: 0.08, alpha: 1.0).cgColor,
    NSColor(red: 0.04, green: 0.05, blue: 0.04, alpha: 1.0).cgColor
] as CFArray, locations: [0.0, 1.0])!
cg.drawLinearGradient(bgGrad, start: CGPoint(x: 92, y: 932), end: CGPoint(x: 932, y: 92), options: [])

// 极其克制的翠绿微光
let glow = CGGradient(colorsSpace: cs, colors: [
    NSColor(red: 0.06, green: 0.73, blue: 0.51, alpha: 0.18).cgColor,
    NSColor(red: 0.06, green: 0.73, blue: 0.51, alpha: 0.0).cgColor
] as CFArray, locations: [0.0, 1.0])!
cg.drawRadialGradient(glow, startCenter: CGPoint(x: 680, y: 700), startRadius: 0, endCenter: CGPoint(x: 680, y: 700), endRadius: 480, options: [])

// 细腻边框
cg.addPath(path)
cg.setStrokeColor(NSColor.white.withAlphaComponent(0.11).cgColor)
cg.setLineWidth(8)
cg.strokePath()

func px(_ x: CGFloat) -> CGFloat { 92 + (x - 4) * (840.0 / 512.0) }
func py(_ y: CGFloat) -> CGFloat { 92 + (512.0 - y) * (840.0 / 512.0) }
func ps(_ s: CGFloat) -> CGFloat { s * (840.0 / 512.0) }

let offWhite = NSColor(red: 0.95, green: 0.96, blue: 0.95, alpha: 1.0)
let emerald = NSColor(red: 0.06, green: 0.73, blue: 0.51, alpha: 1.0)
let mint = NSColor(red: 0.43, green: 0.91, blue: 0.72, alpha: 1.0)
let dark = NSColor(red: 0.05, green: 0.06, blue: 0.05, alpha: 1.0)

cg.setLineCap(.round)
cg.setLineJoin(.round)

// 主干
cg.beginPath()
cg.move(to: CGPoint(x: px(120), y: py(256)))
cg.addLine(to: CGPoint(x: px(220), y: py(256)))
cg.setStrokeColor(offWhite.cgColor)
cg.setLineWidth(ps(26))
cg.strokePath()

// 上分支（翠绿）
cg.beginPath()
cg.move(to: CGPoint(x: px(220), y: py(256)))
cg.addCurve(to: CGPoint(x: px(334), y: py(148)), control1: CGPoint(x: px(272), y: py(256)), control2: CGPoint(x: px(268), y: py(148)))
cg.addLine(to: CGPoint(x: px(382), y: py(148)))
cg.setStrokeColor(emerald.cgColor)
cg.setLineWidth(ps(24))
cg.strokePath()

// 中分支（灰白）
cg.beginPath()
cg.move(to: CGPoint(x: px(220), y: py(256)))
cg.addLine(to: CGPoint(x: px(382), y: py(256)))
cg.setStrokeColor(offWhite.cgColor)
cg.setLineWidth(ps(24))
cg.strokePath()

// 下分支（浅翠绿）
cg.beginPath()
cg.move(to: CGPoint(x: px(220), y: py(256)))
cg.addCurve(to: CGPoint(x: px(334), y: py(364)), control1: CGPoint(x: px(272), y: py(256)), control2: CGPoint(x: px(268), y: py(364)))
cg.addLine(to: CGPoint(x: px(382), y: py(364)))
cg.setStrokeColor(mint.cgColor)
cg.setLineWidth(ps(24))
cg.strokePath()

// 左侧词根主圆
let rootR = ps(42)
cg.setFillColor(offWhite.cgColor)
cg.fillEllipse(in: CGRect(x: px(120) - rootR, y: py(256) - rootR, width: rootR * 2, height: rootR * 2))
let innerR = ps(18)
cg.setFillColor(dark.cgColor)
cg.fillEllipse(in: CGRect(x: px(120) - innerR, y: py(256) - innerR, width: innerR * 2, height: innerR * 2))

// 汇合节点
let hubOuter = ps(22)
cg.setFillColor(offWhite.cgColor)
cg.fillEllipse(in: CGRect(x: px(220) - hubOuter, y: py(256) - hubOuter, width: hubOuter * 2, height: hubOuter * 2))
let hubInner = ps(11)
cg.setFillColor(dark.cgColor)
cg.fillEllipse(in: CGRect(x: px(220) - hubInner, y: py(256) - hubInner, width: hubInner * 2, height: hubInner * 2))

// 右侧三个端点圆
func dot(x: CGFloat, y: CGFloat, color: NSColor) {
    let r = ps(24)
    cg.setFillColor(color.cgColor)
    cg.fillEllipse(in: CGRect(x: px(x) - r, y: py(y) - r, width: r * 2, height: r * 2))
}
dot(x: 384, y: 148, color: emerald)
dot(x: 384, y: 256, color: offWhite)
dot(x: 384, y: 364, color: mint)

cg.restoreGState()
NSGraphicsContext.restoreGraphicsState()

let outURL = URL(fileURLWithPath: CommandLine.arguments[1])
let pngData = rep.representation(using: .png, properties: [:])!
try pngData.write(to: outURL)
print("Generated TokenTracker-style icon PNG at \(outURL.path)")
