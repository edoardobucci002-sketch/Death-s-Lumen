/*
 * Nemici del gioco a stanze: il Ricaduto e il Cantore, e i grumi di Lumen spento del Cantore, che ti cercano per un attimo
 * e contro il muro, o su di te, scoppiano in una pozza di cera che ferisce chi ci passa sopra.
 * I nemici vivono nella Orda del survivor (src/sistema/orda.ts), così gli Echi, gli stati e le reazioni li toccano come
 * nel survivor; qui c'è il loro «cervello»: comparsa, camminata, avviso, attacco, a terra. Ogni attacco ha un avviso a terra
 * (lo spicchio rosso del graffio che si riempie, la linea arancione del canto) e lascia spazio alla schivata perfetta, che
 * dà la Grazia: uscire dallo spicchio all'ultimo istante, farsi sfiorare da un grumo.
 * Quiete: dopo un colpo, per un attimo la stessa arma a mano (Lanterna, Cerchio di luce) non ferisce più quel nemico.
 * Il Ricaduto battuto resta sempre a terra un attimo, intoccabile; poi a volte si rialza (una volta sola).
 * Animazioni (dal 14/11, se lo sprite ha i tag): l'avviso è la prima metà di «attack», stirata sulla durata dell'avviso, così
 * il colpo cade nell'istante del danno; la seconda metà scorre nel recupero. Battuto, «death»; il Ricaduto che si rialza la
 * fa al contrario; il Cantore la fa e poi sparisce. Senza i tag: tremolio, steso e scuro, come prima.
 * Impatto della Lanterna: il nemico colpito diventa bianco, si ferma un attimo (fermo d'impatto), si schiaccia e sprizza
 * scintille (il bianco è quello del survivor, ma dura NEMICI_STANZA.lampo: abbastanza da vederlo).
 * Chi è sepolto, interrato o fermato da uno stato non fa niente, nemmeno l'avviso: il suo attacco aspetta.
 * Tutto in array preparati all'inizio (niente allocazioni nel ciclo di gioco); la logica è separata dal disegno.
 * Posizioni ai piedi, in pixel di gioco. Numeri in NEMICI_STANZA e ONDATA (src/data/stanze.ts).
 */
import { DONI_MOSAICI } from '../data/mosaici';
import { ELITE_STANZE } from '../data/ricompense';
import Phaser from 'phaser';
import { COMBATTIMENTO_STANZA, GRAZIA_STANZA, IMPATTO, NEMICI_STANZA, ONDATA } from '../data/stanze';
import { Ombre } from './ombre';
import { PROFONDITA, type Effetti } from './effetti';
import { MISURA, areaCamminabile } from './stanza';
import type { Caso } from './caso';
import type { Impatto } from './impatto';
import { suona } from './audio';
import { CAPIENZA, ID_CAMPANARO, ID_CANTORE, ID_PORTABARA, ID_PREFICA, ID_RICADUTO, ID_SETH, ID_SPARGICENERE, Orda } from './orda';
import { NemiciMondo1, STATO_MONDO1 } from './nemici-mondo1';
import { NEMICI_MONDO1 } from '../data/nemici-mondo1';
import type { Ondata } from '../data/stanze';
import { Campanaro } from './campanaro';
import { CAMPANARO } from '../data/campanaro';
import { Seth } from './seth';
import { SETH } from '../data/seth';
import { Minacce } from './minacce';
import { NUMERI_UNIONI_STANZE } from '../data/unioni-stanze';

export const TIPI_STANZA = ['ricaduto', 'cantore', 'portabara', 'spargicenere', 'prefica'] as const;
export type TipoStanza = (typeof TIPI_STANZA)[number];

/** Cosa sta facendo un nemico. */
export const STATO = { cammina: 1, avviso: 2, recupero: 3, aTerra: 4 } as const;

/** Le armi a mano, ognuna con la sua Quiete. */
const MAX_POLVERE = 48; // granelli di polvere di Midollo Splendente al massimo (1 s di corsa veloce)
const BAYER_POLVERE = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; // retino per far sparire i granelli

export const FONTE = { lanterna: 0, abilita: 1, midollo: 2, brace: 3 } as const; // midollo: un cieco che ne colpisce un altro (Midollo Splendente)

const MAX_COMPARSE = ONDATA.massimo;
const MAX_GRUMI = 16;
const MAX_POZZE = 16;
const MAX_OMBRE = 64; // ombre dei nemici disegnate insieme (oltre, i nemici restano senza)
const P = NEMICI_STANZA.pozza;
const R = NEMICI_STANZA.ricaduto;
const C = NEMICI_STANZA.cantore;
const colore = (h: string): number => parseInt(h.slice(1), 16);
// i nemici che nascono dalle ondate, nell'ordine di TIPI_STANZA: tipo della Orda, sprite e salute (i capi a parte)
const N1 = NEMICI_MONDO1;
const ID_DI = [ID_RICADUTO, ID_CANTORE, ID_PORTABARA, ID_SPARGICENERE, ID_PREFICA];
const SALUTE_DI = [R.salute, C.salute, N1.portabara.salute, N1.spargicenere.salute, N1.prefica.salute];
const SPRITE_DI = [R.sprite, C.sprite, N1.portabara.sprite, N1.spargicenere.sprite, N1.prefica.sprite];
// i codici delle comparse: 0–4 i nemici delle ondate (indice in TIPI_STANZA), poi i capi
const K_CAMPANARO = 10, K_SETH = 11;
/** L'indice in TIPI_STANZA del tipo della Orda t (−1 per i capi). */
const kDi = (t: number): number => ID_DI.indexOf(t);
/** La salute di partenza di un nemico delle ondate (senza élite). */
export const saluteDi = (t: TipoStanza): number => SALUTE_DI[TIPI_STANZA.indexOf(t)];

