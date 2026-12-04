/*
 * Porte del gioco a stanze (passo 6 della fetta, segnaposto dal codice): un'apertura nel muro, in alto, a sinistra o a
 * destra, con sopra il simbolo della ricompensa: il medaglione disegnato per le porte (Porta_Luce … Porta_Dono, dal 14/11),
 * o se manca il simbolo dello stato dell'affinità o un rombo dorato per il dono.
 * Chiusa ha le sbarre; aperta (stanza ripulita e carta scelta) ha la cornice accesa e ci si entra camminandoci contro.
 * In basso c'è sempre la porta da cui si è entrati, chiusa. Numeri e colori in PORTE (src/data/stanze.ts).
 * Dal 16/11 le porte della cripta sono cancelli di ferro disegnati (Cripta_Porte): chiusa il cancello, aperta il cancello
 * sollevato con la luce in fondo. Si vedono chiuse già durante il combattimento (il percorso le decide all'ingresso), senza
 * medaglione; il medaglione compare quando si aprono. Il pezzo intero sta sotto il buio come i muri; l'arco con il cancello
 * (CRIPTA.vani) si disegna una seconda volta sopra il buio, così le porte si vedono anche lontane. La porta a destra è una
 * copia specchiata composta qui. Se i file mancano (o il LAB chiede la stanza dal codice), resta il vano del codice.
 * Medaglioni (16/11, richiesta di Edoardo): il medaglione vuoto (Porta_Vuota) con dentro il simbolo dello stato
 * dell'affinità (Simbolo_Abbagliato …), a grandezza vera; il dono tiene il suo medaglione (Porta_Dono).
 * Mappa del Mondo (17/11, passo 2): le porte stanno su tutti e 4 i muri, dove c'è una stanza accanto, e anche quella in
 * basso si attraversa. Il medaglione dice la ricompensa della stanza a cui la porta porta; una porta verso una stanza già
 * ripulita (o verso il Boss) non ha medaglione. Gli Echi d'inizio hanno un segnaposto: il medaglione vuoto con un rombo
 * crema (Porta_Echi, se Edoardo lo disegna, lo sostituisce). La porta in basso aperta della cripta non c'è ancora: si
 * disegna il vano del codice.
 */
import Phaser from 'phaser';
import { CRIPTA, PORTE, STANZA } from '../data/stanze';
import { ELITE_STANZE } from '../data/ricompense';
import { INFO_AFFINITA } from '../data/spiegazioni';
import type { IdAffinita } from '../data/stati';
import { MISURA, areaCamminabile, criptaPronta, disegnaFotogramma } from './stanza';
import { PROFONDITA } from './effetti';

/** I quattro muri, nello stesso ordine dei lati della mappa (alto, destra, basso, sinistra). */
export type Muro = 'alto' | 'destra' | 'basso' | 'sinistra';
export type Ricompensa = IdAffinita | 'dono';
/**
 * Cosa mostra il medaglione di una porta: la ricompensa della stanza dopo, gli Echi d'inizio, la porta del capo (aperta) o
 * il lucchetto (la porta del capo chiusa finché il Campanaro non è battuto, passo 3 del 18/11), il tesoro o la Sosta (18/11),
 * o niente.
 */
export type Medaglione = Ricompensa | 'echi' | 'capo' | 'chiusa' | 'tesoro' | 'sosta' | 'serratura' | 'chiave' | 'candele' | null;
export const MURI: readonly Muro[] = ['alto', 'destra', 'basso', 'sinistra'];

