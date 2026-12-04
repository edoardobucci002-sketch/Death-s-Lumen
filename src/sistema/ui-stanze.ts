/*
 * Pezzi dell'interfaccia del gioco a stanze, in comune tra titolo, pausa, fine, impostazioni e «Come si gioca»:
 * scritte in Tiny5 a pixel interi, pulsanti con la scritta, pannelli a retino, finestra di conferma e dissolvenza a retino.
 * Le scritte si ingrandiscono di un numero intero di pixel di gioco: 4 i titoli, 2 le etichette, 3 il resto
 * (o quanto dice data-k); adattaScritte le rimisura quando cambia lo schermo.
 */
import { misura, misureHud, retino, type MisureHud } from './arte';
import { tela } from './scritte';

export const PERGAMENA = '#efe3c8';

/** Una scritta in Tiny5 a pixel interi (canvas), da misurare con adattaScritte. */
export function scrittaPixel(testo: string, classe = '', colore: string = PERGAMENA): HTMLCanvasElement {
  const c = tela(testo, colore, '#000000');
  c.className = `stanze-scritta ${classe}`.trim();
  c.dataset.l = String(c.width);
  c.dataset.a = String(c.height);
  c.setAttribute('aria-label', testo);
  return c;
}

/** Un pulsante con la scritta in Tiny5 (bordo nel colore del personaggio). */
export function tastoScritta(testo: string, azione: () => void, classe = ''): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `stanze-tasto ${classe}`.trim();
  b.append(scrittaPixel(testo, classe.includes('piccolo') ? 'stanze-etichetta' : ''));
  b.addEventListener('click', azione);
  return b;
}

/** Cambia la scritta di un pulsante fatto con tastoScritta. */
export function riscriviTasto(b: HTMLButtonElement, testo: string, m: MisureHud = misureHud()): void {
  const vecchia = b.querySelector('canvas');
  const nuova = scrittaPixel(testo, vecchia?.classList.contains('stanze-etichetta') ? 'stanze-etichetta' : '');
  b.replaceChildren(nuova);
  adattaScritte(b, m);
}

/** Una riga di testo lungo, in EB Garamond. */
export function testoLungo(t: string, classe = 'stanze-testo'): HTMLParagraphElement {
  const p = document.createElement('p');
  p.className = classe;
  p.textContent = t;
  return p;
}

/** Ingrandimento di una scritta: data-k se c'è, altrimenti 4 i titoli, 2 le etichette, 3 il resto. */
function kScritta(c: HTMLElement): number {
  if (c.dataset.k) return Number(c.dataset.k);
  return c.classList.contains('stanze-titolo') ? 4 : c.classList.contains('stanze-etichetta') ? 2 : 3;
}

/** Rimisura tutte le scritte a pixel dentro radice, e la grandezza del testo lungo (in pixel di gioco). */
export function adattaScritte(radice: HTMLElement, m: MisureHud = misureHud()): void {
  for (const c of radice.querySelectorAll<HTMLCanvasElement>('.stanze-scritta')) {
    if (c.dataset.l) misura(c, Number(c.dataset.l), Number(c.dataset.a), kScritta(c), m);
  }
  // il testo lungo: 16 pixel di gioco su un computer, mai sotto 13 punti
  radice.style.setProperty('--testo-stanze', `${Math.max(13, Math.round(16 * m.px))}px`);
  for (const r of radice.querySelectorAll<HTMLElement>('.stanze-pausa, .ui-velo')) r.style.backgroundSize = `${4 * m.px}px ${4 * m.px}px`;
}

/** Un pannello a tutto schermo con il gioco oscurato a retino (pausa, fine, impostazioni…). Nasce nascosto. */
export function pannello(classe: string): HTMLDivElement {
  const p = document.createElement('div');
  p.className = `stanze-pausa ${classe}`;
  p.hidden = true;
  p.style.backgroundImage = `url(${retino(12)})`;
  return p;
}

/**
 * Finestra di conferma dentro un pannello: domanda, «Sì» (pericolo) e «No». Indietro (o Esc) la chiude come «No».
 * Torna la funzione che la chiude.
 */