export class NemiciStanza {
  /** La Orda che tiene i nemici: la usano anche le armi automatiche. */
  readonly orda: Orda;
  // dati propri del gioco a stanze, uno per posto della Orda: seguono i nemici quando cambiano posto (registraCampi)
  readonly stato = new Uint8Array(CAPIENZA);
  readonly tempo = new Float32Array(CAPIENZA); // secondi alla fine dello stato (avviso, recupero, a terra)
  readonly dirX = new Float32Array(CAPIENZA); // direzione dell'attacco, decisa all'inizio dell'avviso
  readonly dirY = new Float32Array(CAPIENZA);
  private ricarica = new Float32Array(CAPIENZA); // Cantore: secondi prima di poter cantare
  private rinato = new Uint8Array(CAPIENZA); // Ricaduto: è già tornato in vita una volta
  private dentro = new Float32Array(CAPIENZA); // secondi al graffio l'ultima volta che il personaggio era nello spicchio
  private colpo = new Float32Array(CAPIENZA); // il graffio appena scattato, da disegnare pieno per un attimo
  private quieteLanterna = new Float32Array(CAPIENZA);
  private quieteAbilita = new Float32Array(CAPIENZA);
  private fermo = new Float32Array(CAPIENZA); // fermo d'impatto: il nemico non fa niente
  private cieco = new Float32Array(CAPIENZA); // Lama di luce: secondi di cecità rimasti (gli attacchi sbagliano la mira)
  private schiaccia = new Float32Array(CAPIENZA); // secondi di schiacciamento rimasti (solo disegno)
  private bianco = new Float32Array(CAPIENZA); // secondi in cui resta bianco dopo un colpo della Lanterna
  private verso = new Uint8Array(CAPIENZA); // 1 = guarda a sinistra
  private rialza = new Float32Array(CAPIENZA); // secondi di «death» al contrario rimasti (il Ricaduto che si rialza)
  private braceT = new Float32Array(CAPIENZA); // Brace nel petto: secondi alla prossima bruciatura del Ricaduto a terra
  /** Brace nel petto (dono del mosaico, 19/11): danno di ogni bruciatura intorno ai Ricaduti a terra (0 = senza il dono). */
  brace = 0;
  bruciature = 0; // per il LAB e le prove: bruciature che hanno preso qualcuno
  /** Il danno restituito dall'ultimo aggiorna viene da un capo (Corona incrinata, 19/11). */
  daCapo = false;
  private risorge = new Uint8Array(CAPIENZA); // 1 = il Ricaduto a terra si rialzerà (deciso quando cade: la crepa pulsa)
  // fotogrammi e durate (secondi) di attack e death per tipo, presi dalle animazioni dello sprite (null se mancano)
  private readonly mosse: ({ attacco: Mossa | null; morte: Mossa | null; rinascita: Mossa | null })[] = [];
  private fermi = new Uint8Array(CAPIENZA); // fermo per uno stato (lo scrive la Orda)
  // comparse: il segno a terra dove sta per arrivare un nemico (non è ancora nella Orda: le armi non lo toccano)
  comparse = 0;
  private cTipo = new Uint8Array(MAX_COMPARSE);
  private cX = new Float32Array(MAX_COMPARSE);
  private cY = new Float32Array(MAX_COMPARSE);
  private cTempo = new Float32Array(MAX_COMPARSE);
  grumi = 0;
  readonly gX = new Float32Array(MAX_GRUMI);
  readonly gY = new Float32Array(MAX_GRUMI);
  readonly gVX = new Float32Array(MAX_GRUMI); // velocità dei grumi (le legge anche il bot)
  readonly gVY = new Float32Array(MAX_GRUMI);
  private gSfiorato = new Uint8Array(MAX_GRUMI);
  private gCieco = new Uint8Array(MAX_GRUMI); // lanciato da un Cantore cieco: non ti cerca
  private gOrigine = new Uint32Array(MAX_GRUMI); // l'id del Cantore che l'ha lanciato (per accecarlo se lo schivi)
  private gVita = new Float32Array(MAX_GRUMI); // secondi da quando è partito (cerca solo all'inizio)
  // dove si disegna appena sputato, rispetto al punto a terra: scostamento in orizzontale e altezza (la bocca del Cantore)
  private gBX = new Float32Array(MAX_GRUMI);
  private gBH = new Float32Array(MAX_GRUMI);
  // pozze di cera a terra: dove, e quanti secondi restano
  pozze = 0;
  readonly pX = new Float32Array(MAX_POZZE);
  readonly pY = new Float32Array(MAX_POZZE);
  private pTempo = new Float32Array(MAX_POZZE);
  private gSprite: Phaser.GameObjects.Image[] = [];
  private pSprite: Phaser.GameObjects.Image[] = []; // le pozze di cera (effetto pixelfx), se il foglio c'è
  private pFotogrammi = 0;
  private terra: Phaser.GameObjects.Graphics; // avvisi e comparse a terra (sotto i nemici)
  private readonly ombre: Ombre; // le ombre a terra dei nemici in campo
  private sopra: Phaser.GameObjects.Graphics; // barre della salute
  private sopraBuio: Phaser.GameObjects.Graphics; // i bordi degli avvisi del Campanaro: si vedono anche nel buio
  private orologio = 0;
  schivate = 0; // schivate perfette da quando la scena le ha lette (le rimette a 0)
  uccisi = 0; // nemici battuti per davvero (per il LAB e le prove)
  /** Stanze d'élite (4/12): la salute dei Ricaduti e dei Cantori che nascono è moltiplicata per questo (0: non d'élite). */
  saluteElite = 0;
  /** Un nemico è battuto per davvero, in (x, y): la scena lascia le Lacrime di Lumen (4/12). */
  battuto: (x: number, y: number, tipo: number, elite: boolean) => void = () => {};
  rinascite = 0; // Ricaduti tornati in vita
  /** LAB: forza la rinascita del Ricaduto (null = la probabilità normale). */
  rinascitaForzata: boolean | null = null;
  /** LAB: il fermo d'impatto acceso o spento. */
  fermoImpatto = true;
  /** Lama di luce: cecità, sviamento in gradi e raggio di diffusione (0 = niente Lama); li imposta la scena dall'arsenale. */
  lama: { durata: number; sviamento: number; raggio: number } | null = null;
  /** Midollo Splendente (Unione dell'Abbacinio, 19/11): i ciechi si colpiscono tra loro. La scena lo aggiorna a ogni passo. */
  midollo = false;
  /** Nemici accecati dalla Lama (per il LAB e le prove). */
  accecati = 0;
  /** Nemici accecati dalla polvere di Midollo Splendente (per il LAB e le simulazioni). */
  accecatiPolvere = 0;
  // Midollo Splendente (effetto del 19/11): la scia di polvere luminosa che lasci camminando, granelli a terra con la loro età
  private polX = new Float32Array(MAX_POLVERE);
  private polY = new Float32Array(MAX_POLVERE);
  private polEta = new Float32Array(MAX_POLVERE);
  private granelli = 0;
  private polUltX = NaN;
  private polUltY = NaN;
  private pausaPolvere = new Float32Array(CAPIENZA); // secondi in cui la polvere non può accecare di nuovo quel nemico
  /** Il Campanaro, mini-boss del Mondo 1 (17/11): una sola istanza, in campo quando la Orda ha un nemico del suo tipo. */
  readonly capo = new Campanaro();
  /** Portabara, Spargicenere e Prefica (4/12): il loro modo di muoversi e di attaccare, e i cerchi di cenere. */
  readonly mondo1: NemiciMondo1;
  /** Il Campanaro battuto (per il percorso, il LAB e le prove). */
  capiBattuti = 0;
  /** Seth, Boss del Mondo 1 (18/11): una sola istanza, in campo quando la Orda ha un nemico del suo tipo. */
  readonly seth = new Seth();
  /** Seth battuto (per il percorso, il LAB e le prove). */
  sethBattuto = 0;
  private finisciTutti = false; // il Campanaro è battuto: i Ricaduti della Chiamata se ne vanno con lui
  /** Il raggio del corpo del personaggio, per i colpi dei nemici. */
  readonly corpo: number = COMBATTIMENTO_STANZA.raggio;
  /** Schivata perfetta: li imposta la scena dalla Grazia del personaggio (le carte potranno migliorarli). */
  finestra: number = GRAZIA_STANZA.finestra;
  sfioro: number = GRAZIA_STANZA.sfioro;
  /** Il Cerchio di luce in corso: chi ci sta dentro cammina più lento (raggio 0 = nessun cerchio). */
  cerchioX = 0;
  cerchioY = 0;
  cerchioR = 0;
  cerchioLento = 0;
  /** Le lapidi in piedi (Lapide al potenziale): muri tondi che nemici e grumi non passano (li riempie l'arsenale). */
  muri: { n: number; x: Float32Array; y: Float32Array; r: number } | null = null;
  /** Urne, giare e lanterne intere (dal 16/11): i nemici ci sbattono contro, come il personaggio. */
  ostacoli: { spingi(xs: Float32Array, ys: Float32Array, k: number, raggio: number): void } | null = null;
  /** Attacchi interrotti (Campana e Fuoco fatuo al potenziale), per il LAB e le prove. */
  interrotti = 0;
  /** Lo stato di un'arma a mano sul nemico j senza ferirlo (il Cerchio di luce che abbaglia): lo dà l'arsenale. */
  statoArma: (j: number) => void = () => {};
  /** Il colpo di un'arma a mano sul nemico j: lo dà l'arsenale (danno con i bonus, stato, reazioni, numero). */
  colpoArma: (j: number, danno: number, dx: number, dy: number, fonte: number) => void = () => {};

  constructor(
    scena: Phaser.Scene,
    private readonly caso: Caso,
    private readonly effetti: Effetti,
    private readonly impatto: Impatto,
  ) {
    this.orda = new Orda(scena, caso, new Minacce(scena));
    this.orda.registraCampi(this.stato, this.tempo, this.dirX, this.dirY, this.ricarica, this.rinato, this.dentro, this.colpo,
      this.quieteLanterna, this.quieteAbilita, this.fermo, this.schiaccia, this.verso, this.bianco, this.rialza, this.risorge, this.cieco, this.braceT);
    // «special» del Ricaduto: steso a terra con la crepa che pulsa, il segno che si rialzerà
    for (const sprite of SPRITE_DI) {
      this.mosse.push({ attacco: mossa(scena, `${sprite}:attack`), morte: mossa(scena, `${sprite}:death`), rinascita: mossa(scena, `${sprite}:special`) });
    }
    this.mondo1 = new NemiciMondo1(this, effetti);
    // il grumo: un tondo pieno di Lumen spento con il bordo scuro, disegnato una volta
    const r = C.grumo.raggio, chiave = 'stanze-grumo';
    if (!scena.textures.exists(chiave)) {
      const g = scena.add.graphics();
      g.fillStyle(colore(NEMICI_STANZA.colori.grumoBordo)).fillCircle(r + 1, r + 1, r + 1);
      g.fillStyle(colore(NEMICI_STANZA.colori.grumo)).fillCircle(r + 1, r + 1, r);
      g.fillStyle(0x9fb8c8).fillRect(r - 2, r - 3, 3, 2);
      g.generateTexture(chiave, 2 * r + 2, 2 * r + 2);
      g.destroy();
    }
    // grumo e pozza di cera: l'effetto pixelfx se il foglio c'è, se no il tondo disegnato qui sopra e l'ellisse del codice
    const E = NEMICI_STANZA.effetti, conFoglio = (k: string): boolean => scena.textures.exists(k);
    const grumo = conFoglio(E.grumo) ? E.grumo : chiave;
    for (let i = 0; i < MAX_GRUMI; i++) {
      const im = scena.add.image(0, 0, grumo, grumo === chiave ? undefined : '0').setDepth(PROFONDITA.sopra - 2).setVisible(false);
      if (grumo !== chiave) im.setOrigin(E.pernoGrumo[0] / im.width, E.pernoGrumo[1] / im.height);
      this.gSprite.push(im);
    }
    if (conFoglio(E.pozza)) {
      this.pFotogrammi = scena.textures.get(E.pozza).frameTotal - 1; // senza il fotogramma __BASE
      for (let i = 0; i < MAX_POZZE; i++) {
        const im = scena.add.image(0, 0, E.pozza, '0').setDepth(PROFONDITA.aTerra + 0.5).setVisible(false);
        this.pSprite.push(im.setOrigin(E.pernoPozza[0] / im.width, E.pernoPozza[1] / im.height));
      }
    }
    this.terra = scena.add.graphics().setDepth(PROFONDITA.aTerra + 1);
    this.ombre = new Ombre(scena, MAX_OMBRE);
    this.sopra = scena.add.graphics().setDepth(PROFONDITA.sopra - 1);
    this.sopraBuio = scena.add.graphics().setDepth(PROFONDITA.buio + 0.5);
  }

  /** Nemici in campo (nella Orda). */
  get numero(): number {
    return this.orda.numero;
  }

  get x(): Float32Array {
    return this.orda.x;
  }

  get y(): Float32Array {
    return this.orda.y;
  }

  /** Un nemico nuovo in (x, y); con comparsa > 0 prima compare il segno a terra e il nemico arriva dopo. */
  aggiungi(t: TipoStanza, x: number, y: number, comparsa: number = ONDATA.comparsa): boolean {
    if (this.vivi() >= ONDATA.massimo) return false;
    const a = areaCamminabile(), px = Phaser.Math.Clamp(x, a.x0, a.x1), py = Phaser.Math.Clamp(y, a.y0, a.y1);
    const k = TIPI_STANZA.indexOf(t);
    if (comparsa > 0) {
      const c = this.comparse++;
      this.cTipo[c] = k;
      this.cX[c] = px;
      this.cY[c] = py;
      this.cTempo[c] = comparsa;
    } else this.nasce(k, px, py);
    return true;
  }