const colore = (h: string): number => parseInt(h.slice(1), 16);
const SIMBOLO_DONO = 'stanze-simbolo-dono';
const SIMBOLO_ECHI = 'stanze-simbolo-echi';
const MEDAGLIONE_ECHI = 'stanze-medaglione-echi';
const SIMBOLO_CAPO = 'stanze-simbolo-capo';
const SIMBOLO_LUCCHETTO = 'stanze-simbolo-lucchetto';
const SIMBOLO_TESORO = 'stanze-simbolo-tesoro';
const SIMBOLO_SOSTA = 'stanze-simbolo-sosta';
const MEDAGLIONE_CAPO = 'stanze-medaglione-capo';
const MEDAGLIONE_CHIUSA = 'stanze-medaglione-chiusa';
const MEDAGLIONE_TESORO = 'stanze-medaglione-tesoro';
const MEDAGLIONE_SOSTA = 'stanze-medaglione-sosta';
const SIMBOLO_SERRATURA = 'stanze-simbolo-serratura';
export const SIMBOLO_CHIAVE = 'stanze-simbolo-chiave';
const MEDAGLIONE_SERRATURA = 'stanze-medaglione-serratura';
const MEDAGLIONE_CHIAVE = 'stanze-medaglione-chiave';
export const SIMBOLO_CANDELA = 'stanze-simbolo-candela'; // accesa: il medaglione della porta delle candele
export const CANDELA_SPENTA = 'stanze-candela-spenta';
const MEDAGLIONE_CANDELE = 'stanze-medaglione-candele';
export const SEGNO_ELITE = 'stanze-segno-elite'; // il teschio rosso sopra il medaglione di una stanza d'élite (4/12)
/** Il teschio della stanza d'élite (9 × 9): # bordo, r rosso, k occhi. Segnaposto finché Edoardo non lo disegna. */
const TESCHIO = [
  '..#####..',
  '.#rrrrr#.',
  '#rrrrrrr#',
  '#rk#r#kr#',
  '#rk#r#kr#',
  '#rrr#rrr#',
  '.#rrrrr#.',
  '..#r#r#..',
  '...###...',
];
/** I medaglioni speciali: il disegno di Edoardo (se c'è), il medaglione vuoto con il simbolo dal codice, il simbolo. */
const SPECIALI = {
  capo: ['Porta_Capo', MEDAGLIONE_CAPO, SIMBOLO_CAPO],
  chiusa: ['Porta_Chiusa', MEDAGLIONE_CHIUSA, SIMBOLO_LUCCHETTO],
  tesoro: ['Porta_Tesoro', MEDAGLIONE_TESORO, SIMBOLO_TESORO],
  sosta: ['Porta_Sosta', MEDAGLIONE_SOSTA, SIMBOLO_SOSTA],
  serratura: ['Porta_Serratura', MEDAGLIONE_SERRATURA, SIMBOLO_SERRATURA], // chiusa a chiave (18/11)
  chiave: ['Porta_Chiave', MEDAGLIONE_CHIAVE, SIMBOLO_CHIAVE], // la stanza che dà la chiave sicura (18/11)
  candele: ['Porta_Candele', MEDAGLIONE_CANDELE, SIMBOLO_CANDELA], // la porta delle candele (18/11)
} as const;
// la chiave (segnaposto, 11 × 11): l'anello a sinistra, il gambo e i denti
export const CHIAVE = [
  '...........',
  '.###.......',
  '#ooo#......',
  '#o.o#######',
  '#ooooooooo#',
  '#o.o####oo#',
  '#ooo#..#o##',
  '.###....#..',
  '...........',
  '...........',
  '...........',
];
// la candela (segnaposto, 11 × 11): accesa con la fiamma («f» fiamma, «k» il cuore chiaro); spenta senza fiamma e grigia
const CANDELA = [
  '.....f.....',
  '....fkf....',
  '....fkf....',
  '.....f.....',
  '....###....',
  '....#k#....',
  '....#o#....',
  '....#o#....',
  '....#o#....',
  '..#######..',
  '..#ooooo#..',
];
// la serratura (segnaposto, 11 × 11): una toppa dorata con il buco della chiave
const SERRATURA = [
  '..#######..',
  '.#ooooooo#.',
  '#ooooooooo#',
  '#oooo#oooo#',
  '#ooo###ooo#',
  '#oooo#oooo#',
  '#oooo#oooo#',
  '#ooo###ooo#',
  '#ooooooooo#',
  '.#ooooooo#.',
  '..#######..',
];
// il forziere del tesoro e la coppa della Sosta (segnaposto, 11 × 11): «#» il bordo scuro, «o» il colore, «k» il chiaro
const FORZIERE = [
  '...........',
  '.#########.',
  '#ooooooooo#',
  '#ooooooooo#',
  '###########',
  '#ooookoooo#',
  '#oooo#oooo#',
  '#ooooooooo#',
  '#ooooooooo#',
  '###########',
  '...........',
];
const COPPA = [
  '...........',
  '#########..',
  '#kkkkkkk#..',
  '#ooooooo#..',
  '.#ooooo#...',
  '..#ooo#....',
  '...#o#.....',
  '...#o#.....',
  '..#ooo#....',
  '.#######...',
  '...........',
];
// il lucchetto (segnaposto, 11 × 11): «#» il bordo scuro, «o» il ferro, «k» il buco della chiave
const LUCCHETTO = [
  '...###.....',
  '..#ooo#....',
  '.#o###o#...',
  '.#o#.#o#...',
  '#########..',
  '#ooooooo#..',
  '#ooo#ooo#..',
  '#ooo#ooo#..',
  '#ooooooo#..',
  '#########..',
  '...........',
];
// i pezzi della porta: alto, sinistra, destra, basso
const PEZZO: Record<Muro, number> = { alto: 0, sinistra: 1, destra: 2, basso: 3 };

