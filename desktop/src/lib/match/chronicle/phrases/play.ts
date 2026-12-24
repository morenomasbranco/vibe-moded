/**
 * Added: the run of play between the big moments. The slots are explained in `template.ts`. In shots
 * and saves P shot for T, Q kept goal for R; {como} is the manner ("de cabeça", "de fora da área").
 */
import type { Manner, ShotOutcome } from '../../types'

export const SHOT_MANNER: Record<Manner, string[]> = {
	penalty: [],
	header: ['de cabeça'],
	freeKick: ['de livre'],
	longRange: ['de longe', 'de fora da área', 'de meia distância'],
	volley: ['de primeira'],
	overhead: ['de bicicleta'],
	counter: ['em contra-ataque'],
	corner: ['na sequência de um canto', 'após pontapé de canto'],
	solo: [],
	tapIn: [],
	chip: [],
}

const POST = [
	'‹{min}, ›{P} atirou ao ferro‹, {como}›.',
	'O ferro negou o golo a {P}‹ {min}›.',
	'{P} fez tremer a baliza {do R}‹ {min}›, com uma bola ao ferro.',
	'‹{min}, ›{P} acertou‹ {como}› no único sítio da baliza que não dá golo: o ferro.',
	'Valeu {ao R} o ferro, que devolveu um remate de {P}‹ {min}›.',
	'{P} rematou‹ {como}›‹, {min}›, e a bola foi bater no ferro.',
	'Entre {P} e o golo meteu-se o ferro‹, {min}›.',
	'{P} ficou a dever um golo {ao T}‹ {min}›: a bola preferiu o ferro.',
	'O ferro ainda deve estar a vibrar com o remate de {P}‹, {min}›.{!linked}',
	'‹{min}, ›os ferros defenderam o que mais ninguém defenderia: remate de {P}.',
	'‹{min}, ›{o T} [atirou|atiraram] uma bola ao ferro.',
	'Os ferros também jogam: ‹{min}, ›negaram o golo {ao T}.{!linked}',
	'{o R} [R teve|tiveram] no ferro um aliado‹ {min}›, a remate {do T}.',
]

const SAVED = [
	'{P} obrigou {Q} a defesa atenta‹ {min}›.',
	'‹{min}, ›{Q} negou o golo a {P}.',
	'{Q} disse que não a {P}‹ {min}›.',
	'{P} rematou‹ {como}›‹, {min}›, e {Q} respondeu à altura.',
	'{Q} teve de se aplicar‹ {min}› para travar o remate de {P}.',
	'{P} apontou à baliza‹ {min}›, mas {Q} estava lá.',
	'Duelo ganho por {Q}‹ {min}›, a remate de {P}.',
	'{P} tentou‹ {como}›‹, {min},› e deu trabalho a {Q}.',
	'‹{min}, ›{Q} fechou a porta a {P}.',
	'{P} obrigou <o|a> guarda-redes {do R} a mostrar serviço‹ {min}›.',
	'‹{min}, ›{P} rematou‹ {como}› para defesa <do|da> guarda-redes.',
	'O remate de {P}‹, {min},› esbarrou <no|na> guarda-redes {do R}.',
	'{P} testou os reflexos <do|da> guarda-redes {do R}‹ {min}›.',
	'{P} pôs <o|a> guarda-redes à prova‹ {min}›‹, {como}›.',
	'<O|A> guarda-redes {do R} segurou o remate de {P}‹ {min}›.',
	'‹{min}, ›{P} acertou na baliza‹, {como}›, mas não bateu quem lá estava.',
	'{?again}{P} insistiu‹ {min}› e voltou a encontrar <o|a> guarda-redes pela frente.',
	'{o T} [obrigou|obrigaram] <o|a> guarda-redes {do R} a aplicar-se‹ {min}›.',
	'‹{min}, ›remate {do T} e defesa <do|da> guarda-redes.',
	'‹{min}, ›{Q} segurou um remate {do T}.',
	'{?also}<O|A> guarda-redes {do R} também teve de trabalhar‹ {min}›.',
	'‹{min}, ›{P} levou a bola até à baliza, mas não até às redes.',
	'‹{min}, ›a baliza {do R} tinha dono, e {P} ficou a sabê-lo.',
	'{P} encontrou <o|a> guarda-redes {do R} no caminho do golo‹, {min}›.',
	'‹{min}, ›o golo de {P} ficou nas intenções: defendeu <o|a> guarda-redes {do R}.',
	'‹{min}, ›{P} quis marcar‹ {como}›, <o|a> guarda-redes não quis sofrer.',
]

