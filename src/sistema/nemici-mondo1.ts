/*
 * I nemici nuovi del Mondo 1 (4/12): il «cervello» del Portabara, della Spargicenere e della Prefica. Vivono nella Orda
 * come Ricaduto e Cantore (così Echi, stati e reazioni li toccano) e passano da NemiciStanza, che fa per tutti comparsa,
 * morte, Quiete, impatto e contatto; qui ci sono solo il loro modo di muoversi, i loro attacchi e i loro avvisi a terra.
 * - Portabara: a terra una striscia rossa fino al muro che si riempie (l'avviso), poi corre dritto lungo la striscia;
 *   contro il muro o un'urna resta stordito. Uscire dalla striscia all'ultimo istante è la schivata perfetta.
 * - Spargicenere: cerchi arancioni in fila sulla tua strada che si riempiono mentre la cenere vola ad arco; caduta,
 *   ferisce chi è dentro e brucia ancora un poco. Uscire da un cerchio all'ultimo istante è la schivata perfetta.
 * - Prefica: non attacca. Lega un alleato con un filo viola: finché lei vive e il filo regge, l'alleato prende meno danno
 *   (Orda.velo). Si tiene dietro di lui, dalla parte opposta alla tua; senza alleati scappa.
 * Tutto in array preparati all'inizio (niente allocazioni nel ciclo di gioco). Numeri in NEMICI_MONDO1
 * (src/data/nemici-mondo1.ts).
 */
import Phaser from 'phaser';
import { NEMICI_MONDO1 } from '../data/nemici-mondo1';
import { CAPIENZA, ID_PORTABARA, ID_PREFICA, ID_SPARGICENERE } from './orda';
import type { NemiciStanza } from './nemici-stanza';
import type { Effetti } from './effetti';
import { areaCamminabile } from './stanza';
import { suona } from './audio';

const PB = NEMICI_MONDO1.portabara;
const SP = NEMICI_MONDO1.spargicenere;
const PR = NEMICI_MONDO1.prefica;
const COL = NEMICI_MONDO1.colori;
const MAX_CERCHI = 30; // cerchi di cenere insieme (in arrivo e braci)
const colore = (h: string): number => parseInt(h.slice(1), 16);

/** Gli stati in più dei nemici nuovi (gli altri sono in STATO di nemici-stanza). */
export const STATO_MONDO1 = { corsa: 5, stordito: 6 } as const;

export class NemiciMondo1 {
  // dati per nemico, uno per posto della Orda (seguono i nemici quando cambiano posto)
  readonly attesa = new Float32Array(CAPIENZA); // secondi prima della prossima carica, del prossimo lancio, del prossimo filo
  private percorsa = new Float32Array(CAPIENZA); // Portabara: px già corsi in questa carica
  private preso = new Uint8Array(CAPIENZA); // Portabara: ha già preso il personaggio in questa carica
  private seconda = new Uint8Array(CAPIENZA); // Portabara d'élite: la seconda carica è già partita
  private dentro = new Float32Array(CAPIENZA); // Portabara: secondi alla corsa l'ultima volta che il personaggio era nella striscia
  readonly sX = new Float32Array(CAPIENZA); // Portabara: inizio della striscia (dove ha cominciato l'avviso)
  readonly sY = new Float32Array(CAPIENZA);
  readonly filo1 = new Float32Array(CAPIENZA); // Prefica: id dell'alleato legato + 1 (0 = nessuno)
  readonly filo2 = new Float32Array(CAPIENZA); // Prefica d'élite: il secondo filo
  private bersaglio = new Float32Array(CAPIENZA); // Prefica: id + 1 di chi sta per legare (durante il gesto)
  /** Il velo della Prefica su ogni nemico (la parte di danno tolta): lo legge la Orda. */
  readonly velo = new Float32Array(CAPIENZA);
  // cerchi di cenere: dove, da chi, e quanto manca (fase 0: la cenere è in volo; fase 1: braci a terra)
  cerchi = 0;
  readonly cX = new Float32Array(MAX_CERCHI);
  readonly cY = new Float32Array(MAX_CERCHI);
  readonly cTempo = new Float32Array(MAX_CERCHI);
  readonly cFase = new Uint8Array(MAX_CERCHI);
  readonly cDurata = new Float32Array(MAX_CERCHI); // la durata dell'avviso di quel lancio
  private cDentro = new Float32Array(MAX_CERCHI); // secondi alla caduta l'ultima volta che il personaggio era dentro
  private cOrigine = new Float32Array(MAX_CERCHI); // id della Spargicenere che l'ha lanciata
  private cMX = new Float32Array(MAX_CERCHI); // la mano della Spargicenere al lancio (da dove parte l'arco)
  private cMY = new Float32Array(MAX_CERCHI);
  // il personaggio al passo prima: per sapere dove sta andando (i cerchi si mettono sulla sua strada)
  private pxPrima = NaN;
  private pyPrima = NaN;
  private vx = 0;
  private vy = 0;
  // per il LAB e le prove
  cariche = 0;
  storditi = 0;
  lanci = 0;
  fili = 0;

