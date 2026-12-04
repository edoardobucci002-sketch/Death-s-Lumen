/*
 * Laboratorio: un pannello solo per il link di prova e lo sviluppo (mai nella versione pubblica) per andare subito
 * a qualsiasi punto del gioco e vedere una cosa sola, senza rigiocare tutto:
 *  · Partita: minuto, livello, salute, personaggio, nemici
 *  · Eventi: élite, Seth, orde, reliquiari, drop, stati e reazioni, vittoria e sconfitta
 *  · Oggetti: armi, doni e amuleti a qualsiasi livello
 *  · Numeri: tutti i numeri di src/data/ si cambiano al volo (restano finché non li azzeri) e si copiano per Claude
 *  · Schermate: menu, Cappella, pausa, scelta dei doni, reliquiario, fine
 *  · Schermo: aree sicure, punti, scala e campo con le fasce, letti dal telefono vero
 *  · Salvataggio: Cera, sblocchi, ceri
 * Si apre con il pulsante LAB sul bordo sinistro dello schermo.
 */
import type Phaser from 'phaser';
import type { Gioco } from '../scene/Gioco';
import type { LabPartita } from './lab-partita';
import type { Menu } from '../scene/Menu';
import type { Stanze } from '../scene/Stanze';
import type { Titolo } from '../scene/Titolo';
import { azzeraTutorial } from './tutorial';
import { VISTA_LAB, dimenticaScoperte, quanteScoperte } from './scoperte';
import type { DirezioneColpo, PuntoStanza } from './lab-stanze';
import { ARMI_COMUNI, ARMI_INIZIALI } from '../data/armi';
import { MOSAICI_STANZE } from '../data/mosaici';
import { PASSIVI } from '../data/doni';
import { AMULETI } from '../data/rosario';
import { PERSONAGGI } from '../data/personaggi';
import { CERI, SBLOCCHI_OGGETTI } from '../data/meta';
import { LIVELLO_ARMA_UNIONE, UNIONI } from '../data/unioni';
import { PIXELFX } from '../data/effetti';
import { GRADI } from '../data/rarita';
import { accendiContatore, contatoreAcceso, riprendiContatore } from './contatore';
import { FIRMA } from './firma';
import { letturaSchermo } from './lettura-schermo';
import { avviaProvaPrestazioni } from './prova-prestazioni';
import { carica, salva } from './salvataggio';
import { INTERRUTTORI } from './interruttori';
import * as abilita from '../data/abilita';
import * as armi from '../data/armi';
import * as armiStanze from '../data/armi-stanze';
import * as unioniStanze from '../data/unioni-stanze';
import * as mosaici from '../data/mosaici';
import * as mappa from '../data/mappa';
import type { Mappa } from './mappa';
import * as campanaro from '../data/campanaro';
import * as crt from '../data/crt';
import { crtAcceso, impostaCrt } from './crt';
import * as seth from '../data/seth';
import * as nemiciMondo1 from '../data/nemici-mondo1';
import { ECHI_STANZE } from '../data/armi-stanze';
import * as doni from '../data/doni';
import * as effetti from '../data/effetti';
import * as hud from '../data/hud';
import * as meta from '../data/meta';
import * as mondo from '../data/mondo';
import * as nemici from '../data/nemici';
import * as oggetti from '../data/oggetti';
import * as personaggi from '../data/personaggi';
import * as progressione from '../data/progressione';
import * as rarita from '../data/rarita';
import * as rompibili from '../data/rompibili';
import * as rosario from '../data/rosario';
import * as ricompense from '../data/ricompense';
import * as sopravvivenza from '../data/sopravvivenza';
import * as stati from '../data/stati';
import * as stanze from '../data/stanze';
import * as unioni from '../data/unioni';

const CHIAVE_NUMERI = 'dl-lab-numeri';
const MODULI: Record<string, Record<string, unknown>> = { abilita, armi, armiStanze, campanaro, crt, doni, effetti, hud, mappa, meta, mondo, mosaici, nemici, 'nemici-mondo1': nemiciMondo1, oggetti, personaggi, progressione, rarita, ricompense, rompibili, rosario, seth, sopravvivenza, stanze, stati, unioni, unioniStanze };

// ——— Numeri di src/data/ ———
type Nodo = Record<string, unknown>;
interface Voce { percorso: string; modulo: string; gruppo: string; sotto: string; padre: Nodo; chiave: string; originale: number }
const voci: Voce[] = [];
const nuoveVoci = (): Voce[] => voci;

/** Raccoglie ogni numero modificabile dei file in src/data (gli oggetti e le liste, a qualsiasi profondità). */
function raccogli(): void {
  if (voci.length) return;
  for (const [modulo, esportati] of Object.entries(MODULI)) {
    for (const [nome, valore] of Object.entries(esportati)) {
      if (typeof valore === 'object' && valore !== null) visita(valore as Nodo, modulo, nome, nome, nome, 0, new Set());
    }
  }
}

/** Nelle liste, il nome dell'elemento al posto del numero di posizione («Cero della scelta» invece di «6»). */
function nomeLeggibile(lista: Nodo, chiave: string, elemento: Nodo): string {
  if (!Array.isArray(lista)) return chiave;
  const nome = elemento.nome ?? elemento.id;
  return typeof nome === 'string' ? nome : chiave;
}

/** percorso: la chiave con cui il numero si salva, da non cambiare; sotto: il nome che si legge nel pannello. */
function visita(nodo: Nodo, modulo: string, gruppo: string, percorso: string, sotto: string, profondita: number, visti: Set<unknown>): void {
  if (profondita > 6 || visti.has(nodo)) return;
  visti.add(nodo);
  for (const [k, v] of Object.entries(nodo)) {
    if (typeof v === 'number') voci.push({ percorso: `${modulo}.${percorso}.${k}`, modulo, gruppo, sotto: `${sotto}.${k}`, padre: nodo, chiave: k, originale: v });
    else if (typeof v === 'object' && v !== null && !(v instanceof Element)) visita(v as Nodo, modulo, gruppo, `${percorso}.${k}`, `${sotto}.${nomeLeggibile(nodo, k, v as Nodo)}`, profondita + 1, visti);
  }
}

const salvati = (): Record<string, number> => {
  try { return JSON.parse(localStorage.getItem(CHIAVE_NUMERI) ?? '{}'); } catch { return {}; }
};
const scriviSalvati = (m: Record<string, number>): void => {
  try { localStorage.setItem(CHIAVE_NUMERI, JSON.stringify(m)); } catch { /* niente memoria */ }
};

/** Cambia un numero e lo ricorda, come nella scheda Numeri. */
function imposta(v: Voce, n: number): void {
  v.padre[v.chiave] = n;
  const m = salvati();
  if (n === v.originale) delete m[v.percorso]; else m[v.percorso] = n;
  scriviSalvati(m);
}

/** Rimette i numeri cambiati in una sessione precedente (da chiamare prima che parta il gioco). */
function applicaSalvati(): void {
  raccogli();
  const m = salvati();
  for (const v of nuoveVoci()) if (v.percorso in m) v.padre[v.chiave] = m[v.percorso];
}

// ——— Piccoli strumenti per costruire il pannello ———
/**
 * La mappa del Mondo disegnata nel LAB (passo 1 del 17/11): una casella per stanza con la sua lettera, e un trattino dove
 * due stanze hanno una porta in comune. Solo per guardarla: non è la minimappa del gioco.
 */
function disegnoMappa(m: Mappa, g: { larghezza: number; altezza: number }, corrente: number): HTMLElement {
  const lato = 22, passo = 6;
  const tela = el('div');
  tela.style.cssText = `display:grid;grid-template-columns:repeat(${g.larghezza * 2 - 1},auto);gap:0;justify-content:start;margin:6px 0;font:12px monospace;line-height:${lato}px;text-align:center`;
  const dove = new Map<number, number>();
  m.stanze.forEach((s, i) => dove.set(s.y * 100 + s.x, i));
  const lettera: Record<string, string> = { luce: 'L', sacro: 'S', ombra: 'O', terra: 'T', dono: 'D', echi: 'E' };
  for (let y = 0; y < g.altezza * 2 - 1; y++) {
    for (let x = 0; x < g.larghezza * 2 - 1; x++) {
      const c = el('div');
      const w = x % 2 ? passo : lato, h = y % 2 ? passo : lato;
      c.style.cssText = `width:${w}px;height:${h}px`;
      if (x % 2 === 0 && y % 2 === 0) {
        const i = dove.get((y / 2) * 100 + x / 2);
        if (i !== undefined) {
          const s = m.stanze[i];
          const [fondo, testo, segno] = s.tipo === 'ingresso' ? ['#e8dcc0', '#120c08', 'I'] : s.tipo === 'boss' ? ['#a3262a', '#fff', 'B']
            : s.tipo === 'tesoro' ? ['#c9a23a', '#120c08', '$'] : s.tipo === 'sosta' ? ['#5a8fb0', '#fff', '+']
            : s.tipo === 'campanaro' ? ['#e3913a', '#120c08', 'C'] : ['#3a2f26', '#e8dcc0', lettera[s.ricompensa ?? ''] ?? '?'];
          c.style.background = fondo;
          c.style.color = testo;
          c.textContent = segno;
          if (s.ripulita && s.tipo !== 'ingresso') c.style.opacity = '0.45';
          if (s.tipo === 'boss' && !m.stanze[m.campanaro]?.ripulita) { c.textContent = 'B·'; c.style.outline = '2px dashed #8a8f99'; c.title = 'il Boss: chiuso finché il Campanaro non è battuto'; }
          if (i === corrente) c.style.boxShadow = 'inset 0 0 0 2px #fff4c8';
          c.title = `stanza ${i}, a ${s.distanza} porte dall'ingresso`;
        }
      } else if (x % 2 !== y % 2) {
        // un passaggio: tra la casella a sinistra e quella a destra, o tra quella sopra e quella sotto
        const ax = x % 2 ? (x - 1) / 2 : x / 2, ay = y % 2 ? (y - 1) / 2 : y / 2;
        const a = dove.get(ay * 100 + ax), lat = x % 2 ? 1 : 2;
        if (a !== undefined && m.stanze[a].vicine[lat] >= 0) {
          c.style.background = '#8a7a66';
          c.style.margin = x % 2 ? `${(lato - 4) / 2}px 0` : `0 ${(lato - 4) / 2}px`;
          c.style.height = x % 2 ? '4px' : `${passo}px`;
          c.style.width = x % 2 ? `${passo}px` : '4px';
        }
      }
      tela.append(c);
    }
  }
  return tela;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', testo = '', figli: (Node | string)[] = []): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (testo) e.textContent = testo;
  e.append(...figli);
  return e;
}
function tasto(testo: string, fai: () => void, classe = ''): HTMLButtonElement {
  const b = el('button', `lab-tasto ${classe}`.trim(), testo);
  b.type = 'button';
  b.addEventListener('click', fai);
  return b;
}
function riga(...figli: (Node | string)[]): HTMLElement {
  return el('div', 'lab-riga', '', figli);
}
function titolo(t: string): HTMLElement {
  return el('h3', 'lab-titolo', t);
}
function numero(valore: number, min = 0, max = 999, passo = 1): HTMLInputElement {
  const i = el('input', 'lab-numero');
  i.type = 'number';
  i.inputMode = 'decimal';
  i.value = String(valore);
  i.min = String(min);
  i.max = String(max);
  i.step = String(passo);
  return i;
}

