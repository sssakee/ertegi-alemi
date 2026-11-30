// Cuts the figures of a sprite sheet (figures in one row on a flat background) into
// separate transparent PNGs, left to right, using macOS Vision subject lifting.
// Usage: swift tools/cutout.swift <sheet.png> <outDir> <name1,name2,...>
// Prints one JSON line per sprite: {"name":…,"w":…,"h":…}
import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 4 else { print("usage: swift cutout.swift <sheet.png> <outDir> <names>"); exit(1) }
let outDir = URL(fileURLWithPath: args[2])
let names = args[3].split(separator: ",").map(String.init)
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: args[1]) as CFURL, nil),
      let image = CGImageSourceCreateImageAtIndex(src, 0, nil) else { print("cannot read \(args[1])"); exit(1) }
let handler = VNImageRequestHandler(cgImage: image)
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let obs = request.results?.first else { print("no foreground found"); exit(1) }
let masked = try obs.generateMaskedImage(ofInstances: obs.allInstances, from: handler, croppedToInstancesExtent: false)
let ci = CIImage(cvPixelBuffer: masked)
guard let lifted = CIContext().createCGImage(ci, from: ci.extent) else { print("render failed"); exit(1) }

// Draw into a known RGBA buffer (row 0 = top of the picture).
let W = lifted.width, H = lifted.height
var px = [UInt8](repeating: 0, count: W * H * 4)
let space = CGColorSpaceCreateDeviceRGB()
px.withUnsafeMutableBytes { raw in
  let ctx = CGContext(data: raw.baseAddress, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: space,
                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.draw(lifted, in: CGRect(x: 0, y: 0, width: W, height: H))
}
let alpha = { (x: Int, y: Int) -> UInt8 in px[(y * W + x) * 4 + 3] }

// Columns that contain the figure; empty column gaps separate the figures.
var col = [Int](repeating: 0, count: W)
for y in 0..<H { for x in 0..<W where alpha(x, y) > 40 { col[x] += 1 } }
var runs: [(Int, Int)] = []
var start = -1
for x in 0..<W {
  let on = col[x] > 2
  if on && start < 0 { start = x }
  if !on && start >= 0 { runs.append((start, x - 1)); start = -1 }
}
if start >= 0 { runs.append((start, W - 1)) }
runs = runs.filter { $0.1 - $0.0 >= 8 }
// More pieces than names (a bow, a tail apart from its body): merge across the narrowest gaps.
while runs.count > names.count {
  var best = 0
  for i in 0..<(runs.count - 1) where runs[i + 1].0 - runs[i].1 < runs[best + 1].0 - runs[best].1 { best = i }
  runs[best] = (runs[best].0, runs[best + 1].1)
  runs.remove(at: best + 1)
}
if runs.count < names.count { FileHandle.standardError.write("warning: found \(runs.count) figures for \(names.count) names (figures touch?)\n".data(using: .utf8)!) }

for (i, r) in runs.enumerated() where i < names.count {
  var top = H, bottom = 0
  for y in 0..<H { for x in r.0...r.1 where alpha(x, y) > 40 { top = min(top, y); bottom = max(bottom, y); break } }
  let pad = 4
  let rect = CGRect(x: max(0, r.0 - pad), y: max(0, top - pad), width: min(W, r.1 + pad + 1) - max(0, r.0 - pad), height: min(H, bottom + pad + 1) - max(0, top - pad))
  guard let crop = lifted.cropping(to: rect) else { continue }
  let url = outDir.appendingPathComponent(names[i] + ".png")
  guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else { continue }
  CGImageDestinationAddImage(dest, crop, nil)
  CGImageDestinationFinalize(dest)
  print("{\"name\":\"\(names[i])\",\"w\":\(crop.width),\"h\":\(crop.height)}")
}
