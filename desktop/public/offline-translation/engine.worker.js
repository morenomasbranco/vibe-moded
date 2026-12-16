/* global importScripts, loadBergamot */
/**
 * Added: runs Mozilla's translation engine (Bergamot, as in Firefox) off the main thread.
 *
 * Messages, each with an `id` the reply carries back:
 *   { type: 'init', engine: ArrayBuffer }                      the engine's WebAssembly
 *   { type: 'model', key, from, to, precision, files }          files: { model, lex?, vocab?, srcvocab?, trgvocab? } as ArrayBuffers
 *   { type: 'translate', keys: [key] | [key, key], texts }      two keys translate through English
 * Replies: { id, ok: true, result } or { id, ok: false, error }.
 */
importScripts('bergamot-translator.js')

const ALIGNMENT = { model: 256, lex: 64, vocab: 64, srcvocab: 64, trgvocab: 64 }

let bergamot = null
let service = null
const models = new Map()

function config(precision) {
	const values = {
		'beam-size': '1',
		normalize: '1.0',
		'word-penalty': '0',
		'max-length-break': '128',
		'mini-batch-words': '1024',
		workspace: '128',
		'max-length-factor': '2.0',
		'skip-cost': 'true',
		'cpu-threads': '0',
		quiet: 'true',
		'quiet-translation': 'true',
		'gemm-precision': precision,
		alignment: 'soft',
	}
	const indent = '            '
	let text = '\n'
	for (const [key, value] of Object.entries(values)) text += `${indent}${key}: ${value}\n`
	return text + indent
}

function init(engine) {
	if (bergamot) return Promise.resolve()
	return new Promise((resolve, reject) => {
		const module = loadBergamot({
			INITIAL_MEMORY: 41_943_040,
			print: () => {},
			printErr: (message) => console.warn('[translation engine]', message),
			onAbort: () => reject(new Error('The translation engine could not start')),
			onRuntimeInitialized: () => {
				// Let the returned module finish initialising first.
				Promise.resolve().then(() => {
					bergamot = module
					service = new bergamot.BlockingService({ cacheSize: 0 })
					resolve()
				})
			},
			wasmBinary: engine,
		})
	})
}

function aligned(buffer, alignment) {
	const memory = new bergamot.AlignedMemory(buffer.byteLength, alignment)
	memory.getByteArrayView().set(new Uint8Array(buffer))
	return memory
}

function loadModel({ key, from, to, precision, files }) {
	if (models.has(key)) return
	const vocabs = new bergamot.AlignedMemoryList()
	if (files.vocab) {
		vocabs.push_back(aligned(files.vocab, ALIGNMENT.vocab))
	} else {
		vocabs.push_back(aligned(files.srcvocab, ALIGNMENT.srcvocab))
		vocabs.push_back(aligned(files.trgvocab, ALIGNMENT.trgvocab))
	}
	const lex = files.lex ? aligned(files.lex, ALIGNMENT.lex) : null
	const model = new bergamot.TranslationModel(from, to, config(precision), aligned(files.model, ALIGNMENT.model), lex, vocabs, null)
	models.set(key, model)
}

function translate({ keys, texts }) {
	const chosen = keys.map((key) => {
		const model = models.get(key)
		if (!model) throw new Error(`Translation model ${key} is not loaded`)
		return model
	})
	const result = [...texts]
	const indexes = []
	const messages = new bergamot.VectorString()
	const options = new bergamot.VectorResponseOptions()
	try {
		texts.forEach((text, index) => {
			// Empty messages break the engine; those stay as they are.
			if (!text || !text.trim()) return
			indexes.push(index)
			messages.push_back(text)
			options.push_back({ qualityScores: false, alignment: false, html: false })
		})
		if (indexes.length === 0) return result
		const responses =
			chosen.length === 1 ? service.translate(chosen[0], messages, options) : service.translateViaPivoting(chosen[0], chosen[1], messages, options)
		try {
			indexes.forEach((index, position) => {
				result[index] = responses.get(position).getTranslatedText()
			})
		} finally {
			responses.delete()
		}
		return result
	} finally {
		messages.delete()
		options.delete()
	}
}

self.onmessage = async (event) => {
	const { id, type } = event.data
	try {
		let result = null
		if (type === 'init') await init(event.data.engine)
		else if (type === 'model') loadModel(event.data)
		else if (type === 'translate') result = translate(event.data)
		else throw new Error(`Unknown message ${type}`)
		self.postMessage({ id, ok: true, result })
	} catch (error) {
		self.postMessage({ id, ok: false, error: String(error && error.message ? error.message : error) })
	}
}
