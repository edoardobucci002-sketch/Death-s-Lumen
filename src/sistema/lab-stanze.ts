/*
 * Comandi del Laboratorio per il gioco a stanze (scheda «Stanze» in laboratorio.ts). Si chiamano con stanze.lab.…
 * Passo 2 della fetta: fermare e riprendere, portare il Lampionaio al centro o contro un muro per provare i bordi,
 * mostrare la linea invisibile che divide i joystick. Passo 3: chiedere un colpo della Lanterna.
 * Passo 4: far comparire nemici, ondate, immortale, cura, Grazia, rinascita del Ricaduto, spostare il Lampionaio.
 * Passo 5: caricare e usare il Cerchio di luce. Passo 6: ripulire la stanza, attraversare una porta, aggiungere un Eco.
 * Restyle del 13/11: ferire o far cadere il Lampionaio per vedere le animazioni hurt e death.
 * Danno a intervallo (14/11): far salire di livello la Lanterna e gli Echi. Bot (14/11): farlo giocare al posto tuo.
 * La cripta (16/11): tornare al disegno del codice per confrontare, rifare le lastre. Rompibili (16/11): metterli accanto,
 * romperli, ridisporli, far uscire un frammento, accendere il Bagliore. Il Campanaro (17/11): andare all'arena, farlo
 * comparire, portarlo alla fase 2 o quasi a terra, scegliere il suo prossimo attacco. La mappa del Mondo (17/11, passo 1):
 * guardarla, generarne un'altra, controllare le regole su mille semi. Passo 2: andare in una stanza qualsiasi (il Campanaro,
 * il Boss), attraversare la porta di un muro, bloccare le porte per provare i muri. Passo 3 (18/11): dare o togliere la
 * chiave del Campanaro, che apre la porta del Boss. Passo 4 (18/11): spostare la minimappa a sinistra o a destra,
 * visitare tutte le stanze per vederla piena. Tesoro e Sosta (18/11): andarci, usare l'oggetto. Unioni (19/11): rendere
 * pronta un'Unione (arma al 4 e dono al massimo: la carta esce alla stanza ripulita), unirla subito, rivedere la scoperta.
 */
import { ELITE_STANZE } from '../data/ricompense';
import { Ombre } from './ombre';
import { cancellaVeglia, caricaVeglia } from './veglia-salvata';
import type { IdGrado } from '../data/rarita';
import { ABILITA_STANZA, STANZA } from '../data/stanze';
import { ECHI_STANZE, LANTERNA_STANZE, POTENZIALI } from '../data/armi-stanze';
import { AFFINITA_ARMI, type IdAffinita } from '../data/stati';
import { ARTE_STANZA, DOPPIA_LAB, MISURA, areaCamminabile, creaStanza } from './stanza';
import { FRAMMENTI, ROMPIBILI } from '../data/rompibili';
import { MOSAICI, MOSAICI_STANZE } from '../data/mosaici';
import type { IdDono } from '../data/doni';
import { STATO, saluteDi, type TipoStanza } from './nemici-stanza';
import { F } from './armi-colpo';
import { BotStanze } from './bot-stanze';
import type { Stanze } from '../scene/Stanze';
import { MURI, davantiAlMuro, type Muro } from './porte';
import { MOSSA_CAPO } from './campanaro';
import { MOSSA_SETH } from './seth';
import { FIASCHETTA } from '../data/sopravvivenza';
import { ID_CAMPANARO, ID_SETH } from './orda';
import { CANDELE_LAB, controllaMappa, generaMappa, type Mappa } from './mappa';
import { MAPPA, MINIMAPPA } from '../data/mappa';
import { LIVELLO_ARMA_UNIONE_STANZE, UNIONI_STANZE } from '../data/unioni-stanze';
import { livelloDonoUnione } from '../data/unioni';
import { carica, salva } from './salvataggio';
import { AMULETI, type IdAmuleto } from '../data/rosario';
import { ROSARIO_STANZE } from '../data/ricompense';

export type AttaccoCapo = 'rintocco' | 'carica' | 'chiamata';
export type AttaccoSeth = 'falciata' | 'falci' | 'passo';

export type DirezioneColpo = 'destra' | 'sinistra' | 'su' | 'giu' | 'auto';

export type PuntoStanza = 'centro' | 'alto' | 'basso' | 'sinistra' | 'destra' | 'angolo';

export class LabStanze {
  constructor(private readonly s: Stanze) {}