  /** Il Campanaro (mini-boss) in (x, y), con il suo segno a terra più lungo. */
  aggiungiCampanaro(x: number, y: number, comparsa: number = CAMPANARO.comparsa): void {
    const a = areaCamminabile(), c = this.comparse++;
    this.cTipo[c] = K_CAMPANARO;
    this.cX[c] = Phaser.Math.Clamp(x, a.x0, a.x1);
    this.cY[c] = Phaser.Math.Clamp(y, a.y0, a.y1);
    this.cTempo[c] = comparsa;
  }

  /** Seth (Boss) in (x, y), con il suo segno a terra. */
  aggiungiSeth(x: number, y: number, comparsa: number = SETH.comparsa): void {
    const a = areaCamminabile(), c = this.comparse++;
    this.cTipo[c] = K_SETH;
    this.cX[c] = Phaser.Math.Clamp(x, a.x0, a.x1);
    this.cY[c] = Phaser.Math.Clamp(y, a.y0, a.y1);
    this.cTempo[c] = comparsa;
  }

  /** L'indice del capo in campo nella Orda, Campanaro o Seth (−1 se non c'è). */
  indiceCapo(): number {
    for (let i = 0; i < this.orda.numero; i++) if (this.eCapo(i)) return i;
    return -1;
  }

  /** Il nemico i è un capo (Campanaro o Seth): non si ferma e non si sposta per un colpo, la Lama non lo accieca. */
  eCapo(i: number): boolean {
    const t = this.orda.tipo[i];
    return t === ID_CAMPANARO || t === ID_SETH;
  }

  /** Il nemico entra davvero nella Orda (k: l'indice in TIPI_STANZA, oppure K_CAMPANARO o K_SETH). */
  private nasce(k: number, x: number, y: number): void {
    const capo = k === K_CAMPANARO || k === K_SETH;
    const i = this.orda.nasciStanza(k === K_CAMPANARO ? ID_CAMPANARO : k === K_SETH ? ID_SETH : ID_DI[k], x, y,
      k === K_CAMPANARO ? CAMPANARO.salute : k === K_SETH ? SETH.salute : SALUTE_DI[k]);
    if (k === K_CAMPANARO) this.capo.nasce();
    if (k === K_SETH) this.seth.nasce();
    if (!capo && this.saluteElite > 0) {
      // il nemico d'élite (4/12): più salute, più pesante, l'anello d'oro ai piedi
      this.orda.elite[i] = 1;
      this.orda.salute[i] = this.orda.saluteMassima[i] *= this.saluteElite;
    }
    this.stato[i] = STATO.cammina;
    this.tempo[i] = this.colpo[i] = this.fermo[i] = this.schiaccia[i] = this.bianco[i] = this.quieteLanterna[i] = this.quieteAbilita[i] = 0;
    this.ricarica[i] = C.primoCanto;
    this.cieco[i] = this.pausaPolvere[i] = 0;
    this.rinato[i] = this.verso[i] = this.risorge[i] = 0;
    this.rialza[i] = 0;
    this.dirX[i] = 1;
    this.dirY[i] = 0;
    this.dentro[i] = Infinity;
    this.mondo1.nasce(i);
  }

  /** Un'ondata: i nemici di «o» in punti a caso della stanza, lontani almeno ONDATA.distanzaMinima da (px, py). */
  ondata(px: number, py: number, o: Ondata = ONDATA): void {
    const a = areaCamminabile();
    const metti = (t: TipoStanza): void => {
      let x = 0, y = 0;
      for (let k = 0; k < 30; k++) {
        x = a.x0 + this.caso.numero() * (a.x1 - a.x0);
        y = a.y0 + this.caso.numero() * (a.y1 - a.y0);
        if (Math.hypot(x - px, y - py) >= ONDATA.distanzaMinima) break;
      }
      this.aggiungi(t, x, y);
    };
    for (let k = 0; k < o.ricaduti; k++) metti('ricaduto');
    for (let k = 0; k < o.cantori; k++) metti('cantore');
    for (let k = 0; k < (o.portabara ?? 0); k++) metti('portabara');
    for (let k = 0; k < (o.spargicenere ?? 0); k++) metti('spargicenere');
    for (let k = 0; k < (o.prefiche ?? 0); k++) metti('prefica');
  }

  /** Nemici ancora da battere: in campo (anche a terra in attesa di rialzarsi) e in arrivo. */
  vivi(): number {
    return this.orda.numero + this.comparse;
  }

  svuota(): void {
    while (this.orda.numero > 0) this.orda.togliStanza(this.orda.numero - 1);
    this.comparse = 0;
    this.grumi = 0;
    this.pozze = 0;
    this.finisciTutti = false;
    this.seth.svuota();
    this.mondo1.svuota();
  }

