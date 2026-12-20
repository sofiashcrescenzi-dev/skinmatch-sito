// LO SCONTORNO CON APPLE VISION, SUL MAC (20/12/2026, card B dei siti Agoranomos).
//
// Legge da stdin righe «id<TAB>percorso della foto» e per ognuna scrive in <cartella>:
//   <id>.mask.png   la maschera morbida del soggetto, in grigi a 8 bit, alla misura della foto
// e su stdout una riga JSON: {"id", "ok", "n" (soggetti trovati), "aree" (quota di ogni soggetto),
// "testo" ([{t, c, b:[x,y,w,h]}], b in proporzioni con l'origine in ALTO a sinistra), "ms", "err"}.
//
// ⚠️ PERCHE CON IL RUNTIME E NON COI TIPI. VNGenerateForegroundInstanceMaskRequest c'e da macOS 14, ma gli strumenti
// da riga di comando di questo Mac hanno l'SDK di macOS 11: il compilatore non conosce la classe. La si chiama per
// nome (NSClassFromString) e i suoi metodi passano da un protocollo @objc con i selettori scritti a mano. Il sistema
// (macOS 15) la classe ce l'ha: se un giorno mancasse, ogni riga esce con ok=false e la pipeline usa la foto intera.
//
// Compilare:  swiftc -O scontorna.swift -o scontorna
// Usare:      printf 'a1\t/percorso/foto.webp\n' | ./scontorna /cartella/maschere
import Foundation
import Vision
import CoreImage
import ImageIO
import CoreVideo

@objc protocol MascheraIstanze {
  @objc var allInstances: IndexSet { get }
  @objc var instanceMask: CVPixelBuffer { get }
  @objc(generateScaledMaskForImageForInstances:fromRequestHandler:error:)
  func generateScaledMask(forInstances: IndexSet, from: VNImageRequestHandler) throws -> CVPixelBuffer
}

func scriviJSON(_ d: [String: Any]) {
  if let data = try? JSONSerialization.data(withJSONObject: d, options: []), let s = String(data: data, encoding: .utf8) {
    print(s)
    fflush(stdout)
  }
}

func caricaImmagine(_ percorso: String) -> CGImage? {
  let url = URL(fileURLWithPath: percorso) as CFURL
  guard let src = CGImageSourceCreateWithURL(url, nil) else { return nil }
  return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

// la maschera float (0..1) diventa un PNG in grigi a 8 bit
func salvaMaschera(_ pb: CVPixelBuffer, _ dest: String) -> Bool {
  CVPixelBufferLockBaseAddress(pb, .readOnly)
  defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
  let w = CVPixelBufferGetWidth(pb), h = CVPixelBufferGetHeight(pb)
  let riga = CVPixelBufferGetBytesPerRow(pb)
  guard let base = CVPixelBufferGetBaseAddress(pb) else { return false }
  let formato = CVPixelBufferGetPixelFormatType(pb)
  var byte = [UInt8](repeating: 0, count: w * h)
  for y in 0..<h {
    let r = base.advanced(by: y * riga)
    for x in 0..<w {
      var v: Float = 0
      if formato == kCVPixelFormatType_OneComponent32Float {
        v = r.assumingMemoryBound(to: Float.self)[x]
      } else if formato == kCVPixelFormatType_OneComponent8 {
        v = Float(r.assumingMemoryBound(to: UInt8.self)[x]) / 255
      } else {
        return false
      }
      byte[y * w + x] = UInt8(max(0, min(255, (v * 255).rounded())))
    }
  }
  guard let prov = CGDataProvider(data: Data(byte) as CFData),
        let img = CGImage(width: w, height: h, bitsPerComponent: 8, bitsPerPixel: 8, bytesPerRow: w,
                          space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGBitmapInfo(rawValue: 0),
                          provider: prov, decode: nil, shouldInterpolate: false, intent: .defaultIntent),
        let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: dest) as CFURL, "public.png" as CFString, 1, nil)
  else { return false }
  CGImageDestinationAddImage(d, img, nil)
  return CGImageDestinationFinalize(d)
}

