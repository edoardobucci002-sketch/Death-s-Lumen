/*
 * Il Compendio: la wiki dentro il gioco (tappa del 4/12). Si apre dal titolo e dalla pausa. A tutto schermo, in tre colonne:
 * a sinistra le categorie, al centro le voci (con l'icona), a destra la scheda: sprite animato, frase d'apertura, testo,
 * numeri e tabella dei livelli. Le parole che hanno una scheda (nomi, glossario) si toccano e portano lì.
 * Le voci le costruisce compendio-voci.ts dai dati; quali si leggono lo decide scoperte.ts (oggi tutte).
 * Tastiera: su e giù tra le voci, sinistra e destra tra le categorie, Esc chiude. Sul telefono le colonne scorrono col dito.
 */
import type Phaser from 'phaser';
import { CATEGORIE, COMPENDIO, SBLOCCO, type IdCategoria } from '../data/compendio';
import { misureHud } from './arte';
import { creaVoci, paroleCollegate, type Voce } from './compendio-voci';
import { TelaAnimata } from './ritratto';
import { aperta } from './scoperte';
import { adattaScritte, pannello, scrittaPixel, tastoScritta, testoLungo } from './ui-stanze';

const LATO_SPRITE = 150; // la grandezza massima dello sprite della scheda, in punti dello schermo
const LATO_ICONA = 28; // le icone dell'elenco

export class Compendio {
  readonly radice: HTMLDivElement;
  private voci: Voce[] = [];
  private parole: { parola: RegExp; id: string }[] = [];
  private categoria: IdCategoria = CATEGORIE[0].id;
  private voce = '';
  private aperto = false;
  private tela: TelaAnimata | null = null;
  private readonly colonnaCategorie: HTMLElement;
  private readonly colonnaVoci: HTMLElement;
  private readonly scheda: HTMLElement;

  constructor(dentro: HTMLElement, private readonly scena: Phaser.Scene, private readonly alChiudere: () => void) {
    this.radice = pannello('ui-compendio');
    const testa = document.createElement('div');
    testa.className = 'cmp-testa';
    testa.append(scrittaPixel(COMPENDIO.nome, 'stanze-titolo'), tastoScritta('Indietro', () => this.chiudi(), 'piccolo cmp-chiudi'));
    this.colonnaCategorie = document.createElement('nav');
    this.colonnaCategorie.className = 'cmp-categorie';
    this.colonnaVoci = document.createElement('div');
    this.colonnaVoci.className = 'cmp-voci';
    this.scheda = document.createElement('article');
    this.scheda.className = 'cmp-scheda';
    const corpo = document.createElement('div');
    corpo.className = 'cmp-corpo';
    corpo.append(this.colonnaCategorie, this.colonnaVoci, this.scheda);
    this.radice.append(testa, corpo);
    dentro.append(this.radice);
  }

  get eAperto(): boolean {
    return this.aperto;
  }

  /** Apre il Compendio (su una voce, se indicata). Le voci si ricostruiscono ogni volta: i numeri sono quelli di adesso. */
  apri(id?: string): void {
    this.voci = creaVoci();
    this.parole = paroleCollegate(this.voci);
    this.aperto = true;
    this.radice.hidden = false;
    window.addEventListener('keydown', this.tasto, true);
    this.componiCategorie();
    this.vai(id ?? this.voce ?? '');
    adattaScritte(this.radice, misureHud());
  }

  chiudi(): void {
    if (!this.aperto) return;
    this.aperto = false;
    this.tela?.ferma();
    this.tela = null;
    this.radice.hidden = true;
    window.removeEventListener('keydown', this.tasto, true);
    this.alChiudere();
  }

  disponi(): void {
    if (this.aperto) adattaScritte(this.radice, misureHud());
  }

  /** Per le prove: tutte le voci di adesso. */
  elenco(): Voce[] {
    return creaVoci();
  }

