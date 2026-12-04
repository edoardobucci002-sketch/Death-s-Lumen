/*
 * Le ricompense del Mondo 1 completo (tappa del 4/12, dalla proposta del pivot «Ricompense»): Reliquiario, stanze d'élite,
 * amuleti del Rosario nelle stanze, Lacrime di Lumen e il negozio della Sosta. Tutti i numeri sono di Claude, da rivedere.
 * Il codice è in src/scene/Stanze.ts, src/sistema/percorso.ts (le carte) e src/sistema/sosta.ts (il negozio).
 */
import type { IdAmuleto } from './rosario';

/**
 * Il Reliquiario (proposta del pivot): 3 carte, un'Unione se è pronta, gli amuleti del Rosario che non hai ancora e il
 * potenziamento doppio (+1 livello a due armi o doni a scelta: due giri di carte tra le cose che hai). Lo danno le stanze
 * d'élite e il Campanaro, dopo le carte della stanza. Il forziere del tesoro resta com'era (3 carte rare).
 */
export const RELIQUIARIO_STANZE = {
  carte: 3,
  amuleti: 2, // amuleti offerti (1 se c'è anche l'Unione)
  potenziamento: { giri: 2, carte: 3 }, // il potenziamento doppio: 2 giri, ognuno con 3 carte tra le cose che hai
  campanaro: 1, // Reliquiari dal Campanaro battuto (proposta: 1, con il sorso)
} as const;

/**
 * Le stanze d'élite (proposta del pivot «Porta d'élite», portata sulla mappa alla Isaac): alcune stanze di combattimento
 * sono d'élite. La porta lo dice con un teschio rosso sopra il medaglione; dentro i nemici hanno più salute e un anello
 * d'oro ai piedi, e arriva un'ondata in più. Ripulita, oltre alle carte della sua ricompensa dà un Reliquiario.
 * Mai accanto all'ingresso, mai due attaccate, mai dietro una porta chiusa (chiave o candele), mai la stanza della chiave.
 */
export const ELITE_STANZE = {
  probabilita: 0.25, // per ogni stanza adatta (proposta: circa 25%)
  massimo: 3, // per Mondo (proposta)
  minimo: 1, // almeno una per Mondo, se la mappa ha una stanza adatta (da rivedere: la proposta lo lascia aperto)
  salute: 1.6, // salute dei nemici d'élite
  ondataInPiu: { ricaduti: 2, cantori: 1, portabara: 1, prefiche: 1 }, // l'ondata in più delle stanze d'élite (dal 4/12 con Portabara e Prefica; da rivedere)
  reliquiari: 1,
  colori: { anello: '#d8a440', segno: '#c8343a' },
} as const;

/**
 * Le Lacrime di Lumen (proposta del pivot): la valuta della Veglia, da spendere nella Sosta. Le lasciano i nemici battuti;
 * volano verso il personaggio quando è vicino, e tutte insieme quando la stanza è ripulita. Si perdono a fine Veglia.
 */
export const LACRIME = {
  ricaduto: 1,
  cantore: 1,
  elite: 2, // un nemico d'élite ne lascia tante
  campanaro: 20,
  raccolta: 55, // px (era 70: Edoardo, 4/12, «più basso»; da rivedere): più vicine di così volano verso di te (Cero del raccolto: +10% per livello)
  volo: 200, // px al secondo (era 260: Edoardo, 4/12, «più basso»; da rivedere)
  colore: { corpo: '#9fd8f0', luce: '#e8f8ff', bordo: '#1c3a52' },
} as const;

/** Una voce del negozio della Sosta. */
export interface VoceSosta {
  id: 'pane' | 'sorso' | 'rimescolata' | 'potenziamento' | 'reliquiario';
  nome: string;
  prezzo: number;
  testo: string;
  quante: number; // quante volte si può comprare nella stessa Sosta
}

/**
 * Il negozio della Sosta (proposta: «pane, fiaschetta, rimescolate, potenziamenti con le Lacrime»): l'altare accanto
 * alla fonte. La fonte riempie la fiaschetta gratis come prima. Prezzi pensati per circa 130 Lacrime a Mondo: 2 acquisti, 3 se sono piccoli
 * (alzati di circa il 40% il 4/12, Edoardo: «più alto»; da rivedere).
 */
export const SOSTA: VoceSosta[] = [
  { id: 'pane', nome: 'Pane e vino', prezzo: 35, testo: 'Recuperi il 40% della salute.', quante: 2 },
  { id: 'sorso', nome: 'Sorso in più', prezzo: 40, testo: '+1 sorso massimo della fiaschetta, pieno.', quante: 1 },
  { id: 'rimescolata', nome: 'Rimescolata', prezzo: 30, testo: '+1 rimescolata: cambia le carte di una scelta.', quante: 2 },
  { id: 'potenziamento', nome: 'Potenziamento', prezzo: 70, testo: '+1 livello a un\'arma o a un dono che hai.', quante: 2 },
  { id: 'reliquiario', nome: 'Reliquiario', prezzo: 120, testo: 'Apri un Reliquiario: Unione, amuleti, potenziamento doppio.', quante: 1 },
];
export const SOSTA_NUMERI = {
  pane: 0.4, // parte della salute massima che cura il pane
  distanza: 56, // px dal centro della stanza: la fonte a sinistra, l'altare del negozio a destra
} as const;

