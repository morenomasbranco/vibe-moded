/**
 * Added: the second (and third) sentence of a goal: who, how and from whom, when the first one left
 * it out, and what makes this goal different: a brace, a substitute, half-time around the corner.
 */
import type { Manner } from '../../types'

/** How it went in, to follow a verb: "marcou de cabeça". */
export const MANNER: Record<Manner, string[]> = {
	penalty: ['de grande penalidade', 'da marca dos onze metros', 'de penálti', 'na conversão de uma grande penalidade'],
	header: ['de cabeça', 'com um golpe de cabeça', 'com um cabeceamento certeiro'],
	freeKick: ['de livre', 'na marcação de um livre', 'na conversão de um livre'],
	longRange: ['de fora da área', 'de longe', 'com um remate de longa distância', 'de meia distância'],
	volley: ['com um remate de primeira', 'sem deixar cair a bola', 'de primeira'],
	overhead: ['com um pontapé de bicicleta', 'de bicicleta'],
	counter: ['em contra-ataque', 'na conclusão de um contra-ataque', 'numa transição rápida'],
	corner: ['na sequência de um canto', 'após pontapé de canto', 'no seguimento de um canto'],
	solo: ['depois de uma jogada individual', 'numa iniciativa individual', 'num lance individual'],
	tapIn: ['à boca da baliza', 'com um simples encosto', 'só com o trabalho de encostar'],
	chip: ['com um chapéu', 'de chapéu', 'com um toque por cima do guarda-redes'],
}

export const ASSIST = [
	'a passe de {Q}',
	'após passe de {Q}',
	'com assistência de {Q}',
	'depois de um passe de {Q}',
	'após assistência de {Q}',
	'a passe de {Q}',
]

/** The scorer, when the sentence before told only the team. */
export const WHO = [
	'Marcou {P}‹, {como}›‹, {assist}›.',
	'O autor? {P}‹, {como}›‹, {assist}›.',
	'A assinatura é de {P}‹, {assist}›.',
	'O último toque foi de {P}‹, {assist}›.',
	'O golo tem o nome de {P}‹, {assist}›.',
	'{P} fez as honras‹, {como}›‹, {assist}›.',
]

/** Manner and assist together. */
export const HOW_ASSISTED: Partial<Record<Manner, string[]>> = {
	header: [
		'{Q} pôs a bola a jeito e o cabeceamento fez o resto.',
		'O passe foi de {Q}, a cabeça fez o que faltava.',
		'{Q} serviu, a cabeça despachou.',
		'A assistência de {Q} pedia um golpe de cabeça, e teve-o.',
	],
	longRange: [
		'{Q} deu a bola e a distância não meteu medo: o remate saiu de fora da área.',
		'O passe foi de {Q}; o resto fez-se de longe, onde poucos se atrevem.',
		'{Q} entregou, e o remate partiu de fora da área.',
	],
	volley: ['{Q} serviu e a resposta saiu de primeira, sem pedir licença.', 'O passe de {Q} teve direito a remate de primeira.'],
	overhead: ['{Q} fez o passe, a bicicleta fez a fotografia.', 'A assistência foi de {Q}, a bicicleta é para guardar.'],
	counter: [
		'Foi um contra-ataque com princípio, meio e fim, e {Q} fez o último passe.',
		'{Q} conduziu ao passe final um contra-ataque sem gorduras.',
		'O contra-ataque teve em {Q} o último passador.',
	],
	corner: [
		'Tudo começou num canto, com {Q} a fazer a assistência.',
		'Um canto, a assistência de {Q} e o caso resolvido.',
		'O lance nasceu num pontapé de canto e passou por {Q}, autor da assistência.{!women}',
	],
	solo: ['{Q} deu a bola, o talento individual fez o resto.', 'A assistência é de {Q}, mas a jogada teve muito de individual.'],
	tapIn: [
		'{Q} fez o mais difícil; faltava só encostar.',
		'Meio golo é de {Q}, que deixou a bola pronta a encostar.',
		'{Q} serviu numa bandeja, à boca da baliza.',
	],
	chip: ['{Q} descobriu o espaço e o chapéu saiu à medida.', 'O passe foi de {Q}, o chapéu foi de quem sabe.'],
	freeKick: [
		'{Q} ficou com a assistência num lance de bola parada.',
		'O lance nasceu de um livre e teve assistência de {Q}.',
		'De bola parada também se fazem assistências, e esta foi de {Q}.',
	],
}

