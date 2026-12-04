/*
 * Le impostazioni del gioco a stanze, una schermata sola: si apre dal titolo e dalla pausa. Suoni, vibrazione, effetto CRT,
 * suggerimenti; «Rivedi il tutorial»; dal titolo anche «Cancella i progressi», con conferma. Ogni interruttore dice il suo
 * stato nella scritta («Suoni: sì») e si ricorda sul dispositivo (le chiavi stanno nei sistemi che li usano).
 */
import { audioAttivo, impostaAudio } from './audio';
import { crtAcceso, impostaCrt } from './crt';
import { impostaVibrazione, vibrazione } from './mobile';
import { azzeraTutorial, impostaSuggerimenti, suggerimentiAttivi } from './tutorial';
import { cancellaVeglia } from './veglia-salvata';
import { adattaScritte, chiudiConferma, conferma, pannello, riscriviTasto, scrittaPixel, tastoScritta, testoLungo } from './ui-stanze';

interface Voce { nome: string; leggi: () => boolean; scrivi: (si: boolean) => void }

const VOCI: Voce[] = [
  { nome: 'Suoni', leggi: audioAttivo, scrivi: impostaAudio },
  { nome: 'Vibrazione', leggi: vibrazione, scrivi: impostaVibrazione },
  { nome: 'Effetto CRT', leggi: crtAcceso, scrivi: impostaCrt },
  { nome: 'Suggerimenti', leggi: suggerimentiAttivi, scrivi: impostaSuggerimenti },
];

/** Cancella tutto ciò che il gioco ricorda dei progressi (non le impostazioni): meta, Veglia salvata, record, tutorial. */
export function cancellaProgressi(): void {
  cancellaVeglia();
  try {
    for (const k of Object.keys(localStorage)) {
      if (k === 'dl-salvataggio' || k.startsWith('dl-record-')) localStorage.removeItem(k);
    }
  } catch {
    // memoria non disponibile: niente da cancellare
  }
  azzeraTutorial();
}

export class Impostazioni {
  readonly radice: HTMLDivElement;
  private aperta = false;

  /**
   * dalTitolo: mostra «Cancella i progressi». alChiudere: torna alla schermata di prima.
   * dopoRivedi: cosa fare dopo «Rivedi il tutorial» (dal titolo: niente; in partita: riaccende i suggerimenti).
   */
  constructor(dentro: HTMLElement, private readonly dalTitolo: boolean, private readonly alChiudere: () => void, private readonly dopo: { rivedi?: () => void; cancellato?: () => void } = {}) {
    this.radice = pannello('ui-impostazioni');
    dentro.append(this.radice);
  }

  get eAperta(): boolean {
    return this.aperta;
  }

  apri(): void {
    this.aperta = true;
    this.componi();
    this.radice.hidden = false;
    adattaScritte(this.radice);
    this.radice.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }

  chiudi(): void {
    this.aperta = false;
    this.radice.hidden = true;
    this.alChiudere();
  }

  /** Indietro: chiude prima la conferma, poi le impostazioni. */
  indietro(): void {
    if (!chiudiConferma(this.radice)) this.chiudi();
  }

  disponi(): void {
    if (this.aperta) adattaScritte(this.radice);
  }

  private componi(): void {
    const scritta = (v: Voce): string => `${v.nome}: ${v.leggi() ? 'sì' : 'no'}`;
    const interruttori = VOCI.map((v) => {
      const b = tastoScritta(scritta(v), () => {
        v.scrivi(!v.leggi());
        b.setAttribute('aria-pressed', String(v.leggi()));
        riscriviTasto(b, scritta(v));
      }, 'ui-interruttore');
      b.setAttribute('aria-pressed', String(v.leggi()));
      return b;
    });
    const griglia = document.createElement('div');
    griglia.className = 'ui-griglia';
    griglia.append(...interruttori);
    const avviso = testoLungo('', 'stanze-testo ui-nota');
    avviso.hidden = true;
    const rivedi = tastoScritta('Rivedi il tutorial', () => {
      azzeraTutorial();
      for (const [k, v] of VOCI.entries()) riscriviTasto(interruttori[k], scritta(v));
      avviso.textContent = this.dalTitolo ? 'La presentazione e i suggerimenti torneranno alla prossima Veglia.' : 'I suggerimenti torneranno dalla prossima stanza.';
      avviso.hidden = false;
      this.dopo.rivedi?.();
    }, 'piccolo');
    const azioni = document.createElement('div');
    azioni.className = 'stanze-riga';
    azioni.append(rivedi);
    if (this.dalTitolo) {
      azioni.append(tastoScritta('Cancella i progressi', () => {
        conferma(this.radice, 'Cancellare Cera, Vetrate, la Veglia in corso e i suggerimenti visti? Non si torna indietro.', 'Cancella', () => {
          cancellaProgressi();
          avviso.textContent = 'Progressi cancellati.';
          avviso.hidden = false;
          this.dopo.cancellato?.();
        });
      }, 'piccolo pericolo'));
    }
    this.radice.replaceChildren(scrittaPixel('Impostazioni', 'stanze-titolo'), griglia, azioni, avviso, tastoScritta('Indietro', () => this.chiudi()));
  }
}