  /**
   * Un passo di logica. (px, py): i piedi del personaggio; mezzaL e mezzaA metà del campo visibile. Restituisce il danno
   * più forte che lo raggiunge in questo passo (la scena decide se lo subisce). Conta le schivate perfette in «schivate».
   */
  aggiorna(dt: number, px: number, py: number, mezzaL: number, mezzaA: number): number {
    this.orologio += dt;
    for (let c = this.comparse - 1; c >= 0; c--) {
      if ((this.cTempo[c] -= dt) > 0) continue;
      this.nasce(this.cTipo[c], this.cX[c], this.cY[c]);
      const u = --this.comparse;
      this.cTipo[c] = this.cTipo[u];
      this.cX[c] = this.cX[u];
      this.cY[c] = this.cY[u];
      this.cTempo[c] = this.cTempo[u];
    }
    const o = this.orda;
    o.aggiornaStanza(dt, px, py, mezzaL, mezzaA, this.fermi);
    this.mondo1.inizia(dt, px, py);
    this.polvere(dt, px, py);
    let danno = 0, dCapo = 0;
    for (let i = o.numero - 1; i >= 0; i--) {
      if (o.segnoCorvo[i] > 0) o.segnoCorvo[i] -= dt;
      if (o.lutto[i] > 0) o.lutto[i] -= dt;
      if (this.colpo[i] > 0) this.colpo[i] -= dt;
      if (this.rialza[i] > 0) this.rialza[i] -= dt;
      if (this.quieteLanterna[i] > 0) this.quieteLanterna[i] -= dt;
      if (this.quieteAbilita[i] > 0) this.quieteAbilita[i] -= dt;
      if (this.schiaccia[i] > 0) this.schiaccia[i] -= dt;
      if (this.bianco[i] > 0) this.bianco[i] -= dt;
      if (this.cieco[i] > 0) this.cieco[i] -= dt;
      const ricaduto = o.tipo[i] === ID_RICADUTO;
      if (o.tipo[i] === ID_CAMPANARO) {
        // il Campanaro battuto se ne va subito, e con lui i Ricaduti della Chiamata (dopo questo giro)
        if (o.salute[i] <= 0) {
          this.capiBattuti++;
          this.finisciTutti = true;
          suona('campana');
          this.sparisce(i);
          continue;
        }
        if (this.fermi[i]) continue; // sepolto, interrato o fermato: anche lui aspetta
        const dentroCerchio = this.cerchioR > 0 && (o.x[i] - this.cerchioX) ** 2 + (o.y[i] - this.cerchioY) ** 2 <= this.cerchioR ** 2;
        const passo = dt * o.fattoreVelocita(i, false) * (dentroCerchio ? 1 - this.cerchioLento : 1);
        dCapo = Math.max(dCapo, this.capo.passo(this, i, dt, passo, px, py));
        this.stato[i] = this.capo.inAvviso ? STATO.avviso : STATO.cammina;
        const vc = this.capo.versoCarica;
        if (vc !== 0) this.verso[i] = vc < 0 ? 1 : 0;
        else if (Math.abs(px - o.x[i]) > 1 && !this.capo.inAvviso) this.verso[i] = px < o.x[i] ? 1 : 0;
        continue;
      }
      if (o.tipo[i] === ID_SETH) {
        // Seth battuto se ne va, con i suoi proiettili
        if (o.salute[i] <= 0) {
          this.sethBattuto++;
          this.finisciTutti = true;
          this.seth.svuota();
          suona('campana');
          this.sparisce(i);
          continue;
        }
        if (this.fermi[i]) continue; // sepolto, interrato o fermato: anche lui aspetta
        const dentroCerchio = this.cerchioR > 0 && (o.x[i] - this.cerchioX) ** 2 + (o.y[i] - this.cerchioY) ** 2 <= this.cerchioR ** 2;
        const passo = dt * o.fattoreVelocita(i, false) * (dentroCerchio ? 1 - this.cerchioLento : 1);
        dCapo = Math.max(dCapo, this.seth.passo(this, i, dt, passo, px, py));
        this.stato[i] = this.seth.inAvviso ? STATO.avviso : STATO.cammina;
        if (Math.abs(px - o.x[i]) > 1 && !this.seth.inAvviso) this.verso[i] = px < o.x[i] ? 1 : 0;
        continue;
      }
      // salute finita (Lanterna, Echi, maledizione, reazioni): il Ricaduto va a terra, il Cantore sparisce
      if (o.salute[i] <= 0 && this.stato[i] !== STATO.aTerra) {
        const morte = this.mosse[kDi(o.tipo[i])].morte;
        if (ricaduto) this.aTerra(i);
        else if (morte) {
          // il Cantore fa la sua animazione a terra, intoccabile, e poi sparisce (non si rialza)
          this.aTerra(i);
          this.rinato[i] = 1;
          this.tempo[i] = morte.totale;
        } else this.sparisce(i);
        continue;
      }
      if (this.stato[i] === STATO.aTerra) {
        // Brace nel petto: il Ricaduto a terra brucia chi gli sta vicino
        if (this.brace > 0 && ricaduto && (this.braceT[i] -= dt) <= 0) {
          this.braceT[i] += DONI_MOSAICI.brace.ogni;
          this.brucia(i);
        }
        // allo scadere si tira la rinascita (nessun segno prima); se non esce, sparisce
        if ((this.tempo[i] -= dt) <= 0) {
          if (this.risorge[i]) {
            this.rinato[i] = 1;
            this.stato[i] = STATO.cammina;
            // si rialza: la morte al contrario, fermo finché non è in piedi
            const m = this.mosse[0].morte;
            if (m) this.fermo[i] = this.rialza[i] = m.totale - m.durate[m.durate.length - 1];
            o.salute[i] = o.saluteMassima[i] * R.rinascita.salute;
            this.rinascite++;
            suona('danno');
          } else this.sparisce(i);
        }
        continue;
      }
      if (this.fermo[i] > 0) {
        this.fermo[i] -= dt; // fermo d'impatto: niente passi, niente avviso che scorre
        continue;
      }
      if (this.fermi[i]) continue; // sepolto, interrato o fermato: anche l'attacco aspetta
      // dentro il Cerchio di luce, rallentamenti e Consacrato: si cammina più lenti
      const dentroCerchio = this.cerchioR > 0 && (o.x[i] - this.cerchioX) ** 2 + (o.y[i] - this.cerchioY) ** 2 <= this.cerchioR ** 2;
      const passo = dt * o.fattoreVelocita(i, false) * (dentroCerchio ? 1 - this.cerchioLento : 1);
      const dx = px - o.x[i], dy = py - o.y[i], d = Math.hypot(dx, dy) || 1;
      const st = this.stato[i];
      if (NemiciMondo1.nuovo(o.tipo[i])) {
        // Portabara, Spargicenere e Prefica: il loro cervello è in nemici-mondo1.ts
        danno = Math.max(danno, this.mondo1.passo(i, dt, passo, px, py, dx, dy, d));
        if (this.stato[i] === STATO.cammina && Math.abs(dx) > 1) this.verso[i] = dx < 0 ? 1 : 0;
        else if (this.stato[i] === STATO_MONDO1.corsa) this.verso[i] = this.dirX[i] < 0 ? 1 : 0;
        continue;
      }
      if (st === STATO.recupero) {
        if ((this.tempo[i] -= dt) <= 0) this.stato[i] = STATO.cammina;
      } else if (st === STATO.avviso) {
        const prima = this.tempo[i];
        this.tempo[i] -= dt;
        if (ricaduto) {
          const dentro = this.nelGraffio(i, px, py);
          if (dentro) this.dentro[i] = prima;
          if (this.tempo[i] <= 0) {
            this.colpo[i] = NEMICI_STANZA.lampo * 1.2;
            if (this.midollo && this.cieco[i] > 0) this.graffioSuiVicini(i);
            if (dentro) danno = Math.max(danno, R.graffio.danno);
            else if (this.dentro[i] <= this.finestra) {
              this.schivate++; // uscito dallo spicchio all'ultimo istante
              this.accieca(i);
            }
            this.stato[i] = STATO.recupero;
            this.tempo[i] = R.recupero;
          }
        } else if (this.tempo[i] <= 0) {
          const sx = o.x[i] + this.dirX[i] * C.raggio, lato = this.verso[i] ? -1 : 1;
          this.lancia(i, sx, o.y[i] + this.dirY[i] * C.raggio, this.dirX[i], this.dirY[i], o.x[i] + lato * C.bocca.lancio[0] - sx, C.bocca.lancio[1]);
          this.stato[i] = STATO.recupero;
          this.tempo[i] = C.recupero;
          this.ricarica[i] = C.ricarica;
        }
      } else if (ricaduto) {
        // cammina dritto verso il personaggio; vicino si ferma e prepara il graffio
        if (d <= R.portata) this.iniziaAvviso(i, dx / d, dy / d, R.avviso);
        else this.muovi(i, (dx / d) * R.velocita * passo, (dy / d) * R.velocita * passo);
      } else {
        // resta tra la distanza minima e la massima; quando ha ricaricato e sei a portata, canta
        this.ricarica[i] -= dt;
        if (this.ricarica[i] <= 0 && d <= C.portata) this.iniziaAvviso(i, dx / d, dy / d, C.avviso);
        else if (d < C.distanza.minima) this.muovi(i, (-dx / d) * C.velocita * passo, (-dy / d) * C.velocita * passo);
        else if (d > C.distanza.massima) this.muovi(i, (dx / d) * C.velocita * passo, (dy / d) * C.velocita * passo);
      }
      if (this.stato[i] === STATO.cammina && Math.abs(dx) > 1) this.verso[i] = dx < 0 ? 1 : 0;
    }
    if (this.finisciTutti) {
      this.finisciTutti = false;
      this.comparse = 0;
      while (o.numero > 0) this.sparisce(o.numero - 1);
    }
    // i muri: dopo spinte e separazione della Orda, tutti dentro il pavimento
    const a = areaCamminabile();
    const m = this.muri;
    for (let i = 0; i < o.numero; i++) {
      // le lapidi in piedi: chi ci finisce dentro viene spinto fuori, dalla parte più vicina
      for (let k = 0; m && k < m.n; k++) {
        const ex = o.x[i] - m.x[k], ey = o.y[i] - m.y[k], d = Math.hypot(ex, ey), r = m.r + o.raggio[i];
        if (d >= r) continue;
        const ux = d > 0.01 ? ex / d : 1, uy = d > 0.01 ? ey / d : 0;
        o.x[i] = m.x[k] + ux * r;
        o.y[i] = m.y[k] + uy * r;
      }
      this.ostacoli?.spingi(o.x, o.y, i, o.raggio[i]);
      o.x[i] = Phaser.Math.Clamp(o.x[i], a.x0, a.x1);
      o.y[i] = Phaser.Math.Clamp(o.y[i], a.y0, a.y1);
    }
    // danno da contatto (Edoardo, 20/11): chi tocca il personaggio lo ferisce, con un numero a caso nel suo arco
    // (da… a…); non chi è a terra, sepolto o fermato. Se lo toccano in tanti conta quello con l'arco più alto
    let arco: readonly number[] | null = null, arcoCapo = false;
    for (let i = 0; i < o.numero; i++) {
      if (this.stato[i] === STATO.aTerra || this.fermi[i] || o.salute[i] <= 0) continue;
      const r = o.raggio[i] + this.corpo, ex = o.x[i] - px, ey = o.y[i] - py;
      if (ex * ex + ey * ey >= r * r) continue;
      const t = o.tipo[i];
      const a = t === ID_CAMPANARO ? CAMPANARO.contatto : t === ID_SETH ? SETH.contatto : t === ID_RICADUTO ? R.contatto : t === ID_CANTORE ? C.contatto
        : t === ID_PORTABARA ? N1.portabara.contatto : t === ID_SPARGICENERE ? N1.spargicenere.contatto : N1.prefica.contatto;
      if (!arco || a[1] > arco[1]) {
        arco = a;
        arcoCapo = t === ID_CAMPANARO || t === ID_SETH;
      }
    }
    if (arco) {
      const d = this.caso.intero(arco[0], arco[1]);
      if (arcoCapo) dCapo = Math.max(dCapo, d);
      else danno = Math.max(danno, d);
    }
    dCapo = Math.max(dCapo, this.seth.proiettili(this, dt, px, py));
    danno = Math.max(danno, this.aggiornaGrumi(dt, px, py));
    danno = Math.max(danno, this.mondo1.aggiornaCerchi(dt, px, py));
    this.daCapo = dCapo > 0 && dCapo >= danno;
    return Math.max(danno, dCapo);
  }

  /** Il personaggio in (px, py) è dentro lo spicchio del graffio del Ricaduto i? */
  private nelGraffio(i: number, px: number, py: number): boolean {
    const dx = px - this.orda.x[i], dy = py - this.orda.y[i], d = Math.hypot(dx, dy), r = R.graffio.raggio + this.corpo;
    if (d >= r) return false;
    if (d <= this.corpo) return true; // addosso: preso comunque
    const coseno = (dx * this.dirX[i] + dy * this.dirY[i]) / d;
    // l'angolo si allarga del corpo del personaggio, visto dalla distanza d
    return Math.acos(Phaser.Math.Clamp(coseno, -1, 1)) <= Phaser.Math.DegToRad(R.graffio.ampiezza / 2) + Math.asin(Math.min(1, this.corpo / d));
  }

  /** Midollo Splendente: il graffio del Ricaduto cieco i ferisce gli altri nemici dentro il suo spicchio. */
  private graffioSuiVicini(i: number): void {
    const o = this.orda, mezza = Phaser.Math.DegToRad(R.graffio.ampiezza / 2);
    for (let j = 0; j < o.numero; j++) {
      if (j === i || o.salute[j] <= 0) continue;
      const dx = o.x[j] - o.x[i], dy = o.y[j] - o.y[i], d = Math.hypot(dx, dy);
      if (d >= R.graffio.raggio + o.raggio[j]) continue;
      const coseno = d > 0.01 ? (dx * this.dirX[i] + dy * this.dirY[i]) / d : 1;
      if (d > o.raggio[j] && Math.acos(Phaser.Math.Clamp(coseno, -1, 1)) > mezza + Math.asin(Math.min(1, o.raggio[j] / d))) continue;
      this.colpoArma(j, NUMERI_UNIONI_STANZE.midollo.graffio, this.dirX[i], this.dirY[i], FONTE.midollo);
    }
  }

  iniziaAvviso(i: number, dx: number, dy: number, durata: number): void {
    // cieco (Lama di luce): sbaglia la mira, da una parte o dall'altra, e l'avviso a terra lo mostra
    if (this.cieco[i] > 0 && this.lama) {
      const a = Phaser.Math.DegToRad(this.lama.sviamento) * (this.caso.numero() < 0.5 ? -1 : 1), c = Math.cos(a), sn = Math.sin(a);
      [dx, dy] = [dx * c - dy * sn, dx * sn + dy * c];
    }
    this.stato[i] = STATO.avviso;
    this.tempo[i] = durata;
    this.dirX[i] = dx;
    this.dirY[i] = dy;
    this.dentro[i] = Infinity;
    if (Math.abs(dx) > 0.01) this.verso[i] = dx < 0 ? 1 : 0;
  }

