// Marcas que o conteúdo do jogo não pode citar (gate de conteúdo).
// Origem da lista: as marcas que aparecem nas descrições do conjunto de
// avaliação do Monitor de NFC-e (tests/fixtures/avaliacao_itens_reais.csv na
// branch main), os emitentes das notas de exemplo de lá e marcas comuns de
// mercado. A busca é por palavra inteira, sem acento e sem diferença de
// maiúscula: "Olé" é barrada, "óleo" não.
// Só o gate de conteúdo (gate_conteudo.js) importa esta lista; o jogo publicado
// não a carrega (teste em testes/separacao_gate.test.js).
// JavaScript puro: roda no navegador e nos testes, sem DOM.
import { frases, normalizar } from "./normalizar.js";

/** Marcas barradas em qualquer texto do conteúdo. Variações de grafia da nota ficam juntas. */
export const MARCAS_BARRADAS = Object.freeze([
  // Do conjunto de avaliação: alimentos e bebidas
  "Aida", "Alto Alegre", "G. Caseiro", "Pitanga Black",
  "Antoniolli", "Apti", "Ave Serra", "Bampi", "Barilla", "Batavo",
  "Bella Manjare",
  "Bella Vitta", "Benefer", "Blue Ville", "Borrussia", "Bubbaloo", "Burati",
  "Carneirosul", "Carraro", "Casa Luchese", "Casagrande", "Casaredo", "CBS",
  "Chambinho", "Chamyto", "Charrua", "Chesini", "Chesin", "Chikenitos", "Club Social", "Coblens",
  "Dacolônia", "Delgourmet", "Deutschips",
  "Ducoco", "Elyzan", "Estação do Pão", "Famigliare",
  "Frimesa", "Fritz", "Frutticipri", "Fugini", "Gatorade", "Germani", "Gomes da Costa",
  "Granja Casagrande", "Heinz", "Hellmann's", "Hellmanns", "Hemmer",
  "Italiany", "Klain", "Knorr", "Krokkante", "Lacta", "Lor", "L'Or", "Mabon", "Maggi",
  "Marilan", "Marquespan", "Melitta", "Menegon", "Minga",
  "Mortari", "Naturovos", "Natural Brasil", "Negresco", "Nescafé", "Nescau", "Nestlé", "Neugebauer",
  "Nicolini", "Nissin", "Cup Noodles", "Oderich", "Oetker", "Dr. Oetker", "Olé",
  "Pacokinha", "Palatinho", "Palu", "Panine", "Perdigão",
  "Pien", "Piloti", "Pinati", "Piracanjuba", "Ponche Verde", "President", "Primo Palato",
  "Pullman", "Qualicau", "Qualicoco", "Qualy", "Rabaiolli", "S-Instant", "Pink Lady", "Sabadin",
  "Sazón", "Saziare", "Senhor do Malte",
  "Sonho de Valsa", "Soya", "Sprite", "Stiksy", "Sukita", "Tang", "Tebaldi",
  "Tortuguita", "Três Oliveiras", "Tricks", "Trink", "Água Pedra", "Weinmann", "Yoki",
  "Zizo", "Divine",
  // Do conjunto de avaliação: limpeza, higiene e utilidades
  "Axe", "Band-Aid", "Brinox", "Close-Up", "Colgate", "Dentalclean", "Docesar", "Dove", "Downy",
  "Edal", "Elseve", "Embalebem", "Ewel", "Gillette", "Prestobarba", "Girando Sol", "Glade",
  "Head & Shoulders", "H. Shoulders", "Imédia", "Isla", "Maguro", "Martinazzo", "Monbijou",
  "Nutriplan",
  "Omo", "Oral-B", "Plax", "QBoa", "Q.Boa", "Qutil", "Rexona", "Ruvolo", "Saif",
  "Sensus", "Softta", "Top Home", "Ypê", "Zanotto", "Mili",
  // Da nota de Goiás usada nos preços (revisão do PR #10, achado 2); as das
  // notas do RS já estavam na lista
  "Cagel", "Wyda", "Baly", "Redragon", "Ajinoshoyu", "Ajinomoto", "Fleischmann", "Tuff",
  // Emitentes das notas de exemplo
  "Supermercado Modelo", "Cooperativa Santa Clara",
  // Comuns de mercado
  "Coca-Cola", "Pepsi", "Guaraná Antarctica", "Antarctica", "Fanta", "Kuat", "Schweppes", "Brahma", "Skol",
  "Heineken", "Ambev", "Itaipava", "Del Valle", "Ades", "Toddy", "Toddynho", "Danone", "Activia",
  "Danoninho", "Itambé", "Elegê", "Parmalat", "Italac", "Polenghi", "Catupiry", "Quaker",
  "Kellogg's", "Kelloggs", "Sucrilhos", "Ovomaltine", "Bauducco", "Visconti", "Piraquê", "Trakinas", "Oreo",
  "Kit Kat", "Baton", "Nutella", "Ferrero", "Hershey's",
  "M&M's", "Mentos", "Halls", "Trident", "Fini", "Ruffles", "Doritos", "Cheetos", "Fandangos", "Elma Chips",
  "Pringles", "Lay's", "Pepsico", "Miojo", "Camil", "Kicaldo", "Qualitá", "Carrefour",
  "Assaí", "Walmart", "Zaffari", "Friboi", "Doriana",
  "Becel", "Bombril", "Assolan", "Limpol", "Pinho Sol", "Tixan",
  "Pampers", "Huggies", "Nivea", "Palmolive", "Protex", "Johnson's", "Pantene",
  "Listerine", "Kolynos", "Unilever", "Mondelez", "Arisco", "Kitano", "Predilecta", "Pomarola",
  "Bonduelle", "Café do Ponto", "Matte Leão", "Lipton", "Red Bull",
  "Powerade", "Ypióca", "McDonald's", "Burger King", "iFood",
  // Carros, eletrodomésticos, material de construção, lojas e aplicativos
  // (conteúdo, etapa 4: bens e eventos)
  "Fiat", "Chevrolet", "Volkswagen", "Renault", "Hyundai", "Toyota", "Honda", "Peugeot", "Citroën", "Nissan",
  "Jeep", "Ford", "Onix", "HB20", "Kwid", "Pirelli", "Goodyear", "Bridgestone", "Michelin", "Petrobras", "Shell",
  "Brastemp", "Sombrite", "Consul", "Electrolux", "Samsung", "Philco", "Mondial", "Britânia", "Midea", "Panasonic", "Esmaltec",
  "Tramontina", "Lorenzetti", "Suvinil", "Eternit", "Brasilit", "Amanco", "Docol", "Bosch", "Makita", "Stihl",
  "Ortobom", "Casas Bahia", "Magazine Luiza", "Magalu", "Americanas", "Mercado Livre", "Leroy Merlin",
  "Telhanorte", "Tok&Stok", "Uber", "Netflix",
]);

