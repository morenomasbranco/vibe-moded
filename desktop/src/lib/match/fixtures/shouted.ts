import { type Commentary, heard, setupOf } from './narration'

/**
 * Added: the five goals of a real radio commentary (Benfica 3-2 Braga, December 2026) as Nemotron
 * heard them, shouted over music, each put at the minute it happened. The scorers were Schjelderup,
 * Pau Víctor, Echeverri, Ricardo Horta and Palhinha; only the second and the fourth can be made out.
 */
export const shouted: Commentary = {
	setup: setupOf(
		'Benfica',
		'Trubin, Alexander Bah, Circati, Lenglet, Dahl, Aursnes, João Palhinha, Schjelderup, Echeverri, Prestianni, Pavlidis',
		'Braga',
		'Bernardo Fontes, Víctor Gómez, Barišić, Sergio Barcia, Diogo Travassos, João Moutinho, Gorby, Gabriel Silva, Ricardo Horta, Pau Víctor, Milošević',
		{ competition: 'Liga Portugal', stadium: 'Estádio da Luz' },
	),
	lines: heard(`
[0:00] Começa o jogo no Estádio da Luz.
[22:01] Pavli diz, mas consegue o corte, Sérgio Garcia.
[22:04] Os recupera o Benfica, a Arsenas, a meio do meio-campo ofensivo.
[22:07] A direita para Sheldon, mais para trás.
[22:09] Alexander Bah, vai devolver a Sheldon, que já está no enfeite da grande área de passar por Deucrava.
[22:15] Se atenção ao armado pelo gol!
[22:20] Uau!
[22:21] Gol!
[22:23] Campe pomba no chão do far!
[22:30] Gol!
[22:30] Gol!
[22:50] Atera!
[22:51] Adelas!
[22:52] Vei a chasta aqui o Pastozinho!
[22:54] Show grupos!
[22:56] Jopon seca!
[46:00] Intervalo no Estádio da Luz.
[62:30] Começa a segunda parte.
[67:01] Piado bem fica, travaço o remato para o Victor e a gol!
[67:09] Marcou o bra!
[67:13] Pão!
[67:14] Pau, Paul, Paul Vita!
[67:20] Gol!
[67:22] Gol!
[67:23] Gol
[67:43] Vitar na grande área.
[67:44] E tudo nasce de um disperate de um lançamento do Benfica.
[67:49] Fala o gol de Sheldrop e na segunda parte, o gol de Paul Vitter.
[74:04] Olha o bem fica.
[74:05] Mara Maravilha!
[74:06] É Javien!
[74:13] Foi a brisão!
[74:21] Gol!
[74:21] Gol!
[74:43] Foi pipica!
[74:47] E quando se dança, toma!
[74:49] Ninguém sai de calcusados!
[74:52] Que golo!
[74:53] Que movimento de Atcher Perry no galba do jogo consegue.
[78:00] O dois centrais e o Braga também peca um pouco a defender.
[78:06] Por isso mesmo, porque tem ali alguns buracos e o bem ficar aproveitá-los muito bem.
[78:10] Olha a Lorta!
[78:13] Que maravilha de gol!
[78:20] Ricardo!
[78:21] Ricardo!
[78:23] Ricardo!
[78:31] Rico!
[78:32] Gol!
[78:32] Gol!
[78:33] Gol!
[78:34] G
[78:36] ol
[78:51] e.
[78:51] Empato braga!
[78:54] Cresceu o gorbe, entregou o capitão e seu pé.
[78:58] Ficou a velopassar a Natalia Truben.
[111:01] O campo vai velaz do Dinamarquês vai para dentro.
[111:04] Com ele Garby, tenta agarrar-lo, não consegue.
[111:06] Volta a dar para trás.
[111:07] É para a Lungli, para trás é uma força de discussão porque está a meio do meio-campo ofensivo.
[111:10] Dá para a esquerda para Prestiani e o defende a gol
[111:19] foi gol
[111:31] !
[111:54] É seu virtupo à vida.
[111:56] Na rubrifica!
[111:59] Ao cair no pai, no meio da confusão!
[112:04] João você quer ajuda!
[112:06] Vai a valinha, valinha!
[112:07] Sabe!
[112:07] Sala!
[112:08] Exatamente
[115:00] Final do jogo.
`),
}