const STILE = `
.lab-apri { position: fixed; left: 0; top: 42%; z-index: 90; width: 30px; height: 64px; padding: 0; border: 0; border-radius: 0 8px 8px 0; background: #6a2d8a; color: #fff; font: 700 12px/1 system-ui, sans-serif; letter-spacing: .05em; writing-mode: vertical-rl; cursor: pointer; opacity: .75; touch-action: manipulation; }
.lab { position: fixed; left: 0; right: 0; bottom: 0; z-index: 95; height: min(62vh, 560px); display: flex; flex-direction: column; background: #1a1220; color: #efe6f7; font: 15px/1.35 system-ui, sans-serif; border-top: 3px solid #a57ae0; -webkit-user-select: none; user-select: none; touch-action: manipulation; padding-bottom: env(safe-area-inset-bottom, 0px); }
.lab[hidden] { display: none !important; }
.lab * { box-sizing: border-box; }
.lab-testa { display: flex; align-items: center; gap: 6px; padding: 6px 8px; background: #2b1a3a; }
.lab-testa b { flex: 1; font-size: 14px; }
.lab-firma { flex: none; font: 11px/1.2 ui-monospace, monospace; color: #c9b0ee; }
.lab-schede { display: flex; gap: 4px; padding: 6px 8px; overflow-x: auto; background: #231630; flex: none; }
.lab-scheda { flex: none; min-height: 40px; padding: 6px 12px; border: 1px solid #5a3a78; border-radius: 6px; background: #1a1220; color: inherit; font: inherit; cursor: pointer; }
.lab-scheda[aria-selected="true"] { background: #a57ae0; color: #1a1220; font-weight: 700; }
.lab-corpo { flex: 1; overflow-y: auto; padding: 8px; -webkit-overflow-scrolling: touch; user-select: text; }
.lab-riga { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0; }
.lab-titolo { margin: 12px 0 2px; font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: #c9b0ee; }
.lab-tasto { min-height: 44px; min-width: 44px; padding: 8px 12px; border: 1px solid #7a54a4; border-radius: 6px; background: #3a2452; color: #fff; font: inherit; cursor: pointer; }
.lab-tasto:active { background: #a57ae0; color: #1a1220; }
.lab-tasto.acceso { background: #a57ae0; color: #1a1220; font-weight: 700; }
.lab-tasto.rosso { background: #6a2020; border-color: #b04040; }
.lab-tasto.piccolo { min-height: 44px; padding: 4px 10px; }
.lab-numero { width: 84px; min-height: 44px; padding: 4px 8px; border: 1px solid #7a54a4; border-radius: 6px; background: #100a16; color: #fff; font: inherit; user-select: text; }
.lab-nota { color: #a894c0; font-size: 13px; margin: 4px 0; }
.lab-stato { padding: 6px 8px; background: #100a16; border-radius: 6px; font-variant-numeric: tabular-nums; }
.lab-voce { display: flex; align-items: center; gap: 8px; padding: 4px 0; border-bottom: 1px solid #2f2040; }
.lab-voce > span { flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 13px; }
.lab-voce.cambiato > span { color: #ffd479; }
.lab-gruppo { margin: 4px 0; border: 1px solid #3a2452; border-radius: 6px; }
.lab-gruppo > summary { min-height: 44px; display: flex; align-items: center; padding: 0 10px; cursor: pointer; font-weight: 600; }
.lab-gruppo > div { padding: 0 8px 8px; }
.lab-testo { width: 100%; min-height: 120px; border: 1px solid #7a54a4; border-radius: 6px; background: #100a16; color: #fff; font: 12px/1.4 ui-monospace, monospace; padding: 6px; user-select: text; }
.lab-contatore { position: fixed; top: calc(env(safe-area-inset-top, 0px) + 2px); right: 2px; z-index: 96; padding: 2px 6px; background: #000; color: #9f9; font: 700 12px/1.3 ui-monospace, monospace; pointer-events: none; }
.lab-prova-avviso { position: fixed; left: 8px; right: 8px; top: calc(env(safe-area-inset-top, 0px) + 28px); z-index: 96; padding: 8px; background: #1a1220; color: #efe6f7; font: 700 15px/1.3 system-ui, sans-serif; text-align: center; pointer-events: none; }
.lab-prova { position: fixed; left: 8px; right: 8px; bottom: calc(env(safe-area-inset-bottom, 0px) + 8px); z-index: 97; display: grid; gap: 8px; padding: 8px; background: #1a1220; color: #efe6f7; font: 15px/1.35 system-ui, sans-serif; border: 3px solid #a57ae0; }
.lab-prova .lab-testo { min-height: 260px; }
.lab-cerca { width: 100%; min-height: 44px; padding: 6px 10px; border: 1px solid #7a54a4; border-radius: 6px; background: #100a16; color: #fff; font: inherit; user-select: text; }
`;

type Scheda = 'partita' | 'stanze' | 'eventi' | 'oggetti' | 'numeri' | 'schermate' | 'schermo' | 'salvataggio';
const SCHEDE: [Scheda, string][] = [['partita', 'Partita'], ['stanze', 'Stanze'], ['eventi', 'Eventi'], ['oggetti', 'Oggetti'], ['numeri', 'Numeri'], ['schermate', 'Schermate'], ['schermo', 'Schermo'], ['salvataggio', 'Salvataggio']];

