/** Added: a match with no squads given, its names badly heard, from a small ground. */
import { type Commentary, heard, setupOf } from './narration'

const setup = setupOf('Sporting de Braga', '', 'Vitória SC', '')

const text = `
[0:00] boa tarde está tudo pronto no municipal de braga para o dérbi do minho.
[0:12] O Vitória que perdeu na última jornada por dois a zero em casa com o Arouca.
[0:40] Apita o árbitro e já rola a bola no Municipal de Braga.
[3:15] Ricardo Orta na direita, cruza para a área, corta Borevcovic.
[5:02] Remate de Ricardo Horta! Defende Charles!
[8:20] Falta de Tiago Silva sobre João Moutinho, o árbitro mostra o cartão amarelo ao médio do Vitória.
[12:30] Pontapé de canto para o Braga.
[12:55] Canto curto, bola para Zalazar, remata, muito por cima.
[16:40] Contra-ataque do Vitória, bola em Nelson Oliveira, Nelson Oliveira atira e é golo!
[16:48] É golo do Vitória! Golo do Vitória de Guimarães! Nelson Oliveira!
[17:02] Está feito o zero a um no marcador, dezasseis minutos de jogo.
[17:20] Excelente passe de Tiago Silva a rasgar a defesa do Braga.
[21:10] O Braga tenta responder, à procura do empate, Roger Fernandes perde a bola.
[24:00] Já lá vão vinte e três minutos, ganha o Vitória por um a zero.
[27:45] Fora de jogo de Ricardo Horta.
[33:18] Penálti para o Braga? O árbitro diz que não, nada de grande penalidade.
[37:50] Zalazar, de livre direto, golo! Golaço de Zalazar! Que golo do Braga!
[38:02] Rodrigo Zalazar, um livre soberbo, sem hipóteses para Charles.
[38:20] Está restabelecida a igualdade, um igual em Braga.
[45:30] Mais um minuto de compensação.
[46:50] Final da primeira parte em Braga, um igual.
[62:00] Começa a segunda parte.
[65:10] Troca no Vitória, sai Nelson Oliveira, entra Jesus Ramirez.
[70:22] Cartão amarelo para o Paulo Oliveira.
[74:30] Outro amarelo para o Paulo Oliveira! Segundo amarelo! É expulso o central do Braga!
[74:45] O Braga fica a jogar com dez.
[78:00] Estamos com dezasseis minutos da segunda parte.
[80:15] Muita chuva agora em Braga, estão quinze mil pessoas no estádio.
[85:40] Ao poste! Ao poste! Jesus Ramirez cabeceia ao poste!
[91:00] Golo anulado ao Vitória, estava adiantado o avançado.
[96:12] Autogolo! Autogolo de João Ferreira! O Vitória na frente do marcador!
[96:25] O defesa do Braga desviou para a própria baliza, dois a um para o Vitória.
[108:40] Cinco minutos de compensação.
[113:30] Acabou o jogo em Braga, vitória do Vitória por dois a um.
[114:10] Marcaram Nelson Oliveira e João Ferreira na própria baliza para o Vitória, Zalazar para o Braga.
`

export const semNomes: Commentary = { setup, lines: heard(text) }