  constructor(private readonly n: NemiciStanza, private readonly effetti: Effetti) {
    n.orda.registraCampi(this.attesa, this.percorsa, this.preso, this.seconda, this.dentro, this.sX, this.sY,
      this.filo1, this.filo2, this.bersaglio, this.velo);
    n.orda.velo = this.velo;
  }

  /** Il tipo della Orda è uno dei nemici nuovi? */
  static nuovo(t: number): boolean {
    return t === ID_PORTABARA || t === ID_SPARGICENERE || t === ID_PREFICA;
  }

  /** Un nemico nuovo appena nato nel posto i. */
  nasce(i: number): void {
    const t = this.n.orda.tipo[i];
    this.attesa[i] = t === ID_PORTABARA ? PB.carica.prima : t === ID_SPARGICENERE ? SP.primoLancio : PR.prima;
    this.percorsa[i] = this.preso[i] = this.seconda[i] = 0;
    this.dentro[i] = Infinity;
    this.filo1[i] = this.filo2[i] = this.bersaglio[i] = this.velo[i] = 0;
  }

  svuota(): void {
    this.cerchi = 0;
    this.velo.fill(0);
    this.pxPrima = this.pyPrima = NaN;
    this.vx = this.vy = 0;
  }

  /** Durata dell'avviso del nemico i (per l'animazione): carica, lancio o gesto del filo. */
  avviso(i: number): number {
    const t = this.n.orda.tipo[i];
    if (t === ID_PORTABARA) return this.n.orda.elite[i] && this.seconda[i] ? PB.elite.seconda : PB.carica.avviso;
    return t === ID_SPARGICENERE ? SP.avviso : PR.avviso;
  }

  /** Inizio di ogni passo: dove sta andando il personaggio e il velo delle Prefiche (prima di ogni colpo). */
  inizia(dt: number, px: number, py: number): void {
    if (this.pxPrima === this.pxPrima && dt > 0) {
      // velocità smussata: un passo solo è troppo nervoso
      this.vx += ((px - this.pxPrima) / dt - this.vx) * 0.3;
      this.vy += ((py - this.pyPrima) / dt - this.vy) * 0.3;
    }
    this.pxPrima = px;
    this.pyPrima = py;
    // il velo: ogni filo di una Prefica viva protegge il suo alleato
    const o = this.n.orda;
    for (let j = 0; j < o.numero; j++) this.velo[j] = 0;
    for (let i = 0; i < o.numero; i++) {
      if (o.tipo[i] !== ID_PREFICA || !this.inPiedi(i)) continue;
      const a = this.indice(this.filo1[i]), b = this.indice(this.filo2[i]);
      if (a >= 0) this.velo[a] = PR.riduzione;
      if (b >= 0) this.velo[b] = PR.riduzione;
    }
  }