const WIDE = [
	'{P} rematou ao lado‹, {min}›‹, {como}›.',
	'‹{min}, ›{P} tentou a sorte‹ {como}›, mas a bola saiu ao lado.',
	'{P} tinha a pontaria por afinar‹ {min}›: remate ao lado.',
	'Faltou mira a {P}‹, {min}›, num remate que saiu ao lado.',
	'{P} apareceu a rematar‹ {min}›‹, {como}›, sem acertar na baliza.',
	'O remate de {P}‹, {min},› saiu ao lado.',
	'‹{min}, ›{P} errou o alvo‹, {como}›.',
	'‹{min}, ›{P} rematou‹ {como}›, e a baliza ficou onde estava, a ver a bola passar ao lado.',
	'{P} calculou mal as medidas da baliza‹ {min}›: a bola saiu ao lado.',
	'{?again}{P} voltou à carga‹ {min}›, outra vez sem acertar na baliza.',
	'{o T} [rematou|remataram] ao lado‹ {min}›.',
	'Um remate {do T}‹, {min},› saiu ao lado.',
	'‹{min}, ›{o T} [visou|visaram] a baliza {do R}, mas sem pontaria.',
]

const OVER = [
	'{P} rematou por cima‹, {min}›‹, {como}›.',
	'‹{min}, ›o remate de {P} subiu mais do que devia.',
	'{P} apontou às nuvens‹ {min}›‹, {como}›.',
	'‹{min}, ›{P} tentou‹ {como}›, mas a bola passou por cima.',
	'O remate de {P}‹, {min},› ganhou altura e perdeu a baliza.',
	'{P} mandou a bola por cima da baliza {do R}‹ {min}›.',
	'‹{min}, ›{P} rematou por cima da trave‹, {como}›.',
	'Faltou a {P} baixar a mira‹ {min}›: a bola saiu por cima.',
	'{?again}{P} insistiu‹ {min}›, desta vez por cima.',
	'‹{min}, ›{o T} [rematou|remataram] por cima.',
	'Um remate {do T}‹, {min},› passou por cima da baliza.',
	'A baliza {do R} viu passar por cima um remate {do T}‹ {min}›.',
]

const BLOCKED = [
	'O remate de {P}‹, {min},› ficou na muralha {do R}.',
	'‹{min}, ›{P} rematou‹ {como}›, mas a defesa {do R} fechou a porta.',
	'{P} viu um adversário meter-se à frente do remate‹, {min}›.{!women}',
	'{P} encontrou uma parede‹ {min}›: remate bloqueado.',
	'‹{min}, ›o remate de {P} não passou da defesa {do R}.',
	'A defesa {do R} tapou o caminho a {P}‹ {min}›.',
	'{?again}{P} voltou a tentar‹ {min}› e voltou a esbarrar na defesa.',
	'A defesa {do R} bloqueou um remate {do T}‹ {min}›.',
	'‹{min}, ›{o T} [rematou|remataram] contra a muralha {do R}.',
]

/** Nobody said where it went. */
const ANY = [
	'{P} tentou a sorte‹ {min}›‹, {como}›.',
	'{P} rematou‹ {como}›‹, {min}›, sem consequências no marcador.',
	'‹{min}, ›{P} experimentou o remate‹ {como}›.',
	'{P} visou a baliza {do R}‹ {min}›‹, {como}›.',
	'‹{min}, ›houve remate de {P}‹, {como}›, mas a baliza não quis nada com ele.',
	'{P} puxou da artilharia‹ {min}›, sem estragos de maior.',
	'O remate de {P}‹, {min}›, não fez mexer o marcador.',
	'{?again}{P} não desistiu e voltou a rematar‹ {min}›.',
	'{P} assinou‹ {min}› uma tentativa {do T}‹, {como}›.',
	'{o T} [tentou|tentaram] a sorte‹ {min}›‹, {como}›.',
	'‹{min}, ›{o T} [rematou|remataram]‹ {como}›, sem que o marcador desse por isso.',
	'Houve remate {do T}‹ {min}›.',
]

export const SHOTS: Record<ShotOutcome | 'any', string[]> = { post: POST, saved: SAVED, wide: WIDE, over: OVER, blocked: BLOCKED, any: ANY }