  stato(): {
    x: number; y: number; larghezza: number; altezza: number; fermo: boolean; colpi: number;
    salute: number; extra: number; sorsi: number; sorsiMassimi: number; saluteMassima: number; immortale: boolean; morto: boolean; grazia: number; schivate: number; ferite: number;
    nemici: number; pozze: number; uccisi: number; rinascite: number; ondate: number; ondateAutomatiche: boolean; rinascita: boolean | null;
    cariche: number; storditi: number; lanci: number; cerchi: number; fili: number; velati: number; eliteLab: boolean;
    quiete: number; carica: number; caricaPiena: number; abilitaUsi: number; abilitaAttiva: number; fermoImpatto: boolean; ombre: boolean;
    doppia: boolean; lastre: string; stanza: number; indice: number; tipo: string; chiave: boolean; chiuse: number; latoMinimappa: string; distanza: number; ripulite: number; totale: number; fase: string; ricompensa: string; porte: string[]; echi: string[]; lanterna: number; doni: string[]; carteAperte: boolean; finita: boolean;
  } {
    const s = this.s, n = s.nemici;
    return {
      x: Math.round(s.x), y: Math.round(s.y), larghezza: MISURA.larghezza, altezza: MISURA.altezza, doppia: MISURA.doppia, lastre: `${MISURA.larghezza / STANZA.piastrella} × ${MISURA.altezza / STANZA.piastrella}`, fermo: s.pausaLab, colpi: s.attacco.colpi,
      salute: Math.round(s.salute), extra: Math.round(s.extra), sorsi: s.fiaschetta.sorsi, sorsiMassimi: s.fiaschetta.massimo, saluteMassima: Math.round(s.saluteMassima), immortale: s.immortale, morto: s.morto,
      grazia: Math.max(0, s.grazia), schivate: s.schivatePerfette, ferite: s.ferite,
      nemici: n.vivi(), pozze: n.pozze, uccisi: n.uccisi, rinascite: n.rinascite, ondate: s.ondate, ondateAutomatiche: s.ondateAutomatiche, rinascita: n.rinascitaForzata,
      cariche: n.mondo1.cariche, storditi: n.mondo1.storditi, lanci: n.mondo1.lanci, cerchi: n.mondo1.cerchi, fili: n.mondo1.fili,
      velati: Array.prototype.filter.call(n.mondo1.velo.subarray(0, n.orda.numero), (v: number) => v > 0).length, eliteLab: n.saluteElite > 0,
      quiete: s.quiete, carica: s.abilita.carica, caricaPiena: ABILITA_STANZA.colpi, abilitaUsi: s.abilita.usi, abilitaAttiva: Math.max(0, s.abilita.attiva), fermoImpatto: n.fermoImpatto, ombre: Ombre.accese,
      stanza: s.percorso.stanza, indice: s.percorso.corrente, tipo: s.percorso.qui.tipo, chiave: s.percorso.chiave, chiuse: s.porte.chiuse.filter(Boolean).length, latoMinimappa: MINIMAPPA.lato, distanza: s.percorso.qui.distanza,
      ripulite: s.mappa.stanze.filter((x) => x.ripulita).length, totale: s.mappa.stanze.length,
      fase: s.percorso.fase, ricompensa: s.percorso.ricompensa, porte: s.porte.muri.map((m, k) => `${m}: ${s.porte.ricompense[k] ?? '–'}`),
      echi: s.arsenale.possedute.map((p) => `${p.arma.nome} ${p.livello}`), lanterna: s.percorso.livelloLanterna,
      doni: Object.entries(s.percorso.passivi).filter(([, l]) => l > 0).map(([id, l]) => `${id} ${l}`), carteAperte: s.doni.aperta, finita: s.finita,
    };
  }

  /** La stanza è ripulita subito: via i nemici, e dopo un attimo le carte (le ondate automatiche si riaccendono). */
  ripulisci(): void {
    this.s.ondateAutomatiche = true;
    this.s.nemici.svuota();
    this.s.percorso.ripulisci();
  }

  /** Porta lo Specchio al livello l (0 = toglierlo): colpi in più e il loro danno valgono dal passo dopo (SPECCHIO_STANZE). */
  specchio(l: number): void {
    this.s.percorso.passivi.specchio = Math.max(0, Math.min(3, l));
  }

  livelloSpecchio(): number {
    return this.s.percorso.passivi.specchio;
  }

  /** Le carte escono del grado g quando la porta lo può dare (null = il caso di sempre). */
  forzaGrado(g: IdGrado | null): void {
    this.s.percorso.forzaGrado = g;
  }

  gradoForzato(): IdGrado | null {
    return this.s.percorso.forzaGrado;
  }

  /** La mappa del Mondo di questa Veglia (per il disegno nel LAB). */
  mappa(): Mappa {
    return this.s.mappa;
  }

  /** Una Veglia nuova con il seme dopo: un'altra mappa (e altre ondate e carte). */
  mappaNuova(): void {
    this.s.semeDopo = this.s.seme + 1;
    this.s.scene.restart();
  }

  /** Va nella stanza i della mappa, entrando dalla porta che guarda verso l'ingresso (con la build di adesso). */
  vaiAllaStanza(i: number): void {
    const m = this.s.mappa, st = m.stanze[i];
    if (!st) return;
    this.s.ondateAutomatiche = true;
    if (this.s.doni.aperta) this.s.doni.scegliPrima();
    // la porta da cui si entra: quella della stanza accanto più vicina all'ingresso
    let da = -1;
    st.vicine.forEach((v, l) => { if (v >= 0 && (da < 0 || m.stanze[v].distanza < m.stanze[st.vicine[da]].distanza)) da = l; });
    this.s.entraInStanza(i, da >= 0 ? MURI[da] : null);
  }

  vaiAlCampanaro(): void {
    this.vaiAllaStanza(this.s.mappa.campanaro);
  }

  vaiAlBoss(): void {
    this.vaiAllaStanza(this.s.mappa.boss);
  }

  vaiAlTesoro(): void {
    this.vaiAllaStanza(this.s.mappa.tesoro);
  }

  vaiAllaSosta(): void {
    this.vaiAllaStanza(this.s.mappa.sosta);
  }

  /** Usa l'oggetto della stanza (forziere, fonte, la chiave a terra). */
  usaOggetto(): void {
    this.s.usaOggetto();
  }

  vaiAllIngresso(): void {
    this.vaiAllaStanza(this.s.mappa.ingresso);
  }

  /** Porta il Lampionaio contro la porta del muro dato, se c'è ed è aperta: passa alla stanza accanto. */
  attraversaMuro(muro: Muro): void {
    this.attraversa(this.s.porte.muri.indexOf(muro));
  }

  /**
   * La chiave del Campanaro (apre la porta del Boss): darla segna ripulita la stanza del Campanaro (lui non c'è più);
   * toglierla la rimette da combattere. Le porte della stanza in cui si è si ridisegnano subito.
   */
  chiave(si: boolean): void {
    const c = this.s.mappa.stanze[this.s.mappa.campanaro];
    if (!c || c.ripulita === si || this.s.percorso.corrente === this.s.mappa.campanaro) return;
    c.ripulita = si;
    this.s.ridisegnaPorte();
  }