export function avviaLaboratorio(gioco: Phaser.Game): void {
  applicaSalvati();
  riprendiContatore(gioco);
  const stile = el('style', '', STILE);
  const apri = el('button', 'lab-apri', Object.keys(salvati()).length ? 'LAB •' : 'LAB'); // il puntino dice che ci sono numeri cambiati
  apri.type = 'button';
  apri.setAttribute('aria-label', 'Apri il Laboratorio');
  const pannello = el('section', 'lab');
  pannello.hidden = true;
  const schede = el('div', 'lab-schede');
  schede.setAttribute('role', 'tablist');
  const corpo = el('div', 'lab-corpo');
  const stato = el('b', '', 'Laboratorio');
  const chiudi = tasto('Chiudi', () => mostra(false), 'piccolo');
  pannello.append(el('div', 'lab-testa', '', [stato, el('span', 'lab-firma', FIRMA), chiudi]), schede, corpo);
  document.head.append(stile);
  document.body.append(apri, pannello);
  // i tocchi sul pannello non devono muovere il joystick o far partire l'abilità
  for (const e of [apri, pannello]) for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'keydown']) e.addEventListener(ev, (x) => x.stopPropagation());

  let scheda: Scheda = 'partita';
  let foriSpenti = false; // prove sui fotogrammi: durano finché non si ricarica
  const partita = (): Gioco | null => (gioco.scene.isActive('Gioco') ? (gioco.scene.getScene('Gioco') as Gioco) : null);
  const menu = (): Menu | null => (gioco.scene.isActive('Menu') ? (gioco.scene.getScene('Menu') as Menu) : null);
  const stanza = (): Stanze | null => (gioco.scene.isActive('Stanze') ? (gioco.scene.getScene('Stanze') as Stanze) : null);
  const ridisegna = (): void => {
    schede.replaceChildren(...SCHEDE.map(([id, nome]) => {
      const b = el('button', 'lab-scheda', nome);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(id === scheda));
      b.addEventListener('click', () => { scheda = id; ridisegna(); });
      return b;
    }));
    const p = partita();
    const s = p?.lab.stato();
    const st = stanza()?.lab.stato();
    stato.textContent = st ? `Laboratorio · stanza · ${st.x}, ${st.y}` : s ? `Laboratorio · ${s.pg} · ${Math.floor(s.secondi / 60)}:${String(Math.floor(s.secondi % 60)).padStart(2, '0')} · liv. ${s.livello} · urne ${s.urne} · ${Math.round(s.salute)}/${Math.round(s.saluteMassima)} PS` : 'Laboratorio · non sei in partita';
    corpo.replaceChildren(...({ partita: schedaPartita, stanze: schedaStanze, eventi: schedaEventi, oggetti: schedaOggetti, numeri: schedaNumeri, schermate: schedaSchermate, schermo: schedaSchermo, salvataggio: schedaSalvataggio })[scheda]());
  };
  const mostra = (aperto: boolean): void => {
    pannello.hidden = !aperto;
    apri.hidden = aperto;
    // finché il pannello è aperto, la partita sta ferma (si può riprendere dalla scheda Partita)
    if (aperto) { partita()?.lab.ferma(true); stanza()?.lab.ferma(true); ridisegna(); } else { partita()?.lab.ferma(false); stanza()?.lab.ferma(false); }
  };
  apri.addEventListener('click', () => mostra(true));
  const fai = (f: (p: Gioco) => void): (() => void) => () => {
    const p = partita();
    if (p) { f(p); ridisegna(); }
  };
  // le scelte si fanno a pannello chiuso: aperto, il pannello tiene ferma la partita anche dopo aver scelto
  const scegli = (f: (p: Gioco) => void): (() => void) => () => {
    const p = partita();
    if (!p) return;
    mostra(false);
    f(p);
  };

  // ——— Partita ———
  function schedaPartita(): HTMLElement[] {
    const p = partita();
    if (!p) return [el('p', 'lab-nota', 'Non sei in una partita. Scegli un personaggio per iniziarne una subito:'), riga(...PERSONAGGI.map((q) => tasto(q.nome, () => { avviaScena(gioco, 'Gioco', { pg: q.id }); setTimeout(ridisegna, 600); })))];
    const s = p.lab.stato();
    const min = numero(Math.floor(s.secondi / 60), 0, 15), liv = numero(s.livello, 1, 200);
    return [
      titolo('Tempo'),
      riga(...[1, 3, 5, 8, 10, 12, 14].map((m) => tasto(`${m}'`, fai((x) => x.lab.minuto(m))))),
      riga('Minuto', min, tasto('Vai', fai((x) => x.lab.minuto(Number(min.value) || 0)))),
      titolo('Livello'),
      riga('Livello', liv, tasto('Vai', fai((x) => x.lab.livello(Number(liv.value) || 1))), tasto('+1 con scelta', scegli((x) => x.lab.sceltaDono()))),
      titolo('Stato'),
      riga(
        tasto(s.fermo ? 'Gioco fermo: riprendi' : 'Gioco in corso: ferma', () => { p.lab.ferma(!s.fermo); ridisegna(); }, s.fermo ? 'acceso' : ''),
        tasto(s.immortale ? 'Immortale: sì' : 'Immortale: no', fai((x) => x.lab.immortale(!s.immortale)), s.immortale ? 'acceso' : ''),
        tasto('Cura piena', fai((x) => x.lab.evento('cura'))),
      ),
      titolo('Nemici'),
      riga(el('span', 'lab-stato', `In campo: ${s.nemici}`), tasto('Elimina tutti', fai((x) => x.lab.evento('eliminaNemici')), 'rosso'), tasto('Riempi 400', fai((x) => x.lab.evento('riempi')))),
      titolo('Personaggio (riparte la partita)'),
      riga(...PERSONAGGI.map((q) => tasto(q.nome, () => { avviaScena(gioco, 'Gioco', { pg: q.id }); setTimeout(ridisegna, 600); }, q.id === s.pg ? 'acceso' : ''))),
    ];
  }

  // ——— Stanze (gioco a stanze, pivot del 12/11) ———
  let esitoMappe = ''; // il risultato di «Controlla mille mappe»
  function schedaStanze(): HTMLElement[] {
    const entra = (): void => { avviaScena(gioco, 'Stanze'); setTimeout(ridisegna, 600); };
    const st = stanza();
    if (!st) {
      return [
        el('p', 'lab-nota', 'Il gioco a stanze, fetta verticale fino al passo 5 (abilità caricata colpendo): una stanza chiusa da muri, il Lampionaio con la Lanterna a tasto, Ricaduti e Cantori a ondate, la Grazia dalla schivata perfetta. In orizzontale: sul telefono in verticale chiede di ruotarlo.'),
        riga(tasto('Entra nella stanza', entra, 'acceso')),
      ];
    }
    const s = st.lab.stato();
    const vai = (dove: PuntoStanza, testo: string): HTMLElement => tasto(testo, () => { st.lab.vai(dove); ridisegna(); });
    const f = (azione: () => void): (() => void) => () => { azione(); ridisegna(); };
    const rin = s.rinascita === true ? 'sempre' : s.rinascita === false ? 'mai' : 'normale (10%)';
    return [
      titolo('Stanza'),
      riga(el('span', 'lab-stato', `Pavimento ${s.larghezza} × ${s.altezza} px (${s.lastre} lastre${s.doppia ? ', doppia' : ''}) · Lampionaio in ${s.x}, ${s.y}`)),
      riga(tasto(st.lab.doppia ? 'Arena doppia anche qui: sì' : 'Arena doppia anche qui: no', f(() => st.lab.doppiaOvunque(!st.lab.doppia)), st.lab.doppia ? 'acceso' : '')),
      el('p', 'lab-nota', 'Campanaro e Boss combattono nella stanza doppia (26 × 7 lastre). «Arena doppia anche qui» rende doppia ogni stanza, per provarla senza arrivare al Campanaro.'),
      titolo('Percorso nella mappa'),
      riga(el('span', 'lab-stato', `Stanza ${s.indice} (${s.tipo}, a ${s.distanza} porte dall'ingresso) · combattute ${s.stanza} · ripulite ${s.ripulite} di ${s.totale} · fase: ${s.fase}${s.tipo === 'ingresso' ? '' : ` · carte da: ${s.ricompensa}`}${s.porte.length ? ` · porte: ${s.porte.join(', ')}` : ''}`)),
      riga(el('span', 'lab-stato', `Build: Lanterna ${s.lanterna}${s.echi.length ? ', ' + s.echi.join(', ') : ''}${s.doni.length ? ' · doni: ' + s.doni.join(', ') : ''}`)),
      riga(
        tasto('Ripulisci la stanza', () => { st.lab.ripulisci(); mostra(false); }),
        ...(['alto', 'destra', 'basso', 'sinistra'] as const).map((m) => tasto(`Porta ${m === 'alto' ? 'in alto' : m === 'basso' ? 'in basso' : `a ${m}`}`, () => { st.lab.attraversaMuro(m); mostra(false); })),
      ),
      riga(
        tasto("Vai all'ingresso", () => { st.lab.vaiAllIngresso(); mostra(false); }),
        tasto('Vai al Campanaro', () => { st.lab.vaiAlCampanaro(); mostra(false); }),
        tasto('Vai al Boss', () => { st.lab.vaiAlBoss(); mostra(false); }),
        tasto('Vai al tesoro', () => { st.lab.vaiAlTesoro(); mostra(false); }),
        tasto('Vai alla Sosta', () => { st.lab.vaiAllaSosta(); mostra(false); }),
        tasto("Usa l'oggetto", () => { st.lab.usaOggetto(); mostra(false); }),
        tasto(st.porteBloccate ? 'Porte bloccate' : 'Porte libere', f(() => st.lab.bloccaPorte(!st.porteBloccate)), st.porteBloccate ? 'acceso' : ''),
        tasto(s.chiave ? 'Chiave del Campanaro: sì' : 'Chiave del Campanaro: no', f(() => st.lab.chiave(!s.chiave)), s.chiave ? 'acceso' : ''),
      ),
      riga(...(['luce', 'sacro', 'ombra', 'terra'] as const).map((a) => tasto(`Eco di ${a}`, f(() => st.lab.eco(a))))),
      riga(
        el('span', 'lab-stato', 'Minimappa:'),
        ...(['sinistra', 'destra'] as const).map((l) => tasto(`in alto a ${l}`, f(() => st.lab.latoMinimappa(l)), s.latoMinimappa === l ? 'acceso' : '')),
        tasto('Visita tutte le stanze', f(() => st.lab.visitaTutto())),
      ),
      titolo('Mappa del Mondo'),
      (() => { const m = st.lab.mappa(); return riga(el('span', 'lab-stato', `Seme ${m.seme} · ${m.stanze.length} stanze · Boss a ${m.stanze[m.boss].distanza} porte dall'ingresso · Campanaro a ${m.stanze[m.campanaro]?.distanza ?? '?'}`)); })(),
      disegnoMappa(st.lab.mappa(), st.lab.grigliaMappa(), s.indice),
      riga(
        tasto('Mappa nuova', f(() => st.lab.mappaNuova())),
        tasto('Controlla mille mappe', f(() => { const r = st.lab.provaMappe(1000); esitoMappe = r.sbagliate ? `${r.sbagliate} mappe sbagliate su 1000. Prima: ${r.primo}` : `Mille mappe giuste in ${r.ms} ms: da ${r.stanze[0]} a ${r.stanze[1]} stanze, Boss tra ${r.boss[0]} e ${r.boss[1]} porte dall'ingresso.`; })),
      ),
      ...(esitoMappe ? [riga(el('span', 'lab-stato', esitoMappe))] : []),
      el('p', 'lab-nota', 'I = ingresso (vuoto, porte aperte) · E = Echi d\'inizio (le stanze attaccate all\'ingresso) · L, S, O, T = Luce, Sacro, Ombra, Terra · D = dono · C = Campanaro (a metà strada) · B = Boss (la stanza più lontana, in un vicolo cieco). Bordo chiaro: la stanza in cui sei; lettere spente: stanze già ripulite (vuote, porte aperte, passaggio più veloce). Le stanze sono da 12 a 15, ingresso e capi compresi; il gioco la genera con il seme della Veglia (?seme=N nell\'indirizzo). «Mappa nuova» ricomincia la Veglia con il seme dopo. Numeri in Numeri → mappa → MAPPA.'),
      titolo('Rarità delle carte'),
      riga(
        ...([null, 'fioca', 'chiara', 'ardente'] as const).map((g) => tasto(g ? `Carte ${GRADI[g].nome}` : 'Carte a caso', f(() => st.lab.forzaGrado(g)), st.lab.gradoForzato() === g ? 'acceso' : '')),
      ),
      riga(
        ...[0, 1, 2, 3].map((l) => tasto(l ? `Specchio liv ${l}` : 'Senza Specchio', f(() => st.lab.specchio(l)), st.lab.livelloSpecchio() === l ? 'acceso' : '')),
      ),
      el('p', 'lab-nota', 'Specchio (Ardente): liv 1 +1 colpo a ogni arma al 50% del danno, liv 2 +2 colpi al 50%, liv 3 i colpi in più feriscono al 100%. Vale per gli Echi che lanciano più colpi (Candela, Falce, Fuoco fatuo, Acqua santa, Lapide, Rosario, Corvo, Sampietrini). Numeri in Numeri → doni → SPECCHIO_STANZE.'),
      el('p', 'lab-nota', 'Ogni Eco e ogni dono ha un grado fisso: Fioca (bordo cenere), Chiara (arancio) o Ardente (oro che pulsa). Per ogni carta esce Fioca 75 volte su 100, Chiara 20, Ardente 5, solo tra i gradi che la porta può dare; ogni carta vale +1 livello. «Carte Ardente» fa uscire quel grado quando c\'è (poi «Ripulisci la stanza» per vedere le carte); «Carte a caso» torna normale. Probabilità e colori in Numeri → rarita → GRADI; i gradi degli oggetti in src/data/rarita.ts.'),
      riga(
        tasto(st.bot ? 'Riprendi tu i comandi' : 'Fai giocare il bot', () => { st.lab.bot(!st.bot); mostra(false); }),
        tasto('Lanterna +1 livello', f(() => st.lab.lanternaSu())),
        tasto('Echi +1 livello', f(() => st.lab.echiSu())),
        tasto('Livelli a 1', f(() => st.lab.livelliAUno())),
      ),
      titolo('Potenziali (livello 5)'),
      riga(...ECHI_STANZE.map((a) => tasto(a.nome, f(() => st.lab.potenziale(a.id))))),
      riga(tasto('Acceca il nemico vicino', f(() => st.lab.accecaVicino())), el('span', 'lab-stato', `accecati dalla Lama: ${st.lab.accecati()}`)),
      titolo('Unioni'),
      ...st.lab.unioni().map((u) => riga(
        el('span', 'lab-stato', `${u.nome}: ${u.stato === 'unita' ? 'unita' : u.stato === 'pronta' ? 'pronta (carta alla stanza ripulita)' : 'manca'}`),
        tasto('Pronta', f(() => st.lab.preparaUnione(u.id))),
        tasto('Unisci', f(() => st.lab.unisciSubito(u.id))),
        tasto('Scoperta', () => { st.lab.scoperta(u.id); mostra(false); }),
      )),
      riga(tasto('Dimentica le scoperte', f(() => st.lab.dimenticaScoperte())), tasto('Acceca tutti', f(() => st.lab.accecaTutti())), tasto('Polvere intorno', f(() => st.lab.polvereIntorno()))),
      (() => { const e = st.lab.effettiUnioni(); return riga(el('span', 'lab-stato', `Lampi del Faro: ${e.lampi} · uccisioni dei Fuochi erranti: ${e.fuochi} · nemici in lutto morti: ${e.lutti} · danno dei ciechi (Midollo): ${e.midollo} · accecati dalla polvere (Midollo): ${e.polvere} · secondi tolti alla Lapide dai critici (Lapide inchiodata): ${e.lapide}`)); })(),
      el('p', 'lab-nota', 'Un\'Unione si apre con l\'arma al livello 4 (la Lanterna o un Eco) e il suo dono al massimo. «Pronta» porta lì arma e dono (l\'Eco entra nella build se manca): la prima volta parte l\'animazione della scoperta; poi «Ripulisci la stanza» e tra le carte c\'è la carta Unione in più (bordo azzurro, le due icone). «Unisci» la unisce subito, senza carta. «Scoperta» rivede l\'animazione; «Dimentica le scoperte» la fa ricomparire la prima volta. Midollo Splendente: camminando lasci una scia di polvere luminosa che acceca chi la tocca («Polvere intorno» ne sparge un cerchio largo 60 px intorno a te); «Acceca tutti» acceca i nemici in campo, e con l\'Unione i loro attacchi feriscono gli altri nemici. Lapide inchiodata: ogni colpo critico toglie 1 s all\'attesa della prossima lapide (i numeri: Numeri → unioniStanze → lapide e midollo.polvere). Le otto Unioni come nel survivor usano i numeri di Numeri → unioni → NUMERI_UNIONI; le cinque delle stanze (Faro dei morti, Fuochi erranti, Stormo del lutto, Midollo Splendente, Lapide inchiodata) quelli di Numeri → unioniStanze → NUMERI_UNIONI_STANZE.'),
      el('p', 'lab-nota', 'Tocca un Eco: entra nella build al livello 5, con il suo potenziale (Candela: la fiammella che uccide si divide; Falce: due anelli e, a salute piena, salute in più (tocca «Salute in più» per vederla); Campana: interrompe la carica; Fuoco fatuo: ritrova il primo nemico trapassato; Acqua santa: dentro le pozze recuperi salute; Abbacinio: la cecità passa ai vicini; Lapide: muro di 3 s; Rosario: +15% di danno a rimbalzo; Corvo: +20% di danno subito; Velo funebre: fermo si allarga; Sampietrini: rimbalza verso il nemico). Il Cerchio di luce ferisce forte quando si accende e poi colpisce soltanto, abbagliando.'),
      el('p', 'lab-nota', '«Fai giocare il bot»: il bot muove, colpisce, usa il Cerchio di luce e sceglie carte e porte al posto tuo, alla velocità normale (le simulazioni veloci: npm run sim-stanze). Danno a intervallo: ogni colpo esce a caso tra il minimo e il massimo del livello (le carte scrivono «Danno 12–18»). Le armi delle stanze hanno 5 livelli: il 5° è il potenziale (la Lanterna colpisce anche alle spalle). Numeri in Numeri → armiStanze.'),
      el('p', 'lab-nota', 'Si comincia al centro dell\'ingresso, con le porte aperte. Ogni porta porta alla stanza accanto e ha il medaglione della sua ricompensa (il rombo crema: gli Echi d\'inizio; nessun medaglione: stanza già ripulita o il Boss). Si entra dalla porta sul muro opposto. «Ripulisci la stanza» toglie i nemici: dopo un attimo arrivano le 2 carte; scelta la carta si aprono le porte. «Porta in alto/a destra…» ti porta contro quella porta. Le ondate crescono con la distanza dall\'ingresso. La porta del Boss (medaglione rosso) resta chiusa con il lucchetto finché il Campanaro non è battuto: «Chiave del Campanaro» la dà o la toglie (darla segna battuto il Campanaro). Entrati dal Boss le porte si chiudono alle spalle e arriva Seth; battuto lui, dopo un attimo «Mondo 1 completato» (Numeri → PERCORSO.attesaCapo); «Vai al Boss» ci porta anche senza chiave. Tesoro ($ nella mappa) e Sosta (+, la stanza prima del Boss): vuoti, con al centro il forziere (3 carte rare) e la fonte (riempie la fiaschetta, se non è piena); ci si cammina contro, o «Usa l\'oggetto». «Fiaschetta vuota» (Lampionaio) per provare la fonte. «Porte bloccate»: le porte aperte non si attraversano, per provare i muri. Numeri in Numeri → stanze → PERCORSO e PORTE.'),
      titolo('Mondo 1: Reliquiario, élite, Sosta, Rosario'),
      (() => { const m = st.lab.mondo(); return riga(el('span', 'lab-stato', `Lacrime ${m.lacrime} · stanze d'élite ${m.eliteRipulite}/${m.elite}${m.qui ? ' (sei in una)' : ''} · Rosario ${m.grani}${m.peccato ? ' PECCATO' : ''}: ${m.amuleti.join(', ') || 'nessun amuleto'} · Seconda candela: ${m.candela} · Pegno: ${m.pegno} · rimescolate: ${m.rimescolate}`)); })(),
      riga(
        tasto("Vai a una stanza d'élite", () => { st.lab.vaiAllElite(); mostra(false); }),
        tasto('Apri un Reliquiario', () => { st.lab.reliquiario(); mostra(false); }),
        tasto('+100 Lacrime', f(() => st.lab.lacrime(100))),
        tasto('Apri il negozio della Sosta', () => { st.lab.negozio(); mostra(false); }),
        tasto('+1 rimescolata', f(() => st.lab.rimescolata())),
        tasto('Seconda candela sì/no', f(() => st.lab.secondaCandela())),
      ),
      riga(el('span', 'lab-stato', 'Amuleti (tocca per dare o togliere):'), ...AMULETI.map((a) => tasto(`${a.nome} ${a.grani}`, f(() => st.lab.amuleto(a.id)), st.percorso.amuleti.includes(a.id) ? 'acceso' : ''))),
      riga(el('span', 'lab-stato', 'Pegno di questa Veglia:'), ...(['', 'luce', 'sacro', 'ombra', 'terra'] as const).map((a) => tasto(a || 'nessuno', f(() => st.lab.pegno(a)), st.percorso.pegno === a ? 'acceso' : ''))),
      el('p', 'lab-nota', 'Stanze d\'élite: da 1 a 3 per Mondo, a 2 porte o più dall\'ingresso, mai attaccate; teschio rosso sopra il medaglione della porta e due puntini rossi nella minimappa. Dentro i nemici hanno +60% salute e l\'anello d\'oro ai piedi, e arriva un\'ondata in più; ripulita, dopo le carte c\'è un Reliquiario. Il Reliquiario: un\'Unione se è pronta, gli amuleti che non hai, il potenziamento doppio (+1 livello a due cose che hai, scelte in due giri). Anche il Campanaro ne dà uno. Le Lacrime di Lumen (gocce azzurre) cadono dai nemici battuti e volano verso di te; a stanza ripulita arrivano tutte. Nella Sosta, a destra della fonte, l\'altare del negozio: pane, sorso in più, rimescolata, potenziamento, Reliquiario. Il Rosario ha 3 grani: gli amuleti si accendono e si spengono dalla pausa; oltre i grani sei in Peccato (danno subito doppio). Numeri in Numeri → ricompense; Ceri, Pegno e budget in Numeri → meta → CERI_STANZE, PEGNO. La Cappella delle stanze: Schermate → Cappella.'),
      titolo('Chiavi e porte chiuse a chiave'),
      (() => { const c = st.lab.chiavi(); return riga(el('span', 'lab-stato', `Chiavi in tasca: ${c.chiavi} · porte chiuse a chiave: ${c.serrate} · stanze con la ricompensa doppia: ${c.doppie} (comprese quella delle candele) · chiave sicura: ${c.sicura} · candele: ${c.candele}`)); })(),
      riga(
        tasto('Dai una chiave', f(() => st.lab.daiChiave())),
        tasto('Vai davanti a una porta chiusa', () => { st.lab.vaiAllaSerratura(); mostra(false); }),
        tasto('Vai alla chiave sicura', () => { st.lab.vaiAllaChiave(); mostra(false); }),
        tasto('Il prossimo vaso lascia una chiave', f(() => st.lab.chiaveDaVaso())),
        tasto('Apri tutte le porte chiuse', f(() => st.lab.apriSerrate())),
      ),
      riga(
        tasto('Vai a una candela', () => { st.lab.vaiAllaCandela(); mostra(false); }),
        tasto('Accendi tutte le candele', f(() => st.lab.accendiCandele())),
        tasto(st.lab.candeleSempreAttive ? 'Candele in ogni Veglia: sì' : 'Candele in ogni Veglia: no', () => { st.lab.candeleSempre(!st.lab.candeleSempreAttive); mostra(false); }, st.lab.candeleSempreAttive ? 'acceso' : ''),
      ),
      el('p', 'lab-nota', 'La porta delle candele (medaglione con la candela accesa): è del Lampionaio, e c\'è solo in alcune Veglie (a caso, il 50%; «Candele in ogni Veglia» la mette sempre e ricomincia con lo stesso seme). Ci sono 3 candele spente, in 3 stanze di combattimento diverse e sempre aperte (una candela arancione nella minimappa), in un punto a caso vicino ai muri. Si accendono colpendole con la Lanterna (la candela deve cadere nell\'arco del colpo); accese tutte e tre, la porta delle candele si apre e porta a un vicolo cieco con la ricompensa doppia. Il conto è sotto la minimappa. «Vai a una candela» ti mette accanto a una candela spenta, girato verso di lei: premi J (o tocca l\'attacco) per accenderla. Numeri: Numeri → mappa → MAPPA.candele.'),
      el('p', 'lab-nota', 'Da 1 a 3 porte per Mondo sono chiuse a chiave (medaglione con la serratura dorata, lucchetto dorato nella minimappa): portano sempre a un vicolo cieco, mai alla strada del Boss. Dietro una c\'è sempre il tesoro; dietro le altre una stanza con la ricompensa doppia (due giri di carte). Spingendo contro la porta con una chiave compare «Apri» (sul computer anche E): la porta non si apre da sola. Le chiavi: una sicura, ricompensa di una stanza sempre aperta (medaglione con la chiave; ripulita, la chiave è a terra al centro), e l\'8% di urne e giare. Si vedono sotto la minimappa, accanto alla Cera. Numeri: Numeri → mappa → MAPPA.serrate, Numeri → rompibili → ROMPIBILI_STANZE.chiave.'),
      titolo('Il Campanaro (mini-boss)'),
      riga(el('span', 'lab-stato', ((c) => c ? (c.massima ? `Salute ${c.salute}/${c.massima} · fase ${c.fase} · rintocchi ${c.rintocchi} · cariche ${c.cariche} · chiamate ${c.chiamate}` : `Battuto (${c.battuti})`) : 'Non è in campo')(st.lab.campanaro()))),
      riga(
        tasto('Vai al Campanaro', () => { st.lab.vaiAlCampanaro(); mostra(false); }, 'acceso'),
        tasto('Campanaro qui', () => { st.lab.campanaroQui(); mostra(false); }),
        tasto('Fase 2', f(() => st.lab.saluteCampanaro(0.49))),
        tasto('Salute al 10%', f(() => st.lab.saluteCampanaro(0.1))),
      ),
      riga(
        tasto('Rintocco', () => { st.lab.attaccoCampanaro('rintocco'); mostra(false); }),
        tasto('Carica', () => { st.lab.attaccoCampanaro('carica'); mostra(false); }),
        tasto('Chiamata', () => { st.lab.attaccoCampanaro('chiamata'); mostra(false); }),
      ),
      el('p', 'lab-nota', '«Vai al Campanaro» ti porta nella quarta stanza, l\'arena, con la build che hai: dopo un attimo compare in fondo. Vicino fa il Rintocco (il disco rosso si riempie, poi l\'onda: esci dal cerchio); lontano la Carica (la linea fino al muro, poi corre: spostati di lato; contro il muro resta stordito 1,5 s). Sotto metà salute (fase 2) gli attacchi arrivano prima, dopo il disco viene l\'anello (torna vicino a lui) e ogni tre attacchi la Chiamata fa comparire 2 Ricaduti. Uscire dall\'area all\'ultimo istante dà la Grazia. «Rintocco», «Carica», «Chiamata» scelgono il suo prossimo attacco. Battuto: un sorso della fiaschetta (piena: si beve subito), 10 di Cera e le carte della porta scelta. Numeri in Numeri → campanaro.'),
      titolo('Seth (Boss del Mondo 1)'),
      riga(el('span', 'lab-stato', ((c) => c ? (c.massima ? `Salute ${c.salute}/${c.massima} · fase ${c.fase} · falciate ${c.falciate} · falci ${c.lanci} · passi ${c.passi} · detriti ${c.detriti} · proiettili in volo ${c.proiettili}` : `Battuto (${c.battuto})`) : 'Non è in campo')(st.lab.seth()))),
      riga(
        tasto('Vai al Boss', () => { st.lab.vaiAlBoss(); mostra(false); }, 'acceso'),
        tasto('Seth qui', () => { st.lab.sethQui(); mostra(false); }),
        tasto('Fase 2', f(() => st.lab.saluteCampanaro(0.49))),
        tasto('Salute al 10%', f(() => st.lab.saluteCampanaro(0.1))),
      ),
      riga(
        tasto('Falciata', () => { st.lab.attaccoSeth('falciata'); mostra(false); }),
        tasto('Falci spettrali', () => { st.lab.attaccoSeth('falci'); mostra(false); }),
        tasto('Passo della Morte', () => { st.lab.attaccoSeth('passo'); mostra(false); }),
      ),
      el('p', 'lab-nota', '«Vai al Boss» ti porta nella stanza doppia del Boss, con la build che hai: dopo un attimo Seth compare al centro. Vicino fa la Falciata (lo spicchio a mezzaluna davanti a lui: esci o giragli dietro); lontano le Falci spettrali (5 linee a ventaglio, poi le falci: mettiti tra due linee); un attacco su tre il Passo della Morte (affonda, sotto di te si riempie un cerchio, poi riappare lì: spostati). Sotto metà salute (fase 2) tutto arriva prima e il Passo fa partire i detriti a raggiera fino ai muri (le loro linee si vedono durante l\'avviso), seguito subito da una Falciata. Uscire dall\'area all\'ultimo istante o farsi sfiorare da una falce o da un detrito dà la Grazia. «Fase 2» e «Salute al 10%» valgono per il capo in campo. Battuto: «Mondo 1 completato» e 25 di Cera. Numeri in Numeri → seth.'),
      titolo('Nemici'),
      riga(el('span', 'lab-stato', `In campo: ${s.nemici} · battuti: ${s.uccisi} · rinati: ${s.rinascite}`)),
      riga(
        tasto('Ricaduto vicino', f(() => st.lab.nemico('ricaduto', 140))),
        tasto('Cantore vicino', f(() => st.lab.nemico('cantore', 230))),
        tasto('Ondata', f(() => st.lab.ondata())),
        tasto('Pozza di cera', f(() => st.lab.pozza())),
        tasto('Togli tutti', f(() => st.lab.svuota()), 'rosso'),
      ),
      titolo('Nemici nuovi del Mondo 1'),
      riga(el('span', 'lab-stato', `Cariche ${s.cariche} · storditi ${s.storditi} · lanci di cenere ${s.lanci} (cerchi a terra ${s.cerchi}) · fili ${s.fili} · velati ora ${s.velati}`)),
      riga(
        tasto('Solo il Portabara', () => { st.lab.solo('portabara'); mostra(false); }),
        tasto('Solo la Spargicenere', () => { st.lab.solo('spargicenere'); mostra(false); }),
        tasto('Solo la Prefica (con un Ricaduto)', () => { st.lab.solo('prefica'); mostra(false); }),
      ),
      riga(
        tasto('Portabara vicino', f(() => st.lab.nemico('portabara', 220))),
        tasto('Spargicenere vicino', f(() => st.lab.nemico('spargicenere', 260))),
        tasto('Prefica vicino', f(() => st.lab.nemico('prefica', 230))),
        tasto(s.eliteLab ? 'Nemici d\'élite: sì' : 'Nemici d\'élite: no', f(() => st.lab.nemiciElite(!s.eliteLab)), s.eliteLab ? 'acceso' : ''),
      ),
      el('p', 'lab-nota', '«Solo …» spegne le ondate e le carte, toglie tutti e fa comparire quel nemico (la Prefica con un Ricaduto da proteggere); chiude il pannello. Il Portabara: a terra una striscia rossa fino al muro che si riempie, poi corre lungo la striscia; contro il muro o un\'urna resta stordito (stelline) ed è il momento di colpirlo. La Spargicenere: resta lontana, pesca la cenere e la lancia; i cerchi arancioni compaiono sulla tua strada (uno su di te, gli altri davanti e dietro) e la cenere cade allo scadere, poi brucia ancora un poco. La Prefica: non attacca; con un gesto lega un alleato con un filo viola e l\'alleato, con l\'anello viola ai piedi, prende metà danno finché lei vive; si tiene dietro di lui. Uscire dalla striscia o da un cerchio all\'ultimo istante dà la Grazia. «Nemici d\'élite: sì» fa nascere d\'élite i nemici che chiami dopo (anello d\'oro, più salute): il Portabara carica due volte, la Spargicenere lancia 5 cerchi, la Prefica lega due alleati. Numeri in Numeri → nemici-mondo1.'),
      riga(
        tasto(s.ondateAutomatiche ? 'Stanza in corso (ondate e carte): sì' : 'Stanza in corso (ondate e carte): no', f(() => st.lab.ondateAutomatiche(!s.ondateAutomatiche)), s.ondateAutomatiche ? 'acceso' : ''),
        tasto(`Rinascita del Ricaduto: ${rin}`, f(() => st.lab.rinascita(s.rinascita === null ? true : s.rinascita ? false : null)), s.rinascita !== null ? 'acceso' : ''),
      ),
      el('p', 'lab-nota', 'Spegni «Stanza in corso» e togli tutti per provare un nemico alla volta (niente ondate e niente carte). Il Ricaduto si ferma vicino a te, a terra si riempie lo spicchio rosso (l\'avviso) e poi graffia; il Cantore resta lontano, a terra compare una linea fino al muro e poi lancia il grumo, che ti cerca per un attimo (una curva stretta lo semina) e contro il muro scoppia in una pozza di cera: per 2 s ferisce chi ci passa sopra («Pozza di cera» ne fa una qui accanto). Esci dallo spicchio all\'ultimo istante o fatti sfiorare dal grumo: parte la Grazia. Ogni Ricaduto battuto resta a terra 1,5 s e non si può colpire; «Rinascita: sempre» lo fa rialzare sempre (una volta sola), «mai» lo fa sparire sempre. Numeri in Numeri → stanze → NEMICI_STANZA e ONDATA.'),
      titolo('Lampionaio'),
      riga(el('span', 'lab-stato', `Salute ${s.salute}/${s.saluteMassima} · Quiete ${s.quiete} s · colpi subiti ${s.ferite} · schivate perfette ${s.schivate}${s.grazia > 0 ? ` · Grazia ancora ${s.grazia.toFixed(1)} s` : ''}`)),
      riga(
        tasto(s.immortale ? 'Immortale: sì' : 'Immortale: no', f(() => st.lab.immortale(!s.immortale)), s.immortale ? 'acceso' : ''),
        tasto('Cura piena', f(() => st.lab.cura())),
        tasto('Salute a 1', f(() => st.lab.salute(1))),
        tasto('Salute in più', f(() => st.lab.salutePiu())),
        tasto('Fiaschetta piena', f(() => st.lab.fiaschettaPiena())),
        tasto('Fiaschetta vuota', f(() => st.lab.fiaschettaVuota())),
        tasto('Bevi un sorso', () => { st.lab.bevi(); mostra(false); }),
        tasto('Arriva un sorso', () => { st.lab.premioSorso(); mostra(false); }),
        tasto('Calice riverso: sorsi +1', f(() => st.lab.sorsiMassimi(Math.min(6, st.fiaschetta.massimo + 1)))),
        tasto('Calice riverso: via', f(() => st.lab.sorsiMassimi(3))),
        tasto('Grazia adesso', () => { st.lab.grazia(); mostra(false); }),
        tasto('Ferito', () => { st.lab.ferita(); mostra(false); }),
        tasto('Cade', () => { st.lab.cadi(); mostra(false); }),
        tasto(s.fermoImpatto ? 'Fermo d\'impatto: sì' : 'Fermo d\'impatto: no', f(() => st.lab.fermoImpatto(!s.fermoImpatto)), s.fermoImpatto ? 'acceso' : ''),
        tasto(s.ombre ? 'Ombre: sì' : 'Ombre: no', f(() => st.lab.ombre(!s.ombre)), s.ombre ? 'acceso' : ''),
      ),
      el('p', 'lab-nota', '«Ferito» e «Cade» chiudono il pannello e mostrano le animazioni hurt e death (Ferito toglie 10 di salute ma non uccide). «Grazia adesso» fa partire anche l\'attimo al rallentatore. Ombre: l\'ombra a terra sotto personaggio e nemici, come sui fogli d\'acetato (numeri in Numeri → stanze → OMBRE). Il fermo d\'impatto ferma per un attimo il Lampionaio e il nemico colpito: spegnilo per sentire la differenza (vale finché non esci dalla stanza; numeri in Numeri → stanze → IMPATTO). Quiete e Grazia sono in Numeri → stanze → COMBATTIMENTO_STANZA e GRAZIA_STANZA.'),
      titolo('Abilità (Cerchio di luce)'),
      riga(el('span', 'lab-stato', `Carica ${s.carica}/${s.caricaPiena} colpi · usata ${s.abilitaUsi} volte${s.abilitaAttiva > 0 ? ` · attiva ancora ${s.abilitaAttiva.toFixed(1)} s` : ''}`)),
      riga(
        tasto('Carica piena', f(() => st.lab.caricaAbilita(true))),
        tasto('Carica vuota', f(() => st.lab.caricaAbilita(false))),
        tasto('Usa adesso', () => { st.lab.caricaAbilita(true); mostra(false); st.lab.usaAbilita(); }),
      ),
      el('p', 'lab-nota', 'Si carica solo con i colpi della Lanterna a segno: piena dopo 8 colpi (un colpo conta 1 anche se prende più nemici). Scarica, toccata trema e fa un tonfo. Piena, l\'icona si accende: tocca il pulsante accanto al joystick d\'attacco o premi Spazio. Numeri in Numeri → stanze → ABILITA_STANZA; raggio, danno e durata in Numeri → abilita.'),
      riga(tasto(s.fermo ? 'Stanza ferma: riprendi' : 'Stanza in corso: ferma', () => { st.lab.ferma(!s.fermo); ridisegna(); }, s.fermo ? 'acceso' : ''), tasto('Ricomincia (ridisegna con i numeri nuovi)', entra)),
      titolo('Cripta (la stanza disegnata)'),
      riga(
        tasto(st.lab.rompibili().codice ? 'Stanza dal codice: sì' : 'Stanza dal codice: no', f(() => st.lab.arteStanza(!st.lab.rompibili().codice)), st.lab.rompibili().codice ? 'acceso' : ''),
        tasto('Altre lastre', () => { st.lab.altreLastre(); mostra(false); }),
      ),
      el('p', 'lab-nota', 'La cripta del Mondo 1 (AMBIENTI/Cripta): a ogni stanza lastre e pezzi della facciata cambiano a caso. «Stanza dal codice» torna al disegno di prima per confrontare; «Altre lastre» ne pesca altre subito. Quanto spesso esce ogni lastra: Numeri → stanze → CRIPTA. Le porte sono cancelli: chiusi finché la stanza non è ripulita; «Ripulisci la stanza» qui sopra e scegli una carta per vederli aperti.'),
      titolo('Rompibili (urna, giara, lanterna)'),
      (() => { const r = st.lab.rompibili(); return riga(el('span', 'lab-stato', `Interi: ${r.interi} · Cera raccolta: ${r.cera} · mosaico: ${r.frammenti}/3 · frammenti usciti: ${r.caduti}${r.bagliore > 0 ? ` · Bagliore ancora ${r.bagliore.toFixed(1)} s` : ''}`)); })(),
      riga(
        tasto('Urna, giara e lanterna qui accanto', () => { st.lab.rompibiliAccanto(); mostra(false); }),
        tasto('Rompi il più vicino', () => { st.lab.rompiVicino(); mostra(false); }),
        tasto('Altri rompibili lungo i muri', () => { st.lab.nuoviRompibili(); mostra(false); }),
      ),
      riga(
        tasto('La prossima urna ha un frammento', f(() => st.lab.frammentoSicuro())),
        tasto('Un pezzo del mosaico', () => { st.lab.frammento(); mostra(false); }),
        tasto('Bagliore adesso', () => { st.lab.bagliore(); mostra(false); }),
      ),
      el('p', 'lab-nota', 'Da 1 a 2 per stanza, lungo i muri e lontano dalle porte; fanno da ostacolo e si rompono solo colpendoli (Lanterna, Echi, Cerchio di luce). La giara lascia 2 gocce di Cera: a fine fetta o alla caduta vanno alla Cappella (non con l\'immortale). L\'urna a volte lascia un frammento (da subito, al massimo 3 per Veglia): 3 frammenti accendono il mosaico e il Bagliore (20 s senza danni, più veloce, più luce, chi ti tocca brucia). La lanterna fa luce; rotta lascia l\'olio che rallenta i nemici e che Candela e Fuoco fatuo accendono. Numeri in Numeri → rompibili → ROMPIBILI_STANZE.'),
      titolo('Mosaici e Vetrate'),
      (() => { const m = st.lab.mosaici(); return riga(el('span', 'lab-stato', `Vetrate accese: ${m.vetrate}/5 · cadute: ${m.cadute} · urne con frammenti: ${m.aperti ? 'sì' : 'no'} · si cerca: ${m.cercato}${m.nuova ? ` · accesa ora: ${m.nuova}` : ''} · doni dei mosaici in gioco: ${m.inGioco} · ceri: ${m.ceri} · bruciature: ${m.bruciature} · cura di Mano tesa: ${m.curaMano}`)); })(),
      riga(
        tasto('Completa il mosaico', () => { st.lab.completaMosaico(); mostra(false); }),
        tasto('Urne con frammenti', f(() => st.lab.apriMosaici())),
        tasto('Azzera le Vetrate', f(() => st.lab.azzeraVetrate())),
      ),
      riga(...[1, 2, 3, 4, 5].map((n) => tasto(`${n} Vetrat${n === 1 ? 'a' : 'e'}`, f(() => st.lab.vetrate(n))))),
      ...MOSAICI_STANZE.map((m) => riga(
        el('span', 'lab-stato', `${PASSIVI.find((q) => q.id === m.dono)!.nome} · liv ${st.percorso.passivi[m.dono]}`),
        ...[0, 1, 2, 3].map((l) => tasto(l ? `liv ${l}` : 'via', f(() => st.lab.donoMosaico(m.dono, l)), st.percorso.passivi[m.dono] === l ? 'acceso' : '')),
      )),
      riga(...[0, 3, 6, 9].map((n) => tasto(`${n} ceri`, f(() => st.lab.ceri(n))))),
      el('p', 'lab-nota', 'Tre frammenti nelle urne di una Veglia completano il mosaico: la prima volta si accende la sua Vetrata nella Cappella (LAB → Schermate → La Cappella, in fondo) e il suo dono esce nelle carte dalla Veglia dopo; un mosaico già completato dà il Bagliore e 10 Cera. Le urne hanno frammenti solo dopo la prima caduta. «N Vetrate» le accende (salvate) e mette subito i loro doni nelle carte; «Azzera le Vetrate» torna alla prima Veglia di sempre. I doni: Fiamma custodita (danno in più entro 80 px), Ultimo cero (stanza senza ferite = un cero, +4% danno; ferita = se ne spegne uno), Brace nel petto (i Ricaduti a terra bruciano i vicini), Mano tesa (la schivata perfetta cura), Corona incrinata (danno in più ai capi, i loro colpi fanno il 15% in più). Numeri in Numeri → mosaici (MOSAICI, DONI_MOSAICI) e Numeri → doni (PASSIVI).'),
      titolo('Prova i muri: porta il Lampionaio'),
      riga(vai('centro', 'Al centro'), vai('alto', 'Al muro in alto'), vai('basso', 'Al muro in basso'), vai('sinistra', 'Al muro a sinistra'), vai('destra', 'Al muro a destra'), vai('angolo', "Nell'angolo")),
      el('p', 'lab-nota', 'Poi chiudi il LAB e spingi contro il muro: il Lampionaio deve fermarsi. Le misure della stanza sono in Numeri → stanze (dopo averle cambiate premi Ricomincia).'),
      titolo('Attacco (Lanterna a tasto)'),
      riga(el('span', 'lab-stato', `Colpi partiti: ${s.colpi}`), ...(['sinistra', 'destra', 'su', 'giu', 'auto'] as DirezioneColpo[]).map((d) => tasto(d === 'auto' ? 'Automatico' : `Verso ${d === 'giu' ? 'giù' : d}`, () => { st.lab.attacca(d); mostra(false); }))),
      el('p', 'lab-nota', 'Il colpo parte appena chiudi il LAB. Sul telefono: tocco breve sul tasto in basso a destra = colpo verso il nemico più vicino (se non ce n\'è a portata, dove guarda il Lampionaio); trascina il tasto per mirare e lascia per colpire. Su computer: clic sinistro verso il puntatore, J automatico. Ricarica, raggio e ampiezza in Numeri → stanze → ATTACCO.'),
      titolo('Joystick'),
      riga(tasto(st.lab.lineaVisibile() ? 'Linea al centro: visibile' : 'Linea al centro: invisibile', () => { st.lab.linea(!st.lab.lineaVisibile()); ridisegna(); }, st.lab.lineaVisibile() ? 'acceso' : '')),
      el('p', 'lab-nota', 'Il joystick di movimento nasce solo a sinistra della linea e la sua base non la supera; a destra della linea il dito non muove il Lampionaio (sarà il joystick d\'attacco).'),
      titolo('Veglia salvata'),
      riga(el('span', 'lab-stato', st.lab.vegliaSalvata())),
      riga(
        tasto('Riprendi la Veglia salvata', () => { if (st.lab.riprendiVeglia()) mostra(false); else ridisegna(); }),
        tasto('Cancella la Veglia salvata', f(() => st.lab.cancellaVeglia())),
      ),
      el('p', 'lab-nota', 'La Veglia si salva da sola entrando in ogni stanza (non nel survivor). «Riprendi» la fa ripartire dall\'ingresso della stanza salvata, come «Continua» del titolo: la salute e tutto ciò che è successo dopo l\'ingresso tornano come allora. Cadere o battere Seth la cancella.'),
      titolo('Esci'),
      riga(tasto('Torna al titolo', () => { avviaScena(gioco, 'Titolo'); setTimeout(ridisegna, 300); })),
    ];
  }

  // ——— Eventi ———
  function schedaEventi(): HTMLElement[] {
    if (!partita()) return [el('p', 'lab-nota', 'Serve una partita: vai su Partita.')];
    const e = (nome: Parameters<LabPartita['evento']>[0], testo: string, classe = ''): HTMLElement => tasto(testo, fai((x) => x.lab.evento(nome)), classe);
    return [
      titolo('Nemici'),
      riga(e('elite', 'Élite'), e('seth1', 'Seth (1ª volta)'), e('seth2', 'Seth (2ª volta)'), e('orda', 'Orda a muro'), e('sciame', 'Sciame ad anello')),
      riga(tasto('Orda a cuneo', fai((x) => x.lab.orda('cuneo'))), tasto('Tenaglia', fai((x) => x.lab.orda('tenaglia')))),
      titolo('Drop a terra'),
      riga(e('pane', 'Pane'), e('calamita', 'Calamita'), e('reliquiarioATerra', 'Reliquiario'), e('reliquiarioLontano', 'Reliquiario fuori vista'), e('cera', '10 gocce di Cera'), e('anime', 'Anima grande')),
      titolo('Rompibili (prova)'),
      riga(tasto('Urna, giara e lanterna qui accanto', fai((x) => x.lab.rompibili())), tasto('Rompi il più vicino', fai((x) => x.lab.rompiVicino()))),
      riga(tasto("Chiazza d'olio", fai((x) => x.lab.chiazza())), tasto('Accendi le chiazze', fai((x) => x.lab.accendiChiazze())), tasto('Frammento a terra', fai((x) => x.lab.frammento())), tasto('Mosaico: pezzo dopo', fai((x) => x.lab.mosaico())), tasto('Bagliore', fai((x) => x.lab.bagliore()))),
      el('p', 'lab-nota', 'Lascia il gioco in corso (scheda Partita) per vederli rompersi. I numeri sono in Numeri → rompibili.'),
      titolo('Avvisi nel cartiglio'),
      riga(tasto('Seth', fai((x) => x.lab.avviso('Seth', 'il Rinnovato è venuto per te'))), tasto('Sciame', fai((x) => x.lab.avviso('Lo sciame', 'ti circonda'))), tasto('Due orde', fai((x) => x.lab.avviso('Due orde', 'ti stringono'))), tasto('Reliquiario', fai((x) => x.lab.avviso('Reliquiario', 'Lanterna, Candela, Falce')))),
      titolo('Scelte'),
      riga(tasto('Scelta del dono', scegli((x) => x.lab.sceltaDono())), tasto('Apri un reliquiario', scegli((x) => x.lab.reliquiario())), tasto(partita()!.lab.stato().rosario ? 'Rosario sbloccato' : 'Sblocca il Rosario', fai((x) => x.lab.rosario(!x.lab.stato().rosario)), partita()!.lab.stato().rosario ? 'acceso' : '')),
      riga(tasto('Armi e doni nuovi in questa partita', fai((x) => x.lab.oggetti(true))), tasto('Scelta dei Riti', scegli((x) => x.lab.riti()))),
      el('p', 'lab-nota', 'I Riti: una carta per ogni affinità delle tue armi (al massimo 3). Nel gioco si aprono ogni 3 livelli quando non resta nulla da potenziare. Quanti Riti hai: Pausa → Stati. Numeri in Numeri → stati → RITI.'),
      titolo('Grazia a tacche'),
      riga(
        tasto(INTERRUTTORI.taccheScintilla ? 'Scintilla: sì' : 'Scintilla: no', fai(() => { INTERRUTTORI.taccheScintilla = !INTERRUTTORI.taccheScintilla; }), INTERRUTTORI.taccheScintilla ? 'acceso' : ''),
        tasto(INTERRUTTORI.taccheSuono ? 'Suono: sì' : 'Suono: no', fai(() => { INTERRUTTORI.taccheSuono = !INTERRUTTORI.taccheSuono; }), INTERRUTTORI.taccheSuono ? 'acceso' : ''),
      ),
      riga(tasto('Riempi tacche', fai((x) => x.lab.tacche(true))), tasto('Svuota tacche', fai((x) => x.lab.tacche(false)))),
      el('p', 'lab-nota', 'Sfiora i nemici senza toccarli: ogni nemico dà una tacca (non più di una ogni 2 s). «Riempi» le lascia a una dallo scatto: al prossimo sfioro parte la Grazia. Tacche, distanza e calo: Numeri → sopravvivenza → GRAZIA.tacche.'),
      titolo('Lacrime di Lumen: raggio di unione'),
      riga(...([28, 40, 56, 72] as const).map((r) => tasto(`${r} px`, fai((x) => x.lab.unioneLacrime(r)), progressione.ANIME.accorpa === r ? 'acceso piccolo' : 'piccolo'))),
      el('p', 'lab-nota', 'Una lacrima che cade entro questa distanza da una ferma si unisce a lei: il valore si somma e la lacrima cambia dimensione e colore. Più grande = meno lacrime sul campo. Vale subito, per le lacrime che cadono da adesso, finché non ricarichi la pagina. Di serie 56 px (era 28; confermato da Edoardo, 11/11).'),
      titolo('Effetti pixelfx (vecchio contro nuovo)'),
      riga(tasto(INTERRUTTORI.pixelfx ? 'Effetti pixelfx: sì' : 'Effetti pixelfx: no', fai((x) => x.lab.pixelfx(!INTERRUTTORI.pixelfx)), INTERRUTTORI.pixelfx ? 'acceso' : ''),
        tasto(INTERRUTTORI.sepolturaPixelfx ? 'Sepoltura pixelfx: sì' : 'Sepoltura pixelfx: no', fai((x) => x.lab.sepolturaPixelfx(!INTERRUTTORI.sepolturaPixelfx)), INTERRUTTORI.sepolturaPixelfx ? 'acceso' : '')),
      riga(tasto('Sepoltura qui', fai((x) => x.lab.vediEffetto('sepoltura'))), tasto('Eclissi qui', fai((x) => x.lab.vediEffetto('eclissi')))),
      riga(...PIXELFX.pozza.raggi.map((r) => tasto(`Pozza ${r}`, fai((x) => x.lab.vediEffetto('pozza', r)), 'piccolo'))),
      el('p', 'lab-nota', 'Di serie Pozza dell\'Acqua santa ed Eclissi (12 fotogrammi al secondo) usano gli sprite presi da pixelfx (a retino, a grandezza naturale); spento, quelli di sempre. La Sepoltura pixelfx è spenta di serie: si rifà dopo il rework del combattimento. Cambia solo il disegno: aree, danni e tempi restano uguali. I tasti mostrano l\'effetto accanto a te senza ferire nessuno: premili con l\'interruttore acceso e spento per confrontarli. La Pozza sceglie la misura più vicina all\'area vera. Vale finché non ricarichi la pagina. Numeri in Numeri → effetti → PIXELFX.'),
      titolo('Acquasantiera'),
      riga(tasto('Pozza che cura qui', fai((x) => x.lab.pozzaCurativa()))),
      el('p', 'lab-nota', 'La pozza che nasce quando il sorso trova la fiaschetta piena: 4 s, cura il 3% della salute massima al secondo. Ferisciti (Immortale) e mettiti dentro.'),
      titolo('Prova «pochi e forti» (12/11)'),
      riga(tasto(INTERRUTTORI.pochi ? 'Pochi e forti: sì' : 'Pochi e forti: no', fai((x) => x.lab.pochiEForti(!INTERRUTTORI.pochi)), INTERRUTTORI.pochi ? 'acceso' : ''),
        tasto(INTERRUTTORI.schermo ? 'Armi solo nello schermo: sì' : 'Armi solo nello schermo: no', fai((x) => x.lab.soloSchermo(!INTERRUTTORI.schermo)), INTERRUTTORI.schermo ? 'acceso' : '')),
      riga(tasto('Riavvia la partita', () => { const p = partita(); if (p) { mostra(false); avviaScena(gioco, 'Gioco', { pg: p.lab.stato().pg }); } })),
      el('p', 'lab-nota', 'Spenti di partenza: la notte è quella di sempre. «Pochi e forti»: un terzo dei nemici in campo e delle comparse, i nemici comuni hanno il triplo di salute e lasciano il triplo di Lumen; orde, élite e Seth come sempre. Vale per i nemici che nascono da adesso: per provarlo dall\'inizio premi «Riavvia la partita». «Armi solo nello schermo»: le armi non colpiscono, non lasciano stati e non mirano ai nemici fuori dal campo visibile; vale subito. Restano accesi anche per le partite dopo, finché non ricarichi la pagina. Numeri in Numeri → nemici → POCHI_E_FORTI.'),
      titolo('Stati a caso (vecchi, per confrontare)'),
      riga(tasto(!INTERRUTTORI.statiCerti ? 'Stati a caso (vecchi): sì' : 'Stati a caso (vecchi): no', fai((x) => x.lab.statiCerti(!INTERRUTTORI.statiCerti)), !INTERRUTTORI.statiCerti ? 'acceso' : '')),
      el('p', 'lab-nota', 'Spento (di partenza) vale la regola del gioco: ogni colpo lascia lo stato, le zone e le abilità al massimo una volta al secondo sullo stesso nemico, dopo una reazione 3 s di quiete. Acceso torna la regola di prima: lo stato solo nel 10% dei colpi (5% per zone e abilità), reazioni con i numeri vecchi. Vale subito e anche per le partite dopo, finché non ricarichi la pagina. Numeri in Numeri → stati → STATI_CERTI.'),
      titolo('Stati sui nemici vicini (due diversi = reazione)'),
      riga(...(['luce', 'sacro', 'ombra', 'terra'] as const).map((a) => tasto({ luce: 'Abbagliato', sacro: 'Consacrato', ombra: 'Maledetto', terra: 'Sepolto' }[a], fai((x) => x.lab.statoVicini(a))))),
      el('p', 'lab-nota', 'Per vederli lascia il gioco in corso (scheda Partita) e premi uno stato, poi un altro.'),
      titolo('Segnali sul bordo del campo'),
      riga(tasto('Peccato: accendi', fai((x) => x.lab.peccato(true))), tasto('Peccato: spegni', fai((x) => x.lab.peccato(false)))),
      titolo('Altro'),
      riga(e('grazia', 'Grazia'), e('vittoria', "Alba: vittoria", ''), e('morte', 'Morte', 'rosso')),
    ];
  }

  // ——— Oggetti ———
  function schedaOggetti(): HTMLElement[] {
    const p = partita();
    if (!p) return [el('p', 'lab-nota', 'Serve una partita: vai su Partita.')];
    const liv = p.lab.livelli();
    const livelloArma = (a: (typeof ARMI_COMUNI)[number]): number => liv.armi.find((x) => x.arma === a)?.livello ?? 0;
    const tutteLeArme = [...Object.values(ARMI_INIZIALI), ...ARMI_COMUNI];
    const am = p.lab.amuletiSnapshot();
    const unite = p.lab.statoUnioni().unite;
    return [
      titolo('Lanterna e Pala verso dove cammini (vecchio, per confrontare)'),
      riga(tasto(!INTERRUTTORI.mira ? 'Lanterna e Pala verso dove cammini: sì' : 'Lanterna e Pala verso dove cammini: no', fai(() => { INTERRUTTORI.mira = !INTERRUTTORI.mira; }), !INTERRUTTORI.mira ? 'acceso' : '')),
      el('p', 'lab-nota', 'Spento (di partenza) vale la regola del gioco: l\'arco della Lanterna si gira verso il nemico più vicino entro la luce (260 px) e l\'impatto della Pala cade sul nemico più vicino entro 150 px; senza nemici vicini colpiscono verso dove cammini. Acceso colpiscono sempre verso dove cammini, come prima. Vale subito e anche per le partite dopo, finché non ricarichi la pagina. Numeri in Numeri → armi → MIRA.'),
      titolo('Armi (si sale di livello; per toglierle riavvia la partita)'),
      ...tutteLeArme.map((a) => riga(el('b', '', `${a.nome} · ${livelloArma(a) || '—'}`), tasto('+1', fai((x) => x.lab.arma(a, livelloArma(a) + 1)), 'piccolo'), tasto('Liv. 8', fai((x) => x.lab.arma(a, 8)), 'piccolo'))),
      titolo('Doni passivi'),
      ...PASSIVI.filter((q) => !q.soloStanze).map((q) => riga(el('b', '', `${q.nome} · ${liv.doni[q.id] || '—'}`), tasto('−1', fai((x) => x.lab.dono(q.id, (liv.doni[q.id] || 0) - 1)), 'piccolo'), tasto('+1', fai((x) => x.lab.dono(q.id, (liv.doni[q.id] || 0) + 1)), 'piccolo'), tasto('Max', fai((x) => x.lab.dono(q.id, q.massimo)), 'piccolo'))),
      titolo('Amuleti del Rosario'),
      ...AMULETI.map((a) => riga(el('b', '', `${a.nome} (${a.grani})`), tasto(am.posseduti.includes(a.id) ? 'Presente' : 'Aggiungi', fai((x) => x.lab.amuleto(a.id, !am.posseduti.includes(a.id))), am.posseduti.includes(a.id) ? 'acceso piccolo' : 'piccolo'))),
      titolo(`Unioni (Prepara: arma al ${LIVELLO_ARMA_UNIONE} e dono al massimo, poi apri un reliquiario)`),
      ...UNIONI.map((u) => riga(el('b', '', u.nome), tasto('Prepara', fai((x) => x.lab.unione(u.id, false)), 'piccolo'), tasto(unite.includes(u.id) ? 'Unita' : 'Unisci', fai((x) => x.lab.unione(u.id, true)), unite.includes(u.id) ? 'acceso piccolo' : 'piccolo'))),
    ];
  }

  // ——— Numeri ———
  function schedaNumeri(): HTMLElement[] {
    raccogli();
    const cerca = el('input', 'lab-cerca');
    cerca.type = 'search';
    cerca.placeholder = 'Cerca un numero (per esempio «cera», «elite», «pane»)';
    const elenco = el('div');
    const copia = el('textarea', 'lab-testo');
    copia.readOnly = true;
    copia.hidden = true;
    const modifiche = (): [Voce, number][] => voci.filter((v) => v.padre[v.chiave] !== v.originale).map((v) => [v, v.padre[v.chiave] as number]);
    const disegna = (): void => {
      const q = cerca.value.trim().toLowerCase();
      const trovate = q ? voci.filter((v) => v.percorso.toLowerCase().includes(q) || v.sotto.toLowerCase().includes(q)) : voci;
      const gruppi = new Map<string, Voce[]>();
      for (const v of trovate.slice(0, q ? 400 : 5000)) {
        const k = `${v.modulo} · ${v.gruppo}`;
        (gruppi.get(k) ?? gruppi.set(k, []).get(k)!).push(v);
      }
      elenco.replaceChildren(...[...gruppi].map(([nome, vs]) => {
        const d = el('details', 'lab-gruppo');
        d.open = !!q && gruppi.size <= 6;
        d.append(el('summary', '', `${nome} (${vs.length})`));
        const dentro = el('div');
        for (const v of vs) {
          const val = v.padre[v.chiave] as number;
          const i = numero(val, -1e9, 1e9, Math.abs(v.originale) < 1 && v.originale !== 0 ? 0.01 : 1);
          i.addEventListener('change', () => { if (i.value !== '' && !Number.isNaN(Number(i.value))) { imposta(v, Number(i.value)); r.classList.toggle('cambiato', Number(i.value) !== v.originale); } });
          const r = el('div', `lab-voce${val !== v.originale ? ' cambiato' : ''}`, '', [el('span', '', v.sotto.slice(v.gruppo.length + 1) || v.chiave), i]);
          r.append(tasto('↺', () => { imposta(v, v.originale); i.value = String(v.originale); r.classList.remove('cambiato'); }, 'piccolo'));
          dentro.append(r);
        }
        d.append(dentro);
        return d;
      }));
    };
    cerca.addEventListener('input', disegna);
    disegna();
    return [
      el('p', 'lab-nota', 'I numeri cambiano subito e restano anche se ricarichi la pagina. Alcuni (nemici già in campo, misure) valgono dalla prossima partita: premi «Riavvia la partita».'),
      cerca,
      riga(
        tasto('Copia le modifiche per Claude', () => {
          const m = modifiche();
          copia.value = m.length ? m.map(([v, n]) => `src/data/${v.modulo}.ts · ${v.sotto}: ${v.originale} → ${n}`).join('\n') : 'Nessuna modifica.';
          copia.hidden = false;
          copia.select();
          void navigator.clipboard?.writeText(copia.value).catch(() => {});
        }),
        tasto('Azzera tutto', () => { for (const [v] of modifiche()) v.padre[v.chiave] = v.originale; scriviSalvati({}); disegna(); }, 'rosso'),
        tasto('Riavvia la partita', () => { const p = partita(); if (p) { mostra(false); avviaScena(gioco, 'Gioco', { pg: p.lab.stato().pg }); } }),
      ),
      copia,
      elenco,
    ];
  }

  // ——— Schermate ———
  function schedaSchermate(): HTMLElement[] {
    const p = partita();
    const vai = (nome: string, fnz: () => void): HTMLElement => tasto(nome, () => { mostra(false); fnz(); });
    // il titolo del gioco a stanze (4/12): apre la scena e poi la finestra chiesta
    const alTitolo = (cosa?: 'impostazioni' | 'come' | 'presentazione' | 'compendio' | 'cappella'): void => {
      avviaScena(gioco, 'Titolo');
      if (!cosa) return;
      const prova = (n = 0): void => { const t = gioco.scene.isActive('Titolo') ? (gioco.scene.getScene('Titolo') as Titolo) : null; if (t) t.labApri(cosa); else if (n < 30) setTimeout(() => prova(n + 1), 100); };
      setTimeout(prova, 100);
    };
    return [
      titolo('Gioco a stanze'),
      riga(
        vai('Titolo', () => alTitolo()),
        vai('Presentazione del Lampionaio', () => alTitolo('presentazione')),
        vai('Come si gioca', () => alTitolo('come')),
        vai('Impostazioni', () => alTitolo('impostazioni')),
        vai('Compendio', () => alTitolo('compendio')),
        vai('Cappella', () => alTitolo('cappella')),
        vai('Suggerimenti da capo', () => { azzeraTutorial(); avviaScena(gioco, 'Stanze'); }),
      ),
      titolo('Compendio (la wiki del gioco)'),
      riga(
        tasto(VISTA_LAB.daNuovo ? 'Vista: giocatore nuovo' : 'Vista: tutto aperto', () => { VISTA_LAB.daNuovo = !VISTA_LAB.daNuovo; ridisegna(); }, VISTA_LAB.daNuovo ? 'acceso' : ''),
        tasto('Dimentica le scoperte', () => { dimenticaScoperte(); ridisegna(); }, 'rosso'),
        el('span', 'lab-stato', `Voci scoperte: ${quanteScoperte()}`),
      ),
      el('p', 'lab-nota', 'Il Compendio oggi è tutto aperto (COMPENDIO.tuttoAperto in src/data/compendio.ts). «Vista: giocatore nuovo» lo mostra come lo vedrebbe chi non ha ancora scoperto niente: le voci non incontrate diventano «???» con il modo per sbloccarle. Le scoperte si registrano già giocando (armi, Echi, doni, Unioni presi, i loro stati, i nemici, le stanze speciali, le meccaniche successe) e si salvano entrando in ogni stanza.'),
      el('p', 'lab-nota', '«Suggerimenti da capo» dimentica i suggerimenti visti e la presentazione e apre una Veglia nuova: i suggerimenti ricompaiono uno alla volta. Il titolo dopo l\'azzeramento mostra di nuovo la presentazione al primo GIOCA.'),
      titolo('Survivor (congelato: si apre solo da qui)'),
      riga(
        vai('Apri il survivor', () => { avviaScena(gioco, 'Menu'); }),
        vai('La Cappella', () => {
          avviaScena(gioco, 'Menu');
          const prova = (n = 0): void => { const m = menu(); if (m) m.labApriCappella(); else if (n < 30) setTimeout(() => prova(n + 1), 100); };
          prova();
        }),
      ),
      titolo(p ? 'In partita' : 'In partita (serve una partita)'),
      riga(
        vai('Pausa', () => p?.lab.pausa()),
        vai('Scelta del dono', () => p?.lab.sceltaDono()),
        vai('Reliquiario', () => p?.lab.reliquiario()),
        vai("Scoperta di un'Unione", () => p?.lab.scoperta()),
        vai("Fine: l'alba", () => p?.lab.evento('vittoria')),
        vai('Fine: sconfitta', () => p?.lab.evento('morte')),
      ),
      titolo(p ? 'Pausa' : 'Pausa (serve una partita)'),
      riga(
        vai('Build', () => p?.lab.pausa('build')),
        vai('Rosario', () => p?.lab.pausa('rosario')),
        vai('Stati', () => p?.lab.pausa('stati')),
        vai('Opzioni', () => p?.lab.pausa('opzioni')),
      ),
      riga(
        vai('Caso pieno', () => p?.lab.pausaPiena()),
        vai('Peccato', () => p?.lab.pausaPeccato()),
        vai('Prima partita', () => p?.lab.pausaPrima()),
        vai('Sopra i doni', () => p?.lab.pausaSopra(false)),
        vai('Sopra il reliquiario', () => p?.lab.pausaSopra(true)),
      ),
      el('p', 'lab-nota', 'Il pannello si chiude da solo per mostrarti la schermata. Riaprilo con LAB. Le ultime prove cambiano la partita in corso.'),
    ];
  }

  // ——— Schermo ———
  function schedaSchermo(): HTMLElement[] {
    const righe = letturaSchermo();
    const copia = el('textarea', 'lab-testo');
    copia.readOnly = true;
    copia.hidden = true;
    raccogli();
    const scambio = voci.find((v) => v.percorso === 'hud.FASCE.scambiaAngoli')!, scambiati = hud.FASCE.scambiaAngoli === 1;
    return [
      titolo('Fascia bassa'),
      riga(tasto(scambiati ? 'Abilità a sinistra: tocca per scambiare' : 'Abilità a destra: tocca per scambiare', () => {
        imposta(scambio, scambiati ? 0 : 1);
        window.dispatchEvent(new Event('resize')); // abilità, fiaschetta e HUD si rimettono al loro posto
        ridisegna();
      }, scambiati ? 'acceso' : '')),
      titolo('Effetto CRT'),
      riga(
        tasto(crtAcceso() ? 'CRT: acceso' : 'CRT: spento', () => { impostaCrt(!crtAcceso()); ridisegna(); }, crtAcceso() ? 'acceso' : ''),
      ),
      el('p', 'lab-nota', 'Vecchio televisore sopra il mondo (non sopra HUD e pulsanti): curvatura, rosso e blu sfasati, sfocatura, bloom delle luci, righe scure, bordi in ombra e grana. Si accende anche dalla pausa del gioco a stanze e resta acceso o spento sul dispositivo. Numeri in Numeri → crt → CRT (ognuno a 0 si spegne), si vedono subito. Per il peso sul telefono: accendi il contatore qui sotto e confronta con il CRT acceso e spento.'),
      titolo('Prova prestazioni'),
      el('p', 'lab-nota', 'Un tocco e aspetta un minuto senza toccare niente: alla fine c\'è un testo da copiare. Da una partita chiede conferma, la chiude, torna al menu e parte da lì; Cera, record e sblocchi non cambiano.'),
      riga(tasto(INTERRUTTORI.provaConEffetti ? 'Con effetti: sì' : 'Con effetti: no', () => { INTERRUTTORI.provaConEffetti = !INTERRUTTORI.provaConEffetti; ridisegna(); }, INTERRUTTORI.provaConEffetti ? 'acceso' : '')),
      el('p', 'lab-nota', 'Con effetti: durante la misura partono a ripetizione la Sepoltura (ogni 5 s), la Pozza più grande (ogni 2 s) e 3 Eclissi al secondo, senza ferire nessuno. Seguono gli interruttori della scheda Eventi (Effetti pixelfx e Sepoltura pixelfx): nuovi o di sempre: fai la prova nei due modi e confronta i risultati. Il testo finale dice quali erano accesi.'),
      riga(tasto('Prova prestazioni', () => {
        if (partita() && !confirm('La partita in corso si perde: la prova la chiude e riparte dal menu. Continuare?')) return;
        mostra(false);
        void avviaProvaPrestazioni(gioco);
      }, 'acceso')),
      titolo('Fotogrammi al secondo'),
      riga(tasto(contatoreAcceso() ? 'Contatore: acceso' : 'Contatore: spento', () => { accendiContatore(gioco, !contatoreAcceso()); ridisegna(); }, contatoreAcceso() ? 'acceso' : '')),
      el('p', 'lab-nota', 'Resta acceso in tutte le schermate, anche nella selezione: media e peggiore dell\'ultimo secondo. Le prove qui sotto servono a capire cosa pesa sul telefono.'),
      riga(
        tasto(foriSpenti ? 'Fori nel buio: spenti' : 'Fori nel buio: accesi', () => { foriSpenti = !foriSpenti; partita()?.lab.foriBuio(!foriSpenti); ridisegna(); }, foriSpenti ? 'acceso' : ''),
      ),
      titolo('Misure'),
      el('p', 'lab-nota', 'Quello che il telefono dichiara adesso. Tienilo in verticale e, nell\'app o nel link in Home, senza barre visibili.'),
      riga(
        tasto('Copia le misure per Claude', () => {
          copia.value = righe.map(([nome, valore]) => (valore ? `${nome}: ${valore}` : `\n${nome}`)).join('\n').trim();
          copia.hidden = false;
          copia.select();
          void navigator.clipboard?.writeText(copia.value).catch(() => {});
        }),
        tasto('Aggiorna', ridisegna),
      ),
      copia,
      ...righe.map(([nome, valore]) => (valore ? el('div', 'lab-voce', '', [el('span', '', `${nome}: ${valore}`)]) : titolo(nome))),
    ];
  }

  // ——— Salvataggio ———
  function schedaSalvataggio(): HTMLElement[] {
    const s = carica();
    const cera = numero(s.cera, 0, 1e7, 100);
    const fatto = (testo: string): void => { corpo.prepend(el('p', 'lab-nota', testo)); };
    let sicuro = false;
    const azzera = tasto('Azzera il salvataggio', () => {
      if (!sicuro) { sicuro = true; azzera.textContent = 'Sicuro? Tocca di nuovo'; return; }
      try { localStorage.removeItem('dl-salvataggio'); } catch { /* niente memoria */ }
      ridisegna();
      fatto('Salvataggio azzerato.');
    }, 'rosso');
    return [
      el('p', 'lab-stato', `Cera ${s.cera} · personaggi: ${s.sbloccati.join(', ')} · Rosario ${s.rosario ? 'sì' : 'no'} · Seconda candela ${s.secondaCandela ? 'sì' : 'no'}`),
      titolo('Cera'),
      riga(cera, tasto('Imposta', () => { const x = carica(); x.cera = Math.max(0, Math.floor(Number(cera.value) || 0)); salva(x); ridisegna(); })),
      titolo('Sblocchi'),
      riga(
        tasto('Sblocca tutti i personaggi', () => { const x = carica(); x.sbloccati = PERSONAGGI.map((q) => q.id); salva(x); ridisegna(); }),
        tasto('Sblocca il Rosario', () => { const x = carica(); x.rosario = true; salva(x); ridisegna(); }),
        tasto('Sblocca armi e doni nuovi', () => { const x = carica(); x.oggetti = SBLOCCHI_OGGETTI.map((o) => o.id); salva(x); ridisegna(); }),
        tasto('Sblocca le Unioni', () => { const x = carica(); x.unioni = true; salva(x); ridisegna(); }),
        tasto('Vinci una veglia', () => { const x = carica(); x.vittorie++; salva(x); ridisegna(); }),
        tasto('Dimentica le Unioni scoperte e unite', () => { const x = carica(); x.unioniScoperte = []; x.unioniUnite = []; salva(x); partita()?.lab.dimenticaUnioni(); ridisegna(); }),
        tasto('Seconda candela', () => { const x = carica(); x.secondaCandela = true; x.secondaCandelaSpenta = false; salva(x); ridisegna(); }),
      ),
      titolo('Ceri votivi'),
      riga(
        tasto('Tutti al massimo', () => { const x = carica(); for (const c of CERI) x.ceri[c.id] = 5; x.spenti = []; salva(x); ridisegna(); }),
        tasto('Tutti a zero', () => { const x = carica(); for (const c of CERI) x.ceri[c.id] = 0; salva(x); ridisegna(); }),
      ),
      el('p', 'lab-nota', 'Le modifiche valgono dalla prossima partita o dalla prossima volta che apri la Cappella.'),
      titolo('Azzeramento'),
      riga(azzera),
    ];
  }

  // il pannello segue la partita: lo stato in alto si aggiorna ogni tanto mentre è aperto
  setInterval(() => {
    if (pannello.hidden) return;
    const p = partita();
    const s = p?.lab.stato();
    if (s) stato.textContent = `Laboratorio · ${s.pg} · ${Math.floor(s.secondi / 60)}:${String(Math.floor(s.secondi % 60)).padStart(2, '0')} · liv. ${s.livello} · urne ${s.urne} · ${Math.round(s.salute)}/${Math.round(s.saluteMassima)} PS`;
  }, 500);
}

/** Apre una scena (titolo, menu del survivor, notte, stanze) e ferma le altre: due scene accese si disegnerebbero insieme. */
function avviaScena(gioco: Phaser.Game, chiave: string, dati?: object): void {
  for (const k of ['Titolo', 'Menu', 'Gioco', 'Stanze']) if (k !== chiave && gioco.scene.isActive(k)) gioco.scene.stop(k);
  gioco.scene.start(chiave, dati);
}
