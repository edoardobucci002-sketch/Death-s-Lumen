/*
 * Orda: tutti i nemici in campo. Li fa nascere appena fuori dallo schermo, li muove verso
 * il giocatore, li tiene separati con la griglia spaziale e ricolloca chi resta troppo indietro.
 * Quando un'arma li colpisce perdono salute, si illuminano, vengono respinti; a zero salute muoiono.
 * Ogni tipo si muove a modo suo (IA): dritto, accerchiando, tagliando la strada o a zig-zag.
 * Fa nascere anche le élite (più grosse, con alone ambra), gli sciami che circondano, le orde in formazione
 * che marciano compatte e poi caricano, e il Mietitore, che cammina e poi fa una mossa con preavviso:
 * scatto, falciata, falci spettrali o chiamata dei morti (le ultime tre passano da Minacce).
 * Gli stati lasciati dalle armi (abbagliato, consacrato, maledetto, sepolto) cambiano danno e movimento;
 * due stati diversi fanno una reazione (marca restituisce quale: la esegue Arsenale, che può ferire e lanciare).
 * I nemici vivono in array preparati all'inizio (pool): durante la partita non si crea niente di nuovo.
 * Gioco a stanze (13/11): la stessa Orda tiene anche Ricaduto e Cantore, due tipi in fondo all'elenco (TIPI) che il
 * survivor non fa mai nascere. Nelle stanze non si usa aggiorna(): nasciStanza, aggiornaStanza e togliStanza danno solo
 * la parte comune (stati, reazioni, spinte, griglia, separazione); il movimento e gli attacchi li decide nemici-stanza.ts.
 */
import Phaser from 'phaser';
import { ingrandimento } from './asset';
import type { Caso } from './caso';
import { Griglia } from './griglia';
import type { Minacce } from './minacce';
import { COMPARSA, COPIONE, DIFFICOLTA, RESPIRO, ELITE, IA, MIETITORE, NEMICI, ORDE, POCHI_E_FORTI, SEPARAZIONE } from '../data/nemici';
import { ATTRAZIONE_PESANTI } from '../data/abilita';
import { DEVOZIONE, REAZIONI, RITI, STATI, STATI_CERTI } from '../data/stati';
import { NUMERI_VOTI } from '../data/voti';
import { POTENZIALI } from '../data/armi-stanze';
import { INTERRUTTORI } from './interruttori';
import { Simboli } from './simboli';
import { COLPI } from '../data/armi';
import { TIPI_ORDA_STANZE } from '../data/stanze';

/** Tutti i tipi che l'Orda sa disegnare e muovere: quelli del survivor e, in fondo, quelli del gioco a stanze. */
interface TipoOrda { id: string; sprite: string; raggio: number; attraversa: boolean; pesante: boolean; danno: number; comportamento: string }
const TIPI: readonly TipoOrda[] = [...NEMICI, ...TIPI_ORDA_STANZE];
/** Gli indici dei tipi del gioco a stanze. */
export const ID_RICADUTO = TIPI.findIndex((t) => t.id === 'ricaduto');
export const ID_CANTORE = TIPI.findIndex((t) => t.id === 'cantore');
export const ID_CAMPANARO = TIPI.findIndex((t) => t.id === 'campanaro');
export const ID_SETH = TIPI.findIndex((t) => t.id === 'seth');
export const ID_PORTABARA = TIPI.findIndex((t) => t.id === 'portabara');
export const ID_SPARGICENERE = TIPI.findIndex((t) => t.id === 'spargicenere');
export const ID_PREFICA = TIPI.findIndex((t) => t.id === 'prefica');
/**
 * Il tipo t è Seth: quello del survivor (il Mietitore) o il Boss del gioco a stanze (18/11). Tutti e due resistono agli
 * stati come nel survivor (maledizione al 10%, fermo, rallentamento e attrazione ridotti; Eclissi al doppio del colpo).
 */
export function comeSeth(t: number): boolean {
  return t === ID_MIETITORE || t === ID_SETH;
}
/** Più posti del massimo in campo: servono anche alla prova con 400 nemici, alle orde e alla chiamata dei morti. */
const ID_BRUTO = NEMICI.findIndex((t) => t.id === 'bruto');
export const CAPIENZA = Math.max(DIFFICOLTA.tetto, 400) + 2 * ORDE.massimo + MIETITORE.chiamata.quanti + 20;
/** Che tipo di nemico è morto: decide reliquiari, Cera e fiaschetta. */
export type CategoriaNemico = 'comune' | 'elite' | 'seth';
const ID_MIETITORE = NEMICI.findIndex((t) => t.id === 'mietitore');
const ID_CHIAMATA = NEMICI.findIndex((t) => t.id === MIETITORE.chiamata.tipo);
const COMPORTAMENTO = TIPI.map((t) => ['diretto', 'accerchia', 'intercetta', 'zigzag'].indexOf(t.comportamento));
const [DIRETTO, ACCERCHIA, INTERCETTA, ZIGZAG] = [0, 1, 2, 3];
// mosse del Mietitore
const MOSSE = ['scatto', 'falciata', 'falci', 'chiamata'] as const;
const [SCATTO, FALCIATA, FALCI, CHIAMATA] = [0, 1, 2, 3];
const MAX_BRANCHI = 4; // orde in campo insieme
/** Affinità come numeri, per gli array: 0 = nessuna. */
export const [LUCE, SACRO, OMBRA, TERRA] = [1, 2, 3, 4];
/** Reazioni, come le restituisce marca (0 = nessuna). */
export const [ECLISSI, RIVELAZIONE, ESORCISMO, INTERRAMENTO] = [1, 2, 3, 4];
/** Storia di un nemico, per la simulazione: ha avuto almeno uno stato / ha subito almeno una reazione. */
export const STORIA_STATO = 1, STORIA_REAZIONE = 2;
/** Chi ha ucciso il nemico (per la simulazione): 0 = sconosciuto, 1… = indice in FONTI di armi.ts più 1, UCCISO_MALEDIZIONE. */
export const UCCISO_MALEDIZIONE = 255;

interface AspettoNemico {
  ingrandimento: number;
  piedi: number; // origine verticale (0-1) all'altezza dei piedi
  testa: number; // pixel di gioco dai piedi alla cima dello sprite
}