  /** La minimappa nell'angolo in alto a sinistra o a destra (passo 4, da provare sul Galaxy S25). */
  latoMinimappa(lato: 'sinistra' | 'destra'): void {
    MINIMAPPA.lato = lato;
    this.s.aggiornaMinimappa();
  }

  /** Visita tutte le stanze della mappa (per vedere la minimappa e la mappa della pausa piene). */
  visitaTutto(): void {
    for (const st of this.s.mappa.stanze) st.visitata = true;
    this.s.aggiornaMinimappa();
  }

  /** Le porte aperte non si attraversano (per provare i muri camminandoci contro). */
  bloccaPorte(si: boolean): void {
    this.s.porteBloccate = si;
  }

  /**
   * Genera le mappe dei semi da 1 a n e controlla le regole (npm run prova): quante ne sbagliano, il primo errore,
   * quante stanze al minimo e al massimo e quanto è lontano il Boss.
   */
  provaMappe(n: number): { sbagliate: number; primo: string; stanze: [number, number]; boss: [number, number]; ms: number } {
    const t = performance.now();
    let sbagliate = 0, primo = '', s0 = 99, s1 = 0, b0 = 99, b1 = 0;
    for (let seme = 1; seme <= n; seme++) {
      const m = generaMappa(seme, seme % 2 ? 'lampionaio' : ''), e = controllaMappa(m), k = m.stanze.length, d = m.stanze[m.boss].distanza;
      if (e.length && !sbagliate++) primo = `seme ${seme}: ${e.join(', ')}`;
      s0 = Math.min(s0, k); s1 = Math.max(s1, k); b0 = Math.min(b0, d); b1 = Math.max(b1, d);
    }
    return { sbagliate, primo, stanze: [s0, s1], boss: [b0, b1], ms: Math.round(performance.now() - t) };
  }

  /** La griglia della mappa (MAPPA.griglia), per il disegno nel LAB. */
  grigliaMappa(): { larghezza: number; altezza: number } {
    return MAPPA.griglia;
  }

  /** Il Campanaro qui vicino, subito (senza la stanza in corso: per provarlo da solo). */
  campanaroQui(): void {
    if (this.s.nemici.indiceCapo() >= 0) return;
    this.s.nemici.aggiungiCampanaro(this.s.x, this.s.y - 200, 0.3);
  }

  /** La salute del capo in campo (Campanaro o Seth) a questa parte della massima (0,49: entra in fase 2). */
  saluteCampanaro(parte: number): void {
    const i = this.s.nemici.indiceCapo(), o = this.s.nemici.orda;
    if (i >= 0) o.salute[i] = Math.max(1, o.saluteMassima[i] * parte);
  }

  /** Il prossimo attacco del Campanaro, subito (finisce la camminata). */
  attaccoCampanaro(a: AttaccoCapo): void {
    const c = this.s.nemici.capo;
    c.prossimo = a === 'rintocco' ? MOSSA_CAPO.rintocco : a === 'carica' ? MOSSA_CAPO.mira : MOSSA_CAPO.chiamata;
    if (c.mossa === MOSSA_CAPO.cammina) c.tempo = 0;
  }

  /** Una chiave in tasca (18/11). */
  daiChiave(): void {
    this.s.percorso.chiavi++;
  }

  /** Apre tutte le porte chiuse a chiave della mappa, senza chiavi. */
  apriSerrate(): void {
    for (const s of this.s.mappa.stanze) s.serrata = false;
    this.s.ridisegnaPorte();
  }

  /** La prossima urna o giara rotta lascia una chiave. */
  chiaveDaVaso(): void {
    this.s.rompibili.forzaChiave = true;
  }

  /** Va alla stanza della chiave sicura. */
  vaiAllaChiave(): void {
    this.vaiAllaStanza(this.s.mappa.stanze.findIndex((s) => s.ricompensa === 'chiave'));
  }

  /** Va davanti alla prima porta chiusa a chiave: nella stanza accanto a una stanza serrata, contro la sua porta. */
  vaiAllaSerratura(): void {
    const m = this.s.mappa, v = m.stanze.findIndex((s) => s.serrata);
    if (v < 0) return;
    const lato = m.stanze[v].vicine.findIndex((x) => x >= 0), qui = m.stanze[v].vicine[lato];
    m.stanze[qui].ripulita = true; // la stanza accanto, già ripulita: le porte sono aperte
    this.vaiAllaStanza(qui);
    const muro = MURI[(lato + 2) % 4], p = davantiAlMuro(muro);
    this.s.x = p.x;
    this.s.y = p.y;
  }

  /** La porta delle candele in ogni Veglia del Lampionaio (sì) o a caso (no): ricomincia la Veglia con lo stesso seme. */
  candeleSempre(si: boolean): void {
    CANDELE_LAB.sempre = si;
    this.s.semeDopo = this.s.seme;
    this.s.scene.restart();
  }

  get candeleSempreAttive(): boolean {
    return CANDELE_LAB.sempre;
  }

  /** Accende tutte le candele del Mondo: la porta delle candele si apre. */
  accendiCandele(): void {
    for (const s of this.s.mappa.stanze) if (s.candela) s.candela = 2;
    this.s.ridisegnaPorte();
  }

  /** Va alla prima candela spenta e si mette alla sua destra, girato verso di lei (J la colpisce). */
  vaiAllaCandela(): void {
    const i = this.s.mappa.stanze.findIndex((s) => s.candela === 1);
    if (i < 0) return;
    this.s.mappa.stanze[i].ripulita = true; // la stanza vuota: si prova la candela senza nemici
    this.vaiAllaStanza(i);
    // accanto alla candela, dalla parte del centro della stanza, girato verso di lei
    const c = this.s.posizioneCandela(), dx = MISURA.larghezza / 2 - c.x, dy = MISURA.altezza / 2 - c.y, d = Math.hypot(dx, dy) || 1;
    this.s.x = c.x + (dx / d) * 40;
    this.s.y = c.y + (dy / d) * 40;
    this.s.guardaVerso(-dx / d, -dy / d);
  }

