// Usage: swift pdf-to-images.swift <file.pdf> <output prefix>: writes <prefix>-1.png, <prefix>-2.png… (A4, 1240×1754).
import AppKit
import Quartz

let pageSize = CGSize(width: 1240, height: 1754)
let arguments = CommandLine.arguments
guard arguments.count == 3, let document = PDFDocument(url: URL(fileURLWithPath: arguments[1])) else {
    fatalError("Cannot open the PDF: \(arguments.dropFirst().first ?? "no path given")")
}
for index in 0..<document.pageCount {
    let context = CGContext(data: nil, width: Int(pageSize.width), height: Int(pageSize.height), bitsPerComponent: 8, bytesPerRow: 0,
                            space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)!
    let page = document.page(at: index)!
    let bounds = page.bounds(for: .mediaBox)
    context.setFillColor(gray: 1, alpha: 1)
    context.fill(CGRect(origin: .zero, size: pageSize))
    context.scaleBy(x: pageSize.width / bounds.width, y: pageSize.height / bounds.height)
    page.draw(with: .mediaBox, to: context)
    let png = NSBitmapImageRep(cgImage: context.makeImage()!).representation(using: .png, properties: [:])!
    try! png.write(to: URL(fileURLWithPath: "\(arguments[2])-\(index + 1).png"))
}