export class Porte {
  muri: Muro[] = [];
  ricompense: Medaglione[] = [];
  aperte = false;
  /** le porte che restano chiuse anche quando le altre si aprono (la porta del capo senza la chiave) */
  chiuse: boolean[] = [];
  private readonly grafica: Phaser.GameObjects.Graphics;
  private readonly simboli: Phaser.GameObjects.Image[] = [];
  private readonly segni: Phaser.GameObjects.Image[] = []; // il teschio delle stanze d'élite, sopra il medaglione (4/12)
  private readonly cancelli: Phaser.GameObjects.Image[] = []; // alto, sinistra, destra, basso: il pezzo intero, sotto il buio
  private readonly vani: Phaser.GameObjects.Image[] = []; // gli stessi, solo arco e cancello, sopra il buio
  private readonly accesi = [false, false, false, false]; // quali vani ci sono in questa stanza

  constructor(private readonly scena: Phaser.Scene) {
    this.grafica = scena.add.graphics().setDepth(PROFONDITA.anime); // sopra il buio: le porte si vedono anche lontane
    // il dono: un rombo dorato con il bordo scuro, 11 × 11; gli Echi d'inizio (segnaposto): lo stesso rombo, crema
    for (const [chiave, tinta] of [[SIMBOLO_DONO, PORTE.colori.dono], [SIMBOLO_ECHI, PORTE.colori.echi], [SIMBOLO_CAPO, PORTE.colori.capo]] as const) {
      if (scena.textures.exists(chiave)) continue;
      const g = scena.add.graphics();
      for (let y = 0; y < 11; y++) {
        const l = 5 - Math.abs(5 - y);
        g.fillStyle(0x120c08).fillRect(5 - l - 1, y, 2 * l + 3, 1);
      }
      for (let y = 1; y < 10; y++) {
        const l = 4 - Math.abs(5 - y);
        if (l >= 0) g.fillStyle(colore(tinta)).fillRect(5 - l, y, 2 * l + 1, 1);
      }
      g.generateTexture(chiave, 11, 11);
      g.destroy();
    }
    for (const [chiave, disegno, tinta, dx] of [[SIMBOLO_LUCCHETTO, LUCCHETTO, PORTE.colori.lucchetto, 1], [SIMBOLO_TESORO, FORZIERE, PORTE.colori.tesoro, 0], [SIMBOLO_SOSTA, COPPA, PORTE.colori.sosta, 1], [SIMBOLO_SERRATURA, SERRATURA, PORTE.colori.serratura, 0], [SIMBOLO_CHIAVE, CHIAVE, PORTE.colori.chiave, 0]] as const) {
      if (scena.textures.exists(chiave)) continue;
      const g = scena.add.graphics();
      disegno.forEach((riga, y) => [...riga].forEach((c, x) => {
        if (c !== '.') g.fillStyle(c === '#' ? 0x120c08 : c === 'k' ? 0xefe3c8 : colore(tinta)).fillRect(x + dx, y, 1, 1);
      }));
      g.generateTexture(chiave, 11, 11);
      g.destroy();
    }
    // la candela accesa e spenta (18/11)
    for (const [chiave, accesa] of [[SIMBOLO_CANDELA, true], [CANDELA_SPENTA, false]] as const) {
      if (scena.textures.exists(chiave)) continue;
      const g = scena.add.graphics();
      CANDELA.forEach((riga, y) => [...riga].forEach((c, x) => {
        if (c === '.' || ((c === 'f' || (c === 'k' && y < 4)) && !accesa)) return;
        const tinta = c === '#' ? 0x120c08 : c === 'f' ? colore(PORTE.colori.candele) : c === 'k' ? (accesa ? 0xfff4c8 : 0x6a625a) : accesa ? 0xefe3c8 : 0x8a8278;
        g.fillStyle(tinta).fillRect(x, y, 1, 1);
      }));
      g.generateTexture(chiave, 11, 11);
      g.destroy();
    }
    // i cancelli disegnati: il pezzo intero sopra muri e pavimento (sotto personaggio e buio), l'arco anche sopra il buio
    for (let k = 0; k < 4; k++) {
      this.cancelli.push(scena.add.image(0, 0, '__MISSING').setOrigin(0).setDepth(PROFONDITA.terreno + 0.7).setVisible(false));
      this.vani.push(scena.add.image(0, 0, '__MISSING').setOrigin(0).setDepth(PROFONDITA.buio + 0.5).setVisible(false));
    }
    this.preparaMedaglioni();
    for (let k = 0; k < 4; k++) this.simboli.push(scena.add.image(0, 0, SIMBOLO_DONO).setDepth(PROFONDITA.anime + 0.5).setScale(PORTE.simbolo).setVisible(false));
    if (!scena.textures.exists(SEGNO_ELITE)) {
      const g = scena.add.graphics();
      TESCHIO.forEach((riga, y) => [...riga].forEach((c, x) => {
        if (c !== '.') g.fillStyle(c === '#' ? 0x120c08 : c === 'k' ? 0x120c08 : colore(ELITE_STANZE.colori.segno)).fillRect(x, y, 1, 1);
      }));
      g.generateTexture(SEGNO_ELITE, 9, 9);
      g.destroy();
    }
    for (let k = 0; k < 4; k++) this.segni.push(scena.add.image(0, 0, SEGNO_ELITE).setDepth(PROFONDITA.anime + 0.6).setScale(PORTE.simbolo).setVisible(false));
  }