  /** Le chiavi e le porte chiuse a chiave, per il pannello. */
  chiavi(): { chiavi: number; serrate: number; doppie: number; sicura: string; candele: string } {
    const m = this.s.mappa, k = m.stanze.find((s) => s.ricompensa === 'chiave'), [accese, tutte] = this.s.percorso.contaCandele();
    return {
      candele: `${accese} di ${tutte} accese${accese >= tutte ? ' (porta aperta)' : ''}`,
      chiavi: this.s.percorso.chiavi, serrate: m.stanze.filter((s) => s.serrata).length, doppie: m.stanze.filter((s) => s.doppia).length,
      sicura: !k ? 'nessuna' : k.chiavePresa ? 'raccolta' : k.ripulita ? 'a terra' : `a ${k.distanza} porte dall'ingresso`,
    };
  }

  /** Seth qui vicino, subito (senza la stanza del Boss: per provarlo da solo). */
  sethQui(): void {
    if (this.s.nemici.indiceCapo() >= 0) return;
    this.s.nemici.aggiungiSeth(this.s.x, this.s.y - 200, 0.3);
  }

  /** Il prossimo attacco di Seth, subito (finisce la camminata). */
  attaccoSeth(a: AttaccoSeth): void {
    const c = this.s.nemici.seth;
    c.prossimo = a === 'falciata' ? MOSSA_SETH.falciata : a === 'falci' ? MOSSA_SETH.falci : MOSSA_SETH.passo;
    if (!c.inAvviso) {
      c.mossa = MOSSA_SETH.cammina; // anche dal recupero: parte subito
      c.tempo = 0;
    }
  }

  /** Lo stato di Seth per il pannello (null se non è in campo e non è mai stato battuto). */
  seth(): { salute: number; massima: number; fase: number; falciate: number; lanci: number; passi: number; detriti: number; proiettili: number; battuto: number; x?: number; y?: number } | null {
    const n = this.s.nemici, c = n.seth, i = n.indiceCapo(), qui = i >= 0 && n.orda.tipo[i] === ID_SETH;
    const base = { fase: c.fase, falciate: c.falciate, lanci: c.lanci, passi: c.passi, detriti: c.detriti, proiettili: c.numero, battuto: n.sethBattuto };
    if (!qui) return n.sethBattuto ? { salute: 0, massima: 0, ...base } : null;
    return { salute: Math.round(n.orda.salute[i]), massima: Math.round(n.orda.saluteMassima[i]), ...base, x: Math.round(n.orda.x[i]), y: Math.round(n.orda.y[i]) };
  }

  /** Lo stato del Campanaro per il pannello (null se non è in campo). */
  campanaro(): { salute: number; massima: number; fase: number; rintocchi: number; cariche: number; chiamate: number; battuti: number; x?: number; y?: number } | null {
    const n = this.s.nemici, c = n.capo, j = n.indiceCapo(), i = j >= 0 && n.orda.tipo[j] === ID_CAMPANARO ? j : -1;
    if (i < 0) return n.capiBattuti ? { salute: 0, massima: 0, fase: 0, rintocchi: c.rintocchi, cariche: c.cariche, chiamate: c.chiamate, battuti: n.capiBattuti } : null;
    return { salute: Math.round(n.orda.salute[i]), massima: Math.round(n.orda.saluteMassima[i]), fase: c.fase, rintocchi: c.rintocchi, cariche: c.cariche, chiamate: c.chiamate, battuti: n.capiBattuti, x: Math.round(n.orda.x[i]), y: Math.round(n.orda.y[i]) };
  }

  /** Porta il Lampionaio contro la porta k (aperta): passa alla stanza dopo. */
  attraversa(k: number): void {
    if (k < 0 || k >= this.s.porte.muri.length) return;
    const p = this.s.porte.davanti(k);
    this.s.x = p.x;
    this.s.y = p.y;
  }

  /** Un Eco nuovo dell'affinità aff (il primo che non si ha), se c'è posto. */
  eco(aff: IdAffinita): void {
    const a = ECHI_STANZE.find((x) => AFFINITA_ARMI[x.id] === aff && !this.s.arsenale.livello(x));
    if (a && this.s.arsenale.possedute.length < 3) this.s.arsenale.aggiungi(a);
  }

  /** La Lanterna sale di un livello (al massimo il 5°, il potenziale). */
  lanternaSu(): void {
    this.s.percorso.livelloLanterna = Math.min(LANTERNA_STANZE.livelli.length, this.s.percorso.livelloLanterna + 1);
    this.intervalloSubito();
  }

  /** L'intervallo del danno della Lanterna al livello nuovo vale subito, senza aspettare il passo dopo. */
  private intervalloSubito(): void {
    const L = LANTERNA_STANZE.livelli[this.s.percorso.livelloLanterna - 1];
    this.s.arsenale.intervalloDaFuori(F.lanterna, L.danno, L.dannoMassimo);
  }

  /** Ogni Eco posseduto sale di un livello (fino al 5°). */
  echiSu(): void {
    for (const p of this.s.arsenale.possedute) if (p.livello < p.arma.livelli.length) this.s.arsenale.potenzia(p.arma);
  }

  /** Un Eco al livello 5, il suo potenziale (se non c'è lo aggiunge, anche oltre i 3 della build). */
  potenziale(id: string): void {
    const a = ECHI_STANZE.find((x) => x.id === id);
    if (!a) return;
    if (!this.s.arsenale.livello(a)) this.s.arsenale.aggiungi(a);
    while (this.s.arsenale.livello(a) < a.livelli.length) this.s.arsenale.potenzia(a);
  }

