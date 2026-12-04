/*
 * La Cappella del gioco a stanze (tappa del 4/12, proposta del pivot «Meta»): si apre dal titolo. La Cera che si riporta
 * dalle Veglie compra i livelli dei Ceri (gli stessi del survivor, stesso salvataggio), la Seconda candela e lo slot del
 * Pegno. Prima della Veglia si scelgono i livelli accesi di ogni Cero, entro un budget che cresce con i Mondi completati
 * (CERI_STANZE in src/data/meta.ts). Il Pegno: un'affinità che si trova di sicuro tra gli Echi d'inizio.
 * Ogni scelta si salva subito; vale dalla prossima Veglia (quella in corso tiene i Ceri con cui è cominciata).
 */
import { CERI, CERI_STANZE, COSTI_CERO, PEGNO, SECONDA_CANDELA, type IdCero } from '../data/meta';
import { MOSAICI_STANZE } from '../data/mosaici';
import { INFO_AFFINITA } from '../data/spiegazioni';
import type { IdAffinita } from '../data/stati';
import { budgetCeri, budgetUsato, carica, salva, type Salvataggio } from './salvataggio';
import { adattaScritte, pannello, scrittaPixel, tastoScritta, testoLungo } from './ui-stanze';

const AFFINITA: IdAffinita[] = ['luce', 'sacro', 'ombra', 'terra'];
/** «Cero della vita» › «Vita»: nella riga c'è poco posto. */
const breve = (nome: string): string => {
  const t = nome.replace(/^Cero (della |delle |del |dei |dello )?/, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export class CappellaStanze {
  readonly radice: HTMLDivElement;
  private aperta = false;
  private s: Salvataggio = carica();

  constructor(dentro: HTMLElement, private readonly alChiudere: () => void) {
    this.radice = pannello('ui-cappella');
    dentro.append(this.radice);
  }

  get eAperta(): boolean {
    return this.aperta;
  }

  apri(): void {
    this.aperta = true;
    this.s = carica();
    this.componi();
    this.radice.hidden = false;
    this.radice.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus({ preventScroll: true });
  }

  chiudi(): void {
    this.aperta = false;
    this.radice.hidden = true;
    this.alChiudere();
  }

  disponi(): void {
    if (this.aperta) adattaScritte(this.radice);
  }

  private cambia(fai: (s: Salvataggio) => void): void {
    fai(this.s);
    salva(this.s);
    const y = this.radice.scrollTop;
    this.componi();
    this.radice.scrollTop = y;
  }

  private componi(): void {
    const s = this.s, budget = budgetCeri(s), usato = budgetUsato(s);
    const testa = [
      scrittaPixel('La Cappella', 'stanze-titolo'),
      scrittaPixel(`Cera ${s.cera} · Ceri accesi ${usato}/${budget}`, 'stanze-etichetta'),
      testoLungo(`La Cera compra i livelli dei Ceri. Prima di ogni Veglia ne accendi solo alcuni: ogni livello acceso vale un punto, e i punti crescono di ${CERI_STANZE.budget.perMondo} a ogni Mondo completato. Valgono dalla prossima Veglia.`, 'stanze-testo ui-nota'),
    ];
    const elenco = document.createElement('div');
    elenco.className = 'ui-cappella-elenco';
    for (const c of CERI) elenco.append(this.cero(c.id, c.nome, budget - usato));
    elenco.append(this.candela(), this.pegno());
    const n = s.mosaici;
    const vetrate = testoLungo(`Le Vetrate accese: ${n} di ${MOSAICI_STANZE.length}. Tre frammenti di vetro nelle urne della stessa Veglia ne accendono una nuova.`, 'stanze-testo');
    this.radice.replaceChildren(...testa, elenco, vetrate, tastoScritta('Indietro', () => this.chiudi()));
    adattaScritte(this.radice);
  }

  /** Un Cero: livello comprato e acceso, «Compra», «−» e «+» per i livelli accesi. */
  private cero(id: IdCero, nome: string, liberi: number): HTMLElement {
    const s = this.s, livello = s.ceri[id], acceso = Math.min(livello, s.ceriStanze[id]), costo = COSTI_CERO[livello];
    const riga = document.createElement('div');
    riga.className = 'ui-cappella-voce';
    const meno = tastoScritta('-', () => this.cambia((x) => { x.ceriStanze[id] = acceso - 1; }), 'piccolo');
    meno.disabled = acceso <= 0;
    meno.setAttribute('aria-label', `Spegni un livello: ${nome}`);
    const piu = tastoScritta('+', () => this.cambia((x) => { x.ceriStanze[id] = acceso + 1; }), 'piccolo');
    piu.disabled = acceso >= livello || liberi <= 0;
    piu.setAttribute('aria-label', `Accendi un livello: ${nome}`);
    const compra = tastoScritta(costo === undefined ? 'Al massimo' : `Compra · ${costo}`, () => this.cambia((x) => {
      if (costo === undefined || x.cera < costo) return;
      x.cera -= costo;
      x.ceri[id]++;
      if (budgetUsato(x) < budgetCeri(x)) x.ceriStanze[id] = Math.min(x.ceri[id], x.ceriStanze[id] + 1); // acceso subito, se c'è posto
    }), 'piccolo');
    compra.disabled = costo === undefined || s.cera < costo;
    riga.append(scrittaPixel(`${breve(nome)} ${acceso}/${livello}`, 'stanze-etichetta'), meno, piu, compra, testoLungo(`${CERI_STANZE.testi[id]} per livello.`, 'stanze-testo'));
    return riga;
  }

  /** La Seconda candela: si compra una volta; accesa o spenta. */
  private candela(): HTMLElement {
    const s = this.s, sc = SECONDA_CANDELA, riga = document.createElement('div');
    riga.className = 'ui-cappella-voce';
    const b = s.secondaCandela
      ? tastoScritta(s.secondaCandelaSpenta ? 'Spenta' : 'Accesa', () => this.cambia((x) => { x.secondaCandelaSpenta = !x.secondaCandelaSpenta; }), 'piccolo ui-interruttore')
      : tastoScritta(`Compra · ${sc.costo}`, () => this.cambia((x) => {
        if (x.cera < sc.costo) return;
        x.cera -= sc.costo;
        x.secondaCandela = true;
      }), 'piccolo');
    if (s.secondaCandela) b.setAttribute('aria-pressed', String(!s.secondaCandelaSpenta));
    else b.disabled = s.cera < sc.costo;
    riga.append(scrittaPixel('Seconda candela', 'stanze-etichetta'), b, testoLungo(`Una volta per Veglia, a salute zero ti rialzi con il ${Math.round(sc.salute * 100)}% della salute.`, 'stanze-testo'));
    return riga;
  }

  /** Il Pegno: lo slot si compra una volta; poi si sceglie l'affinità (o nessuna). */
  private pegno(): HTMLElement {
    const s = this.s, riga = document.createElement('div');
    riga.className = 'ui-cappella-voce ui-cappella-pegno';
    if (!s.pegnoSbloccato) {
      const b = tastoScritta(`Compra · ${PEGNO.costo}`, () => this.cambia((x) => {
        if (x.cera < PEGNO.costo) return;
        x.cera -= PEGNO.costo;
        x.pegnoSbloccato = true;
      }), 'piccolo');
      b.disabled = s.cera < PEGNO.costo;
      riga.append(scrittaPixel('Pegno', 'stanze-etichetta'), b, testoLungo('Scegli un\'affinità: tra gli Echi d\'inizio della Veglia ce n\'è sempre uno.', 'stanze-testo'));
      return riga;
    }
    const scelte = [null, ...AFFINITA].map((a) => {
      const b = tastoScritta(a ? INFO_AFFINITA[a].nome : 'Nessuno', () => this.cambia((x) => { x.pegno = a; }), 'piccolo ui-interruttore');
      b.setAttribute('aria-pressed', String(s.pegno === a));
      return b;
    });
    const fila = document.createElement('div');
    fila.className = 'stanze-riga';
    fila.append(...scelte);
    riga.append(scrittaPixel('Pegno', 'stanze-etichetta'), fila, testoLungo('Tra gli Echi d\'inizio ce n\'è sempre uno di questa affinità.', 'stanze-testo'));
    return riga;
  }
}