export const HOW: Record<Manner, string[]> = {
	penalty: [
		'Na marca dos onze metros há tempo para pensar em tudo, mas o remate não mostrou dúvidas nenhumas.',
		'Da marca dos onze metros, não houve tremideira.',
		'A grande penalidade foi convertida sem cerimónias.',
		'Frente a frente com o guarda-redes, na marca de penálti, levou a melhor.',
		'O penálti foi batido como mandam as regras: para dentro.',
		'Onze metros, um remate, um golo.',
	],
	header: [
		'A bola vinha pelo ar e pelo ar seguiu, com um cabeceamento que só parou no fundo das redes.',
		'Foi de cabeça, e com a cabeça no sítio.',
		'O cabeceamento não deu hipóteses <ao|à> guarda-redes.',
		'O golpe de cabeça levou a bola ao sítio certo.',
		'Cabeceou e resolveu.',
	],
	freeKick: [
		'Um livre é meia oportunidade e meia ameaça, e este cumpriu as duas metades sem deixar nada por fazer.',
		'O livre saiu com conta, peso e medida.',
		'A bola parada fez mexer o marcador.',
		'Foi de livre, num remate que não pediu recarga.',
		'Livre bem batido, guarda-redes batid<o|a>.',
	],
	longRange: [
		'A distância aconselhava mais um passe, mas o remate saiu de fora da área e deu razão a quem arriscou.',
		'O remate saiu de fora da área, sem pedir licença.',
		'De longe também se marca, e este foi de fora da área.',
		'A distância não meteu medo: a bola partiu de fora da área e só parou nas redes.',
		'Foi de longe, daqueles que se veem duas vezes.',
	],
	volley: ['O remate saiu de primeira, como mandam os livros.', 'Nem deixou a bola pousar.', 'De primeira, para não dar tempo a pensar.'],
	overhead: [
		'Foi de bicicleta, sem necessidade de capacete.',
		'O pontapé de bicicleta merece lugar na estante.',
		'De bicicleta: há golos que se explicam mal por palavras.',
	],
	counter: [
		'A jogada nasceu num contra-ataque e já tinha acabado quando a defesa {do R} se começou a arrumar.',
		'O contra-ataque saiu de manual.',
		'O contra-ataque foi levado até ao fim, sem desperdício.',
		'Nasceu num contra-ataque, dos que apanham o adversário a meio da viagem.',
	],
	corner: [
		'Os cantos também servem para isto, e este acabou com a bola no fundo da baliza {do R}.',
		'O lance nasceu num pontapé de canto.',
		'Tudo começou num canto.',
		'Foi um canto com final feliz.',
	],
	solo: ['A jogada foi toda individual, do princípio ao fim.', 'Resolveu por conta própria, sem pedir ajuda.', 'Foi obra individual, sem sócios.'],
	tapIn: [
		'A baliza estava tão perto que o mais difícil seria falhar, e ninguém quis correr esse risco.',
		'Foi só encostar.',
		'O trabalho difícil estava feito; faltava encostar.',
		'À boca da baliza, não havia como falhar.',
	],
	chip: [
		'<O|A> guarda-redes ainda viu a bola passar por cima, mas daí já só se podia acompanhar a viagem até às redes.',
		'O chapéu saiu à medida da cabeça do guarda-redes.',
		'Um chapéu, e dos que assentam bem.',
		'Por cima do guarda-redes, com a delicadeza que o lance pedia.',
	],
}

/** The manner after a pass that was told: neither a solo run from start to finish nor a direct free kick. */
export const HOW_AFTER_PASS: Partial<Record<Manner, string[]>> = {
	solo: [
		'Recebido o passe, o resto foi obra individual.',
		'A partir daí, a jogada teve muito de individual.',
		'Daí em diante, tratou do assunto por conta própria.',
	],
	freeKick: ['Tudo nasceu num lance de bola parada.', 'O livre deu frutos.', 'Das bolas paradas também se vive.'],
}

/** The assist alone. */
export const ASSISTED = [
	'A assistência foi de {Q}.',
	'{Q} fez o último passe.',
	'O passe decisivo saiu de {Q}.',
	'{Q} ficou com a assistência.',
	'Metade do mérito vai para {Q}, que fez a assistência.',
	'O golo tem coautoria: a assistência é de {Q}.',
	'Fica também o registo do passe de {Q}.',
	'{Q} viu o que mais ninguém viu e fez a assistência.',
	'No papel secundário, mas nem por isso menor, {Q} fez o passe.',
	'O trabalho de sapa foi de {Q}, que fez a assistência.',
	'Antes do golo, o passe: foi de {Q}.',
	'{Q} serviu, e serviu bem.',
	'Parte da conta deve ser apresentada a {Q}, que fez o passe.',
	'Antes do remate houve um passe que fez metade do trabalho, e esse foi de {Q}.',
]

export const BRACE = [
	'Foi o segundo golo de {P} na partida.',
	'{P} bisou.',
	'Bis para {P}.',
	'{P} chegou assim ao bis.',
	'Era o segundo da conta pessoal de {P}.',
	'{P} tomou-lhe o gosto: segundo golo no jogo.',
	'Para {P}, um golo nunca vem só.',
	'{P} já tinha marcado e voltou a fazê-lo.',
	'Quem marca uma vez fica com vontade de repetir, e {P} chegou ao segundo golo da conta pessoal.',
]

export const HAT_TRICK = [
	'{P} completou o hat-trick.',
	'Três golos de {P}: a bola do jogo já tem dono.',
	'Foi o terceiro de {P}, que fechou o hat-trick.',
	'Hat-trick de {P}, com direito a levar a bola para casa.',
	'Não há dois sem três, e {P} fez questão de o provar.',
]