export class Orda {
  moltSaluteElite = 1; // Ossa d'élite: le élite sono più resistenti
  numero = 0; // nemici in campo: occupano i posti da 0 a numero-1
  readonly x = new Float32Array(CAPIENZA); // posizione dei piedi
  readonly y = new Float32Array(CAPIENZA);
  readonly raggio = new Float32Array(CAPIENZA);
  readonly danno = new Float32Array(CAPIENZA);
  readonly salute = new Float32Array(CAPIENZA);
  readonly saluteMassima = new Float32Array(CAPIENZA);
  readonly elite = new Uint8Array(CAPIENZA);
  /** Gioco a stanze (4/12): la parte di danno che il velo della Prefica toglie a ogni nemico (0 = niente velo). Lo scrive nemici-stanza. */
  velo: Float32Array | null = null;
  readonly anello = new Uint8Array(CAPIENZA); // nato in un'orda ad anello: pesante come quelli delle formazioni
  readonly tipo = new Uint8Array(CAPIENZA);
  readonly id = new Uint32Array(CAPIENZA); // numero unico di ogni nemico nato, anche se cambia posto
  readonly segno = new Uint32Array(CAPIENZA); // l'ultimo colpo che l'ha già toccato (vedi Griglia.nelRaggio)
  readonly griglia = new Griglia(64, CAPIENZA);
  private velocita = new Float32Array(CAPIENZA);
  private respintaX = new Float32Array(CAPIENZA);
  private respintaY = new Float32Array(CAPIENZA);
  private lento = new Float32Array(CAPIENZA); // parte di velocità tolta (0,3 = −30%)
  private lentoPer = new Float32Array(CAPIENZA); // secondi rimasti di rallentamento
  private tettoPer = new Float32Array(CAPIENZA); // Incensiere: secondi in cui il rallentamento totale non supera DEVOZIONE.lentoMassimo
  private lampo = new Float32Array(CAPIENZA);
  private pausaLampo = new Float32Array(CAPIENZA); // secondi prima che possa lampeggiare di nuovo
  readonly pausaFalce = new Float32Array(CAPIENZA); // secondi prima che una falce possa colpirlo di nuovo
  readonly pausaNube = new Float32Array(CAPIENZA); // …una nube del Turibolo
  readonly pausaPozza = new Float32Array(CAPIENZA); // …una pozza dell'Acqua santa
  readonly pausaSfioro = new Float32Array(CAPIENZA); // secondi prima che sfiorarlo dia un'altra tacca di Grazia
  readonly segnoCorvo = new Float32Array(CAPIENZA); // gioco a stanze, Corvo al potenziale: secondi in cui subisce più danno
  readonly lutto = new Float32Array(CAPIENZA); // gioco a stanze, Stormo del lutto: secondi in cui, se muore, ti cura
  // stati: secondi rimasti (0 = assente)
  private sAbbagliato = new Float32Array(CAPIENZA);
  private sConsacrato = new Float32Array(CAPIENZA);
  private sMaledetto = new Float32Array(CAPIENZA);
  private sSepolto = new Float32Array(CAPIENZA);
  private sInterrato = new Float32Array(CAPIENZA);
  private pausaSepolto = new Float32Array(CAPIENZA); // prima di allora non può essere sepolto di nuovo (né fermato dalla Vanga)
  private pausaLucciola = new Float32Array(CAPIENZA); // prima di allora la Lucciola non lo abbaglia di nuovo
  private nellAlone = new Uint8Array(CAPIENZA); // 1 = era dentro l'alone della Lucciola al controllo prima
  private fermo = new Float32Array(CAPIENZA); // fermato da altro (secondo rintocco della Campana)
  private ultimoStato = new Uint8Array(CAPIENZA); // affinità dell'ultimo stato, per il colore
  private rivelato = new Uint8Array(CAPIENZA); // 1 = le sue anime sono già raddoppiate (Rivelazione una volta sola)
  // solo con gli Stati certi (INTERRUTTORI.statiCerti):
  private quiete = new Float32Array(CAPIENZA); // secondi prima che possa reagire di nuovo
  private interraTipo = new Uint8Array(CAPIENZA); // lo stato consumato dall'Interramento in corso (LUCE, SACRO, OMBRA)
  // ritmo delle zone: per ogni affinità, secondi prima che una zona o un'abilità possa lasciare di nuovo quello stato
  private ritmo = [new Float32Array(CAPIENZA), new Float32Array(CAPIENZA), new Float32Array(CAPIENZA), new Float32Array(CAPIENZA)];
  private tempo = 0;
  // Mietitore: 0 cammina, 1 si ferma e pulsa (preavviso), 2 fa la mossa (letti anche dal bot, per schivare)
  readonly fase = new Uint8Array(CAPIENZA);
  readonly mossa = new Uint8Array(CAPIENZA);
  private volta = new Uint8Array(CAPIENZA); // 1 per il Mietitore del minuto 10
  private faseTempo = new Float32Array(CAPIENZA);
  readonly scattoX = new Float32Array(CAPIENZA);
  readonly scattoY = new Float32Array(CAPIENZA);
  private anime = new Float32Array(CAPIENZA);
  // per la simulazione: salute tolta dalla maledizione (Maledetto) e, con gli Stati certi, dall'Interramento che ha consumato l'Ombra
  // Devozione: grado (1–3) e moltiplicatore dei Riti di ogni affinità (indice LUCE…TERRA); li imposta la scena
  private grado = new Uint8Array([1, 1, 1, 1, 1]);
  private ritiStato = new Float32Array([1, 1, 1, 1, 1]); // forza dello stato in più dei Riti (1 = nessuno)
  private ritiReazione = new Float32Array([1, 1, 1, 1, 1]); // forza in più delle reazioni che consumano lo stato
  // Voti (src/data/voti.ts): quale personaggio gioca; per il Lampionaio la quiete è più corta dentro l'alone (raggio in px)
  voto = '';
  raggioAlone = 0;
  private gx = 0; // ultima posizione del personaggio (per l'alone del Voto della Luce)
  private gy = 0;
  moltReazione = 1; // della reazione restituita dall'ultima marca(): grado e Riti dello stato consumato
  private moltInterrato = new Float32Array(CAPIENZA); // l'Interramento in corso: danno in più × questo
  dannoMaledizione = 0;
  marcato = false; // l'ultima marca() ha lasciato lo stato (per la simulazione)
  reazioneLuce = false; // l'ultima reazione di marca() ha consumato la Luce (Abbagliato prima, o il colpo di Luce stesso)
  dannoMaledizioneInterrata = 0;
  // per la simulazione (solo misure, non cambiano la notte): secondo in cui è nato e storia degli stati (STORIA_STATO, STORIA_REAZIONE)
  readonly natoA = new Float32Array(CAPIENZA);
  readonly storia = new Uint8Array(CAPIENZA);
  readonly entratoA = new Float32Array(CAPIENZA); // secondo in cui è entrato la prima volta nel campo visibile (−1 = mai)
  readonly uccisore = new Uint8Array(CAPIENZA); // chi gli ha tolto l'ultima salute (UCCISO_MALEDIZIONE o fonte + 1)
  private vistaL = 0; // metà del campo visibile, intorno al personaggio (gx, gy)
  private vistaA = 0;
  /** Con ?bot: chiamata per ogni nemico che muore, prima che lasci il suo posto. */
  misuraMorte: ((i: number) => void) | null = null;
  private fianco = new Float32Array(CAPIENZA); // accerchia: di quanto gira intorno al giocatore (radianti, ±)
  // orde: a quale orda appartiene (0 = nessuna) e il suo posto nella formazione rispetto al centro
  private branco = new Uint8Array(CAPIENZA);
  private daOrda = new Uint8Array(CAPIENZA); // 1 = è nato in un'orda (resta anche quando esce dalla formazione: per la simulazione)
  private postoX = new Float32Array(CAPIENZA);
  private postoY = new Float32Array(CAPIENZA);
  private bAttiva = new Uint8Array(MAX_BRANCHI);
  private bSciolta = new Uint8Array(MAX_BRANCHI); // la formazione ha attraversato il campo: ognuno va per conto suo
  private bDX = new Float32Array(MAX_BRANCHI); // direzione della marcia, fissata quando nasce
  private bDY = new Float32Array(MAX_BRANCHI);
  private bResta = new Float32Array(MAX_BRANCHI); // pixel di marcia prima di sciogliersi
  private bMembri = new Uint16Array(MAX_BRANCHI);
  private bX = new Float32Array(MAX_BRANCHI);
  private bY = new Float32Array(MAX_BRANCHI);
  // chiamata dei morti: dove usciranno gli scheletri
  private chiamataX = new Float32Array(MIETITORE.chiamata.quanti);
  private chiamataY = new Float32Array(MIETITORE.chiamata.quanti);
  private pesoMosse = MOSSE.map((m) => MIETITORE.mosse[m]);
  private versoSinistra = new Uint8Array(CAPIENZA);
  private sprite: Phaser.GameObjects.Sprite[] = [];
  private aspetto: AspettoNemico[];
  private simboli: Simboli;
  // chi ha uno stato da mostrare, scelto a ogni disegno senza creare elenchi nuovi: élite, poi i bruti più vicini
  private eliteStato = new Uint16Array(STATI.simboli.massimi);
  private brutiStato = new Uint16Array(STATI.simboli.massimi);
  private distanzaStato = new Float32Array(STATI.simboli.massimi); // in ordine crescente, come brutiStato
  durataStati = 1; // la Cera votiva allunga gli stati
  private daFare = 0; // comparse accumulate (frazioni di nemico)
  private bruti = 0; // bruti in campo, per non superarne il massimo
  private prossimoId = 1;
  private campiExtra: (Float32Array | Uint8Array)[] = []; // array di chi usa l'Orda da fuori (gioco a stanze): seguono i nemici
  // usati dentro la separazione, per non creare funzioni nel ciclo di gioco
  private corrente = 0;
  private spingi = (j: number): void => this.separa(j);
  // tutti i valori decimali di un nemico, per spostarli insieme quando cambia posto
  private campi = [this.x, this.y, this.raggio, this.danno, this.salute, this.velocita, this.respintaX, this.respintaY, this.lento, this.lentoPer, this.tettoPer, this.lampo, this.pausaLampo, this.pausaFalce, this.pausaNube, this.pausaPozza, this.segnoCorvo, this.lutto,
    this.sAbbagliato, this.sConsacrato, this.sMaledetto, this.sSepolto, this.sInterrato, this.pausaSepolto, this.fermo, this.pausaLucciola,
    this.saluteMassima, this.faseTempo, this.scattoX, this.scattoY, this.anime, this.fianco, this.postoX, this.postoY, this.quiete, this.pausaSfioro, ...this.ritmo, this.moltInterrato, this.natoA, this.entratoA];

  constructor(
    scena: Phaser.Scene,
    private caso: Caso,
    private minacce: Minacce,
  ) {
    this.aspetto = TIPI.map((t) => {
      // i piedi sono la riga più bassa usata nei fotogrammi della camminata (negli sprite V0 non è il bordo della tela);
      // si misura solo la camminata, perché attacco e morte (forcone alzato, corpo a terra) cambiano cima e fondo
      const dati = scena.cache.json.get(t.sprite) as {
        frames: { spriteSourceSize: { y: number; h: number }; sourceSize: { h: number } }[];
        meta?: { frameTags?: { name: string; from: number; to: number }[] };
      };
      const cammina = dati.meta?.frameTags?.find((g) => g.name === 'walk');
      const misurati = cammina ? dati.frames.slice(cammina.from, cammina.to + 1) : dati.frames;
      const fondo = Math.max(...misurati.map((f) => f.spriteSourceSize.y + f.spriteSourceSize.h));
      const cima = Math.min(...misurati.map((f) => f.spriteSourceSize.y));
      const ing = ingrandimento(scena, t.sprite);
      return { ingrandimento: ing, piedi: fondo / dati.frames[0].sourceSize.h, testa: (fondo - cima) * ing };
    });
    for (let i = 0; i < CAPIENZA; i++) {
      this.sprite.push(scena.add.sprite(0, 0, NEMICI[0].sprite).setVisible(false).setActive(false));
    }
    this.simboli = new Simboli(scena);
  }

