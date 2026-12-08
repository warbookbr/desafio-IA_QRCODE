// Entrada do painel: liga as áreas e carrega os dados. Cada área fica no seu arquivo:
// leitura.js (nota), painel.js e painel_detalhes.js (período), perfil.js (perfil da casa),
// exemplos.js (dados de exemplo), graficos.js e util.js.
import { iniciarExemplos, ligarExemplos } from "./exemplos.js";
import { atualizarLeitura, ligarLeitura } from "./leitura.js";
import { carregarPainel, ligarPainel } from "./painel.js";
import { carregarPerfil, ligarPerfil } from "./perfil.js";

async function recarregarTudo() {
  atualizarLeitura();
  await Promise.all([carregarPainel(), carregarPerfil()]);
}

ligarLeitura(carregarPainel);
ligarPainel();
ligarPerfil();
ligarExemplos(recarregarTudo);

await iniciarExemplos();
await recarregarTudo();