  /** Va a una voce (cambia categoria se serve); senza voce, la prima della categoria. */
  vai(id: string): void {
    const v = this.voci.find((x) => x.id === id);
    if (v) this.categoria = v.categoria;
    this.voce = v?.id ?? this.voci.find((x) => x.categoria === this.categoria)?.id ?? '';
    for (const b of this.colonnaCategorie.querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-selected', String(b.dataset.categoria === this.categoria));
    this.componiVoci();
    this.componiScheda();
  }

  private componiCategorie(): void {
    this.colonnaCategorie.replaceChildren(...CATEGORIE.map((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cmp-categoria';
      b.dataset.categoria = c.id;
      const n = this.voci.filter((v) => v.categoria === c.id), lette = n.filter((v) => aperta(v.id, v.categoria)).length;
      b.append(scrittaPixel(c.nome, 'stanze-etichetta'), Object.assign(document.createElement('span'), { className: 'cmp-conto', textContent: `${lette}/${n.length}` }));
      b.addEventListener('click', () => {
        this.categoria = c.id;
        this.vai('');
      });
      return b;
    }));
  }

  private componiVoci(): void {
    const qui = this.voci.filter((v) => v.categoria === this.categoria);
    const intro = CATEGORIE.find((c) => c.id === this.categoria)!.intro;
    this.colonnaVoci.replaceChildren(testoLungo(intro, 'stanze-testo cmp-intro'), ...qui.map((v) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cmp-voce';
      b.dataset.voce = v.id;
      const letta = aperta(v.id, v.categoria);
      b.classList.toggle('chiusa', !letta);
      b.setAttribute('aria-selected', String(v.id === this.voce));
      const icona = document.createElement('canvas');
      icona.className = 'cmp-icona';
      icona.width = icona.height = 0; // senza sprite resta vuota (una tela nuova sarebbe 300 × 150)
      icona.style.width = icona.style.height = `${LATO_ICONA}px`;
      if (v.sprite) this.fermo(icona, v.sprite.chiave, v.sprite.tag, LATO_ICONA);
      const nome = document.createElement('span');
      nome.textContent = letta ? v.nome : '???';
      b.append(icona, nome);
      b.addEventListener('click', () => this.vai(v.id));
      return b;
    }));
    this.colonnaVoci.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  private componiScheda(): void {
    this.tela?.ferma();
    this.tela = null;
    const v = this.voci.find((x) => x.id === this.voce);
    if (!v) {
      this.scheda.replaceChildren();
      return;
    }
    this.scheda.scrollTop = 0;
    if (!aperta(v.id, v.categoria)) {
      this.scheda.replaceChildren(scrittaPixel('???', 'stanze-titolo'), testoLungo(`Non ancora scoperto. ${SBLOCCO[v.categoria]}`));
      adattaScritte(this.scheda, misureHud());
      return;
    }
    const fatte = new Set([v.id]); // ogni voce si collega una volta sola per scheda
    const parti: HTMLElement[] = [];
    const testa = document.createElement('div');
    testa.className = 'cmp-scheda-testa';
    const tag = v.sprite && [...v.sprite.tag, 'idle'].find((t) => this.scena.anims.exists(`${v.sprite!.chiave}:${t}`));
    if (v.sprite && tag) {
      const c = document.createElement('canvas');
      c.className = 'cmp-sprite';
      this.tela = new TelaAnimata(c, this.scena, v.sprite.chiave, tag);
      this.ingrandisci(c, LATO_SPRITE);
      testa.append(c);
    }
    const titoli = document.createElement('div');
    titoli.className = 'cmp-titoli';
    titoli.append(scrittaPixel(v.nome, 'stanze-titolo', getComputedStyle(document.documentElement).getPropertyValue('--accento').trim()));
    if (v.sottotitolo) titoli.append(testoLungo(v.sottotitolo, 'stanze-testo cmp-sottotitolo'));
    testa.append(titoli);
    parti.push(testa);
    if (v.apertura) parti.push(this.collegato(v.apertura, 'stanze-testo cmp-apertura', fatte));
    if (v.testo) parti.push(this.collegato(v.testo, 'stanze-testo', fatte));
    if (v.righe.length) {
      const dl = document.createElement('dl');
      dl.className = 'cmp-righe';
      for (const [k, t] of v.righe) {
        const dt = document.createElement('dt'), dd = this.collegato(t, '', fatte, 'dd');
        dt.textContent = k;
        dl.append(dt, dd);
      }
      parti.push(dl);
    }
    if (v.tabella) {
      const tab = document.createElement('table');
      tab.className = 'cmp-tabella';
      const cap = document.createElement('caption');
      cap.textContent = v.tabella.titolo;
      const th = document.createElement('tr');
      for (const t of v.tabella.testa) th.append(Object.assign(document.createElement('th'), { textContent: t }));
      tab.append(cap, th);
      for (const r of v.tabella.righe) {
        const tr = document.createElement('tr');
        for (const c of r) tr.append(Object.assign(document.createElement('td'), { textContent: c }));
        tab.append(tr);
      }
      const scorre = document.createElement('div');
      scorre.className = 'cmp-tabella-scorre';
      scorre.append(tab);
      parti.push(scorre);
    }
    this.scheda.replaceChildren(...parti);
    adattaScritte(this.scheda, misureHud());
  }

  /** Un testo in cui le parole che hanno una scheda (aperta) diventano pulsanti che portano lì, una volta ciascuna. */
  private collegato(testo: string, classe: string, fatte: Set<string>, tag: 'p' | 'dd' = 'p'): HTMLElement {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    let resto = testo;
    while (resto) {
      let migliore: { i: number; lung: number; id: string; prima: number } | null = null;
      for (const p of this.parole) {
        if (fatte.has(p.id)) continue;
        const m = p.parola.exec(resto);
        if (!m) continue;
        const i = m.index + m[1].length;
        if (!migliore || i < migliore.i) migliore = { i, lung: m[2].length, id: p.id, prima: i };
      }
      if (!migliore) {
        el.append(resto);
        break;
      }
      const dest = this.voci.find((x) => x.id === migliore!.id)!;
      el.append(resto.slice(0, migliore.i));
      const parola = resto.slice(migliore.i, migliore.i + migliore.lung);
      if (aperta(dest.id, dest.categoria)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cmp-link';
        b.textContent = parola;
        b.addEventListener('click', () => this.vai(dest.id));
        el.append(b);
      } else el.append(parola);
      fatte.add(migliore.id);
      resto = resto.slice(migliore.i + migliore.lung);
    }
    return el;
  }

  /** Il primo fotogramma di uno sprite, fermo (icone dell'elenco), ingrandito a pixel interi. */
  private fermo(c: HTMLCanvasElement, chiave: string, tag: string[], lato: number): void {
    const t = [...tag, 'idle'].find((x) => this.scena.anims.exists(`${chiave}:${x}`));
    const anim = t ? this.scena.anims.get(`${chiave}:${t}`) : null;
    const g = c.getContext('2d');
    if (!anim || !g) return;
    const fr = anim.frames[0].frame;
    c.width = fr.realWidth;
    c.height = fr.realHeight;
    g.imageSmoothingEnabled = false;
    g.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, fr.x, fr.y, fr.cutWidth, fr.cutHeight);
    this.ingrandisci(c, lato);
  }