  /**
   * Un passo di logica: comparse, movimento, separazione, ricollocamento.
   * (dirX, dirY) è il comando di movimento del giocatore (lungo da 0 a 1), vel la sua velocità.
   */
  aggiorna(dt: number, secondi: number, gx: number, gy: number, dirX: number, dirY: number, vel: number, mezzaL: number, mezzaA: number): void {
    this.gx = gx;
    this.gy = gy;
    this.vistaL = mezzaL;
    this.vistaA = mezzaA;
    const m = secondi / 60;
    const pochi = INTERRUTTORI.pochi;
    const massimi = Math.min(DIFFICOLTA.tetto, DIFFICOLTA.massimiBase + DIFFICOLTA.massimiPerMinuto * m) / (pochi ? POCHI_E_FORTI.campo : 1);
    const calma = secondi >= RESPIRO.dal && secondi % RESPIRO.ciclo >= RESPIRO.marea;
    this.daFare += ((DIFFICOLTA.comparseBase + DIFFICOLTA.comparsePerMinuto * m) * (calma ? RESPIRO.comparse : 1) * dt) / (pochi ? POCHI_E_FORTI.comparse : 1);
    let nascite = Math.min(Math.floor(this.daFare), DIFFICOLTA.comparsePerFotogramma);
    this.daFare -= nascite;
    if (this.daFare > DIFFICOLTA.comparsePerFotogramma) this.daFare = DIFFICOLTA.comparsePerFotogramma;
    if (!calma && this.numero < massimi * DIFFICOLTA.sogliaRinforzo) nascite += DIFFICOLTA.rinforzoPerFotogramma;
    for (; nascite > 0 && this.numero < massimi; nascite--) {
      const i = this.nasci(secondi, gx, gy, 0, 0, mezzaL, mezzaA);
      if (pochi) {
        this.salute[i] = this.saluteMassima[i] *= POCHI_E_FORTI.salute;
        this.anime[i] *= POCHI_E_FORTI.anime;
      }
    }

    // orde: la formazione attraversa il campo in linea retta; dall'altra parte si scioglie
    for (let b = 0; b < MAX_BRANCHI; b++) {
      if (!this.bAttiva[b]) continue;
      if (!this.bMembri[b]) {
        this.bAttiva[b] = 0;
        continue;
      }
      this.bMembri[b] = 0; // ricontati qui sotto
      if (this.bSciolta[b]) continue;
      this.bX[b] += this.bDX[b] * ORDE.marcia * dt;
      this.bY[b] += this.bDY[b] * ORDE.marcia * dt;
      if ((this.bResta[b] -= ORDE.marcia * dt) <= 0) this.bSciolta[b] = 1;
    }

    // ognuno verso dove punta (IA), più la respinta che si spegne a poco a poco
    const frena = Math.exp(-COLPI.attrito * dt);
    this.tempo += dt;
    const pvx = dirX * vel; // velocità del giocatore, per chi gli taglia la strada
    const pvy = dirY * vel;
    for (let i = 0; i < this.numero; i++) {
      const dx = gx - this.x[i];
      const dy = gy - this.y[i];
      const d = Math.hypot(dx, dy);
      if (this.lentoPer[i] > 0) this.lentoPer[i] -= dt;
      if (this.tettoPer[i] > 0) this.tettoPer[i] -= dt;
      if (this.lampo[i] > 0) this.lampo[i] -= dt;
      if (this.pausaLampo[i] > 0) this.pausaLampo[i] -= dt;
      if (this.pausaFalce[i] > 0) this.pausaFalce[i] -= dt;
      if (this.pausaNube[i] > 0) this.pausaNube[i] -= dt;
      if (this.pausaPozza[i] > 0) this.pausaPozza[i] -= dt;
      const fermo = this.aggiornaStati(i, dt);
      if (!fermo && this.tipo[i] === ID_MIETITORE && this.muoviMietitore(i, dt, dx, dy, d, gx, gy, secondi)) continue;
      let v = fermo ? 0 : this.velocita[i] * (this.lentoPer[i] > 0 ? 1 - this.lento[i] : 1);
      if (this.sConsacrato[i] > 0) v *= 1 - this.forza(SACRO) * (comeSeth(this.tipo[i]) ? MIETITORE.rallentamento : 1);
      // Incensiere dell'ultima ora: dentro le nubi il rallentamento totale resta sotto il tetto del Consacrato
      if (this.tettoPer[i] > 0 && !fermo) v = Math.max(v, this.velocita[i] * (1 - DEVOZIONE.lentoMassimo));
      let tx = gx;
      let ty = gy;
      const b = this.branco[i] - 1;
      const comportamento = b >= 0 ? DIRETTO : COMPORTAMENTO[this.tipo[i]];
      if (b >= 0) {
        this.bMembri[b]++;
        if (!this.bSciolta[b]) {
          tx = this.bX[b] + this.postoX[i];
          ty = this.bY[b] + this.postoY[i];
        }
      } else if (comportamento === ACCERCHIA && d > IA.accerchia.vicino) {
        // punta a un punto girato di lato intorno al giocatore e più vicino: arriva dal fianco
        const c = Math.cos(this.fianco[i]);
        const sn = Math.sin(this.fianco[i]);
        tx = gx + (-dx * c + dy * sn) * IA.accerchia.stringe;
        ty = gy + (-dx * sn - dy * c) * IA.accerchia.stringe;
      } else if (comportamento === INTERCETTA && v > 0) {
        const t = Math.min(d / v, IA.intercetta.anticipo);
        tx = gx + pvx * t;
        ty = gy + pvy * t;
      }
      const mx = tx - this.x[i];
      const my = ty - this.y[i];
      const md = Math.hypot(mx, my);
      if (md > 0.5) {
        let ux = mx / md;
        let uy = my / md;
        if (comportamento === ZIGZAG) {
          // ondeggia di lato: ognuno con il suo ritmo
          const o = Math.sin(secondi * IA.zigzag.frequenza + this.id[i] * 1.7) * IA.zigzag.ampiezza;
          ux -= uy * o;
          uy += (mx / md) * o;
          const l = Math.hypot(ux, uy);
          ux /= l;
          uy /= l;
        }
        const passo = Math.min(md, v * dt);
        this.x[i] += ux * passo;
        this.y[i] += uy * passo;
        if (ux < -0.05) this.versoSinistra[i] = 1;
        else if (ux > 0.05) this.versoSinistra[i] = 0;
      }
      this.x[i] += this.respintaX[i] * dt;
      this.y[i] += this.respintaY[i] * dt;
      this.respintaX[i] *= frena;
      this.respintaY[i] *= frena;
    }

    // griglia con tutti i nemici: serve alle armi e alla separazione
    this.griglia.svuota();
    for (let i = 0; i < this.numero; i++) this.griglia.inserisci(i, this.x[i], this.y[i]);
    // separazione: ognuno si allontana dai vicini che lo toccano (i fantasmi attraversano tutti)
    for (let i = 0; i < this.numero; i++) {
      if (TIPI[this.tipo[i]].attraversa) continue;
      this.corrente = i;
      this.griglia.vicini(this.x[i], this.y[i], this.spingi);
    }

    // chi è rimasto troppo indietro torna davanti al giocatore
    const limiteX = mezzaL + COMPARSA.margine * COMPARSA.lontananza;
    const limiteY = mezzaA + COMPARSA.margine * COMPARSA.lontananza;
    for (let i = 0; i < this.numero; i++) {
      if (Math.abs(this.x[i] - gx) > limiteX || Math.abs(this.y[i] - gy) > limiteY) {
        // un'orda che marcia nasce lontana: resta in formazione finché non è troppo indietro
        const b = this.branco[i] - 1;
        if (b >= 0 && !this.bSciolta[b] && Math.abs(this.bX[b] - gx) < limiteX * 2 && Math.abs(this.bY[b] - gy) < limiteY * 2) continue;
        this.branco[i] = 0;
        this.posiziona(i, gx, gy, dirX, dirY, mezzaL, mezzaA);
        this.respintaX[i] = this.respintaY[i] = 0;
      }
    }
  }

  /** Il nemico i è dentro il campo visibile (il rettangolo intorno al personaggio, senza le fasce dell'HUD)? */
  visibile(i: number): boolean {
    return Math.abs(this.x[i] - this.gx) <= this.vistaL && Math.abs(this.y[i] - this.gy) <= this.vistaA;
  }

  /** Prova «schermo»: il nemico i è fuori dal campo visibile e le armi non lo toccano. Spenta, sempre false. */
  fuoriSchermo(i: number): boolean {
    return INTERRUTTORI.schermo && !this.visibile(i);
  }

