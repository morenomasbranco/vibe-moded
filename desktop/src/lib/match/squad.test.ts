import { describe, expect, it } from 'vitest'
import { nameKey, parseSquad } from './squad'

describe('a squad as it is pasted', () => {
	it('puts the initial of a live score page before the surname', () => {
		expect(parseSquad('Trubin A. (G)\n30 Otamendi N.\nDi Maria A. 7.2\nPedro Gonçalves')).toEqual([
			'A. Trubin',
			'N. Otamendi',
			'A. Di Maria',
			'Pedro Gonçalves',
		])
	})

	it('reads one name per line or a comma separated list', () => {
		expect(parseSquad('Trubin\nOtamendi\n\nPavlidis\n')).toEqual(['Trubin', 'Otamendi', 'Pavlidis'])
		expect(parseSquad('Trubin, Otamendi , Pavlidis')).toEqual(['Trubin', 'Otamendi', 'Pavlidis'])
	})

	it('drops shirt numbers, bullets, positions and captains', () => {
		expect(parseSquad('1 Trubin (GR)\n#30 - Otamendi (C)\n• 14. Pavlidis [PL]\n- Ángel Di María - EXT\nGR Samuel Soares\nKökçü 10')).toEqual([
			'Trubin',
			'Otamendi',
			'Pavlidis',
			'Ángel Di María',
			'Samuel Soares',
			'Kökçü',
		])
	})

	it('takes the name out of each row of a table', () => {
		expect(parseSquad('Nº\tNome\tPos\n1\tAnatoliy Trubin\tGR\tUcrânia\n30\tNicolás Otamendi\tDC\tArgentina')).toEqual([
			'Anatoliy Trubin',
			'Nicolás Otamendi',
		])
	})

	it('reads the line-up of a newspaper', () => {
		const text =
			'Benfica (4-3-3): Trubin; Bah, António Silva, Otamendi e Carreras; Florentino (Barreiro, 67), Aursnes e Kökçü; Di María, Pavlidis e Akturkoglu.\nSuplentes: Samuel Soares, Leandro Barreiro\nTreinador: Bruno Lage'
		expect(parseSquad(text)).toEqual(
			'Trubin,Bah,António Silva,Otamendi,Carreras,Florentino,Aursnes,Kökçü,Di María,Pavlidis,Akturkoglu,Samuel Soares,Leandro Barreiro'.split(','),
		)
	})

	it('skips headings and repeated names, and keeps names in capitals whole', () => {
		expect(parseSquad('Guarda-redes\nDE GEA\nDefesas:\nJoão Neves\njoao neves\nMÉDIOS\nVítor Ferreira "Vitinha"')).toEqual([
			'DE GEA',
			'João Neves',
			'Vítor Ferreira Vitinha',
		])
	})

	it('leaves a name of its own with an "e" in it alone', () => {
		expect(parseSquad('Costa e Silva\nPepê')).toEqual(['Costa e Silva', 'Pepê'])
	})

	it('gives nothing for nothing', () => {
		expect(parseSquad(' \n , ; \n 4-3-3 \n')).toEqual([])
	})

	it('compares names without accents or case', () => {
		expect(nameKey('Ángel  DI MARÍA')).toBe('angel di maria')
	})
})
