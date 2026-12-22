/** Added: a European night with extra time and penalties, a radio commentary with squads by surname only. */
import { type Commentary, heard, setupOf } from './narration'

const setup = setupOf(
	'SL Benfica',
	'Trubin, Tomás Araújo, Otamendi, António Silva, Dahl, Ríos, Barrenechea, Aursnes, Sudakov, Schjelderup, Pavlidis, Ivanović, Lukebakio, Leandro Barreiro, Prestianni, Dedić',
	'Real Madrid',
	'Courtois, Trent Alexander-Arnold, Militão, Huijsen, Carreras, Tchouaméni, Valverde, Bellingham, Güler, Vinícius Júnior, Mbappé, Rodrygo, Rüdiger, Camavinga, Gonzalo García, Brahim Díaz',
	{ competition: 'Liga dos Campeões', stadium: 'Estádio da Luz' },
)

const text = `
[0:00] Está tudo a postos na Luz, noite europeia, oitavos de final da Liga dos Campeões.
[0:09] Na primeira mão o Real Madrid ganhou por dois a um, portanto o Benfica precisa de um golo para levar isto a prolongamento.
[0:20] José Mourinho apostou no onze que se esperava, Pavlides na frente, Sudacov nas costas.
[0:40] Começa o jogo! Sai o Real Madrid.
[2:05] Vinicius Junior pela esquerda, ganha a linha, cruza para ninguém.
[3:50] Remate de Valverde, de longe, muito por cima da baliza de Trubin.
[6:30] Livre para o Benfica, falta de Tchouameni sobre Aursnes.
[6:52] Bola na área, Otamendi cabeceia, a bola passa perto do poste.
[10:15] Dez minutos de jogo, ainda não há golos na Luz.
[12:40] Contra-ataque do Real, Mbappé isolado, Mbappé frente a Trubin, e Trubin defende! Enorme Trubin!
[12:52] É canto para o Real Madrid.
[13:20] Bate Guler, afasta Pavlidis ao primeiro poste.
[17:05] O Mbappé que leva 12 golos nesta edição da Liga dos Campeões.
[19:30] Schelderup, dribla um, dribla dois, remata, ao poste! Ao poste! Quase golo do Benfica!
[19:41] Que grande jogada de Schjelderup, a bola ainda bateu no ferro, estava batido Courtois.
[22:18] Cartão amarelo para Vinícius por protestos.
[25:00] Vinte e quatro minutos, continua o nulo na Luz.
[28:12] Barrenechea para Rios, Rios abre em Lukebakio, Lukebakio para dentro, atira, gooooolo! Golo! Golo! Golo do Benfica!
[28:25] Dodi Lukebakio! Que golaço de Lukebakio, de fora da área, ao ângulo!
[28:38] É o um a zero para o Benfica, e a eliminatória está empatada a dois.
[28:55] Quando passavam 27 minutos e meio, assistência de Richard Ríos.
[29:30] Repare-se na colocação do remate, sem hipóteses para o Courtois.
[33:00] Atenção que há golo em Munique, marca o Bayern, um a zero para os alemães.
[35:40] Militão agarrado à coxa, pede a substituição, está em dificuldades o central brasileiro.
[36:55] Entra Rüdiger para o lugar de Militão.
[39:12] Canto para o Benfica, Sudakov marca, Courtois soca a bola.
[41:20] Falta dura de Dahl sobre Rodrygo, e vai ver o amarelo.
[41:28] Amarelo para Samuel Dahl.
[45:50] Dois minutos de tempo extra na primeira parte.
[47:58] Intervalo na Luz! O Benfica ganha um zero.
[50:00] Estatísticas ao intervalo, seis remates do Benfica, oito do Real Madrid, três cantos para cada lado.
[63:10] Já estão as equipas em campo para o segundo tempo.
[63:30] Recomeça a partida na Luz, sai o Benfica.
[66:00] Bellingham na área, cai, o Real pede penálti, o árbitro manda jogar.
[66:20] Não há nada, nem o VAR chama o árbitro.
[70:45] Golo do Real Madrid. Mbappé. Silêncio na Luz.
[70:55] Um erro de António Silva na saída de bola e Mbappé não perdoou, está feito o empate, um a um.
[71:20] Passe de Brahim Diaz, que tinha entrado ao intervalo.
[71:58] O Benfica volta a precisar de marcar.
[78:10] Grande oportunidade para o Benfica! Pavlidis na cara de Courtois, atira ao lado!
[81:00] Dupla alteração no Benfica: saem Schjelderup e Barrenechea, entram Prestianni e Leandro Barreiro.
[84:44] Vai entrar Camavinga no Real, sai Arda Güler.
[88:30] Vinícius tem amarelo, tem de ter cuidado.
[91:15] Penálti para o Benfica! Mão de Huijsen! Penálti!
[91:32] O árbitro foi ao ecrã, vai rever a jogada.
[92:20] Confirma-se, grande penalidade para o Benfica.
[92:50] Pavlidis com a bola debaixo do braço, é ele que vai marcar.
[93:15] Pavlidis, partiu para a bola, golo! Golo do Benfica! Pavlidis não falha!
[93:26] Enganou Courtois, bola para um lado, guarda-redes para o outro, dois a um para o Benfica.
[93:50] Está outra vez tudo igual na eliminatória, três a três no agregado.
[108:20] Vamos ter quatro minutos de descontos.
[112:45] Apita para o final dos noventa minutos, vamos para prolongamento!
[117:00] Começa o prolongamento.
[120:30] Canto para o Real Madrid, corta Otamendi.
[126:10] Defesa enorme de Courtois a remate de Ivanovic!
[132:15] Final da primeira parte do prolongamento.
[133:30] Aí vai a segunda parte do prolongamento.
[140:00] Segundo amarelo para Tchouameni? Não, é o primeiro, amarelo para Tchouaméni.
[148:40] Terminou o prolongamento, vamos para as grandes penalidades.
[153:00] Começa o Real Madrid, Mbappé para a bola, golo, um zero nos penáltis.
[153:50] Agora Otamendi, golo do Benfica.
[154:40] Bellingham, golo.
[155:35] Pavlidis, parte para a bola, e marca, golo.
[156:20] Vinícius Júnior, atira, defende Trubin! Defende Trubin!
[157:15] Aursnes para o Benfica, golo.
[158:10] Rodrygo, ao poste! Falha o Real Madrid!
[159:05] Prestianni pode decidir. Golo! Golo! O Benfica está nos quartos de final!
[159:30] Está apurado o Benfica, vitória nos penáltis por quatro a dois.
`

export const champions: Commentary = { setup, lines: heard(text) }