  private muovi(i: number, dx: number, dy: number): void {
    this.orda.x[i] += dx;
    this.orda.y[i] += dy;
  }

  /** Il Ricaduto battuto resta a terra, steso e scuro, intoccabile (salute a zero: le armi lo ignorano). */
  private aTerra(i: number): void {
    const o = this.orda;
    this.stato[i] = STATO.aTerra;
    this.tempo[i] = R.rinascita.attesa;
    // se si rialzerà si decide adesso (decisione di Edoardo del 14/11: la crepa pulsa mentre è a terra, come segno)
    this.risorge[i] = o.tipo[i] === ID_RICADUTO && !this.rinato[i] && (this.rinascitaForzata ?? this.caso.numero() < R.rinascita.probabilita) ? 1 : 0;
    o.salute[i] = 0;
    this.fermo[i] = 0;
    this.braceT[i] = 0; // Brace nel petto: la prima bruciatura subito
    this.impatto.scintille(o.x[i], o.y[i] - o.altezza(i) / 2, 0, -1, IMPATTO.scintille.battuto);
  }

  /** Brace nel petto: il Ricaduto a terra i brucia i nemici in piedi entro DONI_MOSAICI.brace.raggio (segnaposto: scintille). */
  private brucia(i: number): void {
    const o = this.orda, r = DONI_MOSAICI.brace.raggio;
    let presi = 0;
    for (let j = 0; j < o.numero; j++) {
      if (j === i || !this.colpibile(j)) continue;
      const dx = o.x[j] - o.x[i], dy = o.y[j] - o.y[i], d = Math.hypot(dx, dy);
      if (d > r + o.raggio[j]) continue;
      this.colpoArma(j, this.brace, d > 0 ? dx / d : 0, d > 0 ? dy / d : 0, FONTE.brace);
      presi++;
    }
    if (presi) this.bruciature++;
    this.impatto.scintille(o.x[i], o.y[i] - 4, 0, -1, IMPATTO.scintille.colpo);
  }

  /** Battuto per davvero: scintille, uno scoppio e via. */
  private sparisce(i: number): void {
    const o = this.orda;
    this.impatto.scintille(o.x[i], o.y[i] - o.altezza(i) / 2, 0, -1, IMPATTO.scintille.battuto);
    this.effetti.scoppio(o.x[i], o.y[i] - o.altezza(i) / 2);
    this.uccisi++;
    this.battuto(o.x[i], o.y[i], o.tipo[i], o.elite[i] === 1);
    o.togliStanza(i);
  }

  /** Un grumo parte da (x, y) a terra in direzione (dx, dy); si disegna dalla bocca (bx px di lato, bh in alto) e scende. */
  private lancia(i: number, x: number, y: number, dx: number, dy: number, bx: number, bh: number): void {
    suona('sparo');
    if (this.grumi >= MAX_GRUMI) return;
    const k = this.grumi++;
    this.gX[k] = x;
    this.gY[k] = y;
    this.gVX[k] = dx * C.grumo.velocita;
    this.gVY[k] = dy * C.grumo.velocita;
    this.gSfiorato[k] = 0;
    this.gCieco[k] = this.cieco[i] > 0 ? 1 : 0;
    this.gOrigine[k] = this.orda.id[i];
    this.gVita[k] = 0;
    this.gBX[k] = bx;
    this.gBH[k] = bh;
  }