  /**
   * Un passo del nemico nuovo i (in piedi, non fermo). passo: dt per la sua velocità (rallentamenti e Cerchio di luce).
   * (px, py) i piedi del personaggio; (dx, dy) verso di lui, d la distanza. Restituisce il danno che gli fa.
   */
  passo(i: number, dt: number, passo: number, px: number, py: number, dx: number, dy: number, d: number): number {
    const t = this.n.orda.tipo[i];
    if (t === ID_PORTABARA) return this.portabara(i, dt, passo, px, py, dx, dy, d);
    if (t === ID_SPARGICENERE) this.spargicenere(i, dt, passo, px, py, dx, dy, d);
    else this.prefica(i, dt, passo, px, py, dx, dy, d);
    return 0;
  }

  // ——— Portabara ———

  private portabara(i: number, dt: number, passo: number, px: number, py: number, dx: number, dy: number, d: number): number {
    const n = this.n, o = n.orda, st = n.stato[i], C = PB.carica;
    if (st === STATO_MONDO1.stordito || st === 3 /* recupero */) {
      if ((n.tempo[i] -= dt) <= 0) {
        n.stato[i] = 1; // cammina
        if (o.elite[i] && !this.seconda[i]) {
          // d'élite: subito la seconda carica, con l'avviso più corto
          this.seconda[i] = 1;
          this.iniziaCarica(i, dx / d, dy / d, PB.elite.seconda);
        } else {
          this.seconda[i] = 0;
          this.attesa[i] = C.ricarica;
        }
      }
      return 0;
    }
    if (st === 2 /* avviso */) {
      const prima = n.tempo[i];
      n.tempo[i] -= dt;
      if (this.nellaStriscia(i, px, py)) this.dentro[i] = prima;
      if (n.tempo[i] <= 0) {
        // parte: se il personaggio è uscito dalla striscia all'ultimo istante, schivata perfetta
        if (!this.nellaStriscia(i, px, py) && this.dentro[i] <= n.finestra) {
          n.schivate++;
          n.accieca(i);
        }
        n.stato[i] = STATO_MONDO1.corsa;
        this.percorsa[i] = 0;
        this.preso[i] = 0;
        this.cariche++;
        suona('campana');
      }
      return 0;
    }
    if (st === STATO_MONDO1.corsa) {
      // corre dritto: contro il muro o un'urna si ferma stordito
      const a = areaCamminabile(), v = C.velocita * passo;
      const vx = o.x[i] + n.dirX[i] * v, vy = o.y[i] + n.dirY[i] * v;
      let sbatte = vx < a.x0 || vx > a.x1 || vy < a.y0 || vy > a.y1;
      o.x[i] = Phaser.Math.Clamp(vx, a.x0, a.x1);
      o.y[i] = Phaser.Math.Clamp(vy, a.y0, a.y1);
      if (n.ostacoli) {
        const qx = o.x[i], qy = o.y[i];
        n.ostacoli.spingi(o.x, o.y, i, o.raggio[i]);
        // l'urna lo ha respinto all'indietro: ci ha sbattuto contro
        if ((o.x[i] - qx) * n.dirX[i] + (o.y[i] - qy) * n.dirY[i] < -1) sbatte = true;
      }
      this.percorsa[i] += v;
      let danno = 0;
      const r = o.raggio[i] + n.corpo;
      if (!this.preso[i] && (o.x[i] - px) ** 2 + (o.y[i] - py) ** 2 < r * r) {
        this.preso[i] = 1;
        danno = C.danno;
      }
      if (sbatte) {
        n.stato[i] = STATO_MONDO1.stordito;
        n.tempo[i] = C.stordito;
        this.storditi++;
        this.effetti.scoppio(o.x[i] + n.dirX[i] * o.raggio[i], o.y[i] - 20);
        suona('danno');
      } else if (this.percorsa[i] >= C.corsa) {
        n.stato[i] = 3;
        n.tempo[i] = C.recupero;
      }
      return danno;
    }
    // cammina verso il personaggio; a distanza giusta e carico, prepara la carica
    this.attesa[i] -= dt;
    if (this.attesa[i] <= 0 && d >= C.minima && d <= C.massima) this.iniziaCarica(i, dx / d, dy / d, C.avviso);
    else {
      o.x[i] += (dx / d) * PB.velocita * passo;
      o.y[i] += (dy / d) * PB.velocita * passo;
    }
    return 0;
  }

