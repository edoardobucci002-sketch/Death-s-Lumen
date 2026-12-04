/*
 * Il Compendio: la wiki dentro il gioco (tappa del 4/12). Qui stanno le parole scritte a mano (glossario, spiegazioni delle
 * meccaniche, frasi d'apertura delle schede) e le regole di sblocco. I numeri delle schede NON sono qui: il Compendio li
 * legge dagli altri file di src/data mentre gira, così dice sempre quello che fa il gioco (src/sistema/compendio-voci.ts).
 * Le parole seguono il glossario del gioco (src/data/glossario.ts); tra parentesi il termine che ogni giocatore conosce.
 */

export const COMPENDIO = {
  nome: 'Compendio',
  // per ora tutto aperto (decisione di Edoardo del 4/12); spento, ogni voce si apre quando la incontri (vedi SBLOCCO)
  tuttoAperto: true,
} as const;

export type IdCategoria = 'personaggio' | 'armi' | 'doni' | 'unioni' | 'rarita' | 'stati' | 'nemici' | 'mappa' | 'oggetti' | 'meccaniche' | 'glossario';

/** Le categorie, nell'ordine della colonna di sinistra. */
export const CATEGORIE: { id: IdCategoria; nome: string; intro: string }[] = [
  { id: 'personaggio', nome: 'Personaggio', intro: 'Chi attraversa la Veglia: statistiche, arma iniziale e abilità.' },
  { id: 'armi', nome: 'Armi ed Echi', intro: 'La Lanterna si usa a tasto; gli Echi colpiscono da soli. Ogni arma ha 5 livelli: il quinto è il Potenziale.' },
  { id: 'doni', nome: 'Doni', intro: 'Potenziamenti passivi (passive): cambiano le statistiche di tutta la build. Ogni dono ha 3 livelli.' },
  { id: 'unioni', nome: 'Unioni', intro: 'Un\'arma al livello 4 e il suo dono al massimo si fondono in qualcosa di nuovo (evolution).' },
  { id: 'rarita', nome: 'Rarità', intro: 'Ogni Eco e ogni dono ha un grado fisso, scritto sulla carta: più è raro, più è forte.' },
  { id: 'stati', nome: 'Affinità e stati', intro: 'Ogni arma ha un\'affinità e lascia il suo stato sui nemici (status effect). Due stati diversi insieme fanno una reazione.' },
  { id: 'nemici', nome: 'Nemici e capi', intro: 'Ogni attacco nemico ha un avviso a terra: impara a leggerlo e schivalo all\'ultimo.' },
  { id: 'mappa', nome: 'Mappa e stanze', intro: 'Il Mondo è una mappa di stanze collegate da porte, diversa a ogni Veglia.' },
  { id: 'oggetti', nome: 'Oggetti', intro: 'Quello che si rompe, si raccoglie e si porta via.' },
  { id: 'meccaniche', nome: 'Meccaniche', intro: 'Le regole del combattimento e della Veglia.' },
  { id: 'glossario', nome: 'Glossario', intro: 'Tutte le parole del gioco, dalla A alla Z.' },
];

/**
 * Il glossario per chi gioca: ogni parola con il suo termine videoludico tra parentesi (se serve) e la spiegazione.
 * «vedi»: la scheda che spiega di più (id di una voce del Compendio).
 */
