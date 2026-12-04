/*
 * Che cosa dice una striscia della scelta dei doni: dai dati veri ricava nome, numeri che cambiano
 * e righe di spiegazione (stato che lascia l'arma, reazione con le armi che hai, vantaggio e rovescio).
 * Qui c'è anche la striscia provvisoria, disegnata dal codice finché Edoardo non esporta Striscia_Dono, e la carta verticale
 * del gioco a stanze (Carta_Stanza), anche lei provvisoria.
 */
import type { Arma } from '../data/armi';
import { AFFINITA_ARMI, RITI } from '../data/stati';
import { CARTE } from '../data/progressione';
import { ROSARIO } from '../data/rosario';
import { iconaUnione, LIVELLO_ARMA_UNIONE, livelloDonoUnione, unioneDi, UNIONI, type IdUnione, type Unione } from '../data/unioni';
import { PASSIVI, SPECCHIO_STANZE, type IdDono, type Passivo } from '../data/doni';
import { nomeCampo, postoCampo, TAG } from '../data/glossario';
import { CAMPI_ARMA, chiaro, DATI_DONI, gradoDevozione, INFO_AFFINITA, NOME_COLPI_IN_PIU, reazioneTra, SPIEGA_DONI, virgola } from '../data/spiegazioni';
import { CARTA_STANZA, STRISCIA } from '../data/hud';
import { BAGLIORE_ARDENTE, GRADI, type IdGrado } from '../data/rarita';
import { CARTA_UNIONE } from '../data/unioni-stanze';

/** L'aspetto di una carta delle stanze: il suo grado, o la carta Unione (19/11), con il nome in alto e i colori del bordo. */
export type AspettoCarta = IdGrado | 'unione';
export const aspettoCarta = (g: AspettoCarta): { nome: string; bordo: string; scelta: string } => (g === 'unione' ? CARTA_UNIONE : GRADI[g]);
import { INTERRUTTORI } from './interruttori';
import { arte, registraArte } from './arte';
import { iconaAmuleto } from './amuleti';
import { AMULETI_STANZE, ROSARIO_STANZE } from '../data/ricompense';
import type { Dono } from './doni';

export interface Dato { nome: string; prima?: string; dopo: string; tono?: 'bene' | 'male' }
export interface Riga { testo: string; tono?: 'bene' | 'male' | 'reazione'; simbolo?: string; colore?: string }
export interface Scheda {
  nome: string;
  icona: string | null;
  categoria: 'arma' | 'dono' | 'amuleto' | 'altro';
  tag: string;
  dati: Dato[];
  righe: Riga[];
}
export interface Contesto {
  armi: readonly Arma[]; // quelle che hai già
  graniUsati: number;
  graniTotali: number;
  doni: Record<IdDono, number>; // livello di ogni dono
  unioni: boolean; // le unioni sono sbloccate
  scoperte: ReadonlySet<IdUnione>; // solo queste si nominano: le altre si svelano giocando
  metaRaccolta: number; // cero della raccolta della Cappella: la raccolta si scrive in pixel veri
  // gioco a stanze: i numeri che un'arma ha davvero lì (la Lanterna a mano ricarica più svelta); null = quelli del survivor
  numeriArma?: (arma: Arma, livello: number) => Record<string, number> | null;
  stanze?: boolean; // gioco a stanze (4/12): gli amuleti e il potenziamento hanno i loro testi
}

/** Un'arma o un dono visti nella pausa: la casella e il riquadro di dettaglio. */
export interface VoceDettaglio {
  chiave: string;
  nome: string;
  icona: string;
  livello: number;
  massimo: number;
  unita: boolean;
  numeri: { nome: string; valore: string }[];
  righe: Riga[];
}

/**
 * Un numero di un livello d'arma come si scrive su carte e pausa. Il danno a intervallo del gioco a stanze
 * (data/armi-stanze.ts) si scrive «12–18»; se il minimo e il massimo coincidono, un numero solo.
 */