  private iniziaCarica(i: number, dx: number, dy: number, durata: number): void {
    const o = this.n.orda;
    this.n.iniziaAvviso(i, dx, dy, durata);
    this.sX[i] = o.x[i];
    this.sY[i] = o.y[i];
    this.dentro[i] = Infinity;
  }

  /** Lunghezza della striscia del Portabara i: fino al muro, al massimo la corsa. */
  lunghezzaStriscia(i: number): number {
    const a = areaCamminabile(), x = this.sX[i], y = this.sY[i], dx = this.n.dirX[i], dy = this.n.dirY[i];
    let t: number = PB.carica.corsa;
    if (dx > 0.001) t = Math.min(t, (a.x1 - x) / dx);
    else if (dx < -0.001) t = Math.min(t, (a.x0 - x) / dx);
    if (dy > 0.001) t = Math.min(t, (a.y1 - y) / dy);
    else if (dy < -0.001) t = Math.min(t, (a.y0 - y) / dy);
    return Math.max(0, t) + this.n.orda.raggio[i];
  }

  /** Il personaggio in (px, py) è dentro la striscia della carica del Portabara i? */
  nellaStriscia(i: number, px: number, py: number, margine = 0): boolean {
    const ex = px - this.sX[i], ey = py - this.sY[i], dx = this.n.dirX[i], dy = this.n.dirY[i];
    const lungo = ex * dx + ey * dy, lato = Math.abs(ex * dy - ey * dx), c = this.n.corpo + margine;
    return lungo >= -c && lungo <= this.lunghezzaStriscia(i) + c && lato <= PB.carica.larghezza / 2 + c;
  }

  // ——— Spargicenere ———

  private spargicenere(i: number, dt: number, passo: number, px: number, py: number, dx: number, dy: number, d: number): void {
    const n = this.n, o = n.orda, st = n.stato[i];
    if (st === 3) {
      if ((n.tempo[i] -= dt) <= 0) n.stato[i] = 1;
      return;
    }
    if (st === 2) {
      // la cenere è già partita: i cerchi vanno avanti da soli; lei finisce il gesto
      if ((n.tempo[i] -= dt) <= 0) {
        n.stato[i] = 3;
        n.tempo[i] = SP.recupero;
        this.attesa[i] = SP.ricarica;
      }
      return;
    }
    this.attesa[i] -= dt;
    if (this.attesa[i] <= 0 && d <= SP.portata) {
      this.lancia(i, px, py, dx / d, dy / d);
      return;
    }
    const v = SP.velocita * passo;
    if (d < SP.distanza.minima) o.x[i] -= (dx / d) * v, o.y[i] -= (dy / d) * v;
    else if (d > SP.distanza.massima) o.x[i] += (dx / d) * v, o.y[i] += (dy / d) * v;
  }