  /**
   * Porta una tela a «lato» punti al massimo: ingrandita di un numero intero di pixel veri, oppure, se è più grande
   * (i nemici nelle icone dell'elenco), rimpicciolita di un numero intero di volte (si salta un pixel ogni k, netti).
   */
  private ingrandisci(c: HTMLCanvasElement, lato: number): void {
    if (!c.width) return;
    const dpr = window.devicePixelRatio || 1, massimo = Math.max(c.width, c.height), fisici = lato * dpr;
    const z = massimo > fisici ? 1 / Math.ceil(massimo / fisici) : Math.floor(fisici / massimo);
    c.style.width = `${(c.width * z) / dpr}px`;
    c.style.height = `${(c.height * z) / dpr}px`;
  }

  /** Tastiera, solo mentre è aperto (prima di titolo e partita). */
  private readonly tasto = (e: KeyboardEvent): void => {
    if (!this.aperto) return;
    const qui = this.voci.filter((v) => v.categoria === this.categoria);
    const i = qui.findIndex((v) => v.id === this.voce);
    const k = CATEGORIE.findIndex((c) => c.id === this.categoria);
    if (e.code === 'Escape' || e.code === 'KeyP') this.chiudi();
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.vai(qui[Math.min(qui.length - 1, i + 1)]?.id ?? '');
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') this.vai(qui[Math.max(0, i - 1)]?.id ?? '');
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { this.categoria = CATEGORIE[(k + 1) % CATEGORIE.length].id; this.vai(''); }
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { this.categoria = CATEGORIE[(k + CATEGORIE.length - 1) % CATEGORIE.length].id; this.vai(''); }
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
}