// quanta parte della foto occupa ogni soggetto (dalla maschera a etichette, bassa risoluzione)
func aree(_ pb: CVPixelBuffer, _ n: Int) -> [Double] {
  CVPixelBufferLockBaseAddress(pb, .readOnly)
  defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
  let w = CVPixelBufferGetWidth(pb), h = CVPixelBufferGetHeight(pb)
  let riga = CVPixelBufferGetBytesPerRow(pb)
  guard let base = CVPixelBufferGetBaseAddress(pb), w > 0, h > 0 else { return [] }
  var conta = [Int](repeating: 0, count: n + 1)
  for y in 0..<h {
    let r = base.advanced(by: y * riga).assumingMemoryBound(to: UInt8.self)
    for x in 0..<w { let e = Int(r[x]); if e <= n { conta[e] += 1 } }
  }
  return (1...max(1, n)).map { $0 < conta.count ? Double(conta[$0]) / Double(w * h) : 0 }
}

let args = CommandLine.arguments
guard args.count >= 2 else {
  FileHandle.standardError.write("uso: scontorna <cartella delle maschere> < righe id<TAB>percorso\n".data(using: .utf8)!)
  exit(2)
}
let cartella = args[1]
try? FileManager.default.createDirectory(atPath: cartella, withIntermediateDirectories: true)
let classe = NSClassFromString("VNGenerateForegroundInstanceMaskRequest") as? VNRequest.Type

while let linea = readLine() {
  let parti = linea.split(separator: "\t", maxSplits: 1).map(String.init)
  guard parti.count == 2 else { continue }
  let id = parti[0], percorso = parti[1]
  let t0 = Date()
  var esito: [String: Any] = ["id": id, "ok": false]
  autoreleasepool {
    guard let cg = caricaImmagine(percorso) else { esito["err"] = "foto illeggibile"; return }
    let handler = VNImageRequestHandler(cgImage: cg, options: [:])
    // il testo: le filigrane e le scritte sopra la foto
    let testo = VNRecognizeTextRequest()
    testo.recognitionLevel = .accurate
    testo.usesLanguageCorrection = false
    testo.minimumTextHeight = 0.02
    var richieste: [VNRequest] = [testo]
    var maschera: VNRequest? = nil
    if let c = classe { let r = (c as NSObject.Type).init() as! VNRequest; maschera = r; richieste.append(r) }
    do { try handler.perform(richieste) } catch { esito["err"] = "vision: \(error.localizedDescription)" }
    var righe: [[String: Any]] = []
    for o in (testo.results as? [VNRecognizedTextObservation]) ?? [] {
      guard let cand = o.topCandidates(1).first else { continue }
      let b = o.boundingBox
      righe.append(["t": cand.string, "c": Double(cand.confidence),
                    "b": [Double(b.minX), Double(1 - b.maxY), Double(b.width), Double(b.height)].map { ($0 * 10000).rounded() / 10000 }])
    }
    esito["testo"] = righe
    guard let m = maschera else { esito["err"] = esito["err"] ?? "VNGenerateForegroundInstanceMaskRequest assente"; return }
    guard let oss = (m.results as [AnyObject]?)?.first else { esito["n"] = 0; return }
    let obs = unsafeBitCast(oss, to: MascheraIstanze.self)
    let tutte = obs.allInstances
    esito["n"] = tutte.count
    esito["aree"] = aree(obs.instanceMask, tutte.count).map { ($0 * 10000).rounded() / 10000 }
    do {
      let pb = try obs.generateScaledMask(forInstances: tutte, from: handler)
      if salvaMaschera(pb, "\(cartella)/\(id).mask.png") { esito["ok"] = true } else { esito["err"] = "maschera non salvata" }
    } catch {
      esito["err"] = "maschera: \(error.localizedDescription)"
    }
  }
  esito["ms"] = Int(Date().timeIntervalSince(t0) * 1000)
  scriviJSON(esito)
}