function scriviCampo(livello: Record<string, number | boolean | string>, k: string): string {
  const v = livello[k] as number, massimo = livello.dannoMassimo;
  return k === 'danno' && typeof massimo === 'number' && massimo !== v ? `${virgola(v)}–${virgola(massimo)}` : virgola(v);
}

/** Dettaglio di un'arma al suo livello; unione: quella già fatta, oppure da mostrare come traguardo con il suo stato. */
export function voceArma(arma: Arma, livello: number, unita: boolean, unione?: { u: Unione; stato: string }): VoceDettaglio {
  const ora = arma.livelli[livello - 1] as unknown as Record<string, number | boolean | string>;
  const numeri: VoceDettaglio['numeri'] = [];
  for (const k of Object.keys(ora).sort((a, b) => postoCampo(a) - postoCampo(b))) {
    const campo = CAMPI_ARMA[k], v = ora[k];
    if (campo && typeof v === 'number') numeri.push({ nome: chiaro(nomeCampo(k, ora)), valore: scriviCampo(ora, k) + (campo.unita ?? '') });
  }
  const info = INFO_AFFINITA[AFFINITA_ARMI[arma.id]], fatta = unita ? unioneDi(arma.id) : undefined;
  const righe: Riga[] = [
    { testo: fatta?.testo ?? String(arma.livelli[0].testo) },
    { testo: `${info.verbo} il nemico: ${info.effetto()}`, simbolo: info.simbolo, colore: info.colore },
  ];
  if (unione && !fatta) righe.push({ testo: `Unione: ${unione.u.nome}, ${unione.stato.toLowerCase()}`, tono: 'reazione' });
  return { chiave: arma.id, nome: fatta?.nome ?? arma.nome, icona: fatta ? iconaUnione(fatta.id) : arma.icona, livello, massimo: arma.livelli.length, unita: !!fatta, numeri, righe };
}

/** Dettaglio di un dono al suo livello. */
export function voceDono(q: Passivo, livello: number, metaRaccolta = 0): VoceDettaglio {
  return { chiave: q.id, nome: q.nome, icona: q.icona, livello, massimo: q.massimo, unita: false, numeri: DATI_DONI[q.id](q, livello, metaRaccolta).map((n) => ({ valore: n.valore, nome: n.nome === 'Quantità' ? NOME_COLPI_IN_PIU : chiaro(n.nome) })), righe: [{ testo: SPIEGA_DONI[q.id] }] };
}

/** Il tag in alto: «Nuovo …» al primo livello; poi «Liv 2 › 3»; nel gioco a stanze l'ultimo livello è il «Potenziale» (glossario). */
const tagLivello = (l: number, massimo: number, nuovo: string, stanze = false): string =>
  l === 1 ? nuovo : stanze && l === massimo ? TAG.potenziale : `Liv ${l - 1} › ${l === massimo ? 'MAX' : l}`;

