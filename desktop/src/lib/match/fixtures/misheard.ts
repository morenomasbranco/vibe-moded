import { type Commentary, heard, setupOf } from './narration'

/**
 * Added: 95 seconds of commentary as Nemotron heard it from a synthetic voice, on Windows and Linux:
 * most names and half of the goals are lost. What is left must still not be told wrong.
 */
export const misheard: Commentary = {
	setup: setupOf(
		'Benfica',
		'Trubin, Bah, Otamendi, Carreras, Aursnes, Schjelderup, Pavlidis, Dahl, Kökçü',
		'Sporting',
		'Rui Silva, Diomande, Hjulmand, Morita, Trincão, Luis Suárez, Daniel Bragança, Pedro Gonçalves',
		{ competition: 'Liga Portugal', stadium: 'Estádio da Luz' },
	),
	lines: heard(`
[0:02] Boa noite!
[0:03] Estamos no estádio da luz para o Benfica Sporting capítulo árvore começa o jogo.
[0:08] Bola no Sportin trincam pela direita cruzamento para a área afasta altamente.
[0:13] Estão cinquenta e oito mil espetadores nas bancadas do estado e da luz.
[0:16] Estamos aos doze minutos de jogo.
[0:18] Um bato para liz.
[0:19] Grande defesa de Luiz Silver para canto.
[0:22] Capitão Americal para Juman falta sobre algos.
[0:25] Estão os com vinte e um minutos.
[0:26] Qual longa presaldru ganha a linha cruza e é gol.
[0:30] Qual do Benfica?
[0:31] A capa lhe diz cabeça está feito 1x0 aos vinte e três minutos.
[0:36] Assistência foi de seu grupo grande cruzamento.
[0:39] Os pontos fortem rincão, remate atrás, reperto o empate.
[0:44] Fora de jogo assinalado Luis Schuárs.
[0:46] Estamos nos 44 minutos.
[0:48] Entra a equipe médica está caída no revado de bar, está a ser assistido.
[0:52] Capital é intervalo no estado da luz.
[0:55] Um exemplo fica, que começa o jogo, está em mais da segunda parte.
[1:00] Estamos aos sessenta minutos de jogo.
[1:02] Substitui-se-lo no spot-ting, Samurita entre a braga.
[1:05] O hálito vai ao monitor, o VF está a analisar uma possível maldade do Benfica.
[1:10] É penal clip, grande penalidade para o Sporting Sajo na bola.
[1:14] O Sporting acaz penalti, está empatado o jogo o aluno aos sessenta e oito minutos.
[1:21] Estamos aos oitenta e nove minutos.
[1:23] Com ser dados cinco minutos de compensação.
[1:25] And Prome fica bola na área e ego do May fica.
[1:30] Quando atender, pois vamos para o verfica.
[1:32] Final do jogo no estado da luz.
[1:34] V fica por 2x1.
`),
}
