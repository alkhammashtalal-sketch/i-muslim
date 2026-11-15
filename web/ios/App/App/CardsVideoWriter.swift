import AVFoundation
import CoreGraphics
import CoreVideo
import ImageIO

// «حفظ فيديو» of «شارك العلم» (add-on 0072-add169 §٢): the video written on the device, with no server and no service.
// The pictures come from web/src/v2/cards/video/export.ts (the fan drawn on a canvas, 1080 × 1920), each distinct one
// once as a JPEG with the frames it lasts; they are written with AVAssetWriter as H.264 in MP4, at 30 frames a second,
// the picture's track alone (no sound, CLAUDE.md §11), the file's index at its front (Meta's story video: "moov atom at
// the front of the file", https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media ).
// AVFoundation, ImageIO and CoreVideo only (no UIKit, no Capacitor): web/scripts/cards-video-ios-check.sh builds this file
// alone with a small driver and runs it on the simulator and on the Mac.
// Apple's documentation for the calls used:
//   https://developer.apple.com/documentation/avfoundation/avassetwriter
//   https://developer.apple.com/documentation/avfoundation/avassetwriter/init(outputurl:filetype:)
//   https://developer.apple.com/documentation/avfoundation/avassetwriterinput/init(mediatype:outputsettings:)
//   https://developer.apple.com/documentation/avfoundation/avassetwriterinputpixelbufferadaptor
//   https://developer.apple.com/documentation/avfoundation/avassetwriterinputpixelbufferadaptor/append(_:withpresentationtime:)
//   https://developer.apple.com/documentation/avfoundation/avassetwriter/endsession(atsourcetime:)
//   https://developer.apple.com/documentation/avfoundation/avassetwriter/finishwriting(completionhandler:)
//   https://developer.apple.com/documentation/imageio/cgimagesourcecreateimageatindex(_:_:_:)
final class CardsVideoWriter {
    struct Failure: Error, CustomStringConvertible {
        let description: String
    }

    let url: URL
    let width: Int
    let height: Int
    let fps: Int32
    private let writer: AVAssetWriter
    private let input: AVAssetWriterInput
    private let adaptor: AVAssetWriterInputPixelBufferAdaptor
    private let space = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
    /// The frames written so far: the next frame's time is frames / fps.
    private(set) var frames: Int64 = 0

    init(url: URL, width: Int, height: Int, fps: Int32) throws {
        self.url = url
        self.width = width
        self.height = height
        self.fps = fps
        try? FileManager.default.removeItem(at: url)
        writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
        writer.shouldOptimizeForNetworkUse = true
        let settings: [String: Any] = [
            AVVideoCodecKey: AVVideoCodecType.h264,
            AVVideoWidthKey: width,
            AVVideoHeightKey: height,
            AVVideoColorPropertiesKey: [
                AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
                AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
                AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
            ],
            AVVideoCompressionPropertiesKey: [
                AVVideoAverageBitRateKey: 8_000_000,
                AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
                AVVideoExpectedSourceFrameRateKey: Int(fps),
                AVVideoMaxKeyFrameIntervalKey: Int(fps),
                AVVideoAllowFrameReorderingKey: false,
            ],
        ]
        input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
        input.expectsMediaDataInRealTime = false
        adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
            kCVPixelBufferWidthKey as String: width,
            kCVPixelBufferHeightKey as String: height,
            kCVPixelBufferCGImageCompatibilityKey as String: true,
            kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
        ])
        guard writer.canAdd(input) else { throw Failure(description: "the video input was refused") }
        writer.add(input)
        guard writer.startWriting() else { throw writer.error ?? Failure(description: "the writer did not start") }
        writer.startSession(atSourceTime: .zero)
    }

    /// One picture (a JPEG or PNG of width × height), written as `count` frames.
    func append(image data: Data, count: Int) throws {
        guard count > 0 else { return }
        guard let src = CGImageSourceCreateWithData(data as CFData, nil), let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
            throw Failure(description: "the picture could not be read")
        }
        guard let pool = adaptor.pixelBufferPool else { throw writer.error ?? Failure(description: "no pixel buffer pool") }
        var made: CVPixelBuffer?
        guard CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made) == kCVReturnSuccess, let buf = made else {
            throw Failure(description: "no pixel buffer")
        }
        CVPixelBufferLockBaseAddress(buf, [])
        let ctx = CGContext(
            data: CVPixelBufferGetBaseAddress(buf), width: width, height: height, bitsPerComponent: 8,
            bytesPerRow: CVPixelBufferGetBytesPerRow(buf), space: space,
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
        ctx?.interpolationQuality = .high
        ctx?.draw(img, in: CGRect(x: 0, y: 0, width: width, height: height))
        CVPixelBufferUnlockBaseAddress(buf, [])
        guard ctx != nil else { throw Failure(description: "no drawing context") }
        // The same picture for each of its frames, each at its own time.
        for _ in 0..<count {
            while !input.isReadyForMoreMediaData {
                if writer.status == .failed { throw writer.error ?? Failure(description: "the writer failed") }
                usleep(2_000)
            }
            guard adaptor.append(buf, withPresentationTime: CMTime(value: frames, timescale: fps)) else {
                throw writer.error ?? Failure(description: "a frame was refused")
            }
            frames += 1
        }
    }

    /// The file closed: its length the frames' (the last frame its whole time), then `done` with nil or the error.
    func finish(_ done: @escaping (Error?) -> Void) {
        input.markAsFinished()
        writer.endSession(atSourceTime: CMTime(value: frames, timescale: fps))
        writer.finishWriting { [writer] in
            done(writer.status == .completed ? nil : (writer.error ?? Failure(description: "the file was not finished")))
        }
    }

    func cancel() {
        if writer.status == .writing { writer.cancelWriting() }
        try? FileManager.default.removeItem(at: url)
    }
}