export const CHANCES = [
	'{P} teve uma boa ocasião para marcar‹ {min}›.',
	'‹{min}, ›{P} esteve perto do golo‹, {como}›.',
	'{P} viu o golo de perto‹ {min}›, mas não lhe chegou.',
	'‹{min}, ›cheirou a golo na área {do R}: {P} esteve lá perto.',
	'{P} desperdiçou uma boa ocasião {do T}‹ {min}›.',
	'{P} teve o golo à mercê‹ {min}› e deixou-o fugir.',
	'‹{min}, ›{P} ameaçou a baliza {do R}‹, {como}›.',
	'O golo passou perto de {P}‹ {min}› e seguiu viagem.',
	'‹{min}, ›{o T} [criou|criaram] perigo por {P}‹, {como}›.',
	'{P} ficou a dever um golo a si <próprio|própria>‹, {min}›.',
	'‹{min}, ›{P} podia ter mexido no marcador, mas o marcador não se mexeu.',
	'Oportunidade de {P}‹, {min}›, e suspiro de alívio {do R}.',
	'{?again}{P} voltou a estar perto do golo‹ {min}›.',
	'{o T} [esteve|estiveram] perto do golo‹ {min}›.',
	'‹{min}, ›perigo na área {do R}, mas o golo não apareceu à chamada.',
	'{o T} [ameaçou|ameaçaram]‹ {min}›, sem concretizar.',
	'‹{min}, ›{o T} [dispôs|dispuseram] de uma boa ocasião.',
	'Oportunidade {do T}‹, {min}›, sem o final desejado.',
]

/** Two of T in a row that came to the same: {P} and {P2}. */
export const PAIRS: Record<'saved' | 'missed' | 'other', string[]> = {
	saved: [
		'{P} e {P2} puseram à prova <o|a> guarda-redes {do R}, sem sucesso.',
		'{P} e {P2} acertaram na baliza, mas <o|a> guarda-redes {do R} não foi na conversa.',
		'<O|A> guarda-redes {do R} segurou os remates de {P} e {P2}.',
	],
	missed: [
		'{P} e {P2} tentaram a sorte, ambos sem pontaria.{!women}',
		'{P} e {P2} remataram, mas a baliza {do R} não saiu do sítio para ajudar.',
		'{P}, primeiro, e {P2}, depois, falharam o alvo.',
	],
	other: [
		'{P} e {P2} deixaram avisos à defesa {do R}.',
		'{P} primeiro, {P2} depois: {o T} [andou|andaram] a rondar a baliza.',
		'{P} e {P2} levaram perigo à área {do R}.',
		'{o T} [ameaçou|ameaçaram] por {P} e, mais tarde, por {P2}.',
	],
}

/** Opens a sentence about the other team, or about the same one again. */
export const REPLY = ['Do outro lado, ', 'Na resposta, ', 'Em sentido contrário, ', 'Na outra baliza, ']
export const FOLLOW = ['Pouco depois, ', 'Logo a seguir, ', 'Pouco tempo volvido, ']
export const LATER = ['Mais tarde, ', 'Mais à frente, ', 'Já depois disso, ']
/** The first sentence after a goal suffered; after the interval. */
export const AFTER_CONCEDING = ['Na resposta ao golo, ', 'Ainda no rescaldo do golo, ', 'Depois do golo sofrido, ']
export const SECOND_HALF_STARTS = ['No regresso dos balneários, ', 'No arranque da segunda parte, ', 'Depois do descanso, ', 'Reatado o jogo, ']

/** Only T has been shooting: at least three times in this spell. */
export const PRESSING = [
	'{o T} [ia|iam] acumulando ocasiões.',
	'{!ahead}{o T} [carregava|carregavam] em busca do golo.',
	'{?ahead}{o T} não [abrandava|abrandavam], à procura de mais.',
	'O jogo inclinava-se para a baliza {do R}.',
	'{o T} [cheirava|cheiravam] o golo e não [largava|largavam] o osso.',
	'{o R} [R tinha|tinham] cada vez mais trabalho a defender.',
]

/** Both have: at least two attempts each. */
export const OPEN_GAME = [
	'As duas equipas iam deixando avisos.',
	'Bola cá, bola lá, e as duas balizas em sobressalto.',
	'Havia ocasiões para os dois lados.',
	'O jogo não parava quieto.',
	'Não faltava trabalho junto das duas balizas.',
]

export const CORNERS = [
	'{o T} [ia|iam] somando pontapés de canto.',
	'Os cantos sucediam-se junto à baliza {do R}.',
	'{o T} [foi|foram] insistindo de canto, sem desatar o nó.',
	'De canto em canto, {o T} [ia|iam] empurrando o jogo para a área {do R}.',
	'Os cantos {do T} acumulavam-se, à falta de melhor.',
]