  /** Per la simulazione: segna quando ogni nemico entra per la prima volta nel campo visibile. */
  segnaEntrati(secondi: number): void {
    for (let i = 0; i < this.numero; i++) if (this.entratoA[i] < 0 && this.visibile(i)) this.entratoA[i] = secondi;
  }

  /** Colpisce il nemico i: toglie salute, lo illumina (se lampeggia e non l'ha fatto da poco) e lo spinge nella direzione (dx, dy), lunga 1. */
  colpisci(i: number, danno: number, respinta: number, dx: number, dy: number, lampeggia = true): void {
    // abbagliato e interrato subiscono di più
    this.salute[i] -= danno * (1 + (this.sAbbagliato[i] > 0 ? this.forza(LUCE) : 0) + (this.sInterrato[i] > 0 ? this.piuInterrato(i) : 0) + (this.segnoCorvo[i] > 0 ? POTENZIALI.corvo.danno : 0));
    if (lampeggia && this.pausaLampo[i] <= 0) {
      this.lampo[i] = COLPI.lampoNemico;
      this.pausaLampo[i] = COLPI.lampoNemicoPausa;
    }
    if (respinta && this.tipo[i] !== ID_MIETITORE) {
      const r = respinta * (TIPI[this.tipo[i]].pesante || this.elite[i] || this.branco[i] || this.anello[i] ? COLPI.respintaPesanti : 1);
      this.respintaX[i] = dx * r;
      this.respintaY[i] = dy * r;
    }
  }

  /** Il nemico i fa parte di un'orda in formazione (per la simulazione: cosa uccide il personaggio). */
  inOrda(i: number): boolean {
    return this.branco[i] > 0;
  }

  /** Il nemico i è nato in un'orda, anche se adesso non è più in formazione (per la simulazione). */
  natoInOrda(i: number): boolean {
    return this.daOrda[i] > 0;
  }

  /** Ritmo delle zone (Stati certi): una zona o un'abilità può lasciare ora lo stato aff (1–4) sul nemico i? */
  ritmoLibero(i: number, aff: number): boolean {
    return this.ritmo[aff - 1][i] <= 0;
  }

  /** Una zona o un'abilità ha appena lasciato lo stato aff sul nemico i: il prossimo tra STATI_CERTI.ritmo secondi. */
  segnaRitmo(i: number, aff: number): void {
    this.ritmo[aff - 1][i] = STATI_CERTI.ritmo;
  }

  /** Quanto danno in più subisce mentre è interrato: +30%, +50% con gli Stati certi se l'Interramento ha consumato la Luce; × Devozione e Riti. */
  piuInterrato(i: number): number {
    return (this.interraTipo[i] === LUCE ? STATI_CERTI.interramento.dannoLuce : REAZIONI.interramento.danno) * this.moltInterrato[i]; // interraTipo è 0 senza la regola nuova
  }

  /**
   * Devozione e Riti (src/data/stati.ts): gradi[aff] = armi di quell'affinità (indice LUCE…TERRA), riti[aff] = Riti presi.
   * Con «Stati a caso (vecchi)» tutto torna al grado 1 senza Riti.
   */
  impostaDevozione(armi: ArrayLike<number>, riti: ArrayLike<number>): void {
    const certi = INTERRUTTORI.statiCerti;
    for (let a = 1; a <= 4; a++) {
      this.grado[a] = certi ? Math.min(3, Math.max(1, armi[a])) : 1;
      this.ritiStato[a] = certi ? 1 + RITI.stato * riti[a] : 1;
      this.ritiReazione[a] = certi ? 1 + RITI.reazione * riti[a] : 1;
    }
  }

  /** Grado della Devozione dell'affinità a (1–3). */
  gradoDi(a: number): number {
    return this.grado[a];
  }

  /** Forza dello stato dell'affinità a, con Devozione e Riti: danno in più (Luce), rallentamento (Sacro), salute al secondo (Ombra), secondi di fermo (Terra). Sacro e Ombra hanno un tetto. */
  forza(a: number): number {
    const g = this.grado[a] - 1, D = DEVOZIONE;
    const base = a === LUCE ? D.abbagliato[g] : a === SACRO ? D.consacrato[g] : a === OMBRA ? D.maledetto[g] : D.sepolto[g];
    const f = base * this.ritiStato[a];
    return a === SACRO ? Math.min(D.lentoMassimo, f) : a === OMBRA ? Math.min(D.maledettoMassimo, f) : f;
  }

  /** true se lo stato dell'affinità a è al suo tetto (Consacrato e Maledetto: DEVOZIONE.lentoMassimo e maledettoMassimo). */
  alTetto(a: number): boolean {
    const g = this.grado[a] - 1, D = DEVOZIONE;
    if (a === SACRO) return D.consacrato[g] * this.ritiStato[a] >= D.lentoMassimo;
    if (a === OMBRA) return D.maledetto[g] * this.ritiStato[a] >= D.maledettoMassimo;
    return false;
  }

  /**
   * Lascia sul nemico i lo stato dell'affinità aff. Se aveva già uno stato diverso, li consuma e restituisce
   * la reazione (ECLISSI, RIVELAZIONE, ESORCISMO, INTERRAMENTO); Rivelazione e Interramento li applica qui.
   * Con gli Stati certi, dopo una reazione il nemico resta in quiete (riceve gli stati ma non reagisce);
   * forza = true (primo scatto di un'abilità speciale) la ignora.
   */
  marca(i: number, aff: number, forza = false): number {
    this.marcato = false;
    if (!aff || this.salute[i] <= 0 || this.fuoriSchermo(i)) return 0;
    const abb = this.sAbbagliato[i] > 0, cons = this.sConsacrato[i] > 0, mal = this.sMaledetto[i] > 0, sep = this.sSepolto[i] > 0;
    let r = 0;
    if (aff === TERRA ? abb || cons || mal : sep) r = INTERRAMENTO;
    else if ((aff === LUCE && mal) || (aff === OMBRA && abb)) r = ECLISSI;
    else if ((aff === LUCE && cons) || (aff === SACRO && abb)) r = RIVELAZIONE;
    else if ((aff === SACRO && mal) || (aff === OMBRA && cons)) r = ESORCISMO;
    const certi = INTERRUTTORI.statiCerti;
    if (certi && r && !forza && this.quiete[i] > 0) r = 0; // in quiete: lo stato arriva, la reazione no
    if (aff === TERRA && this.pausaSepolto[i] > 0 && !(forza && r)) return 0;
    const resiste = comeSeth(this.tipo[i]) ? STATI.mietitore.fermo : 1;
    if (r) {
      this.reazioneLuce = abb || aff === LUCE; // la reazione consuma la Luce (Faro dei morti, gioco a stanze)
      this.storia[i] |= STORIA_STATO | STORIA_REAZIONE;
      // lo stato consumato insieme alla Terra (con gli Stati certi decide l'effetto in più dell'Interramento)
      const consumato = aff !== TERRA ? aff : abb ? LUCE : cons ? SACRO : OMBRA;
      // Devozione: la reazione si moltiplica per il grado (e i Riti) dello stato che il nemico aveva già
      const gia = r === INTERRAMENTO ? (aff === TERRA ? consumato : TERRA) : r === ECLISSI ? (aff === LUCE ? OMBRA : LUCE)
        : r === RIVELAZIONE ? (aff === LUCE ? SACRO : LUCE) : aff === SACRO ? OMBRA : SACRO;
      this.moltReazione = DEVOZIONE.reazione[this.grado[gia] - 1] * this.ritiReazione[gia];
      // Voto dell'Ombra (Strega): il Maledetto non si consuma
      const tieni = this.voto === 'strega' ? this.sMaledetto[i] : 0;
      this.sAbbagliato[i] = this.sConsacrato[i] = this.sMaledetto[i] = this.sSepolto[i] = 0;
      this.sMaledetto[i] = tieni;
      this.ultimoStato[i] = tieni > 0 ? OMBRA : 0;
      if (certi) {
        // Voto della Luce (Lampionaio): dentro l'alone la quiete è più corta
        const dx = this.x[i] - this.gx, dy = this.y[i] - this.gy, alone = this.voto === 'lampionaio' && dx * dx + dy * dy < this.raggioAlone * this.raggioAlone;
        this.quiete[i] = alone ? NUMERI_VOTI.quieteAlone : STATI_CERTI.quiete;
      }
      if (r === INTERRAMENTO) {
        this.interraTipo[i] = certi ? consumato : 0;
        const fermo = this.interraTipo[i] === SACRO ? STATI_CERTI.interramento.fermoSacro : REAZIONI.interramento.fermo;
        this.sInterrato[i] = fermo * resiste * this.moltReazione;
        this.moltInterrato[i] = this.moltReazione;
        this.pausaSepolto[i] = STATI.sepolto.pausa;
      } else if (r === RIVELAZIONE && !this.rivelato[i]) {
        // una volta sola: sul Mietitore, colpito di continuo, le anime raddoppiavano all'infinito
        const R = STATI_CERTI.rivelazione;
        if (certi) { if (this.anime[i] >= R.da) this.anime[i] += Math.floor(this.anime[i] * R.anime * this.moltReazione); }
        else this.anime[i] *= REAZIONI.rivelazione.anime;
        this.rivelato[i] = 1;
      }
      return r;
    }
    if (aff === LUCE) this.sAbbagliato[i] = STATI.durata * this.durataStati;
    else if (aff === SACRO) this.sConsacrato[i] = STATI.durata * this.durataStati;
    else if (aff === OMBRA) this.sMaledetto[i] = STATI.durata * this.durataStati;
    else {
      this.sSepolto[i] = this.forza(TERRA) * resiste;
      this.pausaSepolto[i] = STATI.sepolto.pausa;
    }
    this.ultimoStato[i] = aff;
    this.marcato = true;
    this.storia[i] |= STORIA_STATO;
    return 0;
  }

