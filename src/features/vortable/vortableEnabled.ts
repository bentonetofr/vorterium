// ────────────────────────────────────────────────────────
// Chave única do Vortable (o mapa 2D da mesa).
//
// false = DESATIVADO: o usuário não vê botão flutuante, telinha do mestre, aviso "ao vivo", rota, atalhos da
//         Visão geral, tópico da Ajuda, item da página Sobre, "Criar personagem no Vortable" das fichas nem
//         os personagens de NPC. O código, as migrations, as tabelas e os dados continuam intactos.
// true  = ativado de novo, como era antes.
//
// Para reativar: troque para `true` aqui e faça o deploy. Nada mais precisa mudar, nem no banco.
// (O MesaStreamProvider fica sempre ligado: o "Pôr na mesa" dos Documentos também usa ele.)
// ────────────────────────────────────────────────────────

export const VORTABLE_ENABLED = false
