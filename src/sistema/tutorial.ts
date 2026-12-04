/*
 * Il tutorial della prima Veglia: niente pagine da leggere, ma suggerimenti che compaiono in alto al centro quando servono
 * (muoversi, attaccare, scegliere la porta, la Grazia al primo avviso, il Cerchio di luce carico, la fiaschetta, le carte)
 * e spariscono appena li hai fatti, o dopo qualche secondo se sono solo da leggere. Ognuno ha la sua X; i suggerimenti si
 * spengono dalle impostazioni e si rivedono con «Rivedi il tutorial». Quelli già visti si ricordano sul dispositivo
 * (chiave dl-tutorial), così la seconda Veglia non li ripete. Testi e soglie in src/data/titolo.ts.
 * La scena gli passa ogni fotogramma una lettura dello stato (sempre lo stesso oggetto): niente allocazioni nel ciclo.
 */
import { SOGLIA_CAMMINO, SUGGERIMENTI, type IdSuggerimento } from '../data/titolo';
import { leggi, scrivi } from './mobile';
import { adattaScritte, scrittaPixel, testoLungo } from './ui-stanze';
import { misureHud } from './arte';

const CHIAVE = 'dl-tutorial';
const CHIAVE_SPENTI = 'dl-suggerimenti';
const CHIAVE_PRESENTAZIONE = 'dl-presentazione';

/** I suggerimenti sono accesi (impostazione del giocatore; di serie sì). */
export const suggerimentiAttivi = (): boolean => leggi(CHIAVE_SPENTI) !== '0';
export const impostaSuggerimenti = (si: boolean): void => scrivi(CHIAVE_SPENTI, si ? '1' : '0');

/** La presentazione del Lampionaio è già stata vista (la prima volta compare da sola). */
export const presentazioneVista = (): boolean => leggi(CHIAVE_PRESENTAZIONE) === '1';
export const segnaPresentazione = (): void => scrivi(CHIAVE_PRESENTAZIONE, '1');

function fatti(): Set<IdSuggerimento> {
  try {
    return new Set(JSON.parse(leggi(CHIAVE) ?? '[]') as IdSuggerimento[]);
  } catch {
    return new Set();
  }
}

/** «Rivedi il tutorial»: dimentica i suggerimenti visti e la presentazione, e riaccende i suggerimenti. */
export function azzeraTutorial(): void {
  scrivi(CHIAVE, '[]');
  scrivi(CHIAVE_PRESENTAZIONE, '0');
  impostaSuggerimenti(true);
}

/** Lo stato della partita che serve ai suggerimenti: lo riempie la scena (sempre lo stesso oggetto). */
export interface LetturaTutorial {
  x: number;
  y: number;
  telefono: boolean;
  fermo: boolean; // pausa, carte, passaggio: i suggerimenti aspettano (tranne «carte»)
  colpi: number; // colpi della Lanterna tirati (anche a vuoto)
  nemici: number; // nemici vivi in campo
  avviso: boolean; // almeno un nemico sta mostrando l'avviso di un attacco
  schivate: number; // schivate perfette
  abilitaPronta: boolean;
  abilitaUsata: number;
  porteAperte: boolean; // la stanza è ripulita e le porte sono aperte
  carteAperte: boolean;
  sorsi: number; // sorsi bevuti dalla fiaschetta
}

export class Tutorial {
  private readonly visti = fatti();
  private corrente: (typeof SUGGERIMENTI)[number] | null = null;
  private tempo = 0; // secondi da quando è comparso il suggerimento corrente
  private partenza: { x: number; y: number } | null = null;
  private cammino = 0;
  private colpiAllInizio = -1;
  private usateAllInizio = -1;
  private readonly riquadro: HTMLDivElement;
  readonly attivo: boolean;

  /** spento: niente suggerimenti in questa partita (bot, prove automatiche). */
  constructor(radice: HTMLElement, spento: boolean) {
    this.attivo = !spento && suggerimentiAttivi() && this.visti.size < SUGGERIMENTI.length;
    this.riquadro = document.createElement('div');
    this.riquadro.className = 'tutorial';
    this.riquadro.hidden = true;
    this.riquadro.setAttribute('role', 'status');
    radice.append(this.riquadro);
  }