export const GLOSSARIO: { parola: string; inglese?: string; testo: string; vedi?: string }[] = [
  { parola: 'Affinità', inglese: 'elemento', testo: 'La natura di un\'arma: Luce, Sacro, Ombra o Terra. Decide quale stato lascia sui nemici e da quale porta arrivano i suoi livelli.', vedi: 'stati-affinita' },
  { parola: 'Ampiezza', testo: 'Quanto è largo un arco, in gradi: 360° è un cerchio intero.' },
  { parola: 'Area', inglese: 'AoE', testo: 'La grandezza di ciò che è tondo: cerchi, pozze, rintocchi, aure. Più area, più nemici presi insieme.' },
  { parola: 'Avviso', inglese: 'telegraph', testo: 'Il segno a terra che un nemico mostra prima di colpire: dice dove e quando arriverà il colpo. Ogni attacco ne ha uno.', vedi: 'meccanica-avvisi' },
  { parola: 'Build', testo: 'L\'insieme di armi, Echi e doni che hai preso in una Veglia. Ricomincia da capo a ogni Veglia.' },
  { parola: 'Capi', inglese: 'boss', testo: 'I nemici più forti di un Mondo: il Campanaro a metà strada (mini-boss) e il capo del Mondo in fondo.' },
  { parola: 'Carica', testo: 'La preparazione di un attacco nemico, mentre si vede l\'avviso. Alcune armi interrompono la carica.' },
  { parola: 'Cera', testo: 'La moneta che resta tra una Veglia e l\'altra (meta valuta): la porti via anche se cadi.', vedi: 'meccanica-cera' },
  { parola: 'Colpi', testo: 'Quanti oggetti lancia o ha un\'arma: fiammelle, falci, corvi, fiale.' },
  { parola: 'Colpo critico', inglese: 'crit', testo: 'Un colpo che fa il doppio del danno. La probabilità viene dal Chiodo di bara.', vedi: 'meccanica-critico' },
  { parola: 'Contatto', inglese: 'contact damage', testo: 'Toccare un nemico ferisce: ogni nemico ha il suo danno da contatto, anche quando non attacca.' },
  { parola: 'Danno', testo: 'Quanta salute toglie un colpo. Ogni arma ha un danno minimo e uno massimo: ogni colpo tira un numero a caso tra i due (damage range).', vedi: 'meccanica-danno' },
  { parola: 'Devozione', testo: 'Più armi della stessa affinità hai, più forte è il loro stato.', vedi: 'meccanica-devozione' },
  { parola: 'Durata', testo: 'Quanto resta un effetto, in secondi.' },
  { parola: 'Eco', testo: 'Un\'arma automatica: colpisce da sola, senza tasto. «Arma» è solo quella iniziale, la Lanterna.', vedi: 'meccanica-echi' },
  { parola: 'Fase 2', inglese: 'phase 2', testo: 'Sotto metà salute i capi cambiano: attaccano più in fretta e aggiungono mosse nuove.' },
  { parola: 'Ferisce', testo: 'Toglie salute. «Colpisce» è il gesto, anche quando non fa danno.' },
  { parola: 'Fiaschetta', inglese: 'potion', testo: 'Si beve da sola quando la salute è molto bassa e cura una parte della salute massima.', vedi: 'meccanica-fiaschetta' },
  { parola: 'Grazia', inglese: 'perfect dodge', testo: 'Schivare un attacco all\'ultimo istante: per qualche secondo fai più danno e vai più veloce.', vedi: 'meccanica-grazia' },
  { parola: 'Mondo', inglese: 'bioma', testo: 'Una mappa di stanze con il suo Campanaro e il suo capo. Oggi c\'è il Mondo 1, la cripta.' },
  { parola: 'Ondata', inglese: 'wave', testo: 'Un gruppo di nemici che arriva insieme. Una stanza ne ha più d\'una; finite tutte, la stanza è ripulita.' },
  { parola: 'Portata', inglese: 'range', testo: 'Quanto arriva lontano ciò che va dritto o ad arco, come il colpo della Lanterna.' },
  { parola: 'Potenziale', testo: 'Il quinto e ultimo livello di un\'arma: aggiunge un effetto nuovo, segnato con ★.' },
  { parola: 'px', testo: 'Pixel di gioco, l\'unità delle distanze: una lastra del pavimento è 64 px, il Lampionaio è alto circa 80 px.' },
  { parola: 'Quiete', inglese: 'i-frame', testo: 'Il tempo dopo un colpo in cui lo stesso bersaglio non può essere ferito di nuovo.', vedi: 'meccanica-quiete' },
  { parola: 'Rarità', inglese: 'rarity', testo: 'Il grado di un Eco o di un dono: Fioca, Chiara o Ardente.' },
  { parola: 'Reazione', inglese: 'combo', testo: 'Due stati diversi sullo stesso nemico si consumano e fanno un effetto forte.', vedi: 'stati-reazioni' },
  { parola: 'Ricarica', inglese: 'cooldown', testo: 'Il tempo tra due colpi della stessa arma, in secondi. Più è breve, più colpi tiri.' },
  { parola: 'Rimbalzi', inglese: 'bounce', testo: 'Quante volte un colpo salta da un nemico all\'altro.' },
  { parola: 'Salute', inglese: 'HP', testo: 'Quanti danni puoi subire prima di cadere. «Salute in più» è quella oltre il massimo: si consuma per prima.' },
  { parola: 'Stanza ripulita', inglese: 'clear', testo: 'Una stanza senza più nemici: si scelgono le carte e si aprono le porte.' },
  { parola: 'Stato', inglese: 'status effect', testo: 'Un effetto che resta sul nemico per qualche secondo: Abbagliato, Consacrato, Maledetto, Sepolto.', vedi: 'stati-affinita' },
  { parola: 'Stordito', inglese: 'stun', testo: 'Fermo e senza difese per un momento: il momento giusto per colpire.' },
  { parola: 'Trapassa', inglese: 'pierce', testo: 'Quanti nemici attraversa un colpo prima di fermarsi.' },
  { parola: 'Veglia', inglese: 'run', testo: 'Una partita: dall\'ingresso del Mondo al suo capo. Se cadi, la Veglia finisce e la prossima ricomincia da capo.' },
];

