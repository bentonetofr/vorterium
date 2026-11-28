import type { PdfField, PdfFieldsRead } from './pdfFields'

// ────────────────────────────────────────────────────────
// A estrutura (nomes, tipos e páginas dos 329 campos) da ficha oficial em português, copiada do relatório de um PDF real
// ("Copiar o relatório do arquivo" da janela de importar), e uma ficha INVENTADA preenchida em cima dela, para os testes.
// ────────────────────────────────────────────────────────

const PAGE1 = 'Nome do Personagem [texto] | Classe e Nível [texto] | Antecedente [texto] | Nome do Jogador [texto] | Raça [texto] | Tendência [texto] | Pontos de Experiência [texto] | STR [texto] | STRmod [texto] | DEX [texto] | DEXmod [texto] | CON [texto] | CONmod [texto] | INT [texto] | INTmod [texto] | WIS [texto] | WISmod [texto] | CHA [texto] | CHAmod [texto] | Inspiration [texto] | ProfBonus [texto] | RB-STR-R [marca] | Res-STR [texto] | RB-DEX-R [marca] | Res-DEX [texto] | RB-CON-R [marca] | Res-CON [texto] | RB-INT-R [marca] | Res-INT [texto] | RB-WIS-R [marca] | Res-WIS [texto] | RB-CHA-R [marca] | Res-CHA [texto] | RB-Acrobacia [marca] | Acrobatics [texto] | RB-Arcanismo [marca] | Arcanismo [texto] | RB-Atletismo [marca] | Atletismo [texto] | RB-Atuação [marca] | Atuação [texto] | RB-Blefar [marca] | Blefar [texto] | RB-Furtividade [marca] | Furtividade [texto] | RB-História [marca] | História [texto] | RB-Intimidação [marca] | Intimidação [texto] | RB-Intuição [marca] | Intuição [texto] | RB-Investigação [marca] | Investigação [texto] | RB-Lidar-com-Animais [marca] | Lidar-com-Animais [texto] | RB-Medicina [marca] | Medicina [texto] | RB-Natureza [marca] | Natureza [texto] | RB-Percepção [marca] | Percepção [texto] | RB-Persuasão [marca] | Persuasão [texto] | RB-Prestidigitação [marca] | Prestidigitação [texto] | RB-Religião [marca] | Religião [texto] | RB-Sobrevivência [marca] | Sobrevivência [texto] | Passive [texto] | AC [texto] | Iniciativa [texto] | Deslocamento [texto] | PV [texto] | PV TOTAL [texto] | PV Temporários [texto] | Dados de Vida [texto] | Dados de Vida0 [texto] | Check Box 1 [marca] | Check Box 2 [marca] | Check Box 3 [marca] | Check Box 4 [marca] | Check Box 5 [marca] | Check Box 6 [marca] | Arma 1 [texto] | Bônus 1 [texto] | Dano / Tipo 1 [texto] | Arma 2 [texto] | Bônus 2 [texto] | Dano / Tipo 2 [texto] | Arma 3 [texto] | Bônus 3 [texto] | Dano / Tipo 3 [texto] | Ataques e Magias [texto] | Idiomas e outras Proficiências [texto] | Equipamento [texto] | Traços de Personalidade [texto] | Ideais [texto] | Ligações [texto] | Defeitos [texto] | Caracteristicas e Habilidades [texto]'
const PAGE2 = 'Nome do Personagem [texto] | Idade [texto] | Altura [texto] | Peso [texto] | Olhos [texto] | Pele [texto] | Cabelos [texto] | Aliados e Organizações [texto] | Nome da Facção [texto] | História do Personagem [texto] | Outras Características e Habilidades [texto] | Tesouro [texto]'

/** A página das magias, gerada como o PDF a escreve: truques, e para cada nível o total, os usados e as linhas (bolinha + magia). */
function page3(): string {
  const names = ['Classe de Conjurador [texto]', 'SpellcastingAbility [texto]', 'SpellSaveDC [texto]', 'SpellAtkBonus [texto]', 'Turques [texto]', ...[0, 1, 2, 3, 4, 5, 6].map((n) => `Turques${n} [texto]`)]
  const rows = [13, 13, 13, 13, 9, 9, 9, 7, 7]
  let row = 0
  rows.forEach((count, i) => {
    const level = i + 1
    names.push(`Total de Espaços Nível ${level} [texto]`, `${level === 1 ? 'Espaços Usados' : `Espaços Usados${level - 2}`} [texto]`)
    for (let k = 0; k < count; k++, row++) names.push(`${row === 0 ? 'Check Box 0' : `Check Box ${row + 6}`} [marca]`, `${row === 0 ? 'Magia' : `Magia${row - 1}`} [texto]`)
  })
  return names.join(' | ')
}