  /**
   * Ogni fotogramma: l'arco sopra il buio si vede solo quando il personaggio (piedi in px, py) è lontano dalla porta; da
   * vicino la porta è già nella luce della lanterna, e l'arco sopra il buio coprirebbe il personaggio.
   */
  luce(px: number, py: number): void {
    const d2 = PORTE.vicino * PORTE.vicino;
    for (let k = 0; k < this.vani.length; k++) {
      if (!this.accesi[k]) continue;
      const v = this.vani[k], cx = v.x + v.width / 2, cy = v.y + v.height / 2;
      v.setVisible((cx - px) ** 2 + (cy - py) ** 2 > d2);
    }
  }

  /** Le porte della stanza durante il combattimento: chiuse, senza medaglione. */
  chiudi(muri: Muro[]): void {
    this.muri = muri;
    this.ricompense = [];
    this.chiuse = [];
    this.aperte = false;
    for (const s of this.simboli) s.setVisible(false);
    for (const s of this.segni) s.setVisible(false);
    this.disegna();
  }

  /**
   * Le porte della stanza: muri e medaglioni (stesso ordine); chiuse finché non si chiama apri(). chiuse[k]: la porta k
   * resta chiusa anche dopo apri() (la porta del capo senza la chiave).
   */
  imposta(muri: Muro[], ricompense: Medaglione[], chiuse: boolean[] = [], elite: boolean[] = []): void {
    this.muri = muri;
    this.ricompense = ricompense;
    this.chiuse = chiuse;
    this.aperte = false;
    for (let k = 0; k < this.segni.length; k++) {
      // la stanza d'élite (4/12): il teschio sopra il medaglione
      const su = k < muri.length && elite[k] && ricompense[k];
      if (su) {
        // accanto al medaglione: a destra per le porte in alto e in basso, sopra per quelle ai lati
        const p = this.centroSimbolo(muri[k]), lato = muri[k] === 'alto' || muri[k] === 'basso';
        this.segni[k].setPosition(p.x + (lato ? 13 * PORTE.simbolo : 0), p.y - (lato ? 0 : 14 * PORTE.simbolo)).setVisible(true);
      } else this.segni[k].setVisible(false);
    }
    for (let k = 0; k < this.simboli.length; k++) {
      const s = this.simboli[k];
      if (k >= muri.length) {
        s.setVisible(false);
        continue;
      }
      const r = ricompense[k], p = this.centroSimbolo(muri[k]);
      if (!r) {
        s.setVisible(false); // la stanza dopo è già ripulita, o è il Boss
        continue;
      }
      if (r === 'capo' || r === 'chiusa' || r === 'tesoro' || r === 'sosta' || r === 'serratura' || r === 'chiave' || r === 'candele') {
        // la porta del capo, del tesoro, della Sosta (segnaposto): il medaglione disegnato (Porta_Capo…) se c'è, se no il
        // medaglione vuoto con il simbolo dal codice, se no il simbolo ingrandito
        const [disegno, composto, simbolo] = SPECIALI[r];
        const t = this.scena.textures.exists(disegno) ? disegno : this.scena.textures.exists(composto) ? composto : '';
        if (t) s.setTexture(t).setScale(1);
        else s.setTexture(simbolo).setScale(PORTE.simbolo);
        s.setPosition(p.x, p.y).setVisible(true);
        continue;
      }
      if (r === 'echi') {
        // gli Echi d'inizio: Porta_Echi se c'è, se no il medaglione vuoto con il rombo crema, se no il rombo ingrandito
        const t = this.scena.textures.exists('Porta_Echi') ? 'Porta_Echi' : this.scena.textures.exists(MEDAGLIONE_ECHI) ? MEDAGLIONE_ECHI : '';
        if (t) s.setTexture(t).setScale(1);
        else s.setTexture(SIMBOLO_ECHI).setScale(PORTE.simbolo);
        s.setPosition(p.x, p.y).setVisible(true);
        continue;
      }
      // il medaglione vuoto con il simbolo dello stato (16/11), o il medaglione disegnato per le porte (EFFETTI/Porta_<Nome>,
      // 14/11) a grandezza vera; se mancano tutti e due, il simbolo dello stato ingrandito
      const composto = r === 'dono' ? '' : chiaveMedaglione(r);
      const medaglione = `Porta_${r === 'dono' ? 'Dono' : INFO_AFFINITA[r].nome}`;
      if (composto && this.scena.textures.exists(composto)) s.setTexture(composto).setScale(1);
      else if (this.scena.textures.exists(medaglione)) s.setTexture(medaglione).setScale(1);
      else {
        const chiave = r === 'dono' ? SIMBOLO_DONO : INFO_AFFINITA[r].simbolo;
        s.setTexture(this.scena.textures.exists(chiave) ? chiave : SIMBOLO_DONO).setScale(PORTE.simbolo);
      }
      s.setPosition(p.x, p.y).setVisible(true);
    }
    this.disegna();
  }

