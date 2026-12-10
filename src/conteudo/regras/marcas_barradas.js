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
  "Pullman", "Qualicau", "Qualicoco", "Qualy", "Rabaiolli", "Sabadin",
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
  "Da Barra",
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
]);

const preparar = (marcas) => marcas.map((marca) => ({ marca, chave: normalizar(marca) }));
const PRINCIPAIS = preparar(MARCAS_BARRADAS);
const COMUNS = preparar(MARCAS_PALAVRA_COMUM);

/**
 * Marcas encontradas no texto, por palavra inteira (sem acento e sem diferença
 * de maiúscula) e dentro da mesma frase (marca composta não atravessa pontuação), na ordem da lista e sem repetição. Com
 * `incluirPalavrasComuns`, procura também as de MARCAS_PALAVRA_COMUM.
 */
export function procurarMarcas(texto, { incluirPalavrasComuns = false } = {}) {
  const trechos = frases(texto).map(normalizar);
  const candidatas = incluirPalavrasComuns ? [...PRINCIPAIS, ...COMUNS] : PRINCIPAIS;
  const achadas = candidatas
    .filter(({ chave }) => chave.trim() !== "" && trechos.some((trecho) => trecho.includes(chave)))
    .map(({ marca }) => marca);
  return [...new Set(achadas)];
}