  /**
   * Stormo del lutto: lasciando ora lo stato dell'affinità aff, il nemico i farebbe una reazione? (ha uno stato diverso
   * e, con gli Stati certi, non è in quiete; per la Terra non è nemmeno nella pausa del Sepolto). Non cambia niente.
   */
  reagisceCon(i: number, aff: number): boolean {
    if (this.salute[i] <= 0 || (INTERRUTTORI.statiCerti && this.quiete[i] > 0)) return false;
    const abb = this.sAbbagliato[i] > 0, cons = this.sConsacrato[i] > 0, mal = this.sMaledetto[i] > 0, sep = this.sSepolto[i] > 0;
    if (aff === TERRA) return (abb || cons || mal) && this.pausaSepolto[i] <= 0;
    if (sep) return true;
    if (aff === LUCE) return cons || mal;
    if (aff === SACRO) return abb || mal;
    return abb || cons;
  }

  /** Il nemico i è maledetto adesso? */
  maledetto(i: number): boolean {
    return this.sMaledetto[i] > 0;
  }

  /** Vanga del custode: può fermarlo adesso? Usa la stessa pausa del Sepolto. */
  puoFermareTerra(i: number): boolean {
    return this.pausaSepolto[i] <= 0;
  }

  /** Vanga del custode: lo ferma (Seth a metà) e per STATI.sepolto.pausa secondi non può essere fermato né sepolto di nuovo. */
  fermaTerra(i: number, secondi: number): void {
    this.ferma(i, secondi);
    this.pausaSepolto[i] = STATI.sepolto.pausa;
  }

  /**
   * Lucciola: il nemico i è dentro l'alone adesso? Restituisce true se è appena entrato e non è in pausa
   * (allora va abbagliato, e la pausa riparte).
   */
  entraNellAlone(i: number, dentro: boolean, pausa: number): boolean {
    const entra = dentro && !this.nellAlone[i] && this.pausaLucciola[i] <= 0;
    this.nellAlone[i] = dentro ? 1 : 0;
    if (entra) this.pausaLucciola[i] = pausa;
    return entra;
  }

  /** Il nemico i è fermo adesso (Sepolto, Interrato o fermato da Campana, Vanga, Martire)? Per il Selciato. */
  fermoOra(i: number): boolean {
    return this.sSepolto[i] > 0 || this.sInterrato[i] > 0 || this.fermo[i] > 0;
  }

  /** Il nemico i è consacrato adesso (Voto del Sacro: fa meno danno)? */
  consacratoOra(i: number): boolean {
    return this.sConsacrato[i] > 0;
  }

  /** Il nemico i è interrato (subisce di più)? */
  interrato(i: number): boolean {
    return this.sInterrato[i] > 0;
  }

  ferma(i: number, secondi: number): void {
    const s = secondi * (comeSeth(this.tipo[i]) ? STATI.mietitore.fermo : 1);
    if (s > this.fermo[i]) this.fermo[i] = s;
  }

  /** Avanza gli stati del nemico i (la maledizione toglie salute); restituisce true se è fermo. */
  private aggiornaStati(i: number, dt: number): boolean {
    if (this.sAbbagliato[i] > 0) this.sAbbagliato[i] -= dt;
    if (this.sConsacrato[i] > 0) this.sConsacrato[i] -= dt;
    if (this.pausaSepolto[i] > 0) this.pausaSepolto[i] -= dt;
    if (this.pausaLucciola[i] > 0) this.pausaLucciola[i] -= dt;
    if (this.sMaledetto[i] > 0) {
      this.sMaledetto[i] -= dt;
      const f = comeSeth(this.tipo[i]) ? STATI.mietitore.maledetto : this.elite[i] ? STATI.elite.maledetto : 1;
      const via = this.saluteMassima[i] * this.forza(OMBRA) * f * dt * (this.velo ? 1 - this.velo[i] : 1);
      this.dannoMaledizione += Math.min(via, Math.max(0, this.salute[i])); // per la simulazione: solo la salute tolta davvero
      if (this.salute[i] > 0 && this.salute[i] <= via) this.uccisore[i] = UCCISO_MALEDIZIONE;
      this.salute[i] -= via;
    }
    let fermo = false;
    if (this.sSepolto[i] > 0) {
      this.sSepolto[i] -= dt;
      fermo = true;
    }
    if (this.sInterrato[i] > 0) {
      this.sInterrato[i] -= dt;
      fermo = true;
      // Stati certi: se l'Interramento ha consumato l'Ombra, la maledizione continua al doppio
      if (this.interraTipo[i] === OMBRA) { // interraTipo è 0 senza la regola nuova
        const f = comeSeth(this.tipo[i]) ? STATI.mietitore.maledetto : this.elite[i] ? STATI.elite.maledetto : 1;
        const via = this.saluteMassima[i] * this.forza(OMBRA) * STATI_CERTI.interramento.maledettoOmbra * this.moltInterrato[i] * f * dt;
        this.dannoMaledizioneInterrata += Math.min(via, Math.max(0, this.salute[i]));
        if (this.salute[i] > 0 && this.salute[i] <= via) this.uccisore[i] = UCCISO_MALEDIZIONE;
        this.salute[i] -= via;
      }
    }
    if (this.quiete[i] > 0) this.quiete[i] -= dt;
    for (const r of this.ritmo) if (r[i] > 0) r[i] -= dt;
    if (this.pausaSfioro[i] > 0) this.pausaSfioro[i] -= dt;
    if (this.fermo[i] > 0) {
      this.fermo[i] -= dt;
      fermo = true;
    }
    if (this.ultimoStato[i] && this.sAbbagliato[i] <= 0 && this.sConsacrato[i] <= 0 && this.sMaledetto[i] <= 0 && this.sSepolto[i] <= 0) this.ultimoStato[i] = 0;
    return fermo;
  }

  /**
   * Rallenta il nemico i per qualche istante; resta il rallentamento più forte. Con tetto = true (nubi dell'Incensiere)
   * per quei secondi il rallentamento totale, Consacrato compreso, non supera DEVOZIONE.lentoMassimo.
   */
  rallenta(i: number, quanto: number, secondi: number, tetto = false): void {
    if (comeSeth(this.tipo[i])) quanto *= MIETITORE.rallentamento;
    if (this.lentoPer[i] <= 0 || quanto >= this.lento[i]) this.lento[i] = quanto;
    this.lentoPer[i] = Math.max(this.lentoPer[i], secondi);
    if (tetto) this.tettoPer[i] = Math.max(this.tettoPer[i], secondi);
  }

  /** Tira il nemico i verso (tx, ty) di passo pixel (bruti ed élite a metà, il Mietitore a un quarto). */
  attira(i: number, tx: number, ty: number, passo: number): void {
    const dx = tx - this.x[i];
    const dy = ty - this.y[i];
    const d = Math.hypot(dx, dy);
    if (d < 1) return;
    const f = comeSeth(this.tipo[i]) ? MIETITORE.attrazione : TIPI[this.tipo[i]].pesante || this.elite[i] ? ATTRAZIONE_PESANTI : 1;
    const p = Math.min(d, passo * f);
    this.x[i] += (dx / d) * p;
    this.y[i] += (dy / d) * p;
  }

  /** Toglie dal campo i nemici senza salute; per ognuno chiama muore(x, y, anime, categoria). */
  rimuoviMorti(muore: (x: number, y: number, anime: number, categoria: CategoriaNemico) => void): void {
    for (let i = this.numero - 1; i >= 0; i--) {
      if (this.salute[i] > 0) continue;
      const categoria = this.tipo[i] === ID_MIETITORE ? 'seth' : this.elite[i] ? 'elite' : 'comune';
      this.misuraMorte?.(i);
      muore(this.x[i], this.y[i] - this.raggio[i], this.anime[i], categoria);
      this.togli(i);
    }
  }

  /** Un'élite: un nemico normale potenziato, con un alone ambra. */
  nasciElite(secondi: number, gx: number, gy: number, mezzaL: number, mezzaA: number): void {
    if (this.numero >= CAPIENZA) return;
    const i = this.nasci(secondi, gx, gy, 0, 0, mezzaL, mezzaA);
    this.elite[i] = 1;
    this.salute[i] = this.saluteMassima[i] *= ELITE.salute * this.moltSaluteElite;
    this.danno[i] *= ELITE.danno;
    this.anime[i] *= ELITE.anime;
    this.raggio[i] *= ELITE.dimensione;
    this.velocita[i] *= ELITE.velocita;
    this.sprite[i].setScale(this.aspetto[this.tipo[i]].ingrandimento * ELITE.dimensione);
  }

