/*
 * «Come si gioca»: una pagina sola con i comandi (telefono o tastiera e mouse, si passa dall'uno all'altro) e lo scopo.
 * Si apre dal titolo e dalla pausa. Testi in src/data/titolo.ts.
 */
import { COME_SI_GIOCA, SCOPO } from '../data/titolo';
import { adattaScritte, pannello, scrittaPixel, tastoScritta, testoLungo } from './ui-stanze';

const ACCENTO = (): string => getComputedStyle(document.documentElement).getPropertyValue('--accento').trim() || '#e3913a';

export class ComeSiGioca {
  readonly radice: HTMLDivElement;
  private telefono = matchMedia('(pointer: coarse)').matches;
  private aperta = false;

  constructor(dentro: HTMLElement, private readonly alChiudere: () => void) {
    this.radice = pannello('ui-come');
    dentro.append(this.radice);
  }

  get eAperta(): boolean {
    return this.aperta;
  }

  apri(): void {
    this.aperta = true;
    this.componi();
    this.radice.hidden = false;
    this.radice.querySelector<HTMLButtonElement>('.ui-come-indietro')?.focus({ preventScroll: true });
  }

  chiudi(): void {
    this.aperta = false;
    this.radice.hidden = true;
    this.alChiudere();
  }

  disponi(): void {
    if (this.aperta) adattaScritte(this.radice);
  }

  private componi(): void {
    const righe = document.createElement('div');
    righe.className = 'ui-come-righe';
    for (const r of COME_SI_GIOCA) {
      const riga = document.createElement('div');
      riga.className = 'ui-come-riga';
      riga.append(scrittaPixel(this.telefono ? r.telefono : r.computer, 'stanze-etichetta', ACCENTO()), testoLungo(this.telefono ? r.testo : r.testoComputer ?? r.testo));
      righe.append(riga);
    }
    righe.append(testoLungo(SCOPO, 'stanze-testo ui-come-scopo'));
    const cambia = tastoScritta(this.telefono ? 'Tastiera e mouse' : 'Telefono', () => {
      this.telefono = !this.telefono;
      this.componi();
    }, 'piccolo');
    const piede = document.createElement('div');
    piede.className = 'stanze-riga';
    piede.append(tastoScritta('Indietro', () => this.chiudi(), 'ui-come-indietro'), cambia);
    this.radice.replaceChildren(scrittaPixel(this.telefono ? 'Come si gioca · telefono' : 'Come si gioca · computer', 'stanze-titolo'), righe, piede);
    adattaScritte(this.radice);
  }
}