  apri(): void {
    this.aperte = true;
    this.disegna();
  }

  /** Ridisegna le porte (il LAB ha cambiato l'arte della stanza). */
  ridisegna(): void {
    this.disegna();
  }

  /** Nessuna porta (la fine della fetta). */
  togli(): void {
    this.imposta([], []);
  }

  /** La porta contro cui spinge il personaggio con i piedi in (x, y), se è aperta: il suo indice, se no -1. */
  attraversata(x: number, y: number): number {
    if (!this.aperte) return -1;
    const k = this.contro(x, y);
    return k >= 0 && !this.chiuse[k] ? k : -1;
  }

  /** La porta rimasta chiusa (del capo senza la chiave, o chiusa a chiave) contro cui spinge il personaggio: indice, o -1. */
  controChiusa(x: number, y: number): number {
    const k = this.aperte ? this.contro(x, y) : -1;
    return k >= 0 && this.chiuse[k] ? k : -1;
  }

  /** La porta contro cui spinge il personaggio con i piedi in (x, y), aperta o chiusa: il suo indice, se no -1. */
  private contro(x: number, y: number): number {
    const a = areaCamminabile(), m = PORTE.larghezza / 2 - 8;
    for (let k = 0; k < this.muri.length; k++) {
      const muro = this.muri[k];
      if (muro === 'alto' && y <= a.y0 + 0.5 && Math.abs(x - MISURA.larghezza / 2) < m) return k;
      if (muro === 'sinistra' && x <= a.x0 + 0.5 && Math.abs(y - MISURA.altezza / 2) < m) return k;
      if (muro === 'destra' && x >= a.x1 - 0.5 && Math.abs(y - MISURA.altezza / 2) < m) return k;
      if (muro === 'basso' && y >= a.y1 - 0.5 && Math.abs(x - MISURA.larghezza / 2) < m) return k;
    }
    return -1;
  }

  /** Dove il personaggio deve andare per attraversare la porta k (per il LAB e le prove). */
  davanti(k: number): { x: number; y: number } {
    return davantiAlMuro(this.muri[k]);
  }