export const YELLOW_CARD = [
	'{P} viu o cartão amarelo‹ {min}›.',
	'<O árbitro|A equipa de arbitragem> mostrou o amarelo a {P}‹ {min}›.',
	'‹{min}, ›amarelo para {P}.',
	'{P} ficou com um amarelo na conta‹ {min}›.',
	'O livro de apontamentos <do árbitro|da equipa de arbitragem> ganhou o nome de {P}‹ {min}›.',
	'O caderno <do árbitro|da equipa de arbitragem> também teve trabalho: amarelo para {P}‹, {min}›.{?also}',
	'‹{min}, ›{P} foi admoestad<o|a> com o cartão amarelo.',
	'{?also}Houve ainda amarelo para {P}‹, {min}›.',
	'{P} passou a jogar com um amarelo às costas‹, {min}›.',
	'‹{min}, ›cartão amarelo para {o T}.',
]

/** {lista}: two names or more. */
export const YELLOW_CARDS = [
	'{lista} viram o cartão amarelo.',
	'<O árbitro|A equipa de arbitragem> teve de puxar dos cartões: amarelos para {lista}.',
	'Os amarelos foram para {lista}.',
	'{?also}Pelo caminho, {lista} viram o amarelo.',
	'Houve amarelos para {lista}.',
	'{?three}O cartão amarelo fez horas extraordinárias, com {lista} na lista.',
]

/** {lista}: the ones who came on for T, two or more. */
export const SUBSTITUTIONS = [
	'{o T} [mexeu|mexeram] na equipa, com as entradas de {lista}.',
	'{o T} [foi|foram] ao banco buscar {lista}.',
	'Do banco {do T} saltaram {lista}.',
	'{o T} [refrescou|refrescaram] a equipa: entraram {lista}.',
	'Houve sangue novo {no T}, com {lista} em campo.',
	'{lista} entraram para dar outras pernas {ao T}.',
]

/** P went off hurt, Q came on. */
export const INJURED_OFF = [
	'{P} não resistiu a problemas físicos‹ {min}› e deu o lugar a {Q}.',
	'‹{min}, ›{P} teve de sair, com queixas físicas, e entrou {Q}.',
	'Contrariedade para {o T}‹, {min}›: {P} saiu em dificuldades e {Q} foi a jogo.',
]
export const INJURY = [
	'{P} ficou em dificuldades físicas‹ {min}›.',
	'‹{min}, ›{P} queixou-se de problemas físicos.',
	'Houve preocupação com {P}‹, {min}›, em dificuldades físicas.',
	'{P} ficou no relvado, com queixas físicas‹, {min}›.',
]

export const OFFSIDES = [
	'{o T} [caiu|caíram] várias vezes em fora de jogo.',
	'O fora de jogo foi travando {o T}.',
	'{o T} [andou|andaram] às turras com a linha de fora de jogo.',
]

export const PENALTY_AWARDED = [
	'‹{min}, ›grande penalidade para {o T}.',
	'<O árbitro|A equipa de arbitragem> apontou para a marca dos onze metros‹ {min}›: penálti para {o T}.',
	'{arbitro} apontou para a marca dos onze metros‹ {min}›: penálti para {o T}.',
	'‹{min}, ›{arbitro} não teve dúvidas: penálti a favor {do T}.{!var}',
	'Penálti a favor {do T}‹, {min}›.',
	'{o T} [ganhou|ganharam] uma grande penalidade‹ {min}›.',
	'‹{min}, ›tudo parado na área {do R}: penálti para {o T}.',
	'{?var}O VAR chamou, as imagens falaram: penálti para {o T}‹, {min}›.',
	'{?var}‹{min}, ›o VAR descobriu uma grande penalidade a favor {do T}.',
]

export const VAR_REVIEW = [
	'O VAR foi chamado a analisar um lance‹ {min}›.',
	'‹{min}, ›o jogo parou para consulta ao VAR.',
	'O VAR pediu a palavra‹ {min}›.',
	'‹{min}, ›os olhos viraram-se para o ecrã: o VAR estava a rever um lance.',
	'Houve compasso de espera‹ {min}›, com o VAR a rever um lance.',
]

/** {compensacao}: "cinco minutos". */
export const ADDED_TIME = [
	'Vinham aí {compensacao} de compensação.{?plural}',
	'<O árbitro|A equipa de arbitragem> deu {compensacao} de compensação.',
	'{arbitro} deu {compensacao} de compensação.',
	'A placa mostrou {compensacao} de compensação.',
	'Havia ainda {compensacao} de descontos para jogar.',
	'O jogo ainda tinha {compensacao} de descontos para dar.',
]

/** {publico}: "54 321 espetadores". */
export const ATTENDANCE = [
	'Nas bancadas, {publico}.',
	'A assistir, {publico}.',
	'O jogo contou com {publico} nas bancadas.',
	'Viram o jogo ao vivo {publico}.',
	'A bilheteira fez as contas: {publico}.',
]
