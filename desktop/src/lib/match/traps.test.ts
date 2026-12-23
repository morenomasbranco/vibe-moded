/** Added: what a commentary says all the time and means nothing, or not what it seems to. */
import { describe, expect, it } from 'vitest'
import { analyseMatch, emptyCorrections } from './analyse'
import { heard, inShort, setupOf } from './fixtures/narration'

const setup = setupOf(
	'Benfica',
	'Trubin, Bah, Otamendi, António Silva, Dahl, Ríos, Barrenechea, Aursnes, Sudakov, Schjelderup, Pavlidis, Ivanović, Leandro Barreiro, Prestianni, Tomás Araújo, Lukebakio',
	'Sporting',
	'Rui Silva, Diomande, Gonçalo Inácio, Maxi Araújo, Hjulmand, Morita, Quenda, Trincão, Pedro Gonçalves, Luis Suárez, João Simões, Daniel Bragança, Matheus Reis, Fresneda, Catamo, Ioannidis',
	{ stadium: 'Estádio da Luz' },
)

/** Everything told from the tenth minute on, five seconds a line; the match began at 0:00. */
function events(...lines: string[]) {
	const text = ['[0:00] Começa o jogo!', ...lines.map((line, at) => (/^\[/.test(line) ? line : `[10:${String(at * 5 + 2).padStart(2, '0')}] ${line}`))]
	return analyseMatch(heard(text.join('\n')), setup, emptyCorrections())
		.events.slice(1)
		.map((event) => inShort(event).replace(/^\S+ /, ''))
}

describe('what is not a goal', () => {
	it.each([
		'Quase golo do Benfica!',
		'Não é golo, a bola bateu nas malhas laterais.',
		'Cheirou a golo na Luz!',
		'A bola andou em cima da linha de golo.',
		'O Benfica à procura do golo.',
		'O Benfica procura o golo do empate.',
		'O golo do Benfica foi aos 3 minutos.',
		'Pavlidis é o melhor marcador do campeonato com 12 golos.',
		'Pavlidis já leva doze golos esta época.',
		'Ia sendo golo do Sporting.',
		'É pontapé de baliza para o Benfica.',
		'Golo em Braga, marca o Vitória de Guimarães.',
		'Há golo no Dragão, o Porto está a ganhar.',
		'O Benfica precisa de um golo.',
		'O Sporting não sofre golos há quatro jogos.',
		'Se for golo, muda tudo.',
		'Era golo certo!',
		'Podia ter sido golo.',
		'Que golo marcou o Pavlidis na semana passada!',
		'Pediu-se golo na bancada, mas a bola não entrou.',
		'O último golo do Benfica neste estádio foi de Pavlidis.',
		'É preciso marcar golos para ganhar jogos.',
		'Foi por pouco que não foi golo do Benfica.',
		'O Benfica ainda não marcou.',
		'Marca o livre Sudakov.',
		'Sudakov marca o canto.',
		'Pavlidis marca Diomande em cima.',
		'Quem marca primeiro costuma ganhar.',
		'O Benfica está a jogar bem, falta o golo.',
		'Vai marcar o pontapé de canto Sudakov.',
		'O primeiro golo pode mudar o jogo.',
		'Foi golo? Não, a bola saiu.',
		'O Benfica marcou 60 golos no campeonato.',
		'A diferença de golos favorece o Sporting.',
		'Aposte já, golo do Benfica paga a dobrar.',
		'Os adeptos gritaram golo, mas a bola passou ao lado.',
	])('%s', (line) => {
		expect(events(line).filter((event) => /[Gg]oal/.test(event))).toEqual([])
	})
})

describe('what is a goal', () => {
	it.each([
		['Golo! Golo do Benfica! Pavlidis!', 'goal home Pavlidis 1-0'],
		['Goooolooooo do Sporting! Trincão!', 'goal away Trincão 0-1'],
		['É gol do Benfica, gol de Otamendi!', 'goal home Otamendi 1-0'],
		['Marca o Benfica! Marca Pavlidis!', 'goal home Pavlidis 1-0'],
		['Bola no fundo das redes, marcou Pavlidis, está inaugurado o marcador.', 'goal home Pavlidis 1-0'],
		['Pavlidis, golo! Um a zero para o Benfica.', 'goal home Pavlidis 1-0'],
		['Trincão cruza, Suárez de cabeça, é golo, é golo do Sporting!', 'goal away Luis Suárez (Trincão) header 0-1'],
		['Está lá dentro! Está lá dentro! Golo de Luis Suárez!', 'goal away Luis Suárez 0-1'],
		['Autogolo de Otamendi! Marca o Sporting.', 'goal away Otamendi own goal 0-1'],
	])('%s', (line, expected) => {
		expect(events(line).filter((event) => event.startsWith('goal'))).toEqual([expected])
	})

	it('is worth one even when only the score was understood', () => {
		expect(events('Qual do Benfica!', 'Está feito o 1x0.')).toEqual(['goal home 1-0 ?'])
		expect(events('Um a zero para o Sporting.')).toEqual(['goal away 0-1 ?'])
	})

	it('knows a score however it is written', () => {
		for (const score of ['1-0', '1x0', '1 x 0', '1 a 0', 'um a zero', 'um zero', '1 0']) {
			expect(events('Golo!', `Está feito o ${score} para o Benfica.`), score).toEqual(['goal home 1-0'])
		}
	})
})

describe('goals taken back', () => {
	it('corrects the score, with the same event', () => {
		expect(events('Golo do Benfica! Golo de Pavlidis!', 'O VAR está a analisar o lance.', 'Golo anulado, fora de jogo de Pavlidis!')).toEqual([
			'disallowedGoal home Pavlidis',
			'var home overturned',
		])
	})

	it('keeps it when the VAR does', () => {
		expect(events('Golo do Benfica! Golo de Pavlidis!', 'O VAR está a analisar o lance.', 'Golo confirmado!')).toEqual([
			'goal home Pavlidis 1-0',
			'var home confirmed',
		])
	})

	it('hears of one that never counted', () => {
		expect(events('Golo anulado ao Sporting, estava adiantado Trincão.')).toEqual(['disallowedGoal away Trincão'])
	})

	it('drops a shout that was wrong', () => {
		expect(events('É golo! Não, não é golo, passou ao lado!').filter((event) => /[Gg]oal/.test(event))).toEqual([])
	})
})

describe('cards', () => {
	it.each([
		['Cartão amarelo para Hjulmand.', ['yellowCard away Hjulmand']],
		['Amarelo para Otamendi, falta sobre Trincão.', ['yellowCard home Otamendi']],
		['Falta de Hjulmand sobre Sudakov, e vê o cartão amarelo.', ['yellowCard away Hjulmand']],
		['Vermelho direto para Diomande!', ['redCard away Diomande']],
		['Otamendi é expulso!', ['redCard home Otamendi']],
		['O Benfica pede o segundo amarelo para Hjulmand.', []],
		['Hjulmand já tem um cartão amarelo.', []],
		['Podia ter visto o vermelho.', []],
		['Os vermelhos estão por cima no jogo.', []],
		['Merecia cartão amarelo, mas o árbitro perdoa.', []],
		['O treinador do Sporting viu o cartão amarelo.', []],
		['Otamendi está em risco de falhar o próximo jogo se vir amarelo.', []],
	])('%s', (line, expected) => {
		expect(events(line)).toEqual(expected)
	})

	it('makes one of the second yellow and the red', () => {
		expect(events('Amarelo para Hjulmand.', '[30:00] Segundo amarelo para Hjulmand!', '[30:05] Está expulso!')).toEqual([
			'yellowCard away Hjulmand',
			'redCard away Hjulmand second yellow',
		])
	})
})

describe('penalties', () => {
	it('waits for what comes of them', () => {
		expect(events('Penálti para o Benfica! Falta de Diomande sobre Pavlidis!', '[11:30] Pavlidis na bola.', '[11:40] Golo! Pavlidis não falha!')).toEqual([
			'penaltyAwarded home Pavlidis',
			'goal home Pavlidis penalty 1-0',
		])
		expect(events('Grande penalidade a favor do Sporting.', '[11:30] Suárez atira, defende Trubin!')).toEqual([
			'penaltyAwarded away',
			'penaltyMissed away Luis Suárez (Trubin) penalty saved',
		])
		expect(events('Penálti contra o Benfica!')).toEqual(['penaltyAwarded away'])
	})

	it.each([
		'O Benfica pede penálti, o árbitro manda jogar.',
		'Não há penálti.',
		'Pavlidis é o marcador de penáltis da equipa.',
		'Ficou por marcar um penálti na semana passada.',
		'Bola na marca de penálti, corta Otamendi.',
	])('%s', (line) => {
		expect(events(line)).toEqual([])
	})
})

describe('whose it is', () => {
	it.each([
		['Defesa de Trubin a remate de Trincão.', ['shot away Trincão (Trubin) saved']],
		['Grande defesa de Trubin!', ['shot away (Trubin) saved']],
		['Remate de Pavlidis, defende o guarda-redes do Sporting.', ['shot home Pavlidis saved']],
		['Corta Otamendi para canto.', ['corner away']],
		['Pontapé de canto para a equipa da casa.', ['corner home']],
		['Fora de jogo dos visitantes.', ['offside away']],
		['Fora de jogo de Pavlidis.', ['offside home Pavlidis']],
		['Remate de Pavlides, por cima.', ['shot home Pavlidis over']],
		['Remate dos leões, ao lado.', ['shot away wide']],
		['Sudakov ao poste!', ['shot home Sudakov post']],
	])('%s', (line, expected) => {
		expect(events(line)).toEqual(expected)
	})
})

describe('substitutions', () => {
	it.each([
		['Sai Sudakov, entra Prestianni.', ['substitution home Prestianni (Sudakov)']],
		['Entra Prestianni para o lugar de Sudakov.', ['substitution home Prestianni (Sudakov)']],
		['Prestianni no lugar de Sudakov.', ['substitution home Prestianni (Sudakov)']],
		['O Benfica troca Sudakov por Prestianni.', ['substitution home Prestianni (Sudakov)']],
		['Substituição no Sporting, sai Morita e entra Bragança.', ['substitution away Daniel Bragança (Morita)']],
		['Entra Trincão na área, corta Dahl.', []],
		['Sai Trubin da baliza e agarra a bola.', []],
	])('%s', (line, expected) => {
		expect(events(line)).toEqual(expected)
	})

	it('puts together the two halves of one', () => {
		expect(events('Vai haver substituição no Benfica.', 'Sai Sudakov.', 'Entra Prestianni.')).toEqual(['substitution home Prestianni (Sudakov)'])
	})
})

describe('the word assistência', () => {
	it('is a crowd, a pass or a doctor', () => {
		expect(events('A assistência de hoje é de 41 mil espetadores.')).toEqual(['attendance 41000'])
		expect(events('Estão 58 432 espetadores na Luz.')).toEqual(['attendance 58432'])
		expect(events('Bah recebe assistência no relvado.')).toEqual(['injury home Bah'])
		expect(events('Golo de Pavlidis!', 'Assistência de Schjelderup.')).toEqual(['goal home Pavlidis (Schjelderup) 1-0'])
	})
})

describe('a flag after a goal', () => {
	it('takes it back at once', () => {
		expect(events('Golo do Sporting! Trincão!', 'Atenção, fora de jogo de Trincão.')[0]).toMatch(/^disallowedGoal away Trincão/)
	})

	it('is for another move once the new score was said', () => {
		const told = events('Golo do Benfica! Pavlidis!', 'Um a zero para o Benfica.', '[10:40] Fora de jogo de Trincão.')
		expect(told).toEqual(['goal home Pavlidis 1-0', 'offside away Trincão'])
	})
})

describe('a shot nobody calls one', () => {
	it.each([
		['Pavlidis vai tentar de longe, sai à figura de Rui Silva.', 'shot home Pavlidis (Rui Silva) saved'],
		['Não esteve assim tão longe, Trincão.', 'shot away Trincão wide'],
		['Pavlidis não conseguiu finalizar bem.', 'chance home Pavlidis'],
		['Uma grande defesa de Trubin e um grande lance de Trincão.', 'shot away Trincão (Trubin) saved'],
	])('%s', (line, expected) => {
		expect(events(line)).toEqual([expected])
	})

	it('is put together from two halves', () => {
		expect(events('Atenção a esta bola e a defesa!', 'De Trubin, e o remate surpreendente de Trincão.')).toEqual(['shot away Trincão (Trubin) saved'])
	})

	it.each([
		'Desmarca-se bem nas costas da defesa.',
		'O Benfica não está longe da área.',
		'Entra agora em campo a equipa médica do Sporting.',
		'Quem entra agora?',
		'Lukebakio entra agora.',
		'E Lukebakio, que entra agora.',
		'O Benfica é o primeiro do grupo.',
	])('%s', (line) => {
		expect(events(line).filter((event) => /goal|shot|chance/.test(event))).toEqual([])
	})
})

describe('a goal soon after a move of the other team', () => {
	it('is not of whoever has just missed', () => {
		const told = events('Trincão não conseguiu finalizar bem.', '[10:26] Olha o livre, bateu e é golo!', '[10:34] Um a zero para o Benfica.', '[10:38] Marca Pavlidis.')
		expect(told).toEqual(['chance away Trincão', 'goal home Pavlidis 1-0'])
	})

	it('goes to the team the score says', () => {
		const told = events('Trincão remata!', '[10:09] Golo!', '[10:16] Um a zero para o Benfica.')
		expect(told.filter((event) => event.startsWith('goal'))).toEqual(['goal home 1-0'])
	})
})

describe('who scored', () => {
	it.each([
		['Trincão passa por Dahl, passa por Otamendi, remata, golo! Golo do Sporting!', 'goal away Trincão 0-1'],
		['Pavlidis! Golo! Golo do Benfica!', 'goal home Pavlidis 1-0'],
		['Trincão abre o ativo, zero para o Benfica, um para o Sporting.', 'goal away Trincão 0-1'],
		['Marca Pavlidis, está feito o 1x0 na Luz.', 'goal home Pavlidis 1-0'],
	])('%s', (line, expected) => {
		expect(events(line).filter((event) => event.startsWith('goal'))).toEqual([expected])
	})
})