/**
 * Gli amuleti del Rosario nel gioco a stanze (proposta del pivot): il Rosario ha 3 grani; un amuleto acceso occupa i suoi
 * grani; se ne accendi più di quanti grani hai sei in Peccato e subisci il doppio del danno, finché non ne spegni uno dalla
 * pausa. Gli amuleti escono nei Reliquiari. Alcuni amuleti del survivor parlavano di cose che nelle stanze non ci sono
 * (anime, tacche, élite che lasciano reliquiari): qui hanno il loro testo e i loro numeri per le stanze.
 */
export const ROSARIO_STANZE = {
  grani: 3, // all'inizio (+1 per Boss quando ci saranno più Mondi)
  peccato: 1, // danno subito in più in Peccato (1 = il doppio)
} as const;

export interface AmuletoStanze {
  vantaggio: string;
  rovescio: string;
}
export const AMULETI_STANZE_NUMERI = {
  specchioRotto: { colpi: 1, dannoSubito: 0.25 },
  lanternaCieca: { danno: 0.35, luce: 0.45 }, // il raggio della luce scende al 45%
  cuoreAvido: { lacrime: 0.5, cura: 0.5 }, // +50% Lacrime; fiaschetta e pane curano la metà
  sangueFreddo: { sotto: 0.3, danno: 0.4 },
  martire: { raggio: 110, salute: -0.2 }, // l'onda interrompe e consacra chi è entro 110 px
  danzaMacabra: { finestra: 0.5, durata: 0.5 }, // finestra della schivata perfetta +50%, Grazia lunga la metà
  ceriGemelli: { durata: 0.6, colpi: 2 }, // il Cerchio di luce dura +60%, ma servono 2 colpi in più per caricarlo
  lucciola: { luce: 0.2, raggio: 90, pausa: 3 }, // ogni 3 s abbaglia chi è entro 90 px
  ossaDelite: { reliquiari: 2, salute: 0.4 },
  pattoDiSangue: { cura: 0.5 }, // salute per ogni nemico battuto (era 1,5: Edoardo, 4/12)
} as const;
/** Amuleti esclusivi di un personaggio (Edoardo, 4/12): nei Reliquiari degli altri non escono. */
export const AMULETI_ESCLUSIVI: Partial<Record<IdAmuleto, string>> = {
  ceriGemelli: 'lampionaio', // il Cerchio di luce è la sua abilità
};
const A = AMULETI_STANZE_NUMERI;
const pc = (v: number): string => `${Math.round(v * 100)}%`;
export const AMULETI_STANZE: Record<IdAmuleto, AmuletoStanze> = {
  specchioRotto: { vantaggio: `+${A.specchioRotto.colpi} colpo a tutti gli Echi che lanciano più colpi.`, rovescio: `Subisci +${pc(A.specchioRotto.dannoSubito)} danno.` },
  lanternaCieca: { vantaggio: `+${pc(A.lanternaCieca.danno)} danno.`, rovescio: 'La tua luce è quasi spenta.' },
  cuoreAvido: { vantaggio: `+${pc(A.cuoreAvido.lacrime)} Lacrime di Lumen.`, rovescio: 'Fiaschetta e pane curano la metà.' },
  sangueFreddo: { vantaggio: `Sotto il ${pc(A.sangueFreddo.sotto)} di salute, +${pc(A.sangueFreddo.danno)} danno.`, rovescio: 'Nessuno.' },
  martire: { vantaggio: 'Ogni colpo subito libera un\'onda sacra: i nemici vicini perdono l\'attacco e sono consacrati.', rovescio: `${pc(A.martire.salute)} salute massima.` },
  danzaMacabra: { vantaggio: `Finestra della schivata perfetta +${pc(A.danzaMacabra.finestra)}.`, rovescio: 'La Grazia dura la metà.' },
  ceriGemelli: { vantaggio: `Il Cerchio di luce dura +${pc(A.ceriGemelli.durata)}.`, rovescio: `Servono ${A.ceriGemelli.colpi} colpi in più per caricarlo.` },
  lucciola: { vantaggio: `Luce più grande del ${pc(A.lucciola.luce)}; ogni ${A.lucciola.pausa} s abbagli chi ti è vicino.`, rovescio: 'Nessuno.' },
  ossaDelite: { vantaggio: `Le stanze d'élite danno ${A.ossaDelite.reliquiari} Reliquiari.`, rovescio: `I nemici d'élite hanno +${pc(A.ossaDelite.salute)} salute.` },
  pattoDiSangue: { vantaggio: `Ogni nemico battuto cura ${String(A.pattoDiSangue.cura).replace('.', ',')} di salute.`, rovescio: 'Non puoi più usare la fiaschetta.' },
};