  /** La Spargicenere i lancia la cenere: i cerchi in fila sulla strada del personaggio (o sulla retta verso di lui se è fermo). */
  private lancia(i: number, px: number, py: number, ux: number, uy: number): void {
    const n = this.n, o = n.orda;
    n.iniziaAvviso(i, ux, uy, SP.avviso);
    // da cieca sbaglia: i cerchi vanno dove guarda, non su di te
    const cieca = n.eCieco(i);
    const v = Math.hypot(this.vx, this.vy);
    let fx = ux, fy = uy;
    if (v > 20 && !cieca) {
      fx = this.vx / v;
      fy = this.vy / v;
    }
    const cx = cieca ? o.x[i] + n.dirX[i] * SP.distanza.minima : px, cy = cieca ? o.y[i] + n.dirY[i] * SP.distanza.minima : py;
    const quanti = o.elite[i] ? SP.elite.cerchi : SP.cerchi.quanti, a = areaCamminabile(), lato = n.dirX[i] < 0 ? -1 : 1;
    for (let k = 0; k < quanti && this.cerchi < MAX_CERCHI; k++) {
      const s = k - (quanti - 1) / 2, c = this.cerchi++;
      this.cX[c] = Phaser.Math.Clamp(cx + fx * SP.cerchi.passo * s, a.x0, a.x1);
      this.cY[c] = Phaser.Math.Clamp(cy + fy * SP.cerchi.passo * s, a.y0, a.y1);
      this.cTempo[c] = this.cDurata[c] = SP.avviso;
      this.cFase[c] = 0;
      this.cDentro[c] = Infinity;
      this.cOrigine[c] = o.id[i];
      this.cMX[c] = o.x[i] + lato * SP.mano[0];
      this.cMY[c] = o.y[i] - SP.mano[1];
    }
    this.lanci++;
  }

  /**
   * Un attacco interrotto (Campana, Fuoco fatuo): il Portabara non carica (e d'élite non fa la seconda), la Prefica non
   * lega, la Spargicenere tiene nell'urna la cenere non ancora lanciata (quella già in volo cade comunque).
   */
  interrompi(i: number): void {
    const o = this.n.orda, t = o.tipo[i];
    if (t === ID_PORTABARA) {
      this.seconda[i] = 1;
      this.attesa[i] = PB.carica.ricarica;
    } else if (t === ID_PREFICA) {
      this.bersaglio[i] = 0;
      this.attesa[i] = PR.ricarica;
    } else {
      this.attesa[i] = SP.ricarica;
      if (SP.avviso - this.n.tempo[i] >= SP.lancio) return;
      for (let c = this.cerchi - 1; c >= 0; c--) if (this.cFase[c] === 0 && this.cOrigine[c] === o.id[i]) this.togliCerchio(c);
    }
  }

  /** I cerchi di cenere: cadono allo scadere (danno o schivata perfetta), poi bruciano. Restituisce il danno al personaggio. */
  aggiornaCerchi(dt: number, px: number, py: number): number {
    let danno = 0, schivata = false;
    const n = this.n, r = SP.cerchi.raggio + n.corpo;
    for (let c = this.cerchi - 1; c >= 0; c--) {
      const prima = this.cTempo[c];
      this.cTempo[c] -= dt;
      const dentro = (this.cX[c] - px) ** 2 + ((this.cY[c] - py) * 2) ** 2 < r * r; // un'ellisse larga il doppio che alta
      if (this.cFase[c] === 0) {
        if (dentro) this.cDentro[c] = prima;
        if (this.cTempo[c] > 0) continue;
        if (dentro) danno = Math.max(danno, SP.cerchi.danno);
        else if (this.cDentro[c] <= n.finestra && !schivata) {
          schivata = true; // uscito da un cerchio all'ultimo istante: una schivata sola per caduta
          n.schivate++;
          const j = this.indice(this.cOrigine[c] + 1);
          if (j >= 0) n.accieca(j);
        }
        this.effetti.scoppio(this.cX[c], this.cY[c] - 4);
        this.cFase[c] = 1;
        this.cTempo[c] = SP.braci.durata;
        continue;
      }
      if (this.cTempo[c] <= 0) {
        this.togliCerchio(c);
        continue;
      }
      if (dentro) danno = Math.max(danno, SP.braci.danno);
    }
    return danno;
  }

  private togliCerchio(c: number): void {
    const u = --this.cerchi;
    this.cX[c] = this.cX[u];
    this.cY[c] = this.cY[u];
    this.cTempo[c] = this.cTempo[u];
    this.cFase[c] = this.cFase[u];
    this.cDurata[c] = this.cDurata[u];
    this.cDentro[c] = this.cDentro[u];
    this.cOrigine[c] = this.cOrigine[u];
    this.cMX[c] = this.cMX[u];
    this.cMY[c] = this.cMY[u];
  }

