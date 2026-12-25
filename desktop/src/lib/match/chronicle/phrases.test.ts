import { describe, expect, it } from 'vitest'
import { castOf } from './cast'
import { setupOf } from './fixtures'
import * as goalDetails from './phrases/goal-details'
import * as goals from './phrases/goals'
import * as halves from './phrases/halves'
import * as headlines from './phrases/headlines'
import * as incidents from './phrases/incidents'
import * as play from './phrases/play'
import { VOICES } from './phrases/voices'
import { faultsOf, wordsOf } from './proofread'
import { render, type Choices, type Values } from './template'

/** Every phrase of a bank, however it is nested. */
function phrasesOf(bank: unknown): string[] {
	if (typeof bank === 'string') return [bank]
	return bank && typeof bank === 'object' ? Object.values(bank).flatMap(phrasesOf) : []
}

const { MANNER, ASSIST: _assist, ...details } = goalDetails
const {
	SHOT_MANNER,
	REPLY: _reply,
	FOLLOW: _follow,
	LATER: _later,
	JOINTS: _joints,
	CONTRAST: _contrast,
	AFTER_CONCEDING: _after,
	SECOND_HALF_STARTS: _starts,
	...spells
} = play
const voices = VOICES.map(({ name: _name, ...voice }) => voice)
const SENTENCES = [goals, details, incidents, spells, halves, voices].flatMap(phrasesOf)
const HEADLINES = Object.entries(headlines).flatMap(([name, bank]) => phrasesOf(bank).map((text) => ({ text, title: !name.startsWith('LEAD') })))

const EVERYTHING: Values = {
	P: 'Pavlidis', P2: 'Aursnes', Q: 'Trubin', min: 'aos 23 minutos', m: '23', como: 'de cabeça', assist: 'a passe de Trubin', placar: '2-1', ordinal: 'terceiro', conta: 'três', pessoal: 'quarto',
	quantos: 'quatro', entrada: 'aos 60 minutos', destino: 'ao lado', dez: 'dez', jogadores: 'dez jogadores', jogadoresR: 'nove jogadores', lista: 'Pote e Morita', compensacao: 'cinco minutos',
	publico: '58\u00a0214 espetadores', estadio: 'no Estádio da Luz', curto: 'na Luz', jogo: 'em jogo da Liga Portugal', jogoda: 'da Liga Portugal', final: 'a final da Taça', dafinal: 'da final da Taça',
	diferenca: 'um golo', iguais: 'dois', falhas: 'Pote', falhou: 'falhou', tremeu: 'tremeu', golos: 'dois golos', penaltis: '4-2', nomeH: 'Benfica', nomeA: 'Sporting', nomeT: 'Benfica', nomeR: 'Sporting',
	arbitro: 'João Pinheiro', autores: 'com golos de Pavlidis', Autores: 'Com golos de Pavlidis', marcaram: 'Marcaram Pavlidis, para o Benfica, e Pote, para o Sporting',
} // prettier-ignore

/** Singular and plural, masculine and feminine, without an article, with and without nicknames. */
const PAIRS: [string, string][] = [['Benfica', 'Académica'], ['Países Baixos', 'Portugal'], ['Ilhas Faroé', 'Juventus'], ['', 'Sporting'], ['Águias do Moradal', ''], ['Benfica Feminino', 'Portugal (F)']] // prettier-ignore

/** The phrase with all it can say, and with nothing but what it cannot do without. */
function versionsOf(template: string, home: string, away: string) {
	const cast = castOf(setupOf(home, away))
	const texts: string[] = []
	const values: Values = { ...EVERYTHING }
	for (const [, sign, name] of template.matchAll(/\{([?!])(\w+)\}/gu)) values[name] = sign === '?' ? (values[name] ?? 'sim') : null
	const least = { ...values }
	const needed = template.replace(/‹[^›]*›/gu, '')
	for (const name of Object.keys(least)) if (!new RegExp(`\\{[?]?${name}\\}`, 'u').test(needed)) least[name] = null
	for (const nicknamed of [0, 1, 2]) {
		const choices: Choices = {
			option: (_name, options) => options[0],
			reference: (side, want) => {
				const { name, nicknames, generic } = cast.teams[side]
				const all = [...nicknames, ...generic]
				if (want === 'nickname') return all[0] ?? null
				return want === 'name' || nicknamed === 0 ? name : (all[(nicknamed - 1) % all.length] ?? name)
			},
		}
		for (const team of ['home', 'away'] as const) {
			for (const scene of [values, least]) {
				const rendered = render(template, { team, women: cast.women, values: scene }, choices)
				if (rendered) texts.push(rendered.text)
			}
		}
	}
	return texts
}

describe('the phrase banks', () => {
	it('have no phrase twice', () => {
		const seen = new Set<string>()
		const twice = SENTENCES.filter((text) => seen.has(text) || !seen.add(text))
		expect(twice).toEqual([])
	})

	it('are correct for every kind of team, with and without what is optional', () => {
		const faults = new Map<string, string>()
		for (const template of SENTENCES) {
			let written = 0
			for (const [home, away] of PAIRS) {
				for (const text of versionsOf(template, home, away)) {
					written++
					for (const fault of faultsOf(text)) faults.set(template, fault)
					if (wordsOf(text) > 40) faults.set(template, `too long: «${text}»`)
				}
			}
			if (!written) faults.set(template, `never used: ${template}`)
		}
		expect([...faults.values()]).toEqual([])
	})

	it('make clean titles and leads', () => {
		const faults = new Map<string, string>()
		for (const { text: template, title } of HEADLINES) {
			for (const [home, away] of PAIRS)
				for (const text of versionsOf(template, home, away)) for (const fault of faultsOf(text, { title })) faults.set(template, fault)
		}
		expect([...faults.values()]).toEqual([])
	})

	it('are big enough for two matches not to sound the same', () => {
		expect(phrasesOf(goals).length + phrasesOf(details).length).toBeGreaterThan(200)
		for (const bank of [incidents.DISALLOWED, incidents.PENALTY_MISSED, incidents.RED_CARD]) expect(bank.length).toBeGreaterThanOrEqual(12)
		expect(Object.values(incidents.VAR_CONFIRMED).flat().length).toBeGreaterThanOrEqual(12)
		expect(Object.values(incidents.VAR_OVERTURNED).flat().length).toBeGreaterThanOrEqual(12)
		expect(halves.OPENING.length).toBeGreaterThanOrEqual(20)
		expect(halves.CLOSING_WIN.length + halves.CLOSING_DRAW.length + halves.CLOSING_NIL.length).toBeGreaterThanOrEqual(20)
		expect(VOICES.length).toBeGreaterThanOrEqual(8)
		for (const manner of Object.keys(MANNER)) expect(SHOT_MANNER).toHaveProperty(manner)
	})
})
