import { describe, expect, it } from 'vitest'
import { labelOf } from './labels'
import { isKnownTeam, officialOf, playerOf, teamOf, withoutInitials } from './names'

describe('names on a match sheet', () => {
	it.each([
		['DONNARUMMA Gianluigi', 'Gianluigi Donnarumma'],
		['Virgil VAN DIJK', 'Virgil van Dijk'],
		['Silva, António', 'António Silva'],
		['ÁNGEL DI MARÍA', 'Ángel Di María'],
		['ZAÏRE-EMERY Warren', 'Warren Zaïre-Emery'],
		['MCTOMINAY', 'McTominay'],
		['VICTOR GYÖKERES (C)', 'Victor Gyökeres'],
		['Di Maria A.', 'A. Di Maria'],
		['ANTÓNIO JOÃO PEREIRA DE ALBUQUERQUE TAVARES SILVA', 'António João Pereira de Albuquerque Tavares Silva'],
	])('%s is a player', (written, name) => expect(playerOf(written)).toBe(name))

	it.each(['12/02/2026', 'Suplentes', "23'", ''])('%s is nobody', (written) => expect(playerOf(written)).toBeNull())

	it.each([
		['João Pinheiro (AF Braga)', 'João Pinheiro'],
		['LUÍS GODINHO - AF Évora', 'Luís Godinho'],
		['KOVÁCS István (ROU)', 'István Kovács'],
	])('%s is an official', (written, name) => expect(officialOf(written)).toBe(name))

	it.each([
		['SPORT LISBOA E BENFICA - FUTEBOL, SAD', 'Benfica'],
		['VITÓRIA SPORT CLUBE - FUTEBOL, SAD', 'Vitória SC'],
		['AVS FUTEBOL SAD', 'AFS'],
		['FC Internazionale Milano', 'Inter'],
		['Spain (ESP)', 'Espanha'],
	])('%s is a team we know', (written, name) => {
		expect(isKnownTeam(written)).toBe(true)
		expect(teamOf(written)).toBe(name)
	})

	it('leaves an initial only where it tells two players apart', () => {
		expect(withoutInitials(['A. Trubin', 'A. Silva', 'B. Silva', 'Otamendi'])).toEqual(['Trubin', 'A. Silva', 'B. Silva', 'Otamendi'])
	})

	it('keeps the name of a team nobody told us about', () => {
		expect(isKnownTeam('GDR LAVRENSE')).toBe(false)
		expect(teamOf('GDR LAVRENSE')).toBe('GDR Lavrense')
	})
})

describe('what the words of a sheet introduce', () => {
	it.each([
		['Árbitro:', 'referee'],
		['Árbitro principal', 'referee'],
		['Árbitro Assistente 1', 'assistant1'],
		['2.º Assistente:', 'assistant2'],
		['Assistant referees:', 'assistants'],
		['4.º Árbitro', 'fourth'],
		['Quarto árbitro', 'fourth'],
		['Fourth official:', 'fourth'],
		['VAR:', 'var'],
		['Vídeo-Árbitro', 'var'],
		['Video Assistant Referee:', 'var'],
		['AVAR', 'avar'],
		['Assistente de Vídeo-Árbitro', 'avar'],
		['Assistant VAR:', 'avar'],
		['VAR Support:', 'other'],
		['Delegado da Liga:', 'other'],
	])('%s', (text, key) => expect(labelOf(text)?.key).toBe(key))

	it('takes the name that follows', () => {
		expect(labelOf('Árbitro: João Pinheiro')).toEqual({ key: 'referee', rest: 'João Pinheiro' })
		expect(labelOf('VAR Tiago Martins')).toEqual({ key: 'var', rest: 'Tiago Martins' })
		expect(labelOf('João Pinheiro')).toBeNull()
	})
})
