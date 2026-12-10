// Estado da página em <html data-estado>, lido pelo harness e pelos testes:
// "carregando" (padrão), "pronta", "sem-webgl" ou "erro".

export function marcarEstado(estado) {
  document.documentElement.dataset.estado = estado;
}