  /** Le Unioni delle stanze e a che punto sono: unita, pronta (la carta esce alla prossima stanza ripulita) o manca. */
  unioni(): { id: string; nome: string; stato: 'unita' | 'pronta' | 'manca' }[] {
    const s = this.s, pronte = s.percorso.unioniPronte();
    return UNIONI_STANZE.map((u) => ({ id: u.id, nome: u.nome, stato: s.arsenale.unitaId(u.arma) ? 'unita' : pronte.includes(u) ? 'pronta' : 'manca' }));
  }

  /**
   * Rende pronta l'Unione: l'arma al livello 4 (l'Eco entra nella build se non c'è, anche oltre i 3; la Lanterna sale) e il
   * dono al massimo. Parte la scoperta (se non è già stata vista) e la carta esce alla prossima stanza ripulita.
   */
  preparaUnione(id: string): void {
    const s = this.s, u = UNIONI_STANZE.find((x) => x.id === id);
    if (!u) return;
    if (u.arma === LANTERNA_STANZE.id) {
      s.percorso.livelloLanterna = Math.max(s.percorso.livelloLanterna, LIVELLO_ARMA_UNIONE_STANZE);
      this.intervalloSubito();
    } else {
      const a = ECHI_STANZE.find((x) => x.id === u.arma)!;
      if (!s.arsenale.livello(a)) s.arsenale.aggiungi(a);
      while (s.arsenale.livello(a) < LIVELLO_ARMA_UNIONE_STANZE) s.arsenale.potenzia(a);
    }
    s.percorso.passivi[u.dono] = Math.max(s.percorso.passivi[u.dono], livelloDonoUnione(u.dono));
    s.scopriUnioni();
  }

  /** L'Unione subito: la rende pronta e unisce l'arma, senza passare dalla carta. */
  unisciSubito(id: string): void {
    const s = this.s, u = UNIONI_STANZE.find((x) => x.id === id);
    if (!u) return;
    this.preparaUnione(id);
    const arma = s.percorso.armaUnione(u);
    if (arma) s.arsenale.unisci(arma);
  }

  /** Rivede l'animazione della scoperta dell'Unione (senza cambiare la build). */
  scoperta(id: string): void {
    const u = UNIONI_STANZE.find((x) => x.id === id);
    if (u) this.s.mostraScoperta(u);
  }

  /** Dimentica le Unioni scoperte su questo dispositivo: la scoperta torna a comparire la prima volta. */
  dimenticaScoperte(): void {
    const sv = carica();
    sv.unioniStanzeScoperte = [];
    salva(sv);
    this.s.dimenticaScoperte();
  }

  /** Acceca il nemico più vicino (come dopo una schivata perfetta con la Lama di luce); restituisce se ce n'era uno. */
  accecaVicino(): boolean {
    const n = this.s.nemici, j = n.vicino(this.s.x, this.s.y, 4000);
    if (j < 0) return false;
    n.accecaPerProva(j);
    return true;
  }

  /** Midollo Splendente: sparge un cerchio di polvere luminosa largo 60 px intorno al personaggio (dura come la scia). */
  polvereIntorno(): void {
    this.s.nemici.polvereIntorno(this.s.x, this.s.y, 60);
  }

  /** Acceca tutti i nemici in campo (per provare Midollo Splendente: i ciechi si colpiscono tra loro). */
  accecaTutti(): void {
    const n = this.s.nemici;
    for (let j = 0; j < n.orda.numero; j++) n.accecaPerProva(j);
  }

  /** Quante volte hanno agito gli effetti delle Unioni nuove: lampi del Faro, uccisioni dei Fuochi, lutti dello Stormo, danno dei ciechi, accecati dalla polvere, secondi tolti alla Lapide. */
  effettiUnioni(): { lampi: number; fuochi: number; lutti: number; midollo: number; polvere: number; lapide: number } {
    const a = this.s.arsenale;
    return { lampi: a.lampiFaro, fuochi: a.uccisiFuochi, lutti: a.lutti, midollo: Math.round(a.dannoFonti[F.lamaDiLuce]),
      polvere: this.s.nemici.accecatiPolvere, lapide: Math.round(a.secondiLapide * 10) / 10 };
  }

  /** Quanti nemici ha accecato la Lama di luce. */
  accecati(): number {
    return this.s.nemici.accecati;
  }

  /** Quanti attacchi dei nemici sono stati interrotti (Campana al potenziale). */
  interrotti(): number {
    return this.s.nemici.interrotti;
  }

  /** Lanterna ed Echi tornano al livello 1 (gli Echi restano). */
  livelliAUno(): void {
    this.s.percorso.livelloLanterna = 1;
    for (const p of this.s.arsenale.possedute) p.livello = 1;
    this.s.arsenale.ricalcolaForbici();
    this.intervalloSubito();
  }

  /** 200 colpi di prova della Lanterna al suo livello, senza doni: il più debole, il più forte, quanti diversi (per le prove). */
  intervalloLanterna(): { minimo: number; massimo: number; diversi: number; atteso: [number, number] } {
    const L = LANTERNA_STANZE.livelli[this.s.percorso.livelloLanterna - 1];
    return { ...this.s.arsenale.campioneDanno(F.lanterna, L.danno, 200), atteso: [L.danno, L.dannoMassimo] };
  }

  /** Quanti colpi della Lanterna (al suo livello, senza doni né Grazia) battono di sicuro un nemico di quel tipo. */
  colpiPerBattere(tipo: TipoStanza): number {
    return Math.ceil(saluteDi(tipo) / LANTERNA_STANZE.livelli[this.s.percorso.livelloLanterna - 1].danno);
  }

  /** Sceglie la prima carta (prove automatiche). */
  primaCarta(): void {
    this.s.doni.scegliPrima();
  }

