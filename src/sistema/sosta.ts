/*
 * Il negozio della Sosta (tappa del 4/12, proposta del pivot): l'altare accanto alla fonte, nella stanza prima del Boss.
 * Si apre camminandoci contro; il gioco si ferma. Ogni voce (SOSTA in src/data/ricompense.ts) ha il suo prezzo in Lacrime
 * di Lumen e quante volte si può comprare. Che cosa fa ogni voce lo decide la scena (Stanze.compra); qui solo la finestra.
 */
import { SOSTA, type VoceSosta } from '../data/ricompense';
import { adattaScritte, pannello, scrittaPixel, tastoScritta, testoLungo } from './ui-stanze';

export class NegozioSosta {
  readonly radice: HTMLDivElement;
  private aperto = false;

  /**
   * lacrime(): quante Lacrime ci sono. comprate(id): quante volte è già stata comprata in questa Sosta.
   * compra(voce): la scena la applica (true se è andata). alChiudere: si torna a giocare.
   */
  constructor(dentro: HTMLElement, private readonly lacrime: () => number, private readonly comprate: (id: VoceSosta['id']) => number,
    private readonly compra: (v: VoceSosta) => boolean, private readonly alChiudere: () => void) {
    this.radice = pannello('ui-sosta');
    dentro.append(this.radice);
  }

  get eAperto(): boolean {
    return this.aperto;
  }

  apri(): void {
    this.aperto = true;
    this.componi();
    this.radice.hidden = false;
    adattaScritte(this.radice);
    this.radice.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus({ preventScroll: true });
  }

  chiudi(): void {
    if (!this.aperto) return;
    this.aperto = false;
    this.radice.hidden = true;
    this.alChiudere();
  }

  /** Si nasconde senza tornare a giocare: si apre una scelta di carte, poi la scena lo riapre. */
  nascondi(): void {
    this.aperto = false;
    this.radice.hidden = true;
  }

  disponi(): void {
    if (this.aperto) adattaScritte(this.radice);
  }

  /** Si può comprare la voce v adesso? */
  puo(v: VoceSosta): boolean {
    return Math.floor(this.lacrime()) >= v.prezzo && this.comprate(v.id) < v.quante;
  }

  private componi(): void {
    const conto = scrittaPixel(`Lacrime di Lumen: ${Math.floor(this.lacrime())}`, 'stanze-etichetta');
    const voci = SOSTA.map((v) => {
      const riga = document.createElement('div');
      riga.className = 'ui-sosta-voce';
      const finita = this.comprate(v.id) >= v.quante;
      const b = tastoScritta(finita ? `${v.nome} · finito` : `${v.nome} · ${v.prezzo}`, () => {
        if (!this.puo(v) || !this.compra(v)) return;
        if (this.aperto) this.componi(); // il conto e i pulsanti di adesso (la scelta delle carte chiude il negozio)
        adattaScritte(this.radice);
      }, 'piccolo');
      b.disabled = !this.puo(v);
      b.dataset.voce = v.id;
      riga.append(b, testoLungo(v.testo, 'stanze-testo'));
      return riga;
    });
    const elenco = document.createElement('div');
    elenco.className = 'ui-sosta-elenco';
    elenco.append(...voci);
    const esci = tastoScritta('Esci', () => this.chiudi());
    this.radice.replaceChildren(scrittaPixel('La Sosta', 'stanze-titolo'), conto, elenco, esci);
  }
}
