// zz-speech: Apple's on-device speech-to-text (SpeechAnalyzer, macOS 26) for the live transcript.
//
// The app starts it as a sidecar and talks to it over pipes, one JSON object per line:
//
//   zz-speech check --locale pt-PT
//     {"available":true,"locale":"pt-PT","installed":true,"reason":null}
//
//   zz-speech stream --locale pt-PT
//     stdin:  raw 32-bit float little-endian samples, 16 kHz mono, until EOF
//     stdout: {"type":"installing"}                      the language's model is being downloaded
//             {"type":"ready","locale":"pt-PT"}
//             {"type":"volatile","startMs":n,"text":s}   replaces the previous volatile text
//             {"type":"final","startMs":n,"endMs":n,"text":s}
//             {"type":"error","code":s,"message":s}
//             {"type":"done"}                            after EOF, once everything is final
//
// Times are milliseconds from the first sample written to stdin.
//
// Built for macOS 13 and up so the app always has a helper to ask; the engine itself needs
// macOS 26 and the macOS 26 SDK (Swift 6.2). Built with an older SDK, the helper still runs and
// reports that the engine is unavailable.

import AVFoundation
import CoreMedia
import Foundation

#if compiler(>=6.2)
import Speech
#endif

// MARK: - Output

func emit(_ object: [String: Any?]) {
    var clean: [String: Any] = [:]
    for (key, value) in object {
        clean[key] = value ?? NSNull()
    }
    guard let data = try? JSONSerialization.data(withJSONObject: clean, options: []) else { return }
    var line = data
    line.append(0x0A)
    // Unbuffered: the app reads line by line while the stream runs.
    FileHandle.standardOutput.write(line)
}

func emitError(_ code: String, _ message: String) {
    emit(["type": "error", "code": code, "message": message])
}

func milliseconds(_ time: CMTime) -> Int {
    let seconds = CMTimeGetSeconds(time)
    guard seconds.isFinite, seconds > 0 else { return 0 }
    return Int((seconds * 1000).rounded())
}

// MARK: - Arguments

struct Arguments {
    let command: String
    let locale: String

    static func parse(_ raw: [String]) -> Arguments? {
        guard raw.count >= 2 else { return nil }
        var locale = Locale.current.identifier(.bcp47)
        var index = 2
        while index < raw.count {
            if raw[index] == "--locale", index + 1 < raw.count {
                locale = raw[index + 1]
                index += 2
            } else {
                index += 1
            }
        }
        return Arguments(command: raw[1], locale: locale)
    }
}

// MARK: - Input

/// Reads stdin (f32le, 16 kHz mono) on its own thread and hands buffers over as they come.
final class StdinReader {
    static let sampleRate = 16_000.0

    /// Calls `onSamples` for every complete run of samples, then `onEnd` at EOF.
    static func run(onSamples: @escaping ([Float]) -> Void, onEnd: @escaping () -> Void) {
        let thread = Thread {
            let input = FileHandle.standardInput
            var pending = Data()
            while true {
                let chunk = input.availableData
                if chunk.isEmpty { break }
                pending.append(chunk)
                let usable = pending.count - pending.count % 4
                if usable == 0 { continue }
                var samples = [Float](repeating: 0, count: usable / 4)
                samples.withUnsafeMutableBytes { target in
                    pending.copyBytes(to: target, from: 0..<usable)
                }
                pending.removeSubrange(0..<usable)
                // The bytes are little-endian, as is every Mac.
                onSamples(samples)
            }
            onEnd()
        }
        thread.name = "zz-speech-stdin"
        thread.start()
    }
}

/// Turns 16 kHz mono floats into the format the analyzer asked for.
final class Converter {
    let source: AVAudioFormat
    let target: AVAudioFormat
    let converter: AVAudioConverter?

    init?(target: AVAudioFormat) {
        guard let source = AVAudioFormat(
            commonFormat: .pcmFormatFloat32,
            sampleRate: StdinReader.sampleRate,
            channels: 1,
            interleaved: false
        ) else { return nil }
        self.source = source
        self.target = target
        if source == target {
            converter = nil
        } else {
            guard let converter = AVAudioConverter(from: source, to: target) else { return nil }
            self.converter = converter
        }
    }

    func buffer(_ samples: [Float]) -> AVAudioPCMBuffer? {
        guard !samples.isEmpty,
              let input = AVAudioPCMBuffer(pcmFormat: source, frameCapacity: AVAudioFrameCount(samples.count)),
              let channel = input.floatChannelData?[0]
        else { return nil }
        input.frameLength = AVAudioFrameCount(samples.count)
        samples.withUnsafeBufferPointer { pointer in
            channel.update(from: pointer.baseAddress!, count: samples.count)
        }
        guard let converter else { return input }

        let ratio = target.sampleRate / source.sampleRate
        let capacity = AVAudioFrameCount(Double(samples.count) * ratio) + 64
        guard let output = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: capacity) else { return nil }
        var handed = false
        var error: NSError?
        let status = converter.convert(to: output, error: &error) { _, inputStatus in
            if handed {
                // Not the end of the stream: the converter keeps its state for the next buffer.
                inputStatus.pointee = .noDataNow
                return nil
            }
            handed = true
            inputStatus.pointee = .haveData
            return input
        }
        if status == .error || error != nil { return nil }
        return output.frameLength > 0 ? output : nil
    }
}

// MARK: - Engine (macOS 26)

#if compiler(>=6.2)

@available(macOS 26.0, *)
enum Engine {
    static func bcp47(_ locale: Locale) -> String {
        locale.identifier(.bcp47)
    }