  /** Il Mietitore; volta è 0 al primo arrivo, 1 al secondo (più resistente). */
  nasciMietitore(secondi: number, volta: number, gx: number, gy: number, mezzaL: number, mezzaA: number): void {
    if (this.numero >= CAPIENZA) return;
    const i = this.nasci(secondi, gx, gy, 0, 0, mezzaL, mezzaA, ID_MIETITORE);
    if (volta > 0) this.salute[i] = this.saluteMassima[i] *= MIETITORE.saluteSecondo;
    this.volta[i] = volta > 0 ? 1 : 0;
    this.fase[i] = 0;
    this.faseTempo[i] = this.camminata(i);
  }

  /**
   * Un'orda: quanti nemici del tipo dato in formazione (file di ORDE.perFila), appena fuori dallo schermo
   * nella direzione angolo; marciano compatti verso il giocatore e caricano quando sono vicini.
   */
  orda(secondi: number, tipo: number, quanti: number, angolo: number, gx: number, gy: number, mezzaL: number, mezzaA: number, cuneo = false): void {
    const b = this.bAttiva.indexOf(0);
    if (b < 0) return;
    const c = Math.cos(angolo);
    const sn = Math.sin(angolo);
    const bordo = Math.min(Math.abs(c) > 1e-6 ? mezzaL / Math.abs(c) : Infinity, Math.abs(sn) > 1e-6 ? mezzaA / Math.abs(sn) : Infinity);
    const spazio = NEMICI[tipo].raggio * ORDE.spazio;
    this.bAttiva[b] = 1;
    this.bSciolta[b] = 0;
    this.bMembri[b] = quanti;
    this.bX[b] = gx + c * (bordo + COMPARSA.margine);
    this.bY[b] = gy + sn * (bordo + COMPARSA.margine);
    this.bDX[b] = -c;
    this.bDY[b] = -sn;
    // attraversa tutto il campo e lo supera di tutta la sua profondità
    this.bResta[b] = 2 * (bordo + COMPARSA.margine) + (cuneo ? Math.sqrt(2 * quanti) * 0.8 : Math.ceil(quanti / ORDE.perFila)) * spazio;
    for (let k = 0; k < quanti && this.numero < CAPIENZA; k++) {
      const fila = Math.floor(k / ORDE.perFila);
      const inFila = Math.min(ORDE.perFila, quanti - fila * ORDE.perFila);
      // cuneo: un triangolo pieno con la punta verso di te (la riga r ha r + 1 nemici); muro: file una dietro l'altra
      const r = Math.floor((Math.sqrt(8 * k + 1) - 1) / 2), inRiga = k - (r * (r + 1)) / 2;
      const lato = cuneo ? (inRiga - r / 2) * spazio : (k % ORDE.perFila - (inFila - 1) / 2) * spazio; // lungo il fronte
      const dietro = cuneo ? r * spazio * 0.8 : fila * spazio; // più lontano da te
      const i = this.nasci(secondi, gx, gy, 0, 0, mezzaL, mezzaA, tipo);
      this.branco[i] = b + 1;
      this.daOrda[i] = 1;
      if (secondi >= ORDE.saluteDal * 60) this.salute[i] = this.saluteMassima[i] *= ORDE.salute;
      this.postoX[i] = -sn * lato + c * dietro;
      this.postoY[i] = c * lato + sn * dietro;
      this.x[i] = this.bX[b] + this.postoX[i];
      this.y[i] = this.bY[b] + this.postoY[i];
    }
  }

  /** Uno sciame di quanti nemici del tipo dato, in cerchio appena fuori dallo schermo, un po' più veloci. */
  sciame(secondi: number, tipo: number, quanti: number, gx: number, gy: number, mezzaL: number, mezzaA: number): void {
    for (let k = 0; k < quanti && this.numero < CAPIENZA; k++) {
      const i = this.nasci(secondi, gx, gy, 0, 0, mezzaL, mezzaA, tipo);
      const ang = (k / quanti) * Math.PI * 2;
      if (secondi >= ORDE.saluteDal * 60) this.salute[i] = this.saluteMassima[i] *= ORDE.salute;
      this.anello[i] = 1;
      this.x[i] = gx + Math.cos(ang) * (mezzaL + COMPARSA.margine);
      this.y[i] = gy + Math.sin(ang) * (mezzaA + COMPARSA.margine);
      this.velocita[i] *= ORDE.velocitaAnello;
    }
  }

  /** Quanto sta in alto la cima dello sprite del nemico i, in pixel di gioco dai piedi (le élite sono più grandi). */
  altezza(i: number): number {
    return this.aspetto[this.tipo[i]].testa * (this.elite[i] ? ELITE.dimensione : 1);
  }

  /** Il Mietitore in campo (−1 se non c'è). */
  mietitore(): number {
    for (let i = 0; i < this.numero; i++) if (this.tipo[i] === ID_MIETITORE) return i;
    return -1;
  }

  /** Riempie il campo di nemici in un colpo: per la prova delle prestazioni. */
  riempi(quanti: number, secondi: number, gx: number, gy: number, mezzaL: number, mezzaA: number): void {
    while (this.numero < Math.min(quanti, CAPIENZA)) this.nasci(secondi, gx, gy, 0, 0, mezzaL, mezzaA);
  }

  /** Disegna: posizioni arrotondate al pixel, profondità secondo i piedi, niente disegno fuori schermo; (gx, gy) è il personaggio. */
  disegna(cam: Phaser.Cameras.Scene2D.Camera, margine: number, gx: number, gy: number): void {
    const sx = cam.scrollX - margine;
    const sy = cam.scrollY - margine;
    const ex = cam.scrollX + cam.width + margine;
    const ey = cam.scrollY + cam.height + margine * 2;
    this.simboli.inizio();
    const chiaro = Math.round(255 * COLPI.lampoNemicoPesanti) * 0x010101; // grigio da aggiungere ai pesanti colpiti
    const posti = this.brutiStato.length;
    let seth = -1, elite = 0, bruti = 0;
    for (let i = 0; i < this.numero; i++) {
      const s = this.sprite[i];
      const x = Math.round(this.x[i]);
      const y = Math.round(this.y[i]);
      const visibile = x > sx && x < ex && y > sy && y < ey;
      s.setVisible(visibile);
      if (!visibile) continue;
      s.setPosition(x, y).setDepth(y).setFlipX(this.versoSinistra[i] === 1);
      const pesante = this.elite[i] === 1 || this.tipo[i] === ID_MIETITORE || TIPI[this.tipo[i]].pesante;
      if (this.lampo[i] > 0 && pesante) {
        // bruti, élite e Seth colpiti si schiariscono e basta: la sagoma resta visibile
        s.setTint(chiaro).setTintMode(Phaser.TintModes.ADD);
      } else if (this.lampo[i] > 0 || (this.fase[i] === 1 && Math.floor(this.faseTempo[i] * 10) % 2 === 0)) {
        // colpito: bianco; il Mietitore che sta per scattare pulsa di rosso
        s.setTint(this.lampo[i] > 0 ? 0xffffff : 0xc2412d).setTintMode(Phaser.TintModes.FILL);
      } else if (this.elite[i]) {
        s.setTint(ELITE.alone).setTintMode(Phaser.TintModes.ADD);
      } else if (s.tintMode !== Phaser.TintModes.MULTIPLY) {
        s.clearTint();
      }
      // lo stato si legge dal simbolo solo su bruti, élite e Seth; sui comuni non si mostra
      if (!pesante || !this.statoDaMostrare(i)) continue;
      if (this.tipo[i] === ID_MIETITORE) seth = i;
      else if (this.elite[i]) {
        if (elite < posti) this.eliteStato[elite++] = i;
      } else {
        const d = (x - gx) * (x - gx) + (y - gy) * (y - gy);
        if (bruti === posti && (!posti || d >= this.distanzaStato[bruti - 1])) continue;
        let k = bruti < posti ? bruti++ : posti - 1;
        for (; k > 0 && this.distanzaStato[k - 1] > d; k--) {
          this.distanzaStato[k] = this.distanzaStato[k - 1];
          this.brutiStato[k] = this.brutiStato[k - 1];
        }
        this.distanzaStato[k] = d;
        this.brutiStato[k] = i;
      }
    }
    // precedenza: prima Seth, poi le élite, poi i bruti più vicini; oltre il massimo non si disegnano
    if (seth >= 0) this.mostraSimbolo(seth);
    for (let k = 0; k < elite; k++) this.mostraSimbolo(this.eliteStato[k]);
    for (let k = 0; k < bruti; k++) this.mostraSimbolo(this.brutiStato[k]);
    this.simboli.fine();
  }

  /** L'affinità da mostrare sul nemico i (0 = nessuna); l'Interramento è la lapide, come Sepolto. */
  private statoDaMostrare(i: number): number {
    return this.ultimoStato[i] || (this.sInterrato[i] > 0 ? TERRA : 0);
  }