  private centroSimbolo(muro: Muro): { x: number; y: number } {
    const L = PORTE.larghezza, S = { ...STANZA, larghezza: MISURA.larghezza, altezza: MISURA.altezza };
    if (muro === 'alto') return { x: S.larghezza / 2, y: -S.muroAlto + 18 };
    if (muro === 'sinistra') return { x: -S.muroLati / 2, y: S.altezza / 2 - L / 2 - 14 };
    if (muro === 'basso') return { x: S.larghezza / 2 + L / 2 + 22, y: S.altezza + S.muroBasso / 2 }; // accanto alla porta, sul muro
    return { x: S.larghezza + S.muroLati / 2, y: S.altezza / 2 - L / 2 - 14 };
  }

  /** Il vano di ogni porta: scuro, con le sbarre o con la cornice accesa. */
  private disegna(): void {
    this.grafica.clear();
    const S = { ...STANZA, larghezza: MISURA.larghezza, altezza: MISURA.altezza }, L = PORTE.larghezza;
    for (const i of this.cancelli) i.setVisible(false);
    for (const i of this.vani) i.setVisible(false);
    this.accesi.fill(false);
    if (criptaPronta(this.scena)) {
      const F = CRIPTA.fotogrammiPorte;
      // x, y: l'angolo in alto a sinistra; -1 = centrata sulla porta (in orizzontale per alto e basso, in verticale per i lati)
      const metti = (k: number, fotogramma: number, x: number, y: number, vano: readonly number[], specchio = false): void => {
        const [pieno, sopra] = this.pezzoPorta(fotogramma, vano, specchio);
        const i = this.cancelli[k].setTexture(pieno).setVisible(true);
        const px = x === -1 ? S.larghezza / 2 - Math.floor(i.width / 2) : x, py = y === -1 ? S.altezza / 2 - Math.floor(i.height / 2) : y;
        i.setPosition(px, py);
        this.vani[k].setTexture(sopra).setPosition(px, py).setVisible(true);
        this.accesi[k] = true;
      };
      const V = CRIPTA.vani;
      this.muri.forEach((muro, k) => {
        const aperta = this.aperte && !this.chiuse[k];
        if (muro === 'alto') metti(PEZZO.alto, aperta ? F.altoAperta : F.altoChiusa, -1, -S.muroAlto, V.alto);
        else if (muro === 'sinistra') metti(PEZZO.sinistra, aperta ? F.latoAperta : F.latoChiusa, -S.muroLati, -1, V.lato);
        else if (muro === 'destra') metti(PEZZO.destra, aperta ? F.latoAperta : F.latoChiusa, S.larghezza, -1, V.lato, true);
        else if (!aperta) metti(PEZZO.basso, F.bassoChiusa, -1, S.altezza, V.basso);
        else this.vanoCodice(S.larghezza / 2 - L / 2, S.altezza, L, S.muroBasso, true, true); // manca il disegno della porta aperta
      });
      return;
    }
    this.muri.forEach((muro, k) => {
      const aperta = this.aperte && !this.chiuse[k];
      if (muro === 'alto') this.vanoCodice(S.larghezza / 2 - L / 2, -56, L, 56, aperta, true);
      else if (muro === 'sinistra') this.vanoCodice(-S.muroLati, S.altezza / 2 - L / 2, S.muroLati, L, aperta, false);
      else if (muro === 'destra') this.vanoCodice(S.larghezza, S.altezza / 2 - L / 2, S.muroLati, L, aperta, false);
      else this.vanoCodice(S.larghezza / 2 - L / 2, S.altezza, L, S.muroBasso, aperta, true);
    });
  }

  /** Il vano disegnato dal codice: scuro, con le sbarre (chiusa) o con la cornice accesa (aperta). */
  private vanoCodice(x: number, y: number, w: number, h: number, aperta: boolean, verticale: boolean): void {
    const g = this.grafica, c = PORTE.colori;
    g.fillStyle(colore(c.cornice)).fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(colore(c.vano)).fillRect(x, y, w, h);
    if (aperta) {
      g.lineStyle(2, colore(c.aperta), 1).strokeRect(x - 1, y - 1, w + 2, h + 2);
      return;
    }
    g.fillStyle(colore(c.sbarre));
    if (verticale) for (let bx = x + 6; bx < x + w - 2; bx += 10) g.fillRect(bx, y, 3, h);
    else for (let by = y + 6; by < y + h - 2; by += 10) g.fillRect(x, by, w, 3);
  }