/** Le meccaniche: titolo, frase d'apertura e testo. I numeri li aggiunge il Compendio dai dati. */
export const MECCANICHE: { id: string; nome: string; inglese?: string; apertura: string; testo: string }[] = [
  { id: 'meccanica-attacco', nome: 'Attacco con la Lanterna', apertura: 'L\'unica arma che usi a tasto.', testo: 'Sul telefono: tocca il joystick d\'attacco a destra per colpire il nemico più vicino, oppure trascinalo per mirare e lascialo per colpire. Su computer: clic per colpire verso il puntatore, J per colpire il nemico più vicino. Ogni colpo a segno carica il Cerchio di luce.' },
  { id: 'meccanica-avvisi', nome: 'Avvisi degli attacchi', inglese: 'telegraph', apertura: 'Nessun nemico colpisce senza avvisare.', testo: 'Prima di ogni attacco un nemico si ferma e a terra compare il suo avviso: uno spicchio rosso per i colpi da vicino, una linea arancione per quelli da lontano, cerchi e anelli per i capi. L\'avviso si riempie: quando è pieno, il colpo parte. Esci dall\'avviso all\'ultimo istante e ottieni la Grazia.' },
  { id: 'meccanica-grazia', nome: 'Grazia', inglese: 'perfect dodge', apertura: 'Non c\'è uno scatto: la tua difesa è schivare all\'ultimo.', testo: 'Se esci da un attacco ravvicinato quando sta per arrivare, oppure ti fai sfiorare da un proiettile senza farti toccare, il tempo rallenta un attimo e ottieni la Grazia: per qualche secondo fai più danno e vai più veloce.' },
  { id: 'meccanica-quiete', nome: 'Quiete', inglese: 'i-frame', apertura: 'Dopo un colpo, un attimo di respiro.', testo: 'Quando vieni ferito lampeggi: per un breve tempo nessun colpo ti ferisce. Anche i nemici hanno la loro Quiete: la stessa arma non li ferisce di nuovo subito, ma un\'altra arma sì. Per questo più armi diverse fanno più danno insieme.' },
  { id: 'meccanica-danno', nome: 'Danno a intervallo', inglese: 'damage range', apertura: 'Ogni colpo è un po\' diverso.', testo: 'Ogni arma ha un danno minimo e uno massimo, per esempio 12–18: ogni colpo tira un numero a caso tra i due. Poi valgono i doni in percentuale (Sale nero, la Grazia) e il colpo critico.' },
  { id: 'meccanica-critico', nome: 'Colpo critico', inglese: 'crit', apertura: 'A volte un colpo fa il doppio.', testo: 'Ogni colpo ha una probabilità di essere critico. Di base è zero: la danno il Chiodo di bara e la sua Unione, la Lapide inchiodata.' },
  { id: 'meccanica-fiaschetta', nome: 'Fiaschetta', inglese: 'potion', apertura: 'Si beve da sola.', testo: 'Quando la salute scende molto, il Lampionaio beve un sorso: cura una parte della salute massima in un secondo. I sorsi sono i pallini sotto la barra della salute; tornano dal Campanaro e si riempiono alla fonte della Sosta.' },
  { id: 'meccanica-echi', nome: 'Echi', apertura: 'Le armi che colpiscono da sole.', testo: 'Dalle carte arrivano gli Echi: armi automatiche che attaccano senza tasto, ognuna con la sua ricarica. Si potenziano scegliendo di nuovo la loro carta, fino al livello 5, il Potenziale.' },
  { id: 'meccanica-carte', nome: 'Carte e porte', apertura: 'Ogni stanza ripulita ti fa scegliere.', testo: 'Quando l\'ultima ondata è battuta compaiono le carte: ne scegli una (un Eco nuovo, un livello in più, un dono). Poi si aprono le porte: il simbolo sopra ogni porta dice da dove pescheranno le carte della stanza dopo. Scegliere la porta è scegliere la build.' },
  { id: 'meccanica-devozione', nome: 'Devozione', apertura: 'Fedeltà a un\'affinità.', testo: 'Più armi della stessa affinità hai, più forte diventa il loro stato: con 1, 2 o 3 armi della stessa affinità lo stato sale di grado, e anche la reazione che lo consuma diventa più forte.' },
  { id: 'meccanica-cera', nome: 'Cera', apertura: 'Ciò che resta dopo la Veglia.', testo: 'La Cera si raccoglie dalle giare, dai capi e dai mosaici, e la porti via anche se cadi. Si spende tra una Veglia e l\'altra.' },
  { id: 'meccanica-veglia', nome: 'Veglia salvata', inglese: 'checkpoint', apertura: 'Puoi smettere quando vuoi.', testo: 'La Veglia si salva da sola ogni volta che entri in una stanza. Dal titolo, «Continua» ti riporta all\'ingresso di quella stanza, com\'eri quando ci sei entrato. Cadere o battere il capo del Mondo chiude la Veglia.' },
];