  /** Accende o spegne il fermo d'impatto (per confrontare). */
  fermoImpatto(si: boolean): void {
    this.s.nemici.fermoImpatto = si;
  }

  /** La Veglia salvata, in una riga (per la scheda Stanze). */
  vegliaSalvata(): string {
    const v = caricaVeglia();
    return v ? `Salvata entrando nella stanza ${v.verso} della mappa · combattute ${v.stanza} · seme ${v.seme} · ${v.echi.length} Echi` : 'Nessuna Veglia salvata';
  }

  /** Riparte dalla Veglia salvata, come «Continua» del titolo (false se non c'è). */
  riprendiVeglia(): boolean {
    const v = caricaVeglia();
    if (!v) return false;
    this.s.daRiprendere = v;
    this.s.scene.restart();
    return true;
  }

  cancellaVeglia(): void {
    cancellaVeglia();
  }

  /** Accende o spegne le ombre a terra di personaggio e nemici (per confrontare). */
  ombre(si: boolean): void {
    Ombre.accese = si;
  }

  /** Carica dell'abilità piena (o vuota). */
  caricaAbilita(piena: boolean): void {
    this.s.abilita.imposta(piena);
  }

  /** Usa l'abilità (parte a stanza in corso). */
  usaAbilita(): boolean {
    return this.s.abilita.usa();
  }

  /** Fa comparire un nemico a «distanza» px dal Lampionaio, verso il centro della stanza (subito, senza il segno a terra se «subito»). */
  nemico(tipo: TipoStanza, distanza: number, subito = false): void {
    const s = this.s, cx = MISURA.larghezza / 2, cy = MISURA.altezza / 2;
    let dx = cx - s.x, dy = cy - s.y;
    const l = Math.hypot(dx, dy);
    if (l < 1) { dx = 1; dy = 0; } else { dx /= l; dy /= l; }
    s.nemici.aggiungi(tipo, s.x + dx * distanza, s.y + dy * distanza, subito ? 0 : undefined);
  }

  /**
   * Solo quel nemico (4/12): spegne le ondate e le carte, toglie tutti e fa comparire un nemico di quel tipo; per la
   * Prefica anche un Ricaduto da proteggere (da sola non fa niente).
   */
  solo(tipo: TipoStanza): void {
    this.s.ondateAutomatiche = false;
    this.svuota();
    this.nemico(tipo, tipo === 'portabara' ? 220 : tipo === 'spargicenere' ? 260 : 230);
    if (tipo === 'prefica') this.nemico('ricaduto', 150);
  }

  /** I nemici che nascono d'ora in poi sono d'élite (o no), come in una stanza d'élite: per provare le versioni d'élite. */
  nemiciElite(si: boolean): void {
    this.s.nemici.saluteElite = si ? ELITE_STANZE.salute : 0;
  }

  /** Un nemico in un punto preciso (per le prove). */
  nemicoIn(tipo: TipoStanza, x: number, y: number): void {
    this.s.nemici.aggiungi(tipo, x, y, 0);
  }

  ondata(): void {
    this.s.nuovaOndata();
  }

  /** Una pozza di cera a terra, a «distanza» px a destra del Lampionaio (0 = sotto i piedi). */
  pozza(distanza = 70): void {
    this.s.nemici.pozza(this.s.x + distanza, this.s.y);
  }

  /** Toglie tutti i nemici e i grumi (non contano come battuti). */
  svuota(): void {
    this.s.nemici.svuota();
  }

  /** Accende o spegne le ondate automatiche: spente, la stanza resta vuota finché non si chiama un nemico. */
  ondateAutomatiche(si: boolean): void {
    this.s.ondateAutomatiche = si;
  }

  /** Il bot gioca al posto tuo, alla velocità normale (per guardarlo); false = torni a giocare tu. */
  bot(si: boolean): void {
    this.s.bot = si ? new BotStanze() : null;
  }

  immortale(si: boolean): void {
    this.s.immortale = si;
  }

  cura(): void {
    this.s.salute = this.s.saluteMassima;
  }

  /** Porta la salute a n (per provare la caduta). */
  salute(n: number): void {
    this.s.salute = Math.max(1, Math.min(this.s.saluteMassima, n));
  }

  /** Riempie la fiaschetta. */
  fiaschettaPiena(): void {
    this.s.fiaschetta.ricarica(this.s.fiaschetta.massimo);
  }

  /** Svuota la fiaschetta (per provare la caduta senza che beva da sola). */
  fiaschettaVuota(): void {
    this.s.fiaschetta.sorsi = 0;
  }

  /** Un sorso in più nella fiaschetta, come il premio del Campanaro (a fiaschetta piena si beve subito). */
  premioSorso(): void {
    this.s.fiaschetta.premio(1);
  }

  /** Sorsi massimi n (da 3 a 6): dà il Calice riverso del livello che serve (+1 sorso per livello), o lo toglie. */
  sorsiMassimi(n: number): void {
    this.s.percorso.passivi.lacrimaDiLumen = Math.max(0, Math.min(3, n - FIASCHETTA.sorsi));
  }

  /** Beve un sorso subito; restituisce se ha bevuto. */
  bevi(): boolean {
    return this.s.fiaschetta.bevi();
  }

  /** Dà salute in più (Falce al potenziale) fino al tetto: per vedere il tratto in fondo alla barra e come assorbe i colpi. */
  salutePiu(): void {
    this.s.extra = POTENZIALI.falce.tetto * this.s.saluteMassima;
  }

  grazia(): void {
    this.s.iniziaGrazia();
  }

  /** Un colpo da 10 al Lampionaio, anche in Quiete: si vede l'animazione hurt (non uccide: lascia almeno 1 di salute). */
  ferita(): void {
    this.s.ferisci(Math.min(10, Math.max(0, this.s.salute - 1)), true);
  }