  // ——— Prefica ———

  private prefica(i: number, dt: number, passo: number, px: number, py: number, dx: number, dy: number, d: number): void {
    const n = this.n, o = n.orda;
    // i fili che si spezzano: alleato battuto, a terra o troppo lontano
    if (this.filo1[i] && !this.regge(i, this.filo1[i])) this.filo1[i] = 0, (this.attesa[i] = Math.max(this.attesa[i], PR.ricarica));
    if (this.filo2[i] && !this.regge(i, this.filo2[i])) this.filo2[i] = 0, (this.attesa[i] = Math.max(this.attesa[i], PR.ricarica));
    if (this.filo1[i] === 0 && this.filo2[i]) this.filo1[i] = this.filo2[i], (this.filo2[i] = 0);
    if (n.stato[i] === 3 && (n.tempo[i] -= dt) <= 0) n.stato[i] = 1; // dopo un gesto interrotto
    if (n.stato[i] === 2) {
      // il gesto: alla fine il filo parte verso chi aveva scelto, se c'è ancora
      if ((n.tempo[i] -= dt) <= 0) {
        n.stato[i] = 1;
        const scelto = this.bersaglio[i], j = this.indice(scelto);
        this.bersaglio[i] = 0; // prima di libero(): se no la Prefica trova sé stessa come chi l'ha già preso
        if (j >= 0 && this.libero(j) && Math.hypot(o.x[j] - o.x[i], o.y[j] - o.y[i]) <= PR.rottura) {
          if (!this.filo1[i]) this.filo1[i] = scelto;
          else this.filo2[i] = scelto;
          this.fili++;
          suona('campana');
        }
        this.attesa[i] = PR.prima;
      }
      return;
    }
    const quanti = o.elite[i] ? PR.elite.fili : 1;
    const liberi = quanti - (this.filo1[i] ? 1 : 0) - (this.filo2[i] ? 1 : 0);
    this.attesa[i] -= dt;
    if (liberi > 0 && this.attesa[i] <= 0) {
      const j = this.scegli(i);
      if (j >= 0) {
        this.bersaglio[i] = o.id[j] + 1;
        const ex = o.x[j] - o.x[i], ey = o.y[j] - o.y[i], l = Math.hypot(ex, ey) || 1;
        n.iniziaAvviso(i, ex / l, ey / l, PR.avviso);
        return;
      }
    }
    // dove andare: dietro il primo alleato legato; se no verso l'alleato libero più vicino; se no lontano da te
    const v = PR.velocita * passo;
    const a = this.indice(this.filo1[i]);
    let tx = NaN, ty = NaN;
    if (a >= 0) {
      const ex = o.x[a] - px, ey = o.y[a] - py, l = Math.hypot(ex, ey) || 1;
      tx = o.x[a] + (ex / l) * PR.dietro;
      ty = o.y[a] + (ey / l) * PR.dietro;
    } else if (liberi > 0) {
      const j = this.scegli(i, Infinity);
      if (j >= 0) tx = o.x[j], ty = o.y[j];
    }
    if (tx === tx && d >= PR.fuga * 0.6) {
      const ex = tx - o.x[i], ey = ty - o.y[i], l = Math.hypot(ex, ey);
      if (l > 6) o.x[i] += (ex / l) * Math.min(v, l), o.y[i] += (ey / l) * Math.min(v, l);
    } else if (d < PR.fuga) {
      o.x[i] -= (dx / d) * v;
      o.y[i] -= (dy / d) * v;
    }
  }

  /** L'alleato più vicino alla Prefica i che si può legare (non un capo, non una Prefica, non già legato), entro «massimo». */
  private scegli(i: number, massimo: number = PR.portata): number {
    const o = this.n.orda;
    let migliore = -1, dMin = massimo;
    for (let j = 0; j < o.numero; j++) {
      if (j === i || !this.libero(j)) continue;
      const d = Math.hypot(o.x[j] - o.x[i], o.y[j] - o.y[i]);
      if (d <= dMin) dMin = d, (migliore = j);
    }
    return migliore;
  }