  /** Un fotogramma: decide se mostrare, tenere o togliere un suggerimento. dt in secondi veri. */
  aggiorna(l: LetturaTutorial, dt: number): void {
    if (!this.attivo) return;
    // il cammino si conta sempre, così «Muoviti» si chiude anche se l'hai fatto prima di leggerlo
    if (this.partenza) this.cammino += Math.hypot(l.x - this.partenza.x, l.y - this.partenza.y);
    this.partenza ??= { x: l.x, y: l.y };
    this.partenza.x = l.x;
    this.partenza.y = l.y;
    if (this.corrente) {
      if (l.fermo && this.corrente.id !== 'carte') {
        this.riquadro.hidden = true;
        return;
      }
      this.riquadro.hidden = false;
      this.tempo += dt;
      if (this.fatto(this.corrente.id, l) || (this.corrente.dura > 0 && this.tempo >= this.corrente.dura)) this.chiudi();
      return;
    }
    const prossimo = this.daMostrare(l);
    if (prossimo) this.mostra(prossimo, l.telefono);
  }

  /** Quale suggerimento serve adesso (o nessuno). */
  private daMostrare(l: LetturaTutorial): IdSuggerimento | null {
    const non = (id: IdSuggerimento): boolean => !this.visti.has(id);
    if (l.carteAperte) return non('carte') ? 'carte' : null;
    if (l.fermo) return null;
    if (non('muoviti')) return 'muoviti';
    if (non('attacca')) return 'attacca';
    if (non('grazia') && l.avviso) return 'grazia';
    if (non('abilita') && l.abilitaPronta) return 'abilita';
    if (non('fiaschetta') && l.sorsi > 0) return 'fiaschetta';
    if (non('porta') && l.porteAperte && l.nemici === 0) return 'porta';
    return null;
  }

  private fatto(id: IdSuggerimento, l: LetturaTutorial): boolean {
    switch (id) {
      case 'muoviti': return this.cammino >= SOGLIA_CAMMINO;
      case 'attacca':
        if (this.colpiAllInizio < 0) this.colpiAllInizio = l.colpi;
        return l.colpi > this.colpiAllInizio;
      case 'grazia': return l.schivate > 0 && this.tempo > 1.5;
      case 'abilita':
        if (this.usateAllInizio < 0) this.usateAllInizio = l.abilitaUsata;
        return l.abilitaUsata > this.usateAllInizio || !l.abilitaPronta;
      case 'carte': return !l.carteAperte;
      default: return false; // da leggere: si chiudono col tempo
    }
  }

  private mostra(id: IdSuggerimento, telefono: boolean): void {
    const s = SUGGERIMENTI.find((q) => q.id === id)!;
    this.corrente = s;
    this.tempo = 0;
    this.colpiAllInizio = this.usateAllInizio = -1;
    if (id === 'muoviti') this.cammino = 0;
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'tutorial-chiudi';
    x.setAttribute('aria-label', 'Chiudi il suggerimento');
    x.append(scrittaPixel('×', 'stanze-etichetta'));
    x.addEventListener('click', () => this.chiudi());
    this.riquadro.dataset.id = id;
    this.riquadro.replaceChildren(scrittaPixel(s.titolo, 'tutorial-titolo'), testoLungo(telefono ? s.telefono : s.computer, 'tutorial-testo'), x);
    this.riquadro.hidden = false;
    adattaScritte(this.riquadro, misureHud());
  }

  /** Chiude il suggerimento corrente e lo segna come visto. */
  chiudi(): void {
    if (!this.corrente) return;
    this.visti.add(this.corrente.id);
    scrivi(CHIAVE, JSON.stringify([...this.visti]));
    this.corrente = null;
    this.riquadro.hidden = true;
  }

  /** Per le prove e il LAB: quale suggerimento si vede adesso. */
  visibile(): IdSuggerimento | null {
    return this.corrente && !this.riquadro.hidden ? this.corrente.id : null;
  }

  disponi(): void {
    adattaScritte(this.riquadro, misureHud());
  }

  distruggi(): void {
    this.riquadro.remove();
  }
}
