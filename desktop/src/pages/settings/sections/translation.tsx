import { m } from '~/paraglide/messages.js'
import { NativeSelect } from '~/components/ui/native-select'
import { Switch } from '~/components/ui/switch'
import { offlineSupportsTarget } from '~/lib/offline-translation'
import { engineOf, languageLabel, useLiveTranscriptSettings, useTranslationSettings, type TranslationEngine } from '~/lib/translation'
import { TranslationLanguageSelect } from '~/pages/main/components/translation-language-select'
import { SettingsGroup, SettingsNote, SettingsRow } from './shared'

/**
 * Added section: the transcript while recording, and the automatic translation of every
 * transcript (and of the live one) into the language the user picks.
 */
export function TranslationSection({ onOpenAi }: { onOpenAi: () => void }) {
	const [live, setLive] = useLiveTranscriptSettings()
	const [translation, setTranslation] = useTranslationSettings()
	const engine = engineOf(translation)
	const unsupported = engine === 'offline' && translation.targetLanguage.trim() !== '' && !offlineSupportsTarget(translation.targetLanguage)

	return (
		<div className="space-y-6">
			<SettingsGroup title={m.liveTranscript()}>
				<SettingsRow label={m.liveTranscriptEnable()} description={m.liveTranscriptEnableDescription()} clampDescription={false}>
					<Switch checked={live.enabled} onCheckedChange={(enabled) => setLive({ ...live, enabled })} />
				</SettingsRow>
			</SettingsGroup>

			<SettingsGroup title={m.translationSection()}>
				<SettingsRow label={m.translateAutomatically()} description={m.translateAutomaticallyDescription()} clampDescription={false}>
					<Switch checked={translation.auto} onCheckedChange={(auto) => setTranslation({ ...translation, auto })} />
				</SettingsRow>
				<SettingsRow label={m.translateLive()} description={m.translateLiveDescription()} clampDescription={false}>
					<Switch
						checked={translation.auto && translation.live}
						disabled={!translation.auto}
						onCheckedChange={(value) => setTranslation({ ...translation, live: value })}
					/>
				</SettingsRow>
				<div className="space-y-2 px-4 py-3">
					<p className="text-sm text-foreground">{m.translationTargetLanguage()}</p>
					<TranslationLanguageSelect
						value={translation.targetLanguage}
						onChange={(targetLanguage) => setTranslation({ ...translation, targetLanguage })}
						className="max-w-xs"
					/>
				</div>
				<div className="space-y-2 px-4 py-3">
					<p className="text-sm text-foreground">{m.translationEngine()}</p>
					<NativeSelect
						className="h-9 max-w-sm rounded-lg text-sm"
						value={engine}
						onChange={(event) => setTranslation({ ...translation, engine: event.target.value as TranslationEngine })}>
						<option value="offline">{m.translationEngineOffline()}</option>
						<option value="ai">{m.translationEngineAi()}</option>
					</NativeSelect>
				</div>
				{engine === 'offline' ? (
					<SettingsNote>
						{m.translationOfflineNote()}
						{unsupported && (
							<span className="mt-1 block text-destructive">
								{m.translationOfflineUnsupported({ language: languageLabel(translation.targetLanguage) })}
							</span>
						)}
					</SettingsNote>
				) : (
					<SettingsNote>
						{m.translationUsesAi()}{' '}
						<button type="button" onClick={onOpenAi} className="cursor-pointer font-medium text-primary underline-offset-2 hover:underline">
							{m.translationOpenAi()}
						</button>
					</SettingsNote>
				)}
			</SettingsGroup>
		</div>
	)
}