  private mostraSimbolo(i: number): void {
    this.simboli.mostra(this.statoDaMostrare(i), Math.round(this.x[i]), Math.round(this.y[i]) - this.aspetto[this.tipo[i]].testa);
  }

  private nasci(secondi: number, gx: number, gy: number, dirX: number, dirY: number, mezzaL: number, mezzaA: number, tipoScelto = -1): number {
    const i = this.numero++;
    const t = tipoScelto >= 0 ? tipoScelto : this.scegliTipo(secondi);
    const tipo = NEMICI[t];
    const m = secondi / 60;
    this.tipo[i] = t;
    if (t === ID_BRUTO) this.bruti++;
    this.id[i] = this.prossimoId++;
    this.natoA[i] = secondi;
    this.entratoA[i] = -1;
    this.storia[i] = this.uccisore[i] = 0;
    this.segno[i] = 0;
    this.raggio[i] = tipo.raggio;
    const oltre = Math.max(0, m - DIFFICOLTA.saluteDopo);
    this.salute[i] = this.saluteMassima[i] = tipo.salute * (1 + DIFFICOLTA.salutePerMinuto * m + DIFFICOLTA.saluteAccelera * oltre * oltre);
    this.anime[i] = tipo.anime;
    this.elite[i] = this.anello[i] = 0;
    this.fase[i] = this.mossa[i] = this.volta[i] = this.branco[i] = this.daOrda[i] = 0;
    this.fianco[i] = (this.caso.numero() < 0.5 ? -1 : 1) * (IA.accerchia.angolo[0] + this.caso.numero() * (IA.accerchia.angolo[1] - IA.accerchia.angolo[0]));
    this.danno[i] = tipo.danno * (1 + DIFFICOLTA.dannoPerMinuto * m);
    this.velocita[i] = tipo.velocita * (1 + (this.caso.numero() * 2 - 1) * DIFFICOLTA.variazioneVelocita);
    this.respintaX[i] = this.respintaY[i] = this.lentoPer[i] = this.tettoPer[i] = this.lampo[i] = this.pausaLampo[i] = this.pausaFalce[i] = this.pausaNube[i] = this.pausaPozza[i] = 0;
    this.sAbbagliato[i] = this.sConsacrato[i] = this.sMaledetto[i] = this.sSepolto[i] = this.sInterrato[i] = this.pausaSepolto[i] = this.fermo[i] = this.pausaLucciola[i] = 0;
    this.ultimoStato[i] = this.rivelato[i] = this.nellAlone[i] = this.interraTipo[i] = 0;
    this.quiete[i] = this.pausaSfioro[i] = this.segnoCorvo[i] = this.lutto[i] = 0;
    for (const r of this.ritmo) r[i] = 0;
    this.moltInterrato[i] = 1;
    this.posiziona(i, gx, gy, dirX, dirY, mezzaL, mezzaA);

    const a = this.aspetto[t];
    const s = this.sprite[i];
    s.setTexture(tipo.sprite).setOrigin(0.5, a.piedi).setScale(a.ingrandimento).setActive(true).clearTint();
    const anim = s.scene.anims.get(`${tipo.sprite}:walk`);
    if (anim) s.play({ key: anim.key, startFrame: this.caso.intero(0, anim.frames.length - 1) });
    return i;
  }

  /** Movimento del Mietitore; restituisce true se ha già mosso lui (preavviso, mossa, pausa dopo la mossa). */
  private muoviMietitore(i: number, dt: number, dx: number, dy: number, d: number, gx: number, gy: number, secondi: number): boolean {
    this.faseTempo[i] -= dt;
    if (this.faseTempo[i] <= 0) {
      if (this.fase[i] === 0) this.preparaMossa(i, dx, dy, d, gx, gy);
      else if (this.fase[i] === 1) this.faiMossa(i, dx, dy, d, secondi, gx, gy);
      else {
        this.fase[i] = 0;
        this.faseTempo[i] = this.camminata(i);
        this.sprite[i].play(`${NEMICI[ID_MIETITORE].sprite}:walk`, true);
      }
    }
    if (this.fase[i] === 1) return true;
    if (this.fase[i] === 2) {
      if (this.mossa[i] === SCATTO) {
        const v = this.velocita[i] * MIETITORE.velocitaScatto;
        this.x[i] += this.scattoX[i] * v * dt;
        this.y[i] += this.scattoY[i] * v * dt;
        this.versoSinistra[i] = this.scattoX[i] < 0 ? 1 : 0;
      }
      return true;
    }
    return false;
  }

  /** Secondi di cammino prima della prossima mossa (meno per il Mietitore del minuto 10). */
  private camminata(i: number): number {
    const c = MIETITORE.cammina[0] + this.caso.numero() * (MIETITORE.cammina[1] - MIETITORE.cammina[0]);
    return this.volta[i] ? c * MIETITORE.camminaSecondo : c;
  }

  /** Sceglie una mossa e mostra il preavviso: pulsa di rosso, e per falciata e chiamata compaiono i cerchi a terra. */
  private preparaMossa(i: number, dx: number, dy: number, d: number, gx: number, gy: number): void {
    let totale = 0;
    for (const p of this.pesoMosse) totale += p;
    let r = this.caso.numero() * totale;
    let m = 0;
    while (m < MOSSE.length - 1 && (r -= this.pesoMosse[m]) >= 0) m++;
    this.mossa[i] = m;
    this.fase[i] = 1;
    this.sprite[i].play(`${NEMICI[ID_MIETITORE].sprite}:special`, true);
    const forza = this.danno[i] / NEMICI[ID_MIETITORE].danno; // il danno delle mosse cresce con il tempo come il suo
    if (m === SCATTO) {
      this.faseTempo[i] = MIETITORE.carica;
      this.scattoX[i] = d > 0.5 ? dx / d : 1; // scatterà verso dove sei adesso
      this.scattoY[i] = d > 0.5 ? dy / d : 0;
    } else if (m === FALCIATA) {
      const f = MIETITORE.falciata;
      this.faseTempo[i] = f.carica;
      this.minacce.area(this.x[i], this.y[i], f.raggio, f.carica, f.danno * forza);
    } else if (m === FALCI) {
      this.faseTempo[i] = MIETITORE.falci.carica;
    } else {
      const c = MIETITORE.chiamata;
      this.faseTempo[i] = c.carica;
      const giro = this.caso.numero() * Math.PI * 2;
      for (let k = 0; k < c.quanti; k++) {
        const a = giro + (k / c.quanti) * Math.PI * 2;
        this.chiamataX[k] = gx + Math.cos(a) * c.distanza;
        this.chiamataY[k] = gy + Math.sin(a) * c.distanza;
        this.minacce.area(this.chiamataX[k], this.chiamataY[k], NEMICI[ID_CHIAMATA].raggio * 1.4, c.carica, 0);
      }
    }
  }

  /** Allo scadere del preavviso: scatta, lancia le falci o fa uscire i morti (la falciata colpisce da sola). */
  private faiMossa(i: number, dx: number, dy: number, d: number, secondi: number, gx: number, gy: number): void {
    this.fase[i] = 2;
    const m = this.mossa[i];
    this.faseTempo[i] = m === SCATTO ? MIETITORE.scatto : MIETITORE.riprende;
    if (m === FALCI) {
      const f = MIETITORE.falci;
      const forza = this.danno[i] / NEMICI[ID_MIETITORE].danno;
      const verso = d > 0.5 ? Math.atan2(dy, dx) : 0;
      for (let k = 0; k < f.quante; k++) {
        const a = verso + (f.quante > 1 ? k / (f.quante - 1) - 0.5 : 0) * f.ventaglio;
        this.minacce.falce(this.x[i], this.y[i], Math.cos(a) * f.velocita, Math.sin(a) * f.velocita, f.raggio, f.danno * forza, f.durata);
      }
    } else if (m === CHIAMATA) {
      for (let k = 0; k < MIETITORE.chiamata.quanti && this.numero < CAPIENZA; k++) {
        const n = this.nasci(secondi, gx, gy, 0, 0, 0, 0, ID_CHIAMATA);
        this.x[n] = this.chiamataX[k];
        this.y[n] = this.chiamataY[k];
      }
    }
  }

  // ——— Gioco a stanze ———

  /** Array lunghi CAPIENZA che devono seguire i nemici quando cambiano posto (i dati propri del gioco a stanze). */
  registraCampi(...array: (Float32Array | Uint8Array)[]): void {
    this.campiExtra.push(...array);
  }