/** Le frasi d'apertura delle schede dei nemici e dei capi (i numeri li aggiunge il Compendio). */
export const NEMICI_TESTI = {
  ricaduto: 'Cammina dritto e lento verso di te. Da vicino si ferma, a terra compare uno spicchio rosso e poi graffia. Battuto resta a terra un momento: a volte si rialza.',
  cantore: 'Resta lontano. Si ferma, a terra compare una linea arancione verso di te, poi lancia un grumo di Lumen spento che ti insegue e lascia una pozza di cera.',
  campanaro: 'Il custode della cripta, con la sua campana. Fa vibrare il terreno intorno a sé, carica in linea retta e, sotto metà salute, chiama i Ricaduti. Battuto, ti dà la chiave della porta del capo.',
  portabara: 'Porta una bara sopra la testa. Da lontano si ferma, a terra compare una striscia rossa fino al muro e poi ci corre sopra con la bara in avanti. Se sbatte contro il muro o un\'urna resta stordito.',
  spargicenere: 'Una vecchia curva sulla sua urna di braci. Resta lontana, pesca la cenere e la lancia ad arco: dove cadrà compaiono cerchi arancioni sulla tua strada, e dove è caduta brucia ancora un poco.',
  prefica: 'Piange velata e non attacca. Lega un altro nemico con un filo di luce viola: finché lei vive lui prende metà danno. Si nasconde dietro di lui.',
  seth: 'Il capo del Mondo 1, in fondo alla cripta. Falcia davanti a sé, lancia falci spettrali e appare sotto i tuoi piedi. Battuto, il Mondo è completato.',
} as const;

/**
 * Come si sbloccherà ogni voce quando COMPENDIO.tuttoAperto sarà spento (proposta di Claude del 4/12, da rivedere).
 * Il gioco registra già cosa incontri (src/sistema/scoperte.ts), così le voci scoperte restano.
 */
export const SBLOCCO: Record<IdCategoria, string> = {
  personaggio: 'Subito.',
  armi: 'La prima volta che prendi questa arma.',
  doni: 'La prima volta che prendi questo dono.',
  unioni: 'La prima volta che fai questa Unione.',
  rarita: 'La prima volta che vedi una carta di questo grado.',
  stati: 'La prima volta che lasci questo stato o fai questa reazione.',
  nemici: 'La prima volta che incontri questo nemico.',
  mappa: 'La prima volta che entri in questa stanza.',
  oggetti: 'La prima volta che rompi o raccogli questo oggetto.',
  meccaniche: 'La prima volta che succede.',
  glossario: 'Subito.',
};