export function conferma(dentro: HTMLElement, domanda: string, si: string, azione: () => void): () => void {
  const velo = document.createElement('div');
  velo.className = 'ui-conferma';
  const riquadro = document.createElement('div');
  riquadro.className = 'ui-conferma-riquadro';
  const chiudi = (): void => {
    velo.remove();
    window.removeEventListener('keydown', tasto, true);
  };
  const tasto = (e: KeyboardEvent): void => {
    if (e.code !== 'Escape') return;
    e.stopPropagation();
    e.preventDefault();
    chiudi();
  };
  const riga = document.createElement('div');
  riga.className = 'stanze-riga';
  const no = tastoScritta('No', chiudi);
  riga.append(tastoScritta(si, () => { chiudi(); azione(); }, 'pericolo'), no);
  riquadro.append(testoLungo(domanda), riga);
  velo.append(riquadro);
  dentro.append(velo);
  adattaScritte(velo);
  window.addEventListener('keydown', tasto, true);
  no.focus({ preventScroll: true });
  (velo as HTMLElement & { chiudi?: () => void }).chiudi = chiudi;
  return chiudi;
}

/** C'è una finestra di conferma aperta dentro el? La chiude e torna true (per Indietro). */
export function chiudiConferma(el: HTMLElement): boolean {
  const v = el.querySelector<HTMLElement & { chiudi?: () => void }>('.ui-conferma');
  if (!v) return false;
  v.chiudi?.();
  return true;
}

/**
 * «Ruota il telefono»: un telefono disegnato dal codice, in verticale con la freccia che gira verso l'orizzontale
 * (due fotogrammi a scatti), e la scritta. Nasce nascosto; lo mostra chi controlla il verso dello schermo.
 */
export function avvisoRuota(): HTMLDivElement {
  const d = document.createElement('div');
  d.className = 'stanze-ruota';
  d.hidden = true;
  const c = document.createElement('canvas');
  c.width = 40;
  c.height = 28;
  c.className = 'stanze-scritta stanze-ruota-disegno';
  c.dataset.l = '40';
  c.dataset.a = '28';
  const g = c.getContext('2d')!;
  const r = (x: number, y: number, w: number, h: number, col: string): void => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const accento = getComputedStyle(document.documentElement).getPropertyValue('--accento').trim() || '#e3913a';
  // il telefono in verticale (a sinistra) e in orizzontale (a destra), con la freccia in mezzo
  r(2, 2, 12, 22, PERGAMENA); r(4, 4, 8, 16, '#15110d'); r(7, 21, 2, 1, '#15110d');
  r(22, 8, 16, 12, accento); r(24, 10, 12, 8, '#15110d'); r(36, 13, 1, 2, '#15110d');
  r(15, 13, 5, 2, PERGAMENA); r(18, 11, 1, 6, PERGAMENA); r(19, 12, 1, 4, PERGAMENA);
  d.append(c, scrittaPixel('Ruota il telefono', 'stanze-titolo'), testoLungo('Death\'s Lumen si gioca in orizzontale.'));
  return d;
}

/**
 * Dissolvenza a retino a tutto schermo (niente trasparenze): «entra» parte dal nero e scopre lo schermo, «esce» lo copre.
 * Alla fine chiama fatto (e, se entra, il velo sparisce). Durata in secondi; 0 = subito.
 */
export function dissolvenza(contenitore: HTMLElement, verso: 'entra' | 'esce', durata: number, fatto?: () => void): void {
  const velo = document.createElement('div');
  velo.className = 'ui-velo';
  contenitore.append(velo);
  const m = misureHud();
  velo.style.backgroundSize = `${4 * m.px}px ${4 * m.px}px`;
  const livelli: string[] = [];
  for (let n = 0; n <= 16; n++) livelli.push(retino(n));
  const inizio = performance.now();
  const passo = (ora: number): void => {
    const t = durata > 0 ? Math.min(1, (ora - inizio) / (durata * 1000)) : 1;
    const n = Math.round((verso === 'entra' ? 1 - t : t) * 16);
    velo.style.backgroundImage = `url(${livelli[n]})`;
    if (t < 1) {
      requestAnimationFrame(passo);
      return;
    }
    if (verso === 'entra') velo.remove();
    fatto?.();
  };
  velo.style.backgroundImage = `url(${livelli[verso === 'entra' ? 16 : 0]})`;
  requestAnimationFrame(passo);
}