  /** Il nemico j si può legare: in piedi, non un capo, non una Prefica, nessuno lo lega già. */
  private libero(j: number): boolean {
    const o = this.n.orda, id = o.id[j] + 1;
    if (o.tipo[j] === ID_PREFICA || this.n.eCapo(j) || !this.inPiedi(j)) return false;
    for (let k = 0; k < o.numero; k++) {
      if (o.tipo[k] !== ID_PREFICA) continue;
      if (this.filo1[k] === id || this.filo2[k] === id || this.bersaglio[k] === id) return false;
    }
    return true;
  }

  /** Il filo della Prefica i verso l'alleato con quell'id + 1 regge ancora? */
  private regge(i: number, filo: number): boolean {
    const j = this.indice(filo), o = this.n.orda;
    return j >= 0 && this.inPiedi(j) && Math.hypot(o.x[j] - o.x[i], o.y[j] - o.y[i]) <= PR.rottura;
  }

  private inPiedi(j: number): boolean {
    return this.n.orda.salute[j] > 0 && this.n.stato[j] !== 4; // non a terra
  }

  /** Il posto nella Orda del nemico con quell'id + 1 (−1 se non c'è più). */
  private indice(idPiu: number): number {
    if (!idPiu) return -1;
    const o = this.n.orda;
    for (let j = 0; j < o.numero; j++) if (o.id[j] + 1 === idPiu) return j;
    return -1;
  }

  // ——— Disegno ———

  /** Avvisi a terra e segni sopra il nemico nuovo i, in (x, y). t: a terra (sotto i nemici), s: sopra. */
  disegna(t: Phaser.GameObjects.Graphics, s: Phaser.GameObjects.Graphics, i: number, x: number, y: number, orologio: number): void {
    const n = this.n, o = n.orda, st = n.stato[i], tipo = o.tipo[i];
    if (tipo === ID_PORTABARA) {
      if (st === 2 || st === STATO_MONDO1.corsa) {
        // la striscia: si riempie durante l'avviso, chiara durante la corsa
        const L = this.lunghezzaStriscia(i), w = PB.carica.larghezza / 2, dx = n.dirX[i], dy = n.dirY[i];
        const pieno = st === STATO_MONDO1.corsa ? 1 : 1 - Math.max(0, n.tempo[i]) / this.avviso(i);
        const ax = Math.round(this.sX[i]), ay = Math.round(this.sY[i]);
        const quad = (lung: number): void => {
          t.beginPath();
          t.moveTo(Math.round(ax - dy * w), Math.round(ay + dx * w));
          t.lineTo(Math.round(ax - dy * w + dx * lung), Math.round(ay + dx * w + dy * lung));
          t.lineTo(Math.round(ax + dy * w + dx * lung), Math.round(ay - dx * w + dy * lung));
          t.lineTo(Math.round(ax + dy * w), Math.round(ay - dx * w));
          t.closePath();
        };
        t.fillStyle(colore(st === STATO_MONDO1.corsa ? COL.corsa : COL.striscia), st === STATO_MONDO1.corsa ? 0.55 : 1);
        quad(Math.max(2, L * pieno));
        t.fillPath();
        t.lineStyle(2, colore(COL.strisciaBordo), 1);
        quad(L);
        t.strokePath();
      } else if (st === STATO_MONDO1.stordito) {
        // stordito: tre stelline che girano sopra la testa
        const h = o.altezza(i) + 4;
        for (let k = 0; k < 3; k++) {
          const a = orologio * 6 + (k * Math.PI * 2) / 3;
          s.fillStyle(colore(COL.stordito)).fillRect(Math.round(x + Math.cos(a) * 12) - 1, Math.round(y - h + Math.sin(a) * 4) - 1, 3, 3);
        }
      }
      return;
    }
    if (tipo === ID_PREFICA) {
      // i fili: dalle mani della Prefica al petto dell'alleato, con una luce che corre
      const mx = x + (n.aSinistra(i) ? -PR.mani[0] : PR.mani[0]), my = y - PR.mani[1];
      this.filo(s, this.filo1[i], mx, my, orologio);
      this.filo(s, this.filo2[i], mx, my, orologio);
    }
  }