function schedaArma(arma: Arma, l: number, c: Contesto): Scheda {
  const livello = (k: number): Record<string, number | boolean | string> => ({ ...arma.livelli[k - 1], ...c.numeriArma?.(arma, k) });
  const ora = livello(l);
  const stanze = 'dannoMassimo' in ora; // le armi del gioco a stanze hanno il danno a intervallo
  const prima = l > 1 ? livello(l - 1) : null;
  const dati: Dato[] = [];
  let novita = l === 1; // un'abilità nuova (non un numero) si racconta a parole
  for (const k of Object.keys(ora).sort((a, b) => postoCampo(a) - postoCampo(b))) {
    const campo = CAMPI_ARMA[k], v = ora[k];
    if (typeof v === 'boolean') novita ||= !!prima && v !== prima[k];
    if (!campo || typeof v !== 'number') continue;
    const unita = campo.unita ?? '';
    if (!prima) {
      if (k === 'danno' || k === 'ricarica' || (k === 'quantita' && v > 1)) dati.push({ nome: nomeCampo(k, ora), dopo: scriviCampo(ora, k) + unita, tono: 'bene' });
    } else if (scriviCampo(prima, k) !== scriviCampo(ora, k)) {
      dati.push({ nome: nomeCampo(k, ora), prima: scriviCampo(prima, k), dopo: scriviCampo(ora, k) + unita, tono: 'bene' });
    }
  }
  const aff = AFFINITA_ARMI[arma.id], info = INFO_AFFINITA[aff];
  // Devozione: un'arma nuova che alza il grado della sua affinità lo dice («Devozione Luce 2 › 3»)
  if (l === 1 && INTERRUTTORI.statiCerti) {
    const stesse = c.armi.filter((a) => AFFINITA_ARMI[a.id] === aff).length, prima = gradoDevozione(stesse), dopo = gradoDevozione(stesse + 1);
    if (dopo > prima) dati.push({ nome: `Devozione ${info.nome}`, prima: String(prima), dopo: String(dopo), tono: 'bene' });
  }
  const righe: Riga[] = [];
  if (novita || !dati.length) righe.push({ testo: String(ora.testo) });
  righe.push({ testo: `${info.verbo} il nemico: ${info.effetto()}`, simbolo: info.simbolo, colore: info.colore });
  for (const a of c.armi) {
    const r = a !== arma ? reazioneTra(aff, AFFINITA_ARMI[a.id]) : undefined;
    if (r) {
      righe.push({ testo: `Con ${a.nome}: ${r.nome.toUpperCase()}, ${r.effetto()}`, tono: 'reazione' });
      break;
    }
  }
  const trovata = unioneDi(arma.id), u = c.unioni && trovata && c.scoperte.has(trovata.id) ? trovata : undefined;
  if (u && (l === LIVELLO_ARMA_UNIONE || c.doni[u.dono])) {
    righe.push({ testo: `Al liv ${LIVELLO_ARMA_UNIONE}, con ${PASSIVI.find((q) => q.id === u.dono)!.nome} al liv ${livelloDonoUnione(u.dono)}: ${u.nome}`, tono: 'reazione' });
  }
  return { nome: arma.nome, icona: arma.icona, categoria: 'arma', tag: tagLivello(l, arma.livelli.length, stanze ? TAG.nuovoEco : 'Nuova arma', stanze), dati, righe };
}

/** Lo Specchio nel gioco a stanze (17/11): colpi in più e il loro danno, con la riga di Edoardo (SPECCHIO_STANZE). */
function schedaSpecchioStanze(q: Passivo, l: number): Scheda {
  const S = SPECCHIO_STANZE, pct = (x: number): string => `${Math.round(x * 100)}%`;
  const dati: Dato[] = [{ nome: NOME_COLPI_IN_PIU, prima: l > 1 ? `+${S.colpi[l - 2]}` : undefined, dopo: `+${S.colpi[l - 1]}`, tono: 'bene' }];
  if (l === 1 || S.danno[l - 1] !== S.danno[l - 2]) dati.push({ nome: 'Danno', prima: l > 1 ? pct(S.danno[l - 2]) : undefined, dopo: pct(S.danno[l - 1]), tono: 'bene' });
  return { nome: q.nome, icona: q.icona, categoria: 'dono', tag: tagLivello(l, q.massimo, 'Nuovo dono'), dati, righe: [{ testo: S.righe[l - 1] }] };
}