/** Os campos como o leitor de PDF os entrega, com posições inventadas (as bolinhas da morte: sucessos em cima, falhas embaixo). */
export function oficialPtFields(values: Record<string, string | boolean> = {}, opts: { flatDeathRects?: boolean } = {}): PdfFieldsRead {
  const fields: PdfField[] = []
  ;[PAGE1, PAGE2, page3()].forEach((page, i) => {
    page.split(' | ').forEach((entry, n) => {
      const m = /^(.*) \[(texto|marca)\]$/.exec(entry)!
      const name = m[1]
      const kind: PdfField['kind'] = m[2] === 'marca' ? 'check' : 'text'
      let rect: PdfField['rect'] = [50, 20 + n * 10, 200, 28 + n * 10]
      if (i === 0 && /^Check Box [1-6]$/.test(name)) {
        const k = Number(name.slice(-1)) - 1
        rect = opts.flatDeathRects ? [300 + k * 14, 700, 312 + k * 14, 712] : [300 + (k % 3) * 14, k < 3 ? 700 : 720, 312 + (k % 3) * 14, k < 3 ? 712 : 732]
      }
      const v = values[`${i + 1}:${name}`] ?? values[name]
      fields.push({ name, kind, value: v ?? (kind === 'check' ? false : ''), page: i + 1, rect })
    })
  })
  return { pageCount: 3, fields }
}

/** Uma Bardo 5 inventada, preenchida do jeito que uma pessoa preenche. */
export const TOBIAS: Record<string, string | boolean> = {
  'Nome do Personagem': 'Tobias Ventoforte', 'Classe e Nível': 'Bardo 5', Antecedente: 'Artista', 'Nome do Jogador': 'Fulano', Raça: 'Meio-Elfo', Tendência: 'Caótico e Bom', 'Pontos de Experiência': '6500',
  STR: '13', STRmod: '+1', DEX: '15', DEXmod: '+2', CON: '13', CONmod: '+1', INT: '13', INTmod: '+1', WIS: '16', WISmod: '+3', CHA: '18', CHAmod: '+4',
  Inspiration: '1', ProfBonus: '+3',
  'RB-DEX-R': true, 'Res-DEX': '+5', 'RB-CHA-R': true, 'Res-CHA': '+7',
  'RB-Acrobacia': true, Acrobatics: '+5', 'RB-Atuação': true, Atuação: '+7', 'RB-Persuasão': true, Persuasão: '+7', 'RB-Intuição': true, Intuição: '+6', Furtividade: '+3',
  Passive: '13', AC: '13', Iniciativa: '+3', Deslocamento: '9 m', PV: '28', 'PV TOTAL': '33', 'PV Temporários': '3', 'Dados de Vida': '5d8', 'Dados de Vida0': '4',
  'Check Box 1': true, 'Check Box 5': true,
  'Arma 1': 'Rapieira', 'Bônus 1': '+5', 'Dano / Tipo 1': '1d8+2 perfurante', 'Arma 2': 'Adaga', 'Bônus 2': '+5', 'Dano / Tipo 2': '1d4+2 perfurante',
  'Idiomas e outras Proficiências': 'Idiomas: Comum, Élfico, Anão\nArmaduras leves\nArmas simples, bestas de mão, rapieiras\nFerramentas: Alaúde, Flauta',
  Equipamento: '- Rapieira\n- Adaga\n- Alaúde\n- Mochila', 'Traços de Personalidade': 'Curioso e falante.', Ideais: 'Liberdade.', Ligações: 'Meu mentor.', Defeitos: 'Não resisto a um desafio.',
  'Caracteristicas e Habilidades': 'Inspiração de Bardo\nVocê pode inspirar outras criaturas com palavras e música.',
  'Ataques e Magias': 'Rapieira: acuidade.',
  '2:Idade': '32', '2:Altura': '1,60', '2:Peso': '64 kg', '2:Olhos': 'verdes', '2:Pele': 'branca', '2:Cabelos': 'ondulados', '2:Nome da Facção': 'Zhentarim',
  'Aliados e Organizações': 'A Companhia do Vento', 'História do Personagem': 'Cresceu no norte, entre contadores de histórias.', Tesouro: 'Uma flauta antiga.',
  'Classe de Conjurador': 'Bardo', SpellcastingAbility: 'Carisma', SpellSaveDC: '15', SpellAtkBonus: '+7',
  Turques: 'Zombaria Cruel', Turques0: 'Mãos Mágicas',
  'Total de Espaços Nível 1': '4', 'Espaços Usados': '1', 'Check Box 0': true, Magia: 'Curar Ferimentos', 'Check Box 7': true, Magia0: 'Palavra Curativa', Magia1: 'Sono',
  'Total de Espaços Nível 2': '3', 'Espaços Usados0': '2', 'Check Box 19': true, Magia12: 'Invisibilidade',
  'Total de Espaços Nível 3': '2', 'Espaços Usados1': '0', Magia25: 'Dissipar Magia',
}