/**
 * Marcas que também são palavras comuns ("veja", "neve", "sorriso"), nomes de
 * pessoa ou lugares ("Beatriz", "Santa Clara"): barradas
 * só no id e no nome do produto, onde nunca são necessárias; num texto
 * educativo, "veja o preço" continua valendo.
 */
export const MARCAS_PALAVRA_COMUM = Object.freeze([
  // Palavras comuns
  "Veja", "Neve", "Sorriso", "Origem", "Nativa", "Prenda", "Clear", "Shot", "Fofo", "Gina", "Duetto",
  "Kitchen", "Maxim", "Nordeste", "Justina", "Nugget", "Supreme", "Seda", "Personal", "União", "Leão",
  "Talento", "Quero", "Brilhante", "Sempre Livre", "Delícia",
  "Gula", "Garoto", "Vigor", "Elefante", "Cisne", "Prestígio", "Passatempo", "Legítimo", "Patroa",
  "Coqueiro", "Florestal", "Ninho", "Pilão", "Seara", "Mais Sabor", "Coco Bom", "Bom Frango", "Casa Velha",
  "Da Barra", "Clara", "Da Vovó",
  // Nomes de pessoa
  "Beatriz", "Tio João", "Isabela", "Mara", "Maria Inês", "Aurora", "Zezé", "Rosane", "Rosina", "Rosani",
  "Frida", "Scott", "Ariel", "Liza", "Sinhá", "Dori", "Werner", "Gallo", "Schmidt", "Nono Honório",
  "Guimarães",
  // Lugares
  "Iguaçu", "Pão de Açúcar", "Três Corações", "Santa Clara", "S. Clara", "Parati", "Cajamar",
  "Bom Princípio", "Santa Justina", "Tirol", "Sanremo", "Marsala", "São Marquense", "Albany",
  // Palavras de dicionário, em português ou em outra língua
  "Sadia", "Kraft", "Minuano", "Orquídea", "Bis", "Royal", "Atacadão", "Ouro Branco", "Diamante Negro",
  "Prato Fino", "Do Chalé", "Da Bisa", "Delícias e Sabores", "Havaianas", "Tinindo", "Lux", "Bourbon",
  "Elan", "Duralex", "Swift", "Monster", "Comfort", "Kinder", "Ajax", "Always", "Crystal",
  // Carros, eletrodomésticos e material de construção (etapa 4) que são palavra comum
  "Gol", "Uno", "Mobi", "Tigre", "Coral", "Castor", "Atlas", "Arno", "Deca", "Fame", "Ipiranga",
]);