  /**
   * I grumi ti cercano per C.grumo.ricerca secondi, girando di al massimo C.grumo.virata gradi al secondo (così una
   * curva stretta li semina), poi vanno dritti; contro il muro o su di te scoppiano in una pozza di cera. Le pozze feriscono chi ci sta
   * sopra (il danno segue la Quiete del personaggio) e negli ultimi istanti si restringono.
   */
  private aggiornaGrumi(dt: number, px: number, py: number): number {
    let danno = 0;
    const r = C.grumo.raggio + this.corpo, vicino = r + this.sfioro;
    const giro = Phaser.Math.DegToRad(C.grumo.virata) * dt;
    for (let k = this.grumi - 1; k >= 0; k--) {
      this.gVita[k] += dt;
      if (this.gVita[k] <= C.grumo.ricerca && !this.gCieco[k]) {
        const ora = Math.atan2(this.gVY[k], this.gVX[k]), voluto = Math.atan2(py - this.gY[k], px - this.gX[k]);
        const nuovo = ora + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(voluto - ora), -giro, giro);
        this.gVX[k] = Math.cos(nuovo) * C.grumo.velocita;
        this.gVY[k] = Math.sin(nuovo) * C.grumo.velocita;
      }
      this.gX[k] += this.gVX[k] * dt;
      this.gY[k] += this.gVY[k] * dt;
      const x = this.gX[k], y = this.gY[k];
      if (x < 0 || x > MISURA.larghezza || y < 0 || y > MISURA.altezza) {
        const cx = Phaser.Math.Clamp(x, 0, MISURA.larghezza), cy = Phaser.Math.Clamp(y, 0, MISURA.altezza);
        this.effetti.scoppio(cx, cy - C.grumo.altezza);
        this.pozza(Phaser.Math.Clamp(cx, P.raggio, MISURA.larghezza - P.raggio), Phaser.Math.Clamp(cy, P.raggio / 2, MISURA.altezza - P.raggio / 2));
        this.togliGrumo(k);
        continue;
      }
      // una lapide in piedi: il grumo ci sbatte contro e scoppia lì
      let muro = false;
      for (let q = 0; this.muri && q < this.muri.n; q++) {
        const rm = this.muri.r + C.grumo.raggio;
        if ((x - this.muri.x[q]) ** 2 + (y - this.muri.y[q]) ** 2 < rm * rm) muro = true;
      }
      if (muro) {
        this.effetti.scoppio(x, y - C.grumo.altezza);
        this.pozza(Phaser.Math.Clamp(x, P.raggio, MISURA.larghezza - P.raggio), Phaser.Math.Clamp(y, P.raggio / 2, MISURA.altezza - P.raggio / 2));
        this.togliGrumo(k);
        continue;
      }
      // Midollo Splendente: il grumo di un Cantore cieco scoppia sul primo altro nemico che tocca e lo ferisce
      if (this.gCieco[k] && this.midollo) {
        const o = this.orda;
        let preso = -1;
        for (let j = 0; j < o.numero && preso < 0; j++) {
          if (o.id[j] === this.gOrigine[k] || o.salute[j] <= 0) continue;
          const rr = C.grumo.raggio + o.raggio[j];
          if ((x - o.x[j]) ** 2 + (y - o.y[j]) ** 2 < rr * rr) preso = j;
        }
        if (preso >= 0) {
          this.colpoArma(preso, NUMERI_UNIONI_STANZE.midollo.grumo, this.gVX[k] / C.grumo.velocita, this.gVY[k] / C.grumo.velocita, FONTE.midollo);
          this.effetti.scoppio(x, y - C.grumo.altezza);
          this.pozza(Phaser.Math.Clamp(x, P.raggio, MISURA.larghezza - P.raggio), Phaser.Math.Clamp(y, P.raggio / 2, MISURA.altezza - P.raggio / 2));
          this.togliGrumo(k);
          continue;
        }
      }
      const d2 = (x - px) ** 2 + (y - py) ** 2;
      if (d2 < r * r) {
        danno = Math.max(danno, C.grumo.danno);
        this.effetti.scoppio(x, y - C.grumo.altezza);
        this.pozza(Phaser.Math.Clamp(x, P.raggio, MISURA.larghezza - P.raggio), Phaser.Math.Clamp(y, P.raggio / 2, MISURA.altezza - P.raggio / 2));
        this.togliGrumo(k);
        continue;
      }
      // 0 = non ancora vicino, 1 = ti sta sfiorando, 2 = schivata già contata (un grumo che ti cerca può ripassarti vicino)
      if (this.gSfiorato[k] === 2) continue;
      if (d2 < vicino * vicino) this.gSfiorato[k] = 1;
      else if (this.gSfiorato[k] === 1) {
        this.gSfiorato[k] = 2; // ti è passato vicino senza toccarti: schivata perfetta, una volta sola
        this.schivate++;
        for (let i = 0; i < this.orda.numero; i++) if (this.orda.id[i] === this.gOrigine[k]) this.accieca(i);
      }
    }
    for (let k = this.pozze - 1; k >= 0; k--) {
      this.pTempo[k] -= dt;
      if (this.pTempo[k] <= 0) {
        this.togliPozza(k);
        continue;
      }
      // la pozza è un'ellisse a terra (larga il doppio di quanto è alta); i piedi del personaggio con il suo corpo
      const rp = this.raggioPozza(k) + this.corpo, ex = (px - this.pX[k]) / rp, ey = (py - this.pY[k]) / (rp / 2);
      if (ex * ex + ey * ey < 1) danno = Math.max(danno, P.danno);
    }
    return danno;
  }

  /** Una pozza di cera a terra in (x, y) (anche dal LAB). Se sono troppe, la più vecchia lascia il posto. */
  pozza(x: number, y: number): void {
    if (this.pozze >= MAX_POZZE) this.togliPozza(0);
    const k = this.pozze++;
    this.pX[k] = x;
    this.pY[k] = y;
    this.pTempo[k] = P.durata;
  }

  /** Raggio di adesso: pieno, poi negli ultimi P.svanisce secondi si restringe fino a sparire. */
  raggioPozza(k: number): number {
    return P.raggio * Math.min(1, this.pTempo[k] / P.svanisce);
  }

  private togliPozza(k: number): void {
    const u = --this.pozze;
    this.pX[k] = this.pX[u];
    this.pY[k] = this.pY[u];
    this.pTempo[k] = this.pTempo[u];
  }

  private togliGrumo(k: number): void {
    const u = --this.grumi;
    this.gX[k] = this.gX[u];
    this.gY[k] = this.gY[u];
    this.gVX[k] = this.gVX[u];
    this.gVY[k] = this.gVY[u];
    this.gSfiorato[k] = this.gSfiorato[u];
    this.gCieco[k] = this.gCieco[u];
    this.gOrigine[k] = this.gOrigine[u];
    this.gVita[k] = this.gVita[u];
    this.gBX[k] = this.gBX[u];
    this.gBH[k] = this.gBH[u];
  }

  /** Si può colpire: in campo, con la salute, non a terra. */
  private colpibile(i: number): boolean {
    return this.orda.salute[i] > 0 && this.stato[i] !== STATO.aTerra;
  }

  /**
   * Il colpo della Lanterna: un arco di raggio «raggio» e «ampiezza» gradi da (ox, oy) verso «angolo». Ferisce ogni nemico
   * dentro che non è in Quiete per la Lanterna, con l'impatto se resta in piedi. Restituisce quanti nemici ha preso.
   */
  colpisci(ox: number, oy: number, angolo: number, raggio: number, ampiezza: number, danno: number): number {
    const o = this.orda, mezza = Phaser.Math.DegToRad(ampiezza / 2);
    let presi = 0;
    for (let i = 0; i < o.numero; i++) {
      if (!this.colpibile(i) || this.quieteLanterna[i] > 0) continue;
      const rn = o.raggio[i], dx = o.x[i] - ox, dy = o.y[i] - oy, d = Math.hypot(dx, dy);
      if (d > raggio + rn) continue;
      if (d > rn && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - angolo)) > mezza + Math.asin(Math.min(1, rn / d))) continue;
      const sx = d > 0 ? dx / d : Math.cos(angolo), sy = d > 0 ? dy / d : Math.sin(angolo);
      this.quieteLanterna[i] = NEMICI_STANZA.quiete;
      this.colpoArma(i, danno, sx, sy, FONTE.lanterna);
      presi++;
      if (o.salute[i] <= 0) continue; // battuto: le scintille grandi le fa il passo dopo
      // ancora in piedi: impatto (fermo, schiacciamento, scintille verso dove va il colpo) e spinta, tranne durante l'avviso
      const capo = this.eCapo(i); // Campanaro e Seth non si fermano e non si spostano per un colpo
      if (this.fermoImpatto && !capo) this.fermo[i] = IMPATTO.fermo;
      this.schiaccia[i] = IMPATTO.schiaccia.durata;
      this.bianco[i] = NEMICI_STANZA.lampo;
      this.impatto.scintille(o.x[i], o.y[i] - o.altezza(i) / 2, sx, sy, IMPATTO.scintille.colpo);
      if (this.stato[i] !== STATO.avviso && !capo) this.muovi(i, sx * NEMICI_STANZA.spinta, sy * NEMICI_STANZA.spinta);
    }
    return presi;
  }

  /** Il Cerchio di luce: ferisce ogni nemico entro r da (x, y) che non è in Quiete per l'abilità. */
  colpisciCerchio(x: number, y: number, r: number, danno: number): number {
    const o = this.orda;
    let presi = 0;
    for (let i = 0; i < o.numero; i++) {
      if (!this.colpibile(i) || this.quieteAbilita[i] > 0) continue;
      const dx = o.x[i] - x, dy = o.y[i] - y, d = Math.hypot(dx, dy);
      if (d > r + o.raggio[i]) continue;
      this.quieteAbilita[i] = NEMICI_STANZA.quiete;
      this.colpoArma(i, danno, d > 0 ? dx / d : 0, d > 0 ? dy / d : 0, FONTE.abilita);
      presi++;
    }
    return presi;
  }

  /** Almeno un nemico vivo sta mostrando l'avviso di un attacco? (per i suggerimenti della prima Veglia) */
  qualcunoInAvviso(): boolean {
    for (let i = 0; i < this.orda.numero; i++) if (this.stato[i] === STATO.avviso) return true;
    return false;
  }

  /** Il nemico i sta preparando un attacco (avviso a terra)? */
  inAvviso(i: number): boolean {
    return this.stato[i] === STATO.avviso;
  }

  /**
   * Lama di luce: il nemico i, appena schivato, resta cieco per qualche secondo (i suoi prossimi attacchi sbagliano la mira).
   * Al potenziale la cecità passa anche ai nemici entro «raggio» px. Senza la Lama non fa niente.
   */
  accieca(i: number): void {
    const L = this.lama;
    if (!L || !this.colpibile(i) || this.eCapo(i)) return;
    const o = this.orda;
    for (let j = 0; j < o.numero; j++) {
      if (j !== i && !(L.raggio > 0 && this.colpibile(j) && Math.hypot(o.x[j] - o.x[i], o.y[j] - o.y[i]) <= L.raggio)) continue;
      if (this.cieco[j] <= 0) this.accecati++;
      this.cieco[j] = L.durata;
      this.impatto.scintille(o.x[j], o.y[j] - o.altezza(j) / 2, 0, -1, IMPATTO.scintille.colpo);
    }
  }

  /**
   * Midollo Splendente (19/11): camminando lasci un granello di polvere ogni «passo» px; ogni granello dura «durata» s. Chi
   * ne tocca uno resta cieco (sbaglia la mira come dopo l'Abbacinio), poi per «pausa» s la polvere non lo acceca più.
   * I capi non diventano ciechi. Senza l'Unione la scia sparisce.
   */
  private polvere(dt: number, px: number, py: number): void {
    const P = NUMERI_UNIONI_STANZE.midollo.polvere, o = this.orda;
    for (let i = 0; i < o.numero; i++) if (this.pausaPolvere[i] > 0) this.pausaPolvere[i] -= dt;
    if (!this.midollo || !this.lama) {
      this.granelli = 0;
      this.polUltX = NaN;
      return;
    }
    for (let k = this.granelli - 1; k >= 0; k--) {
      if ((this.polEta[k] += dt) < P.durata) continue;
      const u = --this.granelli;
      this.polX[k] = this.polX[u];
      this.polY[k] = this.polY[u];
      this.polEta[k] = this.polEta[u];
    }
    const dx = px - this.polUltX, dy = py - this.polUltY;
    if (!(dx * dx + dy * dy < P.passo * P.passo)) { // anche la prima volta (NaN)
      if (this.polUltX === this.polUltX && this.granelli < MAX_POLVERE) {
        const k = this.granelli++;
        this.polX[k] = px;
        this.polY[k] = py;
        this.polEta[k] = 0;
      }
      this.polUltX = px;
      this.polUltY = py;
    }
    if (!this.granelli) return;
    for (let i = 0; i < o.numero; i++) {
      if (this.pausaPolvere[i] > 0 || !this.colpibile(i) || this.eCapo(i)) continue;
      const r = P.raggio + o.raggio[i];
      for (let k = 0; k < this.granelli; k++) {
        const ex = o.x[i] - this.polX[k], ey = o.y[i] - this.polY[k];
        if (ex * ex + ey * ey > r * r) continue;
        if (this.cieco[i] <= 0) this.accecati++;
        this.cieco[i] = Math.max(this.cieco[i], P.cecita);
        this.pausaPolvere[i] = P.pausa;
        this.accecatiPolvere++;
        this.impatto.scintille(o.x[i], o.y[i] - o.altezza(i) / 2, 0, -1, IMPATTO.scintille.colpo);
        break;
      }
    }
  }

  /** LAB e prove: sparge un cerchio di granelli di polvere di raggio r intorno a (x, y) (servono l'Unione e l'Abbacinio). */
  polvereIntorno(x: number, y: number, r: number): void {
    for (let a = 0; a < 16 && this.granelli < MAX_POLVERE; a++) {
      const k = this.granelli++;
      this.polX[k] = x + r * Math.cos((a * Math.PI) / 8);
      this.polY[k] = y + r * Math.sin((a * Math.PI) / 8);
      this.polEta[k] = 0;
    }
  }

  /** Disegna la scia di Midollo Splendente: granelli chiari che si spengono a retino man mano che invecchiano. */
  private disegnaPolvere(t: Phaser.GameObjects.Graphics): void {
    const P = NUMERI_UNIONI_STANZE.midollo.polvere;
    for (let k = 0; k < this.granelli; k++) {
      const x = Math.round(this.polX[k]) + ((k * 5) % 7) - 3, y = Math.round(this.polY[k]) + ((k * 3) % 5) - 2;
      const vivo = 1 - this.polEta[k] / P.durata; // 1 appena caduto, 0 spento
      if (BAYER_POLVERE[(y & 3) * 4 + (x & 3)] >= vivo * 16) continue;
      const lato = vivo > 0.5 ? 2 : 1;
      t.fillStyle(Math.floor(this.orologio * 12 + k) % 3 === 0 ? P.scuro : P.colore, 1).fillRect(x, y, lato, lato);
    }
  }

  /** LAB: acceca il nemico i (come dopo una schivata perfetta, con i numeri della Lama o di prova). */
  accecaPerProva(i: number): void {
    const prima = this.lama;
    this.lama ??= { durata: 4, sviamento: 90, raggio: 0 };
    this.accieca(i);
    this.lama = prima ?? null;
    if (!prima) this.cieco[i] = 4;
  }

  /** Il nemico i guarda a sinistra? */
  aSinistra(i: number): boolean {
    return this.verso[i] === 1;
  }

  /** Il nemico i è cieco? (per il disegno e le prove) */
  eCieco(i: number): boolean {
    return this.cieco[i] > 0;
  }

  /** Interrompe l'attacco che il nemico i sta preparando: l'avviso si spegne e il nemico si riprende (Campana, Fuoco fatuo). */
  interrompi(i: number): void {
    if (this.stato[i] !== STATO.avviso) return;
    const ricaduto = this.orda.tipo[i] === ID_RICADUTO;
    if (NemiciMondo1.nuovo(this.orda.tipo[i])) this.mondo1.interrompi(i);
    this.stato[i] = STATO.recupero;
    this.tempo[i] = ricaduto ? R.recupero : C.recupero;
    if (this.orda.tipo[i] === ID_CANTORE) this.ricarica[i] = C.ricarica;
    this.interrotti++;
    this.impatto.scintille(this.orda.x[i], this.orda.y[i] - this.orda.altezza(i) / 2, 0, -1, IMPATTO.scintille.colpo);
  }

  /** Il Cerchio di luce dopo il primo colpo: abbaglia (senza ferire) chi è entro r da (x, y) e non è in Quiete per l'abilità. */
  abbagliaCerchio(x: number, y: number, r: number): void {
    const o = this.orda;
    for (let i = 0; i < o.numero; i++) {
      if (!this.colpibile(i) || this.quieteAbilita[i] > 0) continue;
      if (Math.hypot(o.x[i] - x, o.y[i] - y) > r + o.raggio[i]) continue;
      this.quieteAbilita[i] = NEMICI_STANZA.quiete;
      this.statoArma(i);
    }
  }

  /** Il nemico più vicino a (x, y) entro «massimo» px, escluso chi è a terra; -1 se non c'è. */
  vicino(x: number, y: number, massimo: number): number {
    const o = this.orda;
    let migliore = -1, d2min = massimo * massimo;
    for (let i = 0; i < o.numero; i++) {
      if (!this.colpibile(i)) continue;
      const d2 = (o.x[i] - x) ** 2 + (o.y[i] - y) ** 2;
      if (d2 <= d2min) {
        d2min = d2;
        migliore = i;
      }
    }
    return migliore;
  }

  /** Il fotogramma da mostrare per avviso, recupero, morte e rialzo (null: la camminata di sempre). */
  private posa(i: number, st: number, k: number, M: { attacco: Mossa | null; morte: Mossa | null; rinascita: Mossa | null }): string | null {
    const A = M.attacco, D = M.morte, P = M.rinascita, ricaduto = k === 0;
    // a terra il tempo scende da R.rinascita.attesa (Ricaduto) o dalla durata della morte (Cantore)
    if (st === STATO.aTerra && D) {
      const t = (ricaduto ? R.rinascita.attesa : D.totale) - this.tempo[i], steso = D.inizio[D.inizio.length - 1];
      // si rialzerà: appena è steso la crepa comincia a pulsare
      if (this.risorge[i] && P && t >= steso) return P.a((t - steso) % P.totale);
      return D.a(t);
    }
    if (this.rialza[i] > 0 && D) return D.a(this.rialza[i]); // al contrario: dal fondo verso l'inizio
    if (!A) return null;
    if (k >= 2) return this.posaMondo1(i, st, k, A, P);
    const meta = Math.floor(A.fotogrammi.length / 2);
    if (st === STATO.avviso) {
      const durata = ricaduto ? R.avviso : C.avviso;
      return A.fotogrammi[Math.min(meta - 1, Math.floor((1 - this.tempo[i] / durata) * meta))];
    }
    if (st === STATO.recupero) return A.a(A.inizio[meta] + (ricaduto ? R.recupero : C.recupero) - this.tempo[i]);
    return null;
  }

  /**
   * Le pose dei nemici nuovi (4/12). Portabara: «attack» (abbassa la bara) stirato sull'avviso, «special» (la corsa) in
   * cerchio durante la carica, l'ultima posa di «attack» da stordito. Spargicenere: «attack» intero nei primi istanti
   * dell'avviso (pesca e lancia), poi resta sull'ultima posa. Prefica: «attack» (il gesto del filo) stirato sull'avviso.
   */
  private posaMondo1(i: number, st: number, k: number, A: Mossa, S: Mossa | null): string | null {
    const n = A.fotogrammi.length;
    if (st === STATO.avviso) {
      const durata = this.mondo1.avviso(i), passato = durata - Math.max(0, this.tempo[i]);
      const tutto = k === 3 ? NEMICI_MONDO1.spargicenere.lancio : durata; // la Spargicenere lancia all'inizio
      return A.fotogrammi[Math.min(n - 1, Math.floor((passato / tutto) * n))];
    }
    if (st === STATO_MONDO1.corsa) return S ? S.fotogrammi[Math.floor(this.orologio * 10) % S.fotogrammi.length] : A.fotogrammi[n - 1];
    if (st === STATO_MONDO1.stordito) return A.fotogrammi[n - 1];
    if (st === STATO.recupero && k === 3) return A.fotogrammi[n - 1];
    return null;
  }

  /** Disegno: sprite (dalla Orda, poi ritoccati), avvisi a terra, comparse, grumi, barre della salute dei feriti. */
  disegna(cam: Phaser.Cameras.Scene2D.Camera, gx: number, gy: number): void {
    this.sopraBuio.clear();
    const o = this.orda, t = this.terra.clear(), s = this.sopra.clear(), col = NEMICI_STANZA.colori, B = NEMICI_STANZA.barra, E = NEMICI_STANZA.effetti;
    o.disegna(cam, 64, gx, gy);
    this.disegnaPolvere(t);
    this.ombre.inizia();
    this.seth.disegnaProiettili(this.sopraBuio, this.orologio); // falci e detriti di Seth, sopra il buio
    for (let i = 0; i < o.numero; i++) {
      const sp = o.spriteDi(i), st = this.stato[i], x = Math.round(o.x[i]), y = Math.round(o.y[i]);
      // schiacciamento: largo e basso subito dopo il colpo, poi torna come prima
      const k = Math.max(0, this.schiaccia[i]) / IMPATTO.schiaccia.durata, S = IMPATTO.schiaccia, ing = o.ingrandimentoDi(i);
      sp.setScale(ing * (1 + (S.largo - 1) * k), ing * (1 + (S.basso - 1) * k)).setDepth(PROFONDITA.aTerra + 10 + y);
      if (sp.anims.currentAnim) {
        if (st !== STATO.cammina || this.fermo[i] > 0 || this.fermi[i]) sp.anims.pause();
        else sp.anims.resume();
      }
      if (o.tipo[i] === ID_CAMPANARO) {
        // il Campanaro: la sua posa, il lampo bianco e i suoi avvisi; la salute è nella barra grande in cima (barra-capo.ts)
        const pc = this.capo.posa(sp);
        if (pc) sp.anims.pause(), sp.setFrame(pc);
        else if (sp.anims.currentAnim) sp.anims.resume();
        const trema = this.capo.inAvviso ? (Math.floor(this.orologio * 30) % 2 === 0 ? -1 : 1) : 0;
        sp.setPosition(x + trema, y).setFlipX(this.verso[i] === 1).setAngle(0);
        if (this.bianco[i] > 0 || o.inLampo(i)) sp.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        else if (this.capo.inAvviso && Math.floor(this.orologio * 12) % 2 === 0) sp.setTint(colore(col.bordo)).setTintMode(Phaser.TintModes.ADD);
        else sp.clearTint();
        this.capo.disegna(t, this.sopraBuio, x, y, this.orologio);
        continue;
      }
      if (o.tipo[i] === ID_SETH) {
        // Seth: la posa special negli avvisi, il lampo bianco; nel Passo della Morte è affondato (a retino: si vede a lampi)
        const pc = this.seth.posa(sp);
        if (pc) sp.anims.pause(), sp.setFrame(pc);
        else if (sp.anims.currentAnim) sp.anims.resume();
        const trema = this.seth.inAvviso && !this.seth.affondato ? (Math.floor(this.orologio * 30) % 2 === 0 ? -1 : 1) : 0;
        sp.setPosition(x + trema, y).setFlipX(this.verso[i] === 1).setAngle(0);
        sp.setVisible(!this.seth.affondato || Math.floor(this.orologio * 10) % 2 === 0);
        if (this.bianco[i] > 0 || o.inLampo(i)) sp.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        else if (this.seth.inAvviso && Math.floor(this.orologio * 12) % 2 === 0) sp.setTint(colore(col.bordo)).setTintMode(Phaser.TintModes.ADD);
        else sp.clearTint();
        this.seth.disegna(t, this.sopraBuio, x, y, this.orologio);
        continue;
      }
      const kt = kDi(o.tipo[i]), M = this.mosse[kt], nuovo = kt >= 2;
      const posa = this.posa(i, st, kt, M);
      if (posa) sp.anims.pause(), sp.setFrame(posa);
      let ox = 0, oy = 0;
      if ((st === STATO.avviso && !this.fermi[i] && !M.attacco) || st === STATO_MONDO1.stordito) {
        // l'avviso senza l'animazione «attack»: il nemico trema e si solleva un poco
        ox = Math.floor(this.orologio * 30) % 2 === 0 ? -1 : 1;
        oy = -2;
      }
      const steso = st === STATO.aTerra && !M.morte; // senza «death»: steso di lato e scuro
      if (o.elite[i] && st !== STATO.aTerra) {
        // d'élite (4/12): un anello d'oro ai piedi
        const r = Math.round(o.raggio[i] * 1.4);
        t.lineStyle(2, colore(ELITE_STANZE.colori.anello), 1).strokeEllipse(x, y, 2 * r, r);
      }
      if (st === STATO_MONDO1.stordito) oy = 0;
      this.mondo1.disegnaVelo(t, i, x, y);
      sp.setPosition(x + ox, y + oy).setFlipX(this.verso[i] === 1);
      sp.setAngle(steso ? (this.verso[i] ? 90 : -90) : 0);
      if (steso) sp.setTint(0x5a4a4a).setTintMode(Phaser.TintModes.MULTIPLY);
      else if (st === STATO.aTerra) sp.clearTint();
      else if (this.bianco[i] > 0 || o.inLampo(i)) sp.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else if (st === STATO.avviso && Math.floor(this.orologio * 12) % 2 === 0) sp.setTint(colore(this.coloreAvviso(o.tipo[i]))).setTintMode(Phaser.TintModes.ADD);
      else if (this.cieco[i] > 0) sp.setTint(0x6f6f8f).setTintMode(Phaser.TintModes.MULTIPLY); // cieco: spento e bluastro
      else sp.clearTint();
      if (nuovo) this.mondo1.disegna(t, s, i, x, y, this.orologio);
      else if (st === STATO.avviso || this.colpo[i] > 0) this.disegnaAvviso(t, s, i, x, y);
      if (st !== STATO.aTerra && o.salute[i] < o.saluteMassima[i]) {
        const L = B.larghezza * 2, H = B.altezza * 2, bx = x - Math.floor(L / 2), by = y + B.distanza;
        const pieno = Math.round((B.larghezza - 2) * Math.max(0, o.salute[i] / o.saluteMassima[i])) * 2;
        s.fillStyle(0x120606).fillRect(bx, by, L, H);
        s.fillStyle(0x3a0c10).fillRect(bx + 2, by + 2, L - 4, H - 4);
        s.fillStyle(0xc0262d).fillRect(bx + 2, by + 2, pieno, H - 4);
      }
    }
    // le ombre, con il fotogramma già scelto: restano ai piedi anche quando il nemico si solleva nell'avviso o è a terra;
    // Seth affondato nel Passo della Morte lampeggia, la sua ombra no (Edoardo, 19/11)
    for (let i = 0; i < o.numero; i++) {
      const sp = o.spriteDi(i);
      if (sp.visible || (o.tipo[i] === ID_SETH && this.seth.affondato)) this.ombre.ombra(sp, Math.round(o.x[i]), Math.round(o.y[i]));
    }
    this.ombre.fine();
    // il segno a terra dove sta per comparire un nemico: un anello che si stringe
    for (let c = 0; c < this.comparse; c++) {
      const x = Math.round(this.cX[c]), y = Math.round(this.cY[c]);
      const grande = this.cTipo[c] >= 2 ? 2 : 1; // i capi: un segno più grande
      const r = Math.max(4, Math.round(grande * (6 + 14 * Math.min(1, this.cTempo[c] / ONDATA.comparsa))));
      t.lineStyle(2, colore(col.bordo), 1).strokeEllipse(x, y, 2 * r, r);
      t.fillStyle(colore(col.comparsa)).fillEllipse(x, y, r, Math.max(2, Math.round(r / 2)));
    }
    // le pozze di cera: l'effetto pixelfx, con il fotogramma scelto dal tempo passato (così sparisce insieme al suo danno);
    // senza foglio, un'ellisse con il bordo scuro e un riflesso, a pixel interi
    if (this.pSprite.length) {
      for (let k = 0; k < MAX_POZZE; k++) {
        const im = this.pSprite[k];
        if (k >= this.pozze) {
          im.setVisible(false);
          continue;
        }
        const f = Math.min(this.pFotogrammi - 1, Math.floor(((P.durata - this.pTempo[k]) / P.durata) * this.pFotogrammi));
        im.setFrame(String(f)).setPosition(Math.round(this.pX[k]), Math.round(this.pY[k])).setVisible(true);
      }
    }
    for (let k = 0; k < (this.pSprite.length ? 0 : this.pozze); k++) {
      const x = Math.round(this.pX[k]), y = Math.round(this.pY[k]), r = Math.round(this.raggioPozza(k));
      if (r < 2) continue;
      t.fillStyle(colore(col.pozzaBordo)).fillEllipse(x, y, 2 * r + 4, r + 4);
      t.fillStyle(colore(col.pozza)).fillEllipse(x, y, 2 * r, r);
      t.fillStyle(colore(col.pozzaLuce)).fillEllipse(x - Math.round(r / 3), y - Math.round(r / 6), Math.round(r / 2), Math.max(2, Math.round(r / 5)));
    }
    for (let k = 0; k < this.grumi; k++) {
      const x = Math.round(this.gX[k]), y = Math.round(this.gY[k]);
      t.fillStyle(0x000000).fillEllipse(x, y, 2 * C.grumo.raggio, C.grumo.raggio); // ombra a terra
      // appena sputato è alla bocca: scende in volo fino alla sua altezza (C.bocca.discesa)
      const resta = 1 - Math.min(1, this.gVita[k] / C.bocca.discesa), e = resta * resta;
      const gx = Math.round(x + this.gBX[k] * e), alto = Math.round(C.grumo.altezza + (this.gBH[k] - C.grumo.altezza) * e);
      const sp = this.gSprite[k].setPosition(gx, y - alto).setVisible(true);
      if (sp.texture.key === E.grumo) sp.setFrame(String(Math.floor(this.gVita[k] * E.fps) % (sp.texture.frameTotal - 1)));
      // la scia: qualche goccia che resta indietro, sempre più piccola
      const v = Math.hypot(this.gVX[k], this.gVY[k]) || 1, ux = this.gVX[k] / v, uy = this.gVY[k] / v;
      for (let n = 1; n <= E.scia; n++) {
        const d = C.grumo.raggio + n * 5, l = Math.max(1, 4 - n);
        s.fillStyle(colore(n === 1 ? col.grumo : col.grumoBordo)).fillRect(Math.round(gx - ux * d - l / 2), Math.round(y - alto - uy * d - l / 2), l, l);
      }
    }
    for (let k = this.grumi; k < MAX_GRUMI; k++) this.gSprite[k].setVisible(false);
    this.mondo1.disegnaCerchi(t, s, this.orologio);
  }

  /** Il colore del lampo del nemico durante l'avviso: rosso da vicino, arancione da lontano, viola il gesto della Prefica. */
  private coloreAvviso(t: number): string {
    const col = NEMICI_STANZA.colori;
    if (t === ID_RICADUTO || t === ID_PORTABARA) return col.bordo;
    return t === ID_PREFICA ? NEMICI_MONDO1.colori.filo : col.linea;
  }

  /** Avviso a terra: lo spicchio del graffio che si riempie, o la linea del canto fino al muro. */
  private disegnaAvviso(g: Phaser.GameObjects.Graphics, sopra: Phaser.GameObjects.Graphics, i: number, x: number, y: number): void {
    const col = NEMICI_STANZA.colori, a = Math.atan2(this.dirY[i], this.dirX[i]);
    if (this.orda.tipo[i] === ID_RICADUTO) {
      const mezza = Phaser.Math.DegToRad(R.graffio.ampiezza / 2), r = R.graffio.raggio;
      const pieno = this.colpo[i] > 0 ? 1 : 1 - Math.max(0, this.tempo[i]) / R.avviso;
      g.fillStyle(colore(this.colpo[i] > 0 ? col.graffio : col.avviso));
      g.slice(x, y, Math.max(2, Math.round(r * pieno)), a - mezza, a + mezza, false).fillPath();
      g.lineStyle(2, colore(col.bordo), 1);
      g.slice(x, y, r, a - mezza, a + mezza, false).strokePath();
      return;
    }
    // la linea del Cantore: dal Cantore al muro, nella direzione del grumo; lampeggia, poi resta accesa nell'ultimo terzo
    if (this.colpo[i] > 0) return;
    // il grumo che si forma nella bocca del Cantore mentre canta (sopra lo sprite)
    const r = Math.max(2, Math.round(C.grumo.raggio * (1 - Math.max(0, this.tempo[i]) / C.avviso)));
    sopra.fillStyle(colore(col.grumo)).fillCircle(x + (this.verso[i] ? -1 : 1) * C.bocca.canto[0], y - C.bocca.canto[1], r);
    const acceso = this.tempo[i] <= C.avviso / 3 || Math.floor(this.orologio * 8) % 2 === 0;
    if (!acceso) return;
    const lung = this.finoAlMuro(x, y, this.dirX[i], this.dirY[i]);
    g.lineStyle(2, colore(col.linea), 1).lineBetween(x, y, Math.round(x + Math.cos(a) * lung), Math.round(y + Math.sin(a) * lung));
  }

  /** Distanza da (x, y) al bordo del pavimento andando in direzione (dx, dy). */
  private finoAlMuro(x: number, y: number, dx: number, dy: number): number {
    let t = Infinity;
    if (dx > 0) t = Math.min(t, (MISURA.larghezza - x) / dx);
    else if (dx < 0) t = Math.min(t, -x / dx);
    if (dy > 0) t = Math.min(t, (MISURA.altezza - y) / dy);
    else if (dy < 0) t = Math.min(t, -y / dy);
    return Number.isFinite(t) ? t : 0;
  }
}

/** Un'animazione dello sprite vista come fotogrammi con il loro inizio (secondi): si sceglie il fotogramma per tempo. */
interface Mossa {
  fotogrammi: string[];
  durate: number[];
  inizio: number[];
  totale: number;
  /** Il fotogramma al tempo t (secondi dall'inizio); oltre la fine resta sull'ultimo. */
  a(t: number): string;
}

function mossa(scena: Phaser.Scene, chiave: string): Mossa | null {
  const anim = scena.anims.get(chiave);
  if (!anim || anim.frames.length < 2) return null;
  const fotogrammi = anim.frames.map((f) => String(f.textureFrame));
  const durate = anim.frames.map((f) => (f.duration || 100) / 1000);
  const inizio: number[] = [];
  let totale = 0;
  for (const d of durate) inizio.push(totale), (totale += d);
  return {
    fotogrammi, durate, inizio, totale,
    a(t: number): string {
      let k = 0;
      while (k < inizio.length - 1 && t >= inizio[k + 1]) k++;
      return fotogrammi[k];
    },
  };
}
