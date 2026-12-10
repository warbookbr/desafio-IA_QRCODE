// Marcas que o conteúdo do jogo não pode citar (gate de conteúdo).
// Origem da lista: as marcas que aparecem nas descrições do conjunto de
// avaliação do Monitor de NFC-e (tests/fixtures/avaliacao_itens_reais.csv na
// branch main), os emitentes das notas de exemplo de lá e marcas comuns de
// mercado. A busca é por palavra inteira, sem acento e sem diferença de
// maiúscula: "Olé" é barrada, "óleo" não.
// JavaScript puro: roda no navegador e nos testes, sem DOM.

/** Marcas barradas em qualquer texto do conteúdo. Variações de grafia da nota ficam juntas. */
export const MARCAS_BARRADAS = Object.freeze([
  // Do conjunto de avaliação: alimentos e bebidas
  "Aida", "Alto Alegre", "G. Caseiro", "Pitanga Black",
  "Antoniolli", "Apti", "Aurora", "Ave Serra", "Bampi", "Barilla", "Batavo",
  "Beatriz", "Bella Manjare",
  "Bella Vitta", "Benefer", "Blue Ville", "Bom Princípio", "Borrussia", "Bubbaloo", "Burati",
  "Cajamar", "Carneirosul", "Carraro", "Casa Luchese", "Casagrande", "Casaredo", "CBS",
  "Chambinho", "Chamyto", "Charrua", "Chesini", "Chesin", "Chikenitos", "Club Social", "Coblens",
  "Crystal", "Da Bisa", "Dacolônia", "Delgourmet", "Delícias e Sabores", "Deutschips", "Diamante Negro",
  "Do Chalé", "Dori", "Ducoco", "Elan", "Elyzan", "Estação do Pão", "Famigliare",
  "Frida", "Frimesa", "Fritz", "Frutticipri", "Fugini", "Gallo", "Gatorade", "Germani", "Gomes da Costa",
  "Granja Casagrande", "Guimarães", "Heinz", "Hellmann's", "Hellmanns", "Hemmer", "Iguaçu", "Isabela",
  "Italiany", "Klain", "Knorr", "Krokkante", "Lacta", "Lor", "L'Or", "Mabon", "Maggi",
  "Mara", "Maria Inês", "Marilan", "Marquespan", "Marsala", "Melitta", "Menegon", "Minga",
  "Mortari", "Naturovos", "Natural Brasil", "Negresco", "Nescafé", "Nescau", "Nestlé", "Neugebauer",
  "Nicolini", "Nissin", "Cup Noodles", "Nono Honório", "Oderich", "Oetker", "Dr. Oetker", "Olé",
  "Orquídea", "Ouro Branco", "Pacokinha", "Palatinho", "Palu", "Panine", "Parati", "Perdigão",
  "Pien", "Piloti", "Pinati", "Piracanjuba", "Ponche Verde", "Prato Fino", "President", "Primo Palato",
  "Pullman", "Qualicau", "Qualicoco", "Qualy", "Rabaiolli", "Rosani", "Rosina", "Rosane", "Royal", "Sabadin",
  "Sadia", "Santa Clara", "S. Clara", "Santa Justina", "Sazón", "Saziare", "Senhor do Malte",
  "Sinhá", "Sonho de Valsa", "Soya", "Sprite", "Stiksy", "Sukita", "Tang", "Tebaldi", "Tio João",
  "Tortuguita", "Três Oliveiras", "Tricks", "Trink", "Água Pedra", "Weinmann", "Werner", "Yoki", "Zezé",
  "Zizo", "Divine",
  // Do conjunto de avaliação: limpeza, higiene e utilidades
  "Albany", "Axe", "Band-Aid", "Brinox", "Close-Up", "Colgate", "Dentalclean", "Docesar", "Dove", "Downy",
  "Duralex", "Edal", "Elseve", "Embalebem", "Ewel", "Gillette", "Prestobarba", "Girando Sol", "Glade",
  "Havaianas", "Head & Shoulders", "H. Shoulders", "Imédia", "Isla", "Maguro", "Martinazzo", "Monbijou",
  "Nutriplan",
  "Omo", "Oral-B", "Plax", "QBoa", "Q.Boa", "Qutil", "Rexona", "Ruvolo", "Saif", "Sanremo",
  "São Marquense", "Schmidt", "Sensus", "Softta", "Tinindo", "Top Home", "Ypê", "Zanotto", "Lux", "Mili",
  // Emitentes das notas de exemplo
  "Supermercado Modelo", "Cooperativa Santa Clara",
  // Comuns de mercado
  "Coca-Cola", "Pepsi", "Guaraná Antarctica", "Antarctica", "Fanta", "Kuat", "Schweppes", "Brahma", "Skol",
  "Heineken", "Ambev", "Itaipava", "Del Valle", "Ades", "Toddy", "Toddynho", "Danone", "Activia",
  "Danoninho", "Itambé", "Elegê", "Parmalat", "Italac", "Tirol", "Polenghi", "Catupiry", "Quaker",
  "Kellogg's", "Kelloggs", "Sucrilhos", "Ovomaltine", "Bauducco", "Visconti", "Piraquê", "Trakinas", "Oreo",
  "Kit Kat", "Baton", "Kinder", "Nutella", "Ferrero", "Hershey's",
  "M&M's", "Mentos", "Halls", "Trident", "Fini", "Ruffles", "Doritos", "Cheetos", "Fandangos", "Elma Chips",
  "Pringles", "Lay's", "Pepsico", "Miojo", "Liza", "Camil", "Kicaldo", "Qualitá", "Carrefour",
  "Pão de Açúcar", "Assaí", "Atacadão", "Walmart", "Zaffari", "Bourbon", "Swift", "Friboi", "Doriana",
  "Becel", "Bombril", "Assolan", "Limpol", "Minuano", "Ajax", "Pinho Sol", "Comfort", "Ariel", "Tixan",
  "Scott", "Always", "Pampers", "Huggies", "Nivea", "Palmolive", "Protex", "Johnson's", "Pantene",
  "Listerine", "Kolynos", "Unilever", "Mondelez", "Kraft", "Arisco", "Kitano", "Predilecta", "Pomarola",
  "Bonduelle", "Três Corações", "Café do Ponto", "Matte Leão", "Lipton", "Red Bull", "Monster",
  "Powerade", "Ypióca", "McDonald's", "Burger King", "iFood", "Bis",
]);