    /// The supported locale closest to `requested`: the exact one (pt-PT stays pt-PT), then the
    /// system's own equivalent, then any locale of the same language.
    static func resolve(_ requested: String) async -> Locale? {
        let supported = await SpeechTranscriber.supportedLocales
        let wanted = Locale(identifier: requested)
        let wantedTag = bcp47(wanted).lowercased()
        if let exact = supported.first(where: { bcp47($0).lowercased() == wantedTag }) {
            return exact
        }
        if let equivalent = await SpeechTranscriber.supportedLocale(equivalentTo: wanted) {
            return equivalent
        }
        let language = wanted.language.languageCode?.identifier
        return supported.first(where: { $0.language.languageCode?.identifier == language })
    }

    static func isInstalled(_ locale: Locale) async -> Bool {
        let tag = bcp47(locale).lowercased()
        return await SpeechTranscriber.installedLocales.contains(where: { bcp47($0).lowercased() == tag })
    }

    static func check(_ requested: String) async {
        let supported = await SpeechTranscriber.supportedLocales
        if supported.isEmpty {
            emit(["available": false, "locale": nil, "installed": false, "reason": "Speech transcription is not supported on this Mac."])
            return
        }
        guard let locale = await resolve(requested) else {
            emit(["available": false, "locale": nil, "installed": false, "reason": "The language \(requested) is not supported."])
            return
        }
        let installed = await isInstalled(locale)
        emit(["available": true, "locale": bcp47(locale), "installed": installed, "reason": nil])
    }

    static func stream(_ requested: String) async {
        guard let locale = await resolve(requested) else {
            emitError("unsupported_locale", "The language \(requested) is not supported.")
            return
        }
        // The options of Apple's `progressiveTranscription` preset, for live audio. Without
        // `fastResults` the engine waits for several seconds of context before it reports
        // anything, and words show up a sentence at a time instead of as they are said.
        let transcriber = SpeechTranscriber(
            locale: locale,
            transcriptionOptions: [],
            reportingOptions: [.volatileResults, .fastResults],
            attributeOptions: [.audioTimeRange]
        )

        do {
            if let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
                emit(["type": "installing"])
                try await request.downloadAndInstall()
            }
        } catch {
            emitError("asset_download_failed", "Could not download the speech model: \(error.localizedDescription)")
            return
        }

        let analyzer = SpeechAnalyzer(modules: [transcriber])
        guard let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [transcriber]),
              let converter = Converter(target: format)
        else {
            emitError("audio_format", "No audio format the speech engine accepts.")
            return
        }

        let (inputs, continuation) = AsyncStream<AnalyzerInput>.makeStream()

        let results = Task {
            for try await result in transcriber.results {
                let text = String(result.text.characters).trimmingCharacters(in: .whitespacesAndNewlines)
                let start = milliseconds(result.range.start)
                if result.isFinal {
                    if text.isEmpty { continue }
                    let end = max(start, milliseconds(CMTimeRangeGetEnd(result.range)))
                    emit(["type": "final", "startMs": start, "endMs": end, "text": text])
                } else {
                    // An empty volatile result clears what was shown.
                    emit(["type": "volatile", "startMs": start, "text": text])
                }
            }
        }

        do {
            // Loads the model now rather than with the first words.
            try await analyzer.prepareToAnalyze(in: format)
            try await analyzer.start(inputSequence: inputs)
        } catch {
            emitError("engine_start_failed", "The speech engine did not start: \(error.localizedDescription)")
            continuation.finish()
            results.cancel()
            return
        }
        emit(["type": "ready", "locale": bcp47(locale)])

        // Feed stdin until EOF.
        await withCheckedContinuation { (finished: CheckedContinuation<Void, Never>) in
            StdinReader.run(
                onSamples: { samples in
                    if let buffer = converter.buffer(samples) {
                        continuation.yield(AnalyzerInput(buffer: buffer))
                    }
                },
                onEnd: {
                    continuation.finish()
                    finished.resume()
                }
            )
        }

        do {
            try await analyzer.finalizeAndFinishThroughEndOfInput()
            try await results.value
        } catch {
            emitError("engine_failed", "The speech engine stopped: \(error.localizedDescription)")
        }
    }
}

#endif

// MARK: - Main

@main
struct ZZSpeech {
    static func main() async {
        guard let arguments = Arguments.parse(CommandLine.arguments) else {
            FileHandle.standardError.write(Data("usage: zz-speech check|stream --locale <bcp47>\n".utf8))
            exit(2)
        }
        let unavailable = unavailableReason()
        switch arguments.command {
        case "check":
            if let unavailable {
                emit(["available": false, "locale": nil, "installed": false, "reason": unavailable])
            } else {
                await check(arguments.locale)
            }
        case "stream":
            if let unavailable {
                emitError("unavailable", unavailable)
            } else {
                await stream(arguments.locale)
            }
            emit(["type": "done"])
        default:
            FileHandle.standardError.write(Data("unknown command: \(arguments.command)\n".utf8))
            exit(2)
        }
    }

    static func unavailableReason() -> String? {
        #if compiler(>=6.2)
        if #available(macOS 26.0, *) {
            return nil
        }
        return "Apple's speech transcription needs macOS 26 or later."
        #else
        return "This build of the app was made without Apple's speech transcription."
        #endif
    }

    static func check(_ locale: String) async {
        #if compiler(>=6.2)
        if #available(macOS 26.0, *) {
            await Engine.check(locale)
        }
        #endif
    }

    static func stream(_ locale: String) async {
        #if compiler(>=6.2)
        if #available(macOS 26.0, *) {
            await Engine.stream(locale)
        }
        #endif
    }
}