  /** Il Lampionaio cade adesso (anche se è immortale): si vede l'animazione death, poi «Sei caduto». */
  cadi(): void {
    this.s.immortale = false;
    this.s.ferisci(this.s.salute, true);
  }

  /** Rinascita del Ricaduto: true = sempre, false = mai, null = la probabilità normale. */
  rinascita(v: boolean | null): void {
    this.s.nemici.rinascitaForzata = v;
  }

  /** Sposta il Lampionaio di (dx, dy) pixel, dentro i muri (per le prove della schivata). */
  sposta(dx: number, dy: number): void {
    const a = areaCamminabile();
    this.s.x = Math.min(a.x1, Math.max(a.x0, this.s.x + dx));
    this.s.y = Math.min(a.y1, Math.max(a.y0, this.s.y + dy));
  }

  /** Secondi al prossimo attacco di un nemico in avviso (Infinity se nessuno sta preparando un attacco). */
  prossimoAttacco(): number {
    const n = this.s.nemici;
    let t = Infinity;
    for (let i = 0; i < n.numero; i++) if (n.stato[i] === STATO.avviso) t = Math.min(t, n.tempo[i]);
    return t;
  }

  /** Quanti nemici sono a terra in attesa di rialzarsi. */
  aTerra(): number {
    const n = this.s.nemici;
    let k = 0;
    for (let i = 0; i < n.numero; i++) if (n.stato[i] === STATO.aTerra) k++;
    return k;
  }

  /** Il pannello del Laboratorio tiene ferma la stanza finché è aperto. */
  ferma(si: boolean): void {
    this.s.pausaLab = si;
    if (si) this.s.anims.pauseAll();
    else if (!this.s.fermo()) this.s.anims.resumeAll();
  }

  /** Chiede un colpo della Lanterna in una direzione, o automatico (nemico più vicino, se no dove guarda). Parte a stanza in corso. */
  attacca(d: DirezioneColpo): void {
    if (d === 'auto') this.s.attacco.automatico();
    else this.s.attacco.verso(d === 'destra' ? 1 : d === 'sinistra' ? -1 : 0, d === 'giu' ? 1 : d === 'su' ? -1 : 0);
  }

  /** Mostra o nasconde la linea invisibile al centro dello schermo che divide i joystick. */
  linea(si: boolean): void {
    this.s.lineaJoystick.hidden = !si;
  }

  lineaVisibile(): boolean {
    return !this.s.lineaJoystick.hidden;
  }

  /** Porta il Lampionaio in un punto della stanza: al centro, contro un muro o nell'angolo in alto a sinistra. */
  vai(dove: PuntoStanza): void {
    const a = areaCamminabile(), cx = Math.round(MISURA.larghezza / 2), cy = Math.round(MISURA.altezza / 2);
    const punti: Record<PuntoStanza, [number, number]> = {
      centro: [cx, cy], alto: [cx, a.y0], basso: [cx, a.y1], sinistra: [a.x0, cy], destra: [a.x1, cy], angolo: [a.x0, a.y0],
    };
    [this.s.x, this.s.y] = punti[dove];
  }

  /** La cripta disegnata o il disegno del codice di prima (per confrontarli). */
  arteStanza(codice: boolean): void {
    ARTE_STANZA.codice = codice;
    creaStanza(this.s, this.s.semeStanza(this.s.percorso.corrente + 1));
    this.s.porte.ridisegna();
  }

  /** Ogni stanza doppia come l'arena del Campanaro (18/11): si rientra subito nella stanza in cui si è, per vederla. */
  doppiaOvunque(si: boolean): void {
    DOPPIA_LAB.ovunque = si;
    this.vaiAllaStanza(this.s.percorso.corrente);
  }

  /** Il LAB rende doppia ogni stanza. */
  get doppia(): boolean {
    return DOPPIA_LAB.ovunque;
  }

  /** Altre lastre e altri pezzi della facciata, a caso. */
  altreLastre(): void {
    creaStanza(this.s, (Math.random() * 2147483647) >>> 0);
  }

  /** Urna, giara e lanterna qui accanto, a sinistra del Lampionaio. */
  rompibiliAccanto(): void {
    const a = areaCamminabile();
    ROMPIBILI.tipi.forEach((_, n) => this.s.rompibili.rompibili.piazza(n, Math.max(a.x0 + 20, this.s.x - 80 - n * 60), this.s.y));
  }

  rompiVicino(): void {
    this.s.rompibili.rompibili.rompiVicino(this.s.x, this.s.y);
  }

  /** Via i rompibili della stanza e altri, disposti a caso lungo i muri. */
  nuoviRompibili(): void {
    this.s.rompibili.nuovaStanza((Math.random() * 2147483647) >>> 0);
  }

  /** La prossima urna rotta lascia di sicuro un frammento (anche prima della prima alba vinta). */
  frammentoSicuro(): void {
    this.s.rompibili.forzaFrammento = true;
  }

  /** Un pezzo del mosaico, subito: al terzo parte il Bagliore. */
  frammento(): void {
    this.s.rompibili.frammento();
  }

  bagliore(): void {
    this.s.rompibili.iniziaBagliore();
  }

  rompibili(): { interi: number; cera: number; frammenti: number; caduti: number; bagliore: number; codice: boolean } {
    const r = this.s.rompibili;
    return { interi: r.rompibili.interi(), cera: r.cera, frammenti: r.frammenti, caduti: r.frammentiCaduti, bagliore: r.bagliore, codice: ARTE_STANZA.codice };
  }

  // ——— Mosaici e Vetrate (19/11) ———

