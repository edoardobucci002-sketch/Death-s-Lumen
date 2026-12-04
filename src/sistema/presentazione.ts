/*
 * La presentazione del Lampionaio (tappa del 4/12): ritratto animato, nome, motto, due righe di storia, la sua arma, la sua
 * abilità e la Grazia. Compare da sola la prima volta che si preme GIOCA («Inizia la Veglia»), poi dal titolo con
 * «Il Lampionaio» («Indietro»). Il ritratto si ingrandisce di un numero intero di volte. Testi in src/data/titolo.ts.
 */
import type Phaser from 'phaser';
import { PERSONAGGI } from '../data/personaggi';
import { ABILITA } from '../data/abilita';
import { LANTERNA_STANZE } from '../data/armi-stanze';
import { PRESENTAZIONE } from '../data/titolo';
import { misureHud } from './arte';
import { TelaAnimata } from './ritratto';
import { adattaScritte, pannello, scrittaPixel, tastoScritta, testoLungo } from './ui-stanze';

export class Presentazione {
  readonly radice: HTMLDivElement;
  private tela: TelaAnimata | null = null;
  private aperta = false;

  constructor(dentro: HTMLElement, private readonly scena: Phaser.Scene, private readonly alChiudere: () => void) {
    this.radice = pannello('ui-presentazione');
    dentro.append(this.radice);
  }

  get eAperta(): boolean {
    return this.aperta;
  }

  /** inizia: il pulsante dice «Inizia la Veglia» e la chiama; altrimenti «Indietro». */
  apri(inizia: (() => void) | null): void {
    const p = PERSONAGGI[0];
    const accento = p.colore;
    const ritratto = document.createElement('canvas');
    ritratto.className = 'ui-ritratto';
    ritratto.setAttribute('aria-label', `Ritratto: ${p.nome}`);
    this.tela?.ferma();
    this.tela = new TelaAnimata(ritratto, this.scena, p.ritratto, 'idle');
    const dote = (titolo: string, testo: string): HTMLElement => {
      const d = document.createElement('div');
      d.className = 'ui-dote';
      d.append(scrittaPixel(titolo, 'stanze-etichetta', accento), testoLungo(testo));
      return d;
    };
    const testi = document.createElement('div');
    testi.className = 'ui-presentazione-testi';
    testi.append(
      scrittaPixel(p.nome, 'stanze-titolo', accento),
      testoLungo(p.motto, 'stanze-testo ui-motto'),
      testoLungo(p.biografia),
      dote(LANTERNA_STANZE.nome, PRESENTAZIONE.arma),
      dote(ABILITA[p.abilita].nome, PRESENTAZIONE.abilita),
      dote('Grazia', PRESENTAZIONE.grazia),
    );
    const tasto = inizia
      ? tastoScritta('Inizia la Veglia', () => { this.chiudi(false); inizia(); }, 'primario')
      : tastoScritta('Indietro', () => this.chiudi());
    const colonna = document.createElement('div');
    colonna.className = 'ui-presentazione-colonna';
    colonna.append(testi, tasto);
    const corpo = document.createElement('div');
    corpo.className = 'ui-presentazione-corpo';
    corpo.append(ritratto, colonna);
    this.radice.replaceChildren(corpo);
    this.radice.hidden = false;
    this.aperta = true;
    this.disponi();
    tasto.focus({ preventScroll: true });
  }

  chiudi(avvisa = true): void {
    this.aperta = false;
    this.tela?.ferma();
    this.tela = null;
    this.radice.hidden = true;
    if (avvisa) this.alChiudere();
  }

  disponi(): void {
    if (!this.aperta) return;
    const m = misureHud();
    adattaScritte(this.radice, m);
    const r = this.radice.querySelector<HTMLCanvasElement>('.ui-ritratto');
    if (r?.height) {
      // il ritratto: ingrandimento intero (in pixel dello schermo veri), alto al massimo PRESENTAZIONE.ritratto dello schermo
      const fisici = m.H * m.px * m.dpr * PRESENTAZIONE.ritratto;
      const z = Math.max(1, Math.floor(fisici / r.height));
      r.style.width = `${(r.width * z) / m.dpr}px`;
      r.style.height = `${(r.height * z) / m.dpr}px`;
    }
  }
}