  /** Fa nascere un nemico del tipo t nel punto (x, y), con salute e danno del suo tipo (niente difficoltà del survivor). */
  nasciStanza(t: number, x: number, y: number, salute: number): number {
    const i = this.numero++;
    const tipo = TIPI[t];
    this.tipo[i] = t;
    this.id[i] = this.prossimoId++;
    this.natoA[i] = this.tempo;
    this.entratoA[i] = -1;
    this.storia[i] = this.uccisore[i] = this.segno[i] = 0;
    this.raggio[i] = tipo.raggio;
    this.salute[i] = this.saluteMassima[i] = salute;
    this.anime[i] = 0;
    this.elite[i] = this.anello[i] = 0;
    this.fase[i] = this.mossa[i] = this.volta[i] = this.branco[i] = this.daOrda[i] = 0;
    this.fianco[i] = 0;
    this.danno[i] = tipo.danno;
    this.velocita[i] = 0;
    this.respintaX[i] = this.respintaY[i] = this.lentoPer[i] = this.tettoPer[i] = this.lampo[i] = this.pausaLampo[i] = this.pausaFalce[i] = this.pausaNube[i] = this.pausaPozza[i] = 0;
    this.sAbbagliato[i] = this.sConsacrato[i] = this.sMaledetto[i] = this.sSepolto[i] = this.sInterrato[i] = this.pausaSepolto[i] = this.fermo[i] = this.pausaLucciola[i] = 0;
    this.ultimoStato[i] = this.rivelato[i] = this.nellAlone[i] = this.interraTipo[i] = 0;
    this.quiete[i] = this.pausaSfioro[i] = this.segnoCorvo[i] = this.lutto[i] = 0;
    for (const r of this.ritmo) r[i] = 0;
    this.moltInterrato[i] = 1;
    this.x[i] = x;
    this.y[i] = y;
    this.versoSinistra[i] = 0;
    const a = this.aspetto[t], s = this.sprite[i];
    s.setTexture(tipo.sprite).setOrigin(0.5, a.piedi).setScale(a.ingrandimento).setActive(true).clearTint().setAngle(0);
    const anim = s.scene.anims.get(`${tipo.sprite}:walk`);
    if (anim) s.play({ key: anim.key, startFrame: 0 });
    return i;
  }

  /**
   * Un passo della parte comune nel gioco a stanze: tempi, stati (la maledizione toglie salute), spinte, griglia e
   * separazione. (gx, gy) il personaggio, mezzaL e mezzaA metà del campo visibile. In fermi[i] scrive 1 se il nemico è
   * fermo per uno stato (sepolto, interrato, fermato). Chi ha la salute a zero non si muove e non spinge.
   */
  aggiornaStanza(dt: number, gx: number, gy: number, mezzaL: number, mezzaA: number, fermi: Uint8Array): void {
    this.gx = gx;
    this.gy = gy;
    this.vistaL = mezzaL;
    this.vistaA = mezzaA;
    this.tempo += dt;
    const frena = Math.exp(-COLPI.attrito * dt);
    for (let i = 0; i < this.numero; i++) {
      if (this.lentoPer[i] > 0) this.lentoPer[i] -= dt;
      if (this.tettoPer[i] > 0) this.tettoPer[i] -= dt;
      if (this.lampo[i] > 0) this.lampo[i] -= dt;
      if (this.pausaLampo[i] > 0) this.pausaLampo[i] -= dt;
      if (this.pausaFalce[i] > 0) this.pausaFalce[i] -= dt;
      if (this.pausaNube[i] > 0) this.pausaNube[i] -= dt;
      if (this.pausaPozza[i] > 0) this.pausaPozza[i] -= dt;
      fermi[i] = this.aggiornaStati(i, dt) ? 1 : 0;
      this.x[i] += this.respintaX[i] * dt;
      this.y[i] += this.respintaY[i] * dt;
      this.respintaX[i] *= frena;
      this.respintaY[i] *= frena;
    }
    this.griglia.svuota();
    for (let i = 0; i < this.numero; i++) this.griglia.inserisci(i, this.x[i], this.y[i]);
    for (let i = 0; i < this.numero; i++) {
      if (TIPI[this.tipo[i]].attraversa || this.salute[i] <= 0) continue;
      this.corrente = i;
      this.griglia.vicini(this.x[i], this.y[i], this.spingi);
    }
  }

  /** Quanto si muove il nemico i rispetto alla sua velocità piena: rallentamenti e Consacrato (0 = fermo). */
  fattoreVelocita(i: number, fermo: boolean): number {
    if (fermo) return 0;
    let f = this.lentoPer[i] > 0 ? 1 - this.lento[i] : 1;
    if (this.sConsacrato[i] > 0) f *= 1 - this.forza(SACRO);
    if (this.tettoPer[i] > 0) f = Math.max(f, 1 - DEVOZIONE.lentoMassimo);
    return f;
  }

  /** Il nemico i è stato colpito da poco (lampo bianco). */
  inLampo(i: number): boolean {
    return this.lampo[i] > 0;
  }

  /** L'ingrandimento dello sprite del nemico i (come alla nascita). */
  ingrandimentoDi(i: number): number {
    return this.aspetto[this.tipo[i]].ingrandimento;
  }

  /** Lo sprite del nemico i (il gioco a stanze lo ritocca dopo disegna(): avvisi, schiacciamento, a terra). */
  spriteDi(i: number): Phaser.GameObjects.Sprite {
    return this.sprite[i];
  }

  /** Toglie il nemico i dal campo (gioco a stanze: battuto per davvero, o la stanza si svuota). */
  togliStanza(i: number): void {
    this.togli(i);
  }

  /** Toglie dal campo il nemico i spostando l'ultimo al suo posto (con il suo sprite). */
  private togli(i: number): void {
    if (this.tipo[i] === ID_BRUTO) this.bruti--;
    const u = --this.numero;
    const s = this.sprite[i];
    s.stop();
    s.setVisible(false).setActive(false);
    if (i === u) return;
    for (const a of this.campi) a[i] = a[u];
    for (const a of this.campiExtra) a[i] = a[u];
    this.tipo[i] = this.tipo[u];
    this.elite[i] = this.elite[u];
    this.anello[i] = this.anello[u];
    this.daOrda[i] = this.daOrda[u];
    this.fase[i] = this.fase[u];
    this.mossa[i] = this.mossa[u];
    this.volta[i] = this.volta[u];
    this.branco[i] = this.branco[u];
    this.ultimoStato[i] = this.ultimoStato[u];
    this.rivelato[i] = this.rivelato[u];
    this.interraTipo[i] = this.interraTipo[u];
    this.nellAlone[i] = this.nellAlone[u];
    this.id[i] = this.id[u];
    this.storia[i] = this.storia[u];
    this.uccisore[i] = this.uccisore[u];
    this.segno[i] = this.segno[u];
    this.versoSinistra[i] = this.versoSinistra[u];
    this.sprite[i] = this.sprite[u];
    this.sprite[u] = s;
  }

  /** Mette il nemico i appena fuori dallo schermo: a caso, o davanti al giocatore se si sta muovendo. */
  private posiziona(i: number, gx: number, gy: number, dirX: number, dirY: number, mezzaL: number, mezzaA: number): void {
    const angolo = dirX || dirY
      ? Math.atan2(dirY, dirX) + (this.caso.numero() * 2 - 1) * COMPARSA.ventaglio
      : this.caso.numero() * Math.PI * 2;
    const c = Math.cos(angolo);
    const s = Math.sin(angolo);
    // distanza dal centro al bordo dello schermo in quella direzione, più il margine
    const bordo = Math.min(Math.abs(c) > 1e-6 ? mezzaL / Math.abs(c) : Infinity, Math.abs(s) > 1e-6 ? mezzaA / Math.abs(s) : Infinity);
    const d = bordo + COMPARSA.margine;
    this.x[i] = gx + c * d;
    this.y[i] = gy + s * d;
  }

  private scegliTipo(secondi: number): number {
    const riga = COPIONE[Math.min(COPIONE.length - 1, Math.floor(secondi / 60))];
    let totale = 0;
    for (const t of NEMICI) totale += riga[t.id] ?? 0;
    let r = this.caso.numero() * totale, scelto = 0;
    for (let t = 0; t < NEMICI.length; t++) {
      r -= riga[NEMICI[t].id] ?? 0;
      if (r < 0) {
        scelto = t;
        break;
      }
    }
    if (scelto !== ID_BRUTO || this.bruti < DIFFICOLTA.brutiMassimi) return scelto;
    // troppi bruti: al loro posto il nemico principale del minuto
    let principale = 0, peso = -1;
    for (let t = 0; t < NEMICI.length; t++) {
      const p = t === ID_BRUTO ? -1 : riga[NEMICI[t].id] ?? 0;
      if (p > peso) {
        peso = p;
        principale = t;
      }
    }
    return principale;
  }

  private separa(j: number): void {
    const i = this.corrente;
    if (j === i || TIPI[this.tipo[j]].attraversa) return;
    const dx = this.x[i] - this.x[j];
    const dy = this.y[i] - this.y[j];
    const minima = (this.raggio[i] + this.raggio[j]) * SEPARAZIONE.tolleranza;
    const d2 = dx * dx + dy * dy;
    if (d2 >= minima * minima) return;
    const d = Math.sqrt(d2);
    if (d < 0.01) {
      this.x[i] += i < j ? -0.5 : 0.5; // sovrapposti esattamente: li scosta un poco
      return;
    }
    const spinta = ((minima - d) / d) * SEPARAZIONE.forza * 0.5;
    this.x[i] += dx * spinta;
    this.y[i] += dy * spinta;
  }
}