  /** Lo stato dei mosaici: salvati (Vetrate accese, cadute) e della Veglia (mosaico cercato, doni dei mosaici in gioco). */
  mosaici(): { vetrate: number; cadute: number; aperti: boolean; cercato: string; inGioco: number; nuova: string; ceri: number; bruciature: number; curaMano: number } {
    const s = carica(), r = this.s.rompibili;
    return {
      vetrate: s.mosaici, cadute: s.caduteStanze, aperti: r.mosaiciAperti, cercato: MOSAICI_STANZE[r.indiceMosaico].nome,
      inGioco: this.s.percorso.mosaici, nuova: this.s.vetrataNuova, ceri: this.s.percorso.ceri,
      bruciature: this.s.nemici.bruciature, curaMano: Math.round(this.s.curaMano),
    };
  }

  /** n Vetrate accese (salvate): i loro doni escono subito nelle carte di questa Veglia, e si cerca il mosaico dopo. */
  vetrate(n: number): void {
    const s = carica();
    s.mosaici = Math.max(0, Math.min(MOSAICI_STANZE.length, n));
    if (s.mosaici > 0) s.caduteStanze = Math.max(s.caduteStanze, MOSAICI.cadute);
    salva(s);
    this.s.percorso.mosaici = s.mosaici;
    this.s.vetrataNuova = '';
    this.s.rompibili.mosaiciAperti = s.caduteStanze >= MOSAICI.cadute;
    this.s.rompibili.scegliMosaico(Math.min(s.mosaici, MOSAICI_STANZE.length - 1));
  }

  /** Azzera Vetrate e cadute: come la prima Veglia di sempre (le urne non hanno frammenti). */
  azzeraVetrate(): void {
    const s = carica();
    s.mosaici = 0;
    s.caduteStanze = 0;
    salva(s);
    this.vetrate(0);
  }

  /** Le urne hanno frammenti anche senza essere mai caduti (segna una caduta). */
  apriMosaici(): void {
    const s = carica();
    s.caduteStanze = Math.max(s.caduteStanze, MOSAICI.cadute);
    salva(s);
    this.s.rompibili.mosaiciAperti = true;
  }

  /** I pezzi che mancano al mosaico, subito: si completa (Vetrata accesa la prima volta, altrimenti Cera). */
  completaMosaico(): void {
    const r = this.s.rompibili;
    for (let k = r.frammenti; k < FRAMMENTI.perReliquiario; k++) r.frammento();
  }

  /** Porta un dono dei mosaici al livello l (0 = toglierlo), anche se la sua Vetrata è spenta. */
  donoMosaico(id: IdDono, l: number): void {
    this.s.percorso.passivi[id] = Math.max(0, Math.min(3, l));
    if (id === 'ultimoCero') this.s.percorso.ceri = Math.min(this.s.percorso.ceri, 3 * this.s.percorso.passivi.ultimoCero);
  }

  /** Ultimo cero: accende n ceri (fino al massimo del dono). */
  ceri(n: number): void {
    this.s.percorso.ceri = Math.max(0, Math.min(3 * this.s.percorso.passivi.ultimoCero, n));
  }

  // ——— Il Mondo 1 completo (4/12): Reliquiario, stanze d'élite, Lacrime e Sosta, Rosario, Seconda candela ———

  /** Lo stato del Mondo 1 per la scheda del LAB. */
  mondo(): { lacrime: number; elite: number; eliteRipulite: number; qui: boolean; amuleti: string[]; grani: string; peccato: boolean; candela: string; pegno: string; rimescolate: number } {
    const s = this.s, p = s.percorso, st = s.mappa.stanze;
    return {
      lacrime: Math.floor(s.rompibili.lacrime), elite: st.filter((x) => x.elite).length, eliteRipulite: st.filter((x) => x.elite && x.ripulita).length,
      qui: p.qui.elite, amuleti: p.amuleti.map((id) => `${AMULETI.find((a) => a.id === id)!.nome}${p.ha(id) ? '' : ' (spento)'}`),
      grani: `${p.graniUsati()}/${ROSARIO_STANZE.grani}`, peccato: p.peccato,
      candela: !p.secondaCandela ? 'spenta' : p.secondaCandelaUsata ? 'già usata' : 'pronta', pegno: p.pegno || 'nessuno', rimescolate: s.doni.rimaste,
    };
  }

  /** Va nella stanza d'élite più vicina non ancora ripulita (o nella prima). */
  vaiAllElite(): void {
    const st = this.s.mappa.stanze;
    let i = st.findIndex((x) => x.elite && !x.ripulita);
    if (i < 0) i = st.findIndex((x) => x.elite);
    if (i >= 0) this.vaiAllaStanza(i);
  }

  /** Apre un Reliquiario adesso. */
  reliquiario(): void {
    this.s.reliquiarioLab();
  }

  /** +n Lacrime di Lumen. */
  lacrime(n: number): void {
    this.s.rompibili.lacrime += n;
  }

  /** Apre il negozio della Sosta, ovunque si sia. */
  negozio(): void {
    this.s.negozioLab();
  }

  /** Dà un amuleto (acceso), o lo toglie se c'è già. */
  amuleto(id: IdAmuleto): void {
    const p = this.s.percorso, k = p.amuleti.indexOf(id);
    if (k >= 0) {
      p.amuleti.splice(k, 1);
      const j = p.amuletiSpenti.indexOf(id);
      if (j >= 0) p.amuletiSpenti.splice(j, 1);
    } else p.amuleti.push(id);
    this.s.cambiaLuce();
  }

  /** Accende o spegne la Seconda candela per questa Veglia (e la rende di nuovo pronta). */
  secondaCandela(): void {
    const p = this.s.percorso;
    p.secondaCandela = !p.secondaCandela;
    p.secondaCandelaUsata = false;
  }

  /** Il Pegno di questa Veglia (vale per gli Echi d'inizio non ancora offerti). */
  pegno(aff: IdAffinita | ''): void {
    this.s.percorso.pegno = aff;
  }

  /** +1 rimescolata. */
  rimescolata(): void {
    this.s.doni.aggiungiRimescolate(1);
  }
}