/** Che cosa raccontano le strisce del dono d. */
export function schedaDono(d: Dono, c: Contesto): Scheda {
  switch (d.tipo) {
    case 'arma': return schedaArma(d.arma, d.livello, c);
    case 'passivo': {
      if (d.passivo.id === 'specchio' && c.numeriArma) return schedaSpecchioStanze(d.passivo, d.livello);
      const q = d.passivo, ora = DATI_DONI[q.id](q, d.livello, c.metaRaccolta), prima = DATI_DONI[q.id](q, d.livello - 1, c.metaRaccolta);
      // un dono può aprire più Unioni (lo Scudo di ferro: Vanga del custode e Selciato; la Calamita: Fuochi erranti e Stormo del lutto)
      const unioni = c.unioni ? UNIONI.filter((x) => x.dono === q.id && c.scoperte.has(x.id) && c.armi.some((a) => a.id === x.arma)) : [];
      return {
        nome: q.nome, icona: q.icona, categoria: 'dono', tag: tagLivello(d.livello, q.massimo, 'Nuovo dono'),
        // al livello 1 il «prima» si scrive solo per i valori veri (daZero): «Raccolta 40 › 107 px», non «+0% › +167%»
        dati: ora.map((v, i) => ({ nome: v.nome, prima: d.livello > 1 || v.daZero ? prima[i].valore : undefined, dopo: v.valore, tono: 'bene' })),
        righe: [{ testo: SPIEGA_DONI[q.id] }, ...unioni.map((u) => ({ testo: `Al liv ${livelloDonoUnione(q.id)}, con ${c.armi.find((a) => a.id === u.arma)!.nome} al liv ${LIVELLO_ARMA_UNIONE}: ${u.nome}`, tono: 'reazione' as const }))],
      };
    }
    case 'amuleto': {
      const a = d.amuleto, dopo = c.graniUsati + a.grani, peccato = dopo > c.graniTotali;
      const testi = c.stanze ? AMULETI_STANZE[a.id] : a, molt = 1 + (c.stanze ? ROSARIO_STANZE.peccato : ROSARIO.peccato);
      const dati: Dato[] = [{ nome: 'Rosario', prima: `${c.graniUsati}/${c.graniTotali}`, dopo: `${dopo}/${c.graniTotali}`, tono: peccato ? 'male' : 'bene' }];
      if (peccato) dati.push({ nome: 'Peccato', dopo: `danno subito ×${molt}`, tono: 'male' });
      return {
        nome: a.nome, icona: iconaAmuleto(a.id), categoria: 'amuleto', tag: `${a.grani} ${a.grani === 1 ? 'grano' : 'grani'}`, dati,
        righe: [{ testo: testi.vantaggio, tono: 'bene' }, testi.rovescio === 'Nessuno.' ? { testo: 'Nessun rovescio.' } : { testo: `Rovescio: ${testi.rovescio}`, tono: 'male' }],
      };
    }
    case 'unione': {
      const u = d.unione;
      return {
        nome: u.nome, icona: iconaUnione(u.id), categoria: 'arma', tag: 'Unione',
        dati: [{ nome: d.arma.nome, dopo: 'si unisce', tono: 'bene' }],
        righe: [{ testo: u.testo, tono: 'bene' }, { testo: `${d.arma.nome} + ${PASSIVI.find((q) => q.id === u.dono)!.nome}` }],
      };
    }
    case 'potenziamento':
      if (c.stanze) return { nome: 'Potenziamento doppio', icona: null, categoria: 'altro', tag: 'Reliquiario', dati: [{ nome: 'Livelli', dopo: '+1 e +1', tono: 'bene' }], righe: [{ testo: 'Scegli due volte un\'arma o un dono che hai: sale di un livello.' }] };
      return { nome: 'Potenziamento', icona: null, categoria: 'altro', tag: 'Reliquiario', dati: [], righe: [{ testo: 'Un\'arma o un dono sale di livello (a volte tre).' }] };
    case 'rito': {
      const info = INFO_AFFINITA[d.aff], piu = `+${Math.round(RITI.stato * 100)}%`;
      return {
        nome: `Rito: ${info.nome}`, icona: null, categoria: 'altro', tag: 'Rito', dati: [{ nome: `Riti ${info.nome}`, prima: String(d.gia), dopo: String(d.gia + 1), tono: 'bene' }],
        righe: [{ testo: `${piu} forza allo stato ${info.stato}`, simbolo: info.simbolo, colore: info.colore }, { testo: `+${Math.round(RITI.reazione * 100)}% alle reazioni che lo consumano`, tono: 'reazione' }],
      };
    }
    case 'pane':
      return { nome: 'Pane e vino', icona: null, categoria: 'altro', tag: 'Ristoro', dati: [{ nome: 'Salute', dopo: `+${CARTE.paneEVino}`, tono: 'bene' }], righe: [{ testo: 'Un ristoro nella notte.' }] };
  }
}