  private filo(s: Phaser.GameObjects.Graphics, f: number, mx: number, my: number, orologio: number): void {
    const j = this.indice(f), o = this.n.orda;
    if (j < 0) return;
    const bx = Math.round(o.x[j]), by = Math.round(o.y[j] - o.altezza(j) * 0.55);
    s.lineStyle(2, colore(COL.filo), 0.9).lineBetween(mx, my, bx, by);
    const p = (orologio * 1.5) % 1;
    s.fillStyle(colore(COL.filoLuce)).fillRect(Math.round(mx + (bx - mx) * p) - 1, Math.round(my + (by - my) * p) - 1, 3, 3);
  }

  /** L'anello viola ai piedi di chi è velato da una Prefica (sotto i nemici). */
  disegnaVelo(t: Phaser.GameObjects.Graphics, i: number, x: number, y: number): void {
    if (this.velo[i] <= 0) return;
    const r = Math.round(this.n.orda.raggio[i] * 1.7);
    t.lineStyle(2, colore(COL.velo), 1).strokeEllipse(x, y, 2 * r, r);
  }

  /** I cerchi di cenere: in arrivo (bordo arancione che si riempie, la cenere in volo ad arco) e le braci a terra. */
  disegnaCerchi(t: Phaser.GameObjects.Graphics, s: Phaser.GameObjects.Graphics, orologio: number): void {
    const R = SP.cerchi.raggio;
    for (let c = 0; c < this.cerchi; c++) {
      const x = Math.round(this.cX[c]), y = Math.round(this.cY[c]);
      if (this.cFase[c] === 0) {
        const fatto = 1 - Math.max(0, this.cTempo[c]) / this.cDurata[c];
        const r = Math.max(2, Math.round(R * fatto));
        t.fillStyle(colore(COL.cerchio)).fillEllipse(x, y, 2 * r, r);
        t.lineStyle(2, colore(COL.cerchioBordo), 1).strokeEllipse(x, y, 2 * R, R);
        // la cenere in volo: parte dalla mano quando lei la lancia e cade sul cerchio allo scadere
        const volo = this.cDurata[c] - SP.lancio, p = (this.cDurata[c] - this.cTempo[c] - SP.lancio) / volo;
        if (p > 0 && p < 1) {
          const gx = this.cMX[c] + (this.cX[c] - this.cMX[c]) * p, gy = this.cMY[c] + (this.cY[c] - this.cMY[c]) * p - SP.volo * 4 * p * (1 - p);
          for (let k = 0; k < 3; k++) {
            const ox = ((k * 5 + c) % 7) - 3, oy = ((k * 3 + c) % 5) - 2;
            s.fillStyle(colore(k === 0 ? COL.brace : COL.cenere)).fillRect(Math.round(gx + ox), Math.round(gy + oy), 3, 3);
          }
        }
        continue;
      }
      // braci: una macchia scura con puntini accesi che tremolano; negli ultimi istanti si restringe
      const k = Math.min(1, this.cTempo[c] / 0.3), r = Math.max(2, Math.round(R * k));
      t.fillStyle(colore(COL.braceScura)).fillEllipse(x, y, 2 * r, r);
      for (let q = 0; q < 6; q++) {
        if ((Math.floor(orologio * 10) + q + c) % 3 === 0) continue;
        const a = q * 1.05 + c, rr = (r * ((q % 3) + 1)) / 4;
        t.fillStyle(colore(COL.brace)).fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr * 0.5), 2, 2);
      }
    }
  }
}