/**
 * Marcas que também são palavras comuns ("veja", "neve", "sorriso"): barradas
 * só no id e no nome do produto, onde nunca são necessárias; num texto
 * educativo, "veja o preço" continua valendo.
 */
export const MARCAS_PALAVRA_COMUM = Object.freeze([
  "Veja", "Neve", "Sorriso", "Origem", "Nativa", "Prenda", "Clear", "Shot", "Fofo", "Gina", "Duetto",
  "Kitchen", "Maxim", "Nordeste", "Justina", "Nugget", "Supreme", "Seda", "Personal", "União", "Leão",
  "Talento", "Quero", "Brilhante", "Sempre Livre", "Delícia",
  "Gula", "Garoto", "Vigor", "Elefante", "Cisne", "Prestígio", "Passatempo", "Legítimo", "Patroa",
  "Coqueiro", "Florestal", "Ninho", "Pilão", "Seara", "Mais Sabor", "Coco Bom", "Bom Frango", "Casa Velha",
  "Da Barra",
]);

/** Texto sem acento, minúsculo, só letras e números separados por um espaço, com espaço nas pontas. */
export function normalizar(texto) {
  const limpo = texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${limpo} `;
}

const preparar = (marcas) => marcas.map((marca) => ({ marca, chave: normalizar(marca) }));
const PRINCIPAIS = preparar(MARCAS_BARRADAS);
const COMUNS = preparar(MARCAS_PALAVRA_COMUM);

/**
 * Marcas encontradas no texto, por palavra inteira (sem acento e sem diferença
 * de maiúscula), na ordem da lista e sem repetição. Com
 * `incluirPalavrasComuns`, procura também as de MARCAS_PALAVRA_COMUM.
 */
export function procurarMarcas(texto, { incluirPalavrasComuns = false } = {}) {
  const alvo = normalizar(texto);
  const candidatas = incluirPalavrasComuns ? [...PRINCIPAIS, ...COMUNS] : PRINCIPAIS;
  const achadas = candidatas.filter(({ chave }) => chave.trim() !== "" && alvo.includes(chave)).map(({ marca }) => marca);
  return [...new Set(achadas)];
}
