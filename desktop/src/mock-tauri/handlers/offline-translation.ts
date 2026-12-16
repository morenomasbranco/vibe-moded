import type { CommandHandlerMap } from '../types'

/**
 * Added: the free offline translation in browser mock mode. Without files it translates nothing
 * (each text comes back as it was). To try the real engine, put the engine and a model set in
 * `public/__offline-translation-mock/` under the names below and set the localStorage key
 * `mock.offlineTranslation` to `1`.
 */
const FOLDER = 'mock-http:/__offline-translation-mock/'

export const offlineTranslationHandlers: CommandHandlerMap = {
	offline_translation_files: (args) => {
		const { source, target } = args as { source: string; target: string }
		if (localStorage.getItem('mock.offlineTranslation') !== '1') return { engine: '', models: [] }
		return {
			engine: `${FOLDER}engine.wasm`,
			models: [
				{
					from: source,
					to: target,
					model: `${FOLDER}model.bin`,
					lex: `${FOLDER}lex.bin`,
					vocab: `${FOLDER}vocab.spm`,
					srcvocab: null,
					trgvocab: null,
					precision: 'int8shiftAlphaAll',
				},
			],
		}
	},
	offline_translation_languages: () => ({ sources: ['en', 'pt'], targets: ['en', 'pt'] }),
}