/** La striscia provvisoria (normale e sotto il dito), a pixel interi, con il pozzetto per l'icona. */
export function creaStrisce(): void {
  const { l, a } = STRISCIA;
  for (const [chiave, bordo, fondo] of [['Striscia_Dono', '#8a6a3a', '#1a1410'], ['Striscia_Dono_Scelta', '#f2cf6a', '#2c2116']] as const) {
    if (arte(chiave)) continue;
    const t = document.createElement('canvas');
    t.width = l;
    t.height = a;
    const g = t.getContext('2d')!;
    const piena = (c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    piena('#0b0807', 1, 0, l - 2, a);
    piena('#0b0807', 0, 1, l, a - 2);
    piena(bordo, 2, 1, l - 4, a - 2);
    piena(bordo, 1, 2, l - 2, a - 4);
    piena(fondo, 2, 2, l - 4, a - 4);
    const w = STRISCIA.interni.icona;
    piena('#0b0807', w.x, w.y, w.l, w.a);
    piena(bordo, w.x, w.y, w.l, 1);
    piena(bordo, w.x, w.y + w.a - 1, w.l, 1);
    registraArte(chiave, t);
  }
}

/** Le zone della carta del gioco a stanze, quando è larga cw e alta ch (9-slice): il centro scorre con la colonna di sinistra. */
export function interniCarta(cw: number, ch: number): typeof CARTA_STANZA.interni {
  const S = CARTA_STANZA, I = S.interni, extra = cw - S.l, dx = Math.floor(extra / 2);
  const fondo = ch - (S.a - (I.righe.y + I.righe.a)); // dove finisce la spiegazione, sopra gli ornamenti in basso
  const testo = fondo - I.dati.y, dati = Math.min(I.dati.a, Math.round(testo * 0.45)), ry = I.dati.y + dati + 2;
  return {
    icona: { ...I.icona, x: I.icona.x + dx },
    titolo: { ...I.titolo, l: I.titolo.l + extra },
    tag: { ...I.tag, l: I.tag.l + extra },
    dati: { ...I.dati, l: I.dati.l + extra, a: dati },
    righe: { ...I.righe, y: ry, l: I.righe.l + extra, a: Math.max(0, fondo - ry) },
  };
}

const carteNove = new Map<string, string>();

/**
 * La carta provvisoria (17/11): rettangolo scuro, cw × ch pixel disegnati, con il bordo del colore del grado (rarità,
 * src/data/rarita.ts); scelta = bordo più chiaro; bagliore = il bordo più spesso del lampo della carta Ardente.
 */
export function cartaSemplice(cw: number, ch: number, scelta: boolean, grado: AspettoCarta = 'chiara', bagliore = false): string {
  const k = `semplice-${grado}${scelta ? '-scelta' : ''}${bagliore ? '-bagliore' : ''}@${cw}x${ch}`, pronta = carteNove.get(k);
  if (pronta) return pronta;
  const S = CARTA_STANZA.semplice, c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d')!, sp = S.spessore + (bagliore ? BAGLIORE_ARDENTE.spessore : 0);
  g.fillStyle = scelta ? aspettoCarta(grado).scelta : aspettoCarta(grado).bordo;
  g.fillRect(0, 0, cw, ch);
  g.fillStyle = S.fondo;
  g.fillRect(sp, sp, cw - 2 * sp, ch - 2 * sp);
  if (bagliore) g.clearRect(sp, sp, cw - 2 * sp, ch - 2 * sp); // il lampo è solo il bordo: sotto resta la carta
  const url = c.toDataURL();
  carteNove.set(k, url);
  return url;
}

/**
 * La carta «chiave» (Carta_Stanza o Carta_Stanza_Scelta) ricomposta a cw × ch pixel disegnati con il 9-slice: le parti fisse
 * restano come sono, le strisce di CARTA_STANZA.nove si ripetono (a pixel interi, niente sfumature). Restituisce l'immagine.
 */
export function cartaNove(chiave: string, cw: number, ch: number): string {
  const k = `${chiave}@${cw}x${ch}`, pronta = carteNove.get(k);
  if (pronta) return pronta;
  const a = arte(chiave);
  if (!a) return '';
  const S = CARTA_STANZA, N = S.nove, W = a.w, H = a.h;
  const extra = cw - W, sx = Math.floor(extra / 2);
  const larghe = [N.x[1] - N.x[0] + sx, N.x[3] - N.x[2] + extra - sx]; // colonne ripetute a sinistra e a destra
  const mx: number[] = [];
  for (let x = 0; x < N.x[0]; x++) mx.push(x);
  for (let i = 0; i < larghe[0]; i++) mx.push(N.x[0] + (i % (N.x[1] - N.x[0])));
  for (let x = N.x[1]; x < N.x[2]; x++) mx.push(x);
  for (let i = 0; i < larghe[1]; i++) mx.push(N.x[2] + (i % (N.x[3] - N.x[2])));
  for (let x = N.x[3]; x < W; x++) mx.push(x);
  const my: number[] = [], f = N.fascia[1] - N.fascia[0];
  for (let y = 0; y < N.alto; y++) my.push(y);
  for (let i = 0; i < ch - N.alto - N.basso; i++) my.push(N.fascia[0] + (i % f));
  for (let y = H - N.basso; y < H; y++) my.push(y);
  const src = a.tela.getContext('2d')!.getImageData(0, 0, W, H).data;
  const t = document.createElement('canvas');
  t.width = cw;
  t.height = ch;
  const g = t.getContext('2d')!, out = g.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const s = (my[y] * W + mx[x]) * 4, d = (y * cw + x) * 4;
      out.data[d] = src[s]; out.data[d + 1] = src[s + 1]; out.data[d + 2] = src[s + 2]; out.data[d + 3] = src[s + 3];
    }
  }
  g.putImageData(out, 0, 0);
  const url = t.toDataURL();
  carteNove.set(k, url);
  return url;
}