  /**
   * Le due texture di un pezzo di porta: intero, e solo il vano (arco e cancello: il rettangolo «vano», misurato sul pezzo
   * di sinistra) per sopra il buio. Specchiate se serve (la porta a destra). Si compongono una volta sola.
   */
  private pezzoPorta(fotogramma: number, vano: readonly number[], specchio: boolean): [string, string] {
    const chiave = `stanze-porta-${fotogramma}${specchio ? '-specchio' : ''}`, tex = this.scena.textures;
    if (!tex.exists(chiave)) {
      const f = tex.getFrame(CRIPTA.porte, String(fotogramma)), w = f.cutWidth, h = f.cutHeight;
      const [vx, vy, vl, va] = vano, x0 = specchio ? w - vx - vl : vx;
      for (const [k, solo] of [[chiave, false], [chiave + '-vano', true]] as const) {
        const t = tex.createCanvas(k, w, h)!, g = t.getContext();
        disegnaFotogramma(g, this.scena, CRIPTA.porte, fotogramma, 0, 0, specchio);
        if (solo) {
          g.clearRect(0, 0, w, vy);
          g.clearRect(0, vy + va, w, h);
          g.clearRect(0, 0, x0, h);
          g.clearRect(x0 + vl, 0, w, h);
        }
        t.refresh();
      }
    }
    return [chiave, chiave + '-vano'];
  }

  /** I medaglioni delle affinità: il medaglione vuoto con il simbolo dello stato al centro (se ci sono i disegni). */
  private preparaMedaglioni(): void {
    const tex = this.scena.textures, M = PORTE.medaglione;
    if (!tex.exists(M.vuoto)) return;
    if (!tex.exists(MEDAGLIONE_ECHI)) {
      // gli Echi d'inizio (segnaposto): il medaglione vuoto con il rombo crema al posto del simbolo
      const f = tex.getFrame(M.vuoto);
      const t = tex.createCanvas(MEDAGLIONE_ECHI, f.realWidth, f.realHeight)!, g = t.getContext();
      disegnaFotogramma(g, this.scena, M.vuoto, 0, 0, 0);
      g.drawImage(tex.get(SIMBOLO_ECHI).getSourceImage() as CanvasImageSource, M.simbolo.x, M.simbolo.y);
      t.refresh();
    }
    // la porta del capo (segnaposto): il medaglione vuoto con il rombo rosso (aperta) o con il lucchetto (chiusa)
    for (const [, chiave, simbolo] of Object.values(SPECIALI)) {
      if (tex.exists(chiave)) continue;
      const f = tex.getFrame(M.vuoto);
      const t = tex.createCanvas(chiave, f.realWidth, f.realHeight)!, g = t.getContext();
      disegnaFotogramma(g, this.scena, M.vuoto, 0, 0, 0);
      g.drawImage(tex.get(simbolo).getSourceImage() as CanvasImageSource, M.simbolo.x, M.simbolo.y);
      t.refresh();
    }
    for (const aff of Object.keys(INFO_AFFINITA) as IdAffinita[]) {
      const chiave = chiaveMedaglione(aff), simbolo = INFO_AFFINITA[aff].simbolo;
      if (tex.exists(chiave) || !tex.exists(simbolo)) continue;
      const f = tex.getFrame(M.vuoto);
      const t = tex.createCanvas(chiave, f.realWidth, f.realHeight)!, g = t.getContext();
      disegnaFotogramma(g, this.scena, M.vuoto, 0, 0, 0);
      disegnaFotogramma(g, this.scena, simbolo, 0, M.simbolo.x, M.simbolo.y);
      t.refresh();
    }
  }
}

const chiaveMedaglione = (aff: IdAffinita): string => `stanze-medaglione-${aff}`;

/**
 * Dove stanno i piedi del personaggio contro la porta del muro dato (sul bordo dell'area camminabile, al centro del muro).
 * Con «dentro» px in più verso il centro della stanza: dove si compare entrando da quella porta.
 */
export function davantiAlMuro(muro: Muro, dentro = 0): { x: number; y: number } {
  const a = areaCamminabile(), cx = MISURA.larghezza / 2, cy = MISURA.altezza / 2;
  if (muro === 'alto') return { x: cx, y: a.y0 + dentro };
  if (muro === 'basso') return { x: cx, y: a.y1 - dentro };
  if (muro === 'sinistra') return { x: a.x0 + dentro, y: cy };
  return { x: a.x1 - dentro, y: cy };
}