const preparar = (marcas) =>
  marcas.map((marca) => {
    const chave = normalizar(marca);
    return { marca, chave, junta: chave.replace(/ /g, ""), palavras: chave.trim().split(" ").length };
  });

// Junções de várias palavras do texto só valem contra marcas de 5 letras ou
// mais: "o mo" não vira "omo".
const MINIMO_JUNCAO = 5;
const MAXIMO_PALAVRAS = 4;

/**
 * Formas juntas de um trecho normalizado: cada palavra sozinha e cada
 * sequência de 2 a 4 palavras sem espaço ("coca cola" vira "cocacola"), para
 * achar "cocacola", "kitkat" e "McDonalds" quando a marca tem separador.
 */
function juncoes(trecho) {
  const palavras = trecho.trim().split(" ");
  const formas = new Map(); // forma → quantas palavras juntou
  for (let inicio = 0; inicio < palavras.length; inicio += 1) {
    for (let fim = inicio + 1; fim <= Math.min(palavras.length, inicio + MAXIMO_PALAVRAS); fim += 1) {
      const forma = palavras.slice(inicio, fim).join("");
      if (!formas.has(forma)) formas.set(forma, fim - inicio);
    }
  }
  return formas;
}

function casa({ chave, junta, palavras }, trecho, formas) {
  if (trecho.includes(chave)) return true;
  if (!formas.has(junta)) return false;
  const juntadas = formas.get(junta);
  // Uma palavra só do texto contra marca de várias palavras ("kitkat"), ou
  // várias palavras do texto contra a marca sem espaço ("coca cola zero").
  return juntadas === 1 ? palavras > 1 : junta.length >= MINIMO_JUNCAO;
}
const PRINCIPAIS = preparar(MARCAS_BARRADAS);
const COMUNS = preparar(MARCAS_PALAVRA_COMUM);

/**
 * Marcas encontradas no texto, por palavra inteira (sem acento e sem diferença
 * de maiúscula) e dentro da mesma frase (marca composta não atravessa pontuação),
 * também escrita junta ou colada a número ("cocacola", "omo5kg"), na ordem da lista e sem repetição. Com
 * `incluirPalavrasComuns`, procura também as de MARCAS_PALAVRA_COMUM.
 */
export function procurarMarcas(texto, { incluirPalavrasComuns = false } = {}) {
  const trechos = frases(texto).map((frase) => {
    const trecho = normalizar(frase);
    return { trecho, formas: juncoes(trecho) };
  });
  const candidatas = incluirPalavrasComuns ? [...PRINCIPAIS, ...COMUNS] : PRINCIPAIS;
  const achadas = candidatas.filter(
    (marca) => marca.junta !== "" && trechos.some(({ trecho, formas }) => casa(marca, trecho, formas)),
  );
  // Palavra comum que só aparece dentro de outra marca achada ("Clara" em
  // "Santa Clara") não é contada de novo.
  const dentroDeOutra = (marca) =>
    COMUNS.includes(marca) && achadas.some((outra) => outra !== marca && outra.chave.includes(marca.chave));
  return [...new Set(achadas.filter((marca) => !dentroDeOutra(marca)).map(({ marca }) => marca))];
}
