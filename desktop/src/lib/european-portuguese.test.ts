import { describe, expect, it } from 'vitest'
import { infinitiveOfGerund, isEuropeanPortuguese, toEuropeanPortuguese } from './european-portuguese'

// What Mozilla's engine gives for English sentences, and what Portugal says.
const ADAPTED: [string, string][] = [
	[
		'Estamos trabalhando na nova versão do aplicativo e os usuários estão realmente felizes.',
		'Estamos a trabalhar na nova versão da aplicação e os utilizadores estão realmente felizes.',
	],
	['Vou enviar-lhe o arquivo por e-mail após a reunião.', 'Vou enviar-lhe o ficheiro por e-mail após a reunião.'],
	['Você pode compartilhar sua tela para que possamos ver a planilha?', 'Pode partilhar o seu ecrã para que possamos ver a folha de cálculo?'],
	['A equipe precisa terminar o relatório antes de sexta-feira.', 'A equipa precisa de terminar o relatório antes de sexta-feira.'],
	['Por favor, baixe o aplicativo e cadastre-se com seu e-mail.', 'Por favor, descarregue a aplicação e registe-se com o seu e-mail.'],
	['O ônibus estava atrasado, então eu peguei o trem para o escritório.', 'O autocarro estava atrasado, então eu apanhei o comboio para o escritório.'],
	['Temos que falar sobre o orçamento e a estratégia de marketing.', 'Temos de falar sobre o orçamento e a estratégia de marketing.'],
	['O fato é que precisamos de mais pessoas na equipe.', 'O facto é que precisamos de mais pessoas na equipa.'],
	['Viu o jogo ontem à noite? Nossa equipe marcou três gols.', 'Viu o jogo ontem à noite? A nossa equipa marcou três golos.'],
	['Preciso que verifique a lista de contatos e atualize o registro.', 'Preciso que verifique a lista de contactos e atualize o registo.'],
	[
		'As crianças estão brincando no jardim enquanto sua mãe está cozinhando o jantar.',
		'As crianças estão a brincar no jardim enquanto a sua mãe está a cozinhar o jantar.',
	],
	['Clique no botão na parte superior da tela para salvar o documento.', 'Clique no botão na parte superior do ecrã para guardar o documento.'],
	['Nosso objetivo é chegar a dez mil usuários até o final do ano.', 'O nosso objetivo é chegar a dez mil utilizadores até ao final do ano.'],
	['Você deve conversar com o gerente sobre seu salário.', 'Deve conversar com o gerente sobre o seu salário.'],
	['O treinador disse ao goleiro para manter o foco.', 'O treinador disse ao guarda-redes para manter o foco.'],
	['Tomei o café da manhã no café perto do banheiro.', 'Tomei o pequeno-almoço no café perto da casa de banho.'],
	['Eles estão discutindo as novas regras para o metrô e os caminhões.', 'Eles estão a discutir as novas regras para o metro e os camiões.'],
	['Dê uma olhada na foto em anexo e me dê sua opinião.', 'Dê uma vista de olhos na foto em anexo e dê-me a sua opinião.'],
	['A situação econômica é boa e o gênero não importa.', 'A situação económica é boa e o género não importa.'],
	['O aplicativo novo mostra a tela inteira.', 'A aplicação nova mostra o ecrã inteiro.'],
	['Me ligue quando estiver indo para casa.', 'Ligue-me quando estiver a ir para casa.'],
]

const ALREADY_EUROPEAN = [
	'Estava a pensar em ligar-te ontem para o telemóvel.',
	'Ela tem feito um ótimo trabalho com os clientes.',
	'Avisa-me se tiveres alguma dúvida, estou aqui para ajudar.',
	'A situação económica está a melhorar, de acordo com os dados mais recentes.',
	'Desculpa, não te ouvi, podes repetir isso?',
	'Ele continua a dizer que o projeto está a correr bem, mas não acredito nele.',
	'Quando chegámos, o mundo inteiro estava a ver o segundo jogo.',
	'Não me diga que o meu estômago é um amigo seu.',
	'Acho que devemos cancelar a reunião porque ninguém está disponível.',
]

describe('European Portuguese', () => {
	it.each(ADAPTED)('adapts %s', (brazilian, european) => {
		expect(toEuropeanPortuguese(brazilian)).toBe(european)
	})

	it.each(ALREADY_EUROPEAN)('leaves %s as it is', (sentence) => {
		expect(toEuropeanPortuguese(sentence)).toBe(sentence)
	})

	it('keeps the case of the words it replaces', () => {
		expect(toEuropeanPortuguese('Tela inicial')).toBe('Ecrã inicial')
		expect(toEuropeanPortuguese('ARQUIVO')).toBe('FICHEIRO')
		expect(toEuropeanPortuguese('   ')).toBe('   ')
	})

	it('turns gerunds into infinitives', () => {
		expect(infinitiveOfGerund('fazendo')).toBe('fazer')
		expect(infinitiveOfGerund('indo')).toBe('ir')
		expect(infinitiveOfGerund('pondo')).toBe('pôr')
		expect(infinitiveOfGerund('compondo')).toBe('compor')
		expect(infinitiveOfGerund('casa')).toBeNull()
	})

	it('recognises European Portuguese targets only', () => {
		expect(isEuropeanPortuguese('pt-PT')).toBe(true)
		expect(isEuropeanPortuguese('Português de Portugal')).toBe(true)
		expect(isEuropeanPortuguese('European Portuguese')).toBe(true)
		expect(isEuropeanPortuguese('pt-BR')).toBe(false)
		expect(isEuropeanPortuguese('pt')).toBe(false)
		expect(isEuropeanPortuguese('Portuguese (Brazil)')).toBe(false)
	})
})