/** La carta verticale provvisoria del gioco a stanze (normale e sotto il dito), a pixel interi, con il pozzetto per l'icona. */
export function creaCarteStanza(): void {
  const { l, a, interni } = CARTA_STANZA;
  for (const [chiave, bordo, fondo] of [['Carta_Stanza', '#8a6a3a', '#1a1410'], ['Carta_Stanza_Scelta', '#f2cf6a', '#2c2116']] as const) {
    if (arte(chiave)) continue;
    const t = document.createElement('canvas');
    t.width = l;
    t.height = a;
    const g = t.getContext('2d')!;
    const piena = (c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    piena('#0b0807', 1, 0, l - 2, a);
    piena('#0b0807', 0, 1, l, a - 2);
    piena(bordo, 2, 1, l - 4, a - 2);
    piena(bordo, 1, 2, l - 2, a - 4);
    piena(fondo, 2, 2, l - 4, a - 4);
    const w = interni.icona;
    piena(bordo, w.x - 1, w.y - 1, w.l + 2, w.a + 2);
    piena('#0b0807', w.x, w.y, w.l, w.a);
    // una riga sottile tra il nome e i numeri
    const d = interni.dati;
    piena(bordo, d.x + 10, d.y - 4, d.l - 20, 1);
    registraArte(chiave, t);
  }
}
