/**
 * Added: what the live engine wrote of a television commentary from Portugal, Hull City 2-0
 * Manchester United (22 August 2026): Ajayi 17', Mendy 38'. The moments are at the minute they
 * happened; the line-ups are the real ones, and most of the names came out wrong.
 */
import { heard, setupOf, type Commentary } from './narration'

export const television: Commentary = {
	setup: setupOf(
		'Hull City',
		'Tzolakis, John Egan, Semi Ajayi, Nobel Mendy, Matt Crooks, Regan Slater, Lewie Coyle, Ryan Giles, Stroud, Belloumi, Oli McBurnie, Millar, Dowell, Drameh, Gourna-Douath, Targett, Hjertø-Dahl, Herrington, Phillips, McNair',
		'Manchester United',
		'Senne Lammens, Harry Maguire, Ayden Heaven, Mazraoui, Luke Shaw, Tielemans, Bruno Fernandes, Mbeumo, Andrey Santos, Dorgu, Matheus Cunha, Darlow, Dalot, Lisandro Martínez, Yoro, Mainoo, Lacey, Rashford, Sesko, Zirkzee',
		{ competition: 'Premier League', stadium: 'MKM Stadium' },
	),
	lines: heard(`
[0:29] Destes ambientes frenéticos já inglesa, é pital-árbitro do Darren England, e início do jogo.
[0:53] Atenção a esta bola e a defesa!
[0:55] Do do Tsaláquis, é o Romato surpreendente de Mobomo.
[0:59] E foi com o pior pé.
[6:32] O passe do Bruno Fernandes a Balosac para Massawi, o cruzamento do Massawi, Matheus Conha, finalização também e de pronto de Matheus Cunha, sem grande preparação.
[11:29] Lá vai Guils, o MacBorli já vai para a área, quer ser mento, grande, do fez o Plama.
[11:41] Uma grande defesa de Lamans e um grande lance MacBarney.
[16:46] E não entra entra agora.
[16:48] Hall City é o primeiro dos assessetes minutos.
[16:56] E o Rugi das bancadas, fantástico.
[17:01] MacBardy mais uma vez a ganhar na área.
[17:05] Sammy Aiai, que fala o gol.
[17:06] O central, o Ajaio.
[17:08] O Juliana.
[29:39] O cruzamento de Maguire.
[29:40] E a boa bola!
[29:42] Mas Dorku não conseguiu finalizar bem.
[37:43] Slatter bateu e é gol!
[37:47] Outra vez da bola pela palavra.
[37:49] 3x0 para o Raul City.
[37:53] Marca Nobelman de O Sergalês.
[37:56] Nova explosão.
[38:00] O United perto por dois a zero.
[46:59] Intervalo.
[63:29] Começa a segunda parte.
[68:30] O branco Fernandos vai tentar-se longe, sai a figura de Costas Zolakis.
[74:37] Não esteve assim tão longe, Belo Omi, jogada individual.
[74:41] Tentar surpreender Lamans com este remates.
[81:29] E provavelmente, Nobel Mandy não vai conseguir continuar.
[89:05] Olha o Roll, atenção.
[89:07] MacBarney, o passo a surgir, remati quase.
[89:12] Quase o trangeiro do recém-entrado contra o Itwalm.
[89:16] Está ao poste e este valor ao escândalo.
[89:19] E mais uma vez, o gol mais perigoso do que o Mar United.
[92:29] Agora é bom este passe, me bom a moa pode ir para o gol, o atirou, defende.
[92:33] Sólaquis, Solac.
[92:44] É uma grande defesa de Solacas.
[97:32] Rashford já passou e sentou o adversário.
[97:34] Deu seu arrebato de Kobe Mayno.
[97:36] Bate contra Crooks.
[99:31] Bola para Maguire.
[99:38] Bruno Fernandes, contrato que termina no final da época.
[110:33] E agora também entra com uma vitória em vinte e seis-vinte e sete, o Hall City é um resultado de surpresa este da primeira jornada.
[112:29] Final do jogo.
`),
}