export const FOUR_GOALS = ['Foi o {pessoal} golo de {P} no encontro.', '{P} já ia em {quantos} golos.', '{P} levou a conta pessoal para {quantos} golos.']

/** The same player had already hit the post, missed a penalty, or had one ruled out. */
export const AFTER_POST = [
	'{P} já tinha acertado no ferro; desta vez, acertou em cheio.',
	'Depois do ferro, a rede: {P} afinou a pontaria.',
	'Os ferros já tinham negado o golo a {P}. À segunda, não houve poste que valesse.',
	'{P}, que já tinha feito tremer a baliza, fez agora abanar as redes.',
	'A {P}, o ferro tinha dito que não. A rede disse que sim.',
	'{P} tinha contas a ajustar com o ferro, e ajustou-as.',
	'Do ferro à rede: {P} já andava perto.',
	'Antes, {P} tinha acertado no ferro. Corrigiu a mira.',
]
export const AFTER_MISSED_PENALTY = [
	'{P} fez as pazes com a baliza, depois da grande penalidade falhada.',
	'Foi a redenção de {P}, que antes tinha desperdiçado um penálti.',
	'{P} saldou a dívida do penálti falhado.',
	'{P} já tinha falhado um penálti; não falhou outra vez.',
]
export const AFTER_DISALLOWED = [
	'A {P} já tinham anulado um golo; este contou.',
	'{P} já tinha festejado em vão. Agora foi a sério.',
	'Depois do golo anulado, {P} teve direito a um que valeu.',
]

/** Came on from the bench. */
export const SUBSTITUTE = [
	'{P} tinha saído do banco‹ {entrada}›.',
	'A aposta do banco rendeu: {P} tinha entrado‹ {entrada}›.',
	'{?leads}{P} saltou do banco para resolver.',
	'Do banco também se marca: {P} tinha entrado‹ {entrada}›.',
	'{P} tinha começado o jogo sentad<o|a>.',
	'O golo veio do banco, de onde {P} tinha saído‹ {entrada}›.',
	'{P} tinha começado o jogo no banco, e bastou-lhe entrar‹ {entrada}› para o jogo dar por <ele|ela>.',
]
export const SUBSTITUTE_AT_ONCE = [
	'{P} tinha acabado de entrar.',
	'{P} mal tinha pisado o relvado.',
	'Acabad<o|a> de entrar, {P} nem precisou de aquecer.',
	'{P} entrou e marcou, quase sem passar pela casa de partida.',
]

/** Just before the break, and just after it. */
export const BEFORE_BREAK = [
	'O intervalo estava mesmo ali.',
	'Pior altura para sofrer, {o R} não [R podia|podiam] pedir.',
	'Um golo destes, à porta do balneário, vale por dois.',
	'{o R} [R ia|iam] ter com que se entreter no balneário.',
	'O descanso ia saber melhor {ao T}.',
	'Com o descanso à porta, {o R} [R ficava|ficavam] com o intervalo inteiro para pensar no assunto.',
]
export const AFTER_BREAK = [
	'O intervalo fez bem {ao T}.',
	'Ainda havia quem estivesse a regressar ao lugar.',
	'{o T} [voltou|voltaram] do balneário com a lição estudada.',
	'A segunda parte mal tinha arrancado.',
	'Quem se demorou ao intervalo perdeu o golo, porque a segunda parte ainda mal tinha começado.',
]

/** T plays with fewer; R plays with fewer. */
export const WITH_FEWER = [
	'E tudo isto com {jogadores} em campo.',
	'Com {jogadores} em campo, vale a dobrar.',
	'{o T} já [jogava|jogavam] com {jogadores}, convém lembrar.',
	'Jogar com {jogadores} costuma dar para defender, mas {o T} [encontrou|encontraram] maneira de fazer mais do que isso.',
]
export const AGAINST_FEWER = [
	'{o T} [soube|souberam] tirar partido da superioridade numérica.',
	'{o R}, com {jogadoresR} em campo, já não [R chegava|chegavam] a tudo.',
	'A vantagem numérica {do T} dava frutos.',
]

/** The team had been knocking: only after two attempts or more since the last goal. */
export const DESERVED = [
	'O golo já vinha a ser anunciado.',
	'{o T} já [tinha|tinham] ameaçado.',
	'Tantas vezes foi o cântaro à fonte…',
	'Os avisos já tinham sido dados.',
	'{o T} já [andava|andavam] a rondar a baliza, e o golo só veio pôr isso por escrito.',
]

/** The other team had: a goal against the run of play. */
export const AGAINST_THE_RUN = [
	'O golo contrariava o que se vinha vendo, com {o R} mais perto da baliza.',
	'E, no entanto, os avisos até tinham sido {do R}.',
	'O marcador contava uma história, os remates contavam outra.',
	'Quem não marca sofre, e {o R} já [R tinha|tinham] tido as suas ocasiões.',
]
