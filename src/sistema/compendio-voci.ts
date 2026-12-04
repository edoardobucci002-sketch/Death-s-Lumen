/*
 * Le voci del Compendio (la wiki dentro il gioco, tappa del 4/12): una per ogni cosa del gioco a stanze, costruite qui dai dati
 * di src/data mentre il gioco gira. Così i numeri delle schede sono sempre quelli veri: cambia un numero nei dati e cambia
 * anche la sua scheda. Le parole scritte a mano (glossario, meccaniche, frasi dei nemici) stanno in src/data/compendio.ts.
 * Non ci sono numeri di bilanciamento qui: solo come si leggono i dati e come si scrivono per chi gioca.
 */
import { NEMICI_MONDO1 } from '../data/nemici-mondo1';
import { BASE, PERSONAGGI } from '../data/personaggi';
import { ABILITA } from '../data/abilita';
import { ECHI_STANZE, LANTERNA_STANZE, POTENZIALI } from '../data/armi-stanze';
import { MOLTIPLICA_CRITICO, PASSIVI, SPECCHIO_STANZE, effettoDono, ricaricaDono, type Passivo } from '../data/doni';
import { LIVELLO_ARMA_UNIONE_STANZE, UNIONI_STANZE } from '../data/unioni-stanze';
import { GRADI, gradoDi, type IdGrado } from '../data/rarita';
import { AFFINITA_ARMI, DEVOZIONE, REAZIONI, STATI, STATI_CERTI, type IdAffinita } from '../data/stati';
import { ABILITA_STANZA, ATTACCO, COMBATTIMENTO_STANZA, FIASCHETTA_STANZA, GRAZIA_STANZA, NEMICI_STANZA, PERCORSO } from '../data/stanze';
import { CAMPANARO } from '../data/campanaro';
import { SETH } from '../data/seth';
import { DONI_MOSAICI, MOSAICI, MOSAICI_STANZE } from '../data/mosaici';
import { FRAMMENTI, ROMPIBILI, ROMPIBILI_STANZE } from '../data/rompibili';
import { MAPPA, STANZE_SPECIALI } from '../data/mappa';
import { FIASCHETTA } from '../data/sopravvivenza';
import { CAMPI_GLOSSARIO, nomeCampo, rigaLivello } from '../data/glossario';
import { CATEGORIE, GLOSSARIO, MECCANICHE, NEMICI_TESTI, type IdCategoria } from '../data/compendio';
import { AMULETI_STANZE, ELITE_STANZE, LACRIME, RELIQUIARIO_STANZE, ROSARIO_STANZE, SOSTA } from '../data/ricompense';
import { AMULETI } from '../data/rosario';
import { CERA_STANZE, CERI_STANZE, PEGNO, SECONDA_CANDELA } from '../data/meta';

export interface Voce {
  id: string;
  categoria: IdCategoria;
  nome: string;
  sprite?: { chiave: string; tag: string[] }; // animato (TelaAnimata); il primo tag che esiste
  sottotitolo?: string; // tipo, affinità, grado…
  apertura?: string; // la frase in corsivo in cima
  testo?: string;
  righe: [string, string][];
  tabella?: { titolo: string; testa: string[]; righe: string[][] };
  alias?: string[]; // altre parole che portano qui (collegamenti)
}

const num = (v: number): string => String(Math.round(v * 100) / 100).replace('.', ',');
const pc = (v: number): string => `${num(Math.round(v * 1000) / 10)}%`;
const s = (v: number): string => `${num(v)} s`;
const danno = (a: number, b?: number): string => (b !== undefined && b !== a ? `${num(a)}–${num(b)}` : num(a));
const contatto = (c: readonly number[]): string => `${danno(c[0], c[1])} danno a chi lo tocca`;

const NOMI_AFF: Record<IdAffinita, string> = { luce: 'Luce', sacro: 'Sacro', ombra: 'Ombra', terra: 'Terra' };
const STATO_AFF: Record<IdAffinita, string> = { luce: 'Abbagliato', sacro: 'Consacrato', ombra: 'Maledetto', terra: 'Sepolto' };
const MEDAGLIONE: Record<IdAffinita, string> = { luce: 'Porta_Luce', sacro: 'Porta_Sacro', ombra: 'Porta_Ombra', terra: 'Porta_Terra' };
const ARMI = [LANTERNA_STANZE, ...ECHI_STANZE];
const DONI = PASSIVI.filter((d) => (PERCORSO.doniAttivi as readonly string[]).includes(d.id) || d.soloStanze);
const nomeArma = (id: string): string => ARMI.find((a) => a.id === id)?.nome ?? id;
const nomeDono = (id: string): string => PASSIVI.find((d) => d.id === id)?.nome ?? id;
const nomeGrado = (g: IdGrado): string => GRADI[g].nome;
const affinitaDi = (id: string): IdAffinita => (AFFINITA_ARMI as Record<string, IdAffinita>)[id];

/** Come si legge l'effetto di un dono a un livello, per chi gioca (solo le parole: i numeri vengono dai dati). */
function effettoDi(d: Passivo, l: number): string {
  if (d.id === 'clessidra') return `ricarica −${pc(1 - ricaricaDono(d, l))}`;
  if (d.id === 'specchio') return `+${SPECCHIO_STANZE.colpi[l - 1]} colpi a ogni arma, al ${pc(SPECCHIO_STANZE.danno[l - 1])} del danno`;
  const v = effettoDono(d, l);
  const M = DONI_MOSAICI;
  const parole: Record<string, () => string> = {
    cuoreDiCera: () => `+${num(v)} salute massima`, saleNero: () => `+${pc(v)} danno`, stoppinoLungo: () => `+${pc(v)} area`,
    aliDiFalena: () => `+${pc(v)} velocità`, erbeAmare: () => `+${num(v)} salute al secondo`, scudoDiFerro: () => `−${pc(v)} danno subito`,
    ceraVotiva: () => `+${pc(v)} durata di zone e stati`, chiodoDiBara: () => `+${pc(v)} probabilità di colpo critico`,
    lacrimaDiLumen: () => `+${num(v)} sorsi della fiaschetta`, campanellaDArgento: () => `+${s(v)} per la schivata perfetta`,
    fiammaCustodita: () => `+${pc(v)} danno ai nemici entro ${M.fiamma.raggio} px`, ultimoCero: () => `fino a ${num(v)} ceri, +${pc(M.cero.danno)} danno ciascuno`,
    braceNelPetto: () => `${num(v)} danno ogni ${s(M.brace.ogni)} ai vicini`, manoTesa: () => `cura ${num(v)} salute a ogni schivata perfetta`,
    coronaIncrinata: () => `+${pc(v)} danno ai capi, +${pc(M.corona.subito)} danno subito da loro`,
  };
  return parole[d.id]?.() ?? num(v);
}

/** La tabella dei livelli di un'arma: danno, poi i campi del glossario che cambiano, poi «cosa cambia». */
function tabellaLivelli(arma: (typeof ARMI)[number]): Voce['tabella'] {
  const livelli = arma.livelli as unknown as Record<string, unknown>[];
  const campi = Object.keys(CAMPI_GLOSSARIO).filter((k) => k !== 'danno' && livelli.some((l) => typeof l[k] === 'number'))
    .filter((k) => !(livelli.every((l) => l[k] === livelli[0][k]) && ((livelli[0][k] as number) === 0 || (livelli[0][k] as number) >= 99)));
  const testa = ['Liv', 'Danno', ...campi.map((k) => nomeCampo(k, livelli[0]) + (CAMPI_GLOSSARIO[k].unita ? ` (${CAMPI_GLOSSARIO[k].unita!.trim()})` : '')), 'Cosa cambia'];
  const righe = livelli.map((l, i) => [
    `${i + 1}${l.potenziale ? ' ★' : ''}`,
    danno(l.danno as number, l.dannoMassimo as number),
    ...campi.map((k) => (typeof l[k] === 'number' ? num(l[k] as number) : '')),
    (l.testo as string) || (i > 0 ? rigaLivello(livelli[i - 1], l) : ''),
  ]);
  return { titolo: 'Livelli', testa, righe };
}

/** Tutte le voci del Compendio, nell'ordine delle categorie. */
export function creaVoci(): Voce[] {
  const voci: Voce[] = [];
  const v = (x: Voce): void => { voci.push(x); };

  // ——— Personaggio ———
  const p = PERSONAGGI[0];
  const ab = ABILITA[p.abilita], A = ABILITA_STANZA;
  v({
    id: 'personaggio-lampionaio', categoria: 'personaggio', nome: p.nome, sprite: { chiave: p.sprite, tag: ['idle'] },
    sottotitolo: `Affinità ${NOMI_AFF.luce} · ${p.motto}`, apertura: p.citazione, testo: p.biografia,
    righe: [
      ['Salute', num(BASE.salute + p.salute)],
      ['Velocità', `${num(Math.round(BASE.velocita * (1 + p.velocita)))} px/s (+${pc(p.velocita)})`],
      ['Arma', `${LANTERNA_STANZE.nome}, a tasto`], ['Abilità', ab.nome],
      ['Quiete', `${s(COMBATTIMENTO_STANZA.quiete)} senza danni dopo un colpo`],
      ['Esclusiva', 'solo lui accende le candele della Porta delle candele'],
    ],
  });
  v({
    id: 'abilita-cerchio', categoria: 'personaggio', nome: ab.nome, sprite: { chiave: ab.icona, tag: ['idle'] },
    sottotitolo: `Abilità del ${p.nome} · ${NOMI_AFF.luce}`, apertura: 'Un grande colpo quando si accende, poi il cerchio ti segue, rallenta e abbaglia.',
    testo: `Non si ricarica col tempo: si carica solo con i colpi della Lanterna a segno. Quando l'anello intorno al tasto è pieno, usalo (Spazio su computer).`,
    righe: [
      ['Si carica', `con ${A.colpi} colpi della Lanterna a segno (un colpo conta 1 anche se prende più nemici)`],
      ['Colpo all\'accensione', `${danno(A.colpo.danno, A.colpo.dannoMassimo)} danno`],
      ['Poi', `abbaglia ogni ${s(A.ritmo)}`], ['Durata', s(ab.durata)], ['Area', `${num(ab.raggio)} px, intorno a te`], ['Rallenta', pc(ab.rallenta)],
      ['Stato', STATO_AFF.luce],
    ],
  });

  // ——— Armi ed Echi ———
  for (const arma of ARMI) {
    const aff = affinitaDi(arma.id), u = UNIONI_STANZE.find((x) => x.arma === arma.id);
    const lanterna = arma.id === LANTERNA_STANZE.id;
    const righe: [string, string][] = [
      ['Tipo', lanterna ? 'arma iniziale, a tasto' : 'Eco: colpisce da solo'],
      ['Affinità', `${NOMI_AFF[aff]}: lascia ${STATO_AFF[aff]}`],
      ['Rarità', nomeGrado(gradoDi(arma.id))],
    ];
    if (lanterna) righe.push(['Mira', `il nemico più vicino entro ${num(ATTACCO.miraMassima)} px, o dove trascini`]);
    if (u) righe.push(['Unione', `${u.nome}, con ${nomeDono(u.dono)} al massimo`]);
    const pot = (POTENZIALI as Record<string, Record<string, number>>)[arma.id];
    v({
      id: `arma-${arma.id}`, categoria: 'armi', nome: arma.nome, sprite: { chiave: arma.icona, tag: ['idle'] },
      sottotitolo: `${lanterna ? 'Arma' : 'Eco'} · ${NOMI_AFF[aff]} · ${nomeGrado(gradoDi(arma.id))}`,
      apertura: arma.livelli[0].testo, righe, tabella: tabellaLivelli(arma),
      testo: pot ? 'Il livello 5 (★) è il Potenziale: aggiunge l\'effetto scritto nella sua riga.' : undefined,
      alias: arma.id === 'lamaDiLuce' ? ['Abbacinio'] : undefined,
    });
  }

  // ——— Doni ———
  for (const d of DONI) {
    const u = UNIONI_STANZE.find((x) => x.dono === d.id), m = MOSAICI_STANZE.find((x) => x.dono === d.id);
    const righe: [string, string][] = [['Rarità', nomeGrado(gradoDi(d.id))], ['Al massimo', effettoDi(d, d.massimo)]];
    righe.push(['Si trova', m ? `nelle carte, dopo aver completato il mosaico ${m.nome}` : 'nelle carte, dalle porte del dono']);
    if (u) righe.push(['Unione', `${u.nome}, con ${nomeArma(u.arma)} al livello ${LIVELLO_ARMA_UNIONE_STANZE}`]);
    v({
      id: `dono-${d.id}`, categoria: 'doni', nome: d.nome, sprite: { chiave: d.icona, tag: ['idle'] },
      sottotitolo: `Dono · ${nomeGrado(gradoDi(d.id))}`, apertura: d.id === 'specchio' ? SPECCHIO_STANZE.righe[0] : d.testo, righe,
      tabella: { titolo: 'Livelli', testa: ['Liv', 'Effetto'], righe: Array.from({ length: d.massimo }, (_, i) => [String(i + 1), effettoDi(d, i + 1)]) },
    });
  }

  // ——— Unioni ———
  for (const u of UNIONI_STANZE) {
    const arma = ARMI.find((a) => a.id === u.arma);
    v({
      id: `unione-${u.id}`, categoria: 'unioni', nome: u.nome, sprite: arma ? { chiave: arma.icona, tag: ['idle'] } : undefined,
      sottotitolo: `Unione · ${NOMI_AFF[affinitaDi(u.arma)]}`, apertura: u.testo,
      righe: [
        ['Arma', `${nomeArma(u.arma)} al livello ${LIVELLO_ARMA_UNIONE_STANZE} o più`], ['Dono', `${nomeDono(u.dono)} al massimo`],
        ['Come arriva', 'alla stanza ripulita dopo, tra le carte c\'è la carta Unione in più (anche nel forziere del tesoro); se non la prendi, ritorna'],
      ],
    });
  }

  // ——— Rarità ———
  for (const [id, g] of Object.entries(GRADI) as [IdGrado, (typeof GRADI)[IdGrado]][]) {
    v({
      id: `rarita-${id}`, categoria: 'rarita', nome: g.nome, sottotitolo: `Rarità · ${pc(g.probabilita)} delle carte`,
      apertura: id === 'ardente' ? 'Il bordo della carta pulsa.' : undefined,
      righe: [
        ['Probabilità', `${pc(g.probabilita)} per carta`],
        ['Armi ed Echi', ARMI.filter((a) => gradoDi(a.id) === id).map((a) => a.nome).join(', ') || '—'],
        ['Doni', DONI.filter((d) => gradoDi(d.id) === id).map((d) => d.nome).join(', ') || '—'],
      ],
    });
  }

  // ——— Affinità, stati, reazioni ———
  v({
    id: 'stati-affinita', categoria: 'stati', nome: 'Affinità', apertura: 'Luce, Sacro, Ombra, Terra.',
    testo: `Ogni arma ha un'affinità e ogni colpo lascia il suo stato sul nemico per ${s(STATI.durata)}. Le porte delle stanze mostrano un'affinità: dietro, le carte daranno Echi e livelli di quell'affinità.`,
    righe: (Object.keys(NOMI_AFF) as IdAffinita[]).map((a) => [NOMI_AFF[a], `lascia ${STATO_AFF[a]} · ${ARMI.filter((x) => affinitaDi(x.id) === a).map((x) => x.nome).join(', ') || '—'}`]),
  });
  const D = DEVOZIONE;
  const statiSchede: { nome: string; aff: IdAffinita; testo: string; dev: string }[] = [
    { nome: 'Abbagliato', aff: 'luce', testo: `subisce +${pc(STATI.abbagliato.danno)} di danno`, dev: D.abbagliato.map(pc).join(' / ') },
    { nome: 'Consacrato', aff: 'sacro', testo: `va più lento del ${pc(STATI.consacrato.lento)}`, dev: D.consacrato.map(pc).join(' / ') },
    { nome: 'Maledetto', aff: 'ombra', testo: `perde il ${pc(STATI.maledetto.perSecondo)} della salute massima al secondo (danno nel tempo)`, dev: D.maledetto.map(pc).join(' / ') },
    { nome: 'Sepolto', aff: 'terra', testo: `resta fermo ${s(STATI.sepolto.fermo)}, poi per ${s(STATI.sepolto.pausa)} non può esserlo di nuovo`, dev: D.sepolto.map(s).join(' / ') },
  ];
  for (const st of statiSchede) {
    v({
      id: `stato-${st.aff}`, categoria: 'stati', nome: st.nome, sprite: { chiave: `Simbolo_${st.nome}`, tag: ['idle'] },
      sottotitolo: `Stato · ${NOMI_AFF[st.aff]}`, apertura: `Il nemico ${st.testo}.`,
      righe: [['Lo lasciano', ARMI.filter((x) => affinitaDi(x.id) === st.aff).map((x) => x.nome).join(', ') || '—'], ['Dura', st.aff === 'terra' ? 'vedi sopra' : s(STATI.durata)], ['Devozione', `con 1 / 2 / 3 armi di ${NOMI_AFF[st.aff]}: ${st.dev}`]],
    });
  }
  const R = REAZIONI;
  const reazioni: { nome: string; stati: string; testo: string }[] = [
    { nome: 'Eclissi', stati: 'Abbagliato + Maledetto', testo: `esplode intorno al nemico: ${pc(STATI_CERTI.eclissi.parte)} della sua salute massima, area ${R.eclissi.raggio} px; sui capi il doppio del colpo che la fa scattare` },
    { nome: 'Rivelazione', stati: 'Abbagliato + Consacrato', testo: `il nemico lascia ${R.rivelazione.anime} volte le anime` },
    { nome: 'Esorcismo', stati: 'Consacrato + Maledetto', testo: `dal nemico partono ${STATI_CERTI.esorcismo.fiammelle} fiammelle che inseguono i vicini, ognuna al ${pc(STATI_CERTI.esorcismo.colpo)} del colpo` },
    { nome: 'Interramento', stati: 'Sepolto + qualsiasi altro', testo: `fermo ${s(R.interramento.fermo)} e +${pc(R.interramento.danno)} di danno subito` },
  ];
  v({
    id: 'stati-reazioni', categoria: 'stati', nome: 'Reazioni', apertura: 'Due stati diversi sullo stesso nemico si consumano e fanno una reazione.',
    testo: `Dopo una reazione, lo stesso nemico non reagisce di nuovo per ${s(STATI_CERTI.quiete)}. Con la Devozione le reazioni diventano più forti (× ${D.reazione.map(num).join(' / ')}).`,
    righe: reazioni.map((r) => [r.nome, `${r.stati}: ${r.testo}`]),
  });
  for (const r of reazioni) v({ id: `reazione-${r.nome.toLowerCase()}`, categoria: 'stati', nome: r.nome, sottotitolo: `Reazione · ${r.stati}`, apertura: r.testo.charAt(0).toUpperCase() + r.testo.slice(1) + '.', righe: [['Stati', r.stati]] });

  // ——— Nemici e capi ———
  const N = NEMICI_STANZA, Ri = N.ricaduto, Ca = N.cantore;
  v({
    id: 'nemico-ricaduto', categoria: 'nemici', nome: 'Ricaduto', alias: ['Ricaduti'], sprite: { chiave: Ri.sprite, tag: ['walk', 'idle'] },
    sottotitolo: 'Nemico · da vicino', apertura: NEMICI_TESTI.ricaduto,
    righe: [
      ['Salute', num(Ri.salute)], ['Velocità', `${num(Ri.velocita)} px/s`], ['Contatto', contatto(Ri.contatto)],
      ['Graffio', `${num(Ri.graffio.danno)} danno, spicchio di ${num(Ri.graffio.ampiezza)}° profondo ${num(Ri.graffio.raggio)} px`],
      ['Avviso', `si ferma a ${num(Ri.portata)} px e carica per ${s(Ri.avviso)} (spicchio rosso)`], ['Dopo il graffio', `fermo ${s(Ri.recupero)}`],
      ['Si rialza', `${pc(Ri.rinascita.probabilita)} delle volte, con il ${pc(Ri.rinascita.salute)} della salute, una volta sola`],
      ['Come batterlo', 'esci dallo spicchio all\'ultimo istante (Grazia) e colpisci mentre è fermo'],
    ],
  });
  v({
    id: 'nemico-cantore', categoria: 'nemici', nome: 'Cantore', alias: ['Cantori'], sprite: { chiave: Ca.sprite, tag: ['walk', 'idle'] },
    sottotitolo: 'Nemico · da lontano', apertura: NEMICI_TESTI.cantore,
    righe: [
      ['Salute', num(Ca.salute)], ['Velocità', `${num(Ca.velocita)} px/s`], ['Contatto', contatto(Ca.contatto)],
      ['Distanza', `resta tra ${num(Ca.distanza.minima)} e ${num(Ca.distanza.massima)} px; canta entro ${num(Ca.portata)} px`],
      ['Avviso', `${s(Ca.avviso)} (linea arancione a terra)`], ['Ricarica', `${s(Ca.ricarica)} tra un canto e l'altro`],
      ['Grumo', `${num(Ca.grumo.danno)} danno, ti insegue per ${s(Ca.grumo.ricerca)}`],
      ['Pozza di cera', `${num(N.pozza.danno)} danno, resta ${s(N.pozza.durata)}`],
      ['Come batterlo', `fatti sfiorare dal grumo entro ${num(GRAZIA_STANZA.sfioro)} px senza farti toccare (Grazia), poi raggiungilo`],
    ],
  });
  // i nemici nuovi del Mondo 1 (4/12)
  const Pb = NEMICI_MONDO1.portabara, Sp = NEMICI_MONDO1.spargicenere, Pr = NEMICI_MONDO1.prefica;
  v({
    id: 'nemico-portabara', categoria: 'nemici', nome: 'Portabara', alias: ['Portabara'], sprite: { chiave: Pb.sprite, tag: ['walk', 'idle'] },
    sottotitolo: 'Nemico · carica', apertura: NEMICI_TESTI.portabara,
    righe: [
      ['Salute', num(Pb.salute)], ['Velocità', `${num(Pb.velocita)} px/s, in carica ${num(Pb.carica.velocita)} px/s`], ['Contatto', contatto(Pb.contatto)],
      ['Carica', `da ${num(Pb.carica.minima)} a ${num(Pb.carica.massima)} px da te; ${num(Pb.carica.danno)} danno`],
      ['Avviso', `${s(Pb.carica.avviso)} (striscia rossa larga ${num(Pb.carica.larghezza)} px fino al muro)`], ['Ricarica', `${s(Pb.carica.ricarica)} tra una carica e l'altra`],
      ['Stordito', `${s(Pb.carica.stordito)} se sbatte contro il muro o un'urna`],
      ['D\'élite', `dopo la prima carica ne fa subito una seconda (avviso ${s(Pb.elite.seconda)})`],
      ['Come batterlo', 'esci di lato dalla striscia all\'ultimo istante (Grazia), con un muro alle spalle: stordito non si difende'],
    ],
  });
  v({
    id: 'nemico-spargicenere', categoria: 'nemici', nome: 'Spargicenere', alias: ['Spargicenere'], sprite: { chiave: Sp.sprite, tag: ['walk', 'idle'] },
    sottotitolo: 'Nemico · da lontano', apertura: NEMICI_TESTI.spargicenere,
    righe: [
      ['Salute', num(Sp.salute)], ['Velocità', `${num(Sp.velocita)} px/s`], ['Contatto', contatto(Sp.contatto)],
      ['Distanza', `resta tra ${num(Sp.distanza.minima)} e ${num(Sp.distanza.massima)} px; lancia entro ${num(Sp.portata)} px`],
      ['Cenere', `${Sp.cerchi.quanti} cerchi in fila sulla tua strada, ${num(Sp.cerchi.danno)} danno`],
      ['Avviso', `${s(Sp.avviso)} (cerchi arancioni a terra)`], ['Ricarica', `${s(Sp.ricarica)} tra un lancio e l'altro`],
      ['Braci', `${num(Sp.braci.danno)} danno, restano ${s(Sp.braci.durata)}`],
      ['D\'élite', `${Sp.elite.cerchi} cerchi`],
      ['Come batterla', 'esci di lato dalla fila dei cerchi all\'ultimo istante (Grazia), poi raggiungila'],
    ],
  });
  v({
    id: 'nemico-prefica', categoria: 'nemici', nome: 'Prefica', alias: ['Prefiche'], sprite: { chiave: Pr.sprite, tag: ['walk', 'idle'] },
    sottotitolo: 'Nemico · protegge', apertura: NEMICI_TESTI.prefica,
    righe: [
      ['Salute', num(Pr.salute)], ['Velocità', `${num(Pr.velocita)} px/s`], ['Contatto', contatto(Pr.contatto)],
      ['Filo', `lega un nemico entro ${num(Pr.portata)} px; si spezza oltre ${num(Pr.rottura)} px`],
      ['Velo', `chi è legato prende il ${pc(1 - Pr.riduzione)} del danno (anello viola ai piedi)`],
      ['D\'élite', `lega ${Pr.elite.fili} nemici`],
      ['Come batterla', 'girale intorno al nemico che protegge e battila per prima'],
    ],
  });
  const K = CAMPANARO;
  v({
    id: 'capo-campanaro', categoria: 'nemici', nome: K.nome, alias: ['Campanaro'], sprite: { chiave: K.sprite, tag: ['walk', 'idle'] },
    sottotitolo: 'Mini-boss del Mondo 1', apertura: NEMICI_TESTI.campanaro,
    righe: [
      ['Dove', 'una stanza doppia, a metà strada tra l\'ingresso e il capo del Mondo'],
      ['Salute', num(K.salute)], ['Contatto', contatto(K.contatto)],
      ['Rintocco', `cerchio di ${num(K.rintocco.raggio)} px intorno a lui, avviso ${s(K.rintocco.avviso)}, ${num(K.rintocco.danno)} danno`],
      ['Carica', `corre in linea retta (avviso ${s(K.carica.avviso)}), ${num(K.carica.danno)} danno; se sbatte contro il muro resta stordito ${s(K.carica.stordito)}`],
      ['Fase 2', `sotto il ${pc(K.fase2.soglia)} della salute attacca più in fretta, aggiunge l'Anello (fino a ${num(K.anello.raggio)} px, ${num(K.anello.danno)} danno) e la Chiamata (${K.chiamata.ricaduti} Ricaduti)`],
      ['Premio', `${K.premio.sorsi} sorso della fiaschetta, ${K.premio.cera} Cera e la chiave della porta del capo`],
      ['Come batterlo', 'fallo caricare contro un muro: stordito non si difende'],
    ],
  });
  const Z = SETH;
  v({
    id: 'capo-seth', categoria: 'nemici', nome: Z.nome, alias: ['Seth'], sprite: { chiave: Z.sprite, tag: ['walk', 'idle'] },
    sottotitolo: 'Capo del Mondo 1', apertura: NEMICI_TESTI.seth,
    righe: [
      ['Dove', 'la stanza del capo, dopo la Sosta: entrato, le porte si chiudono'],
      ['Salute', num(Z.salute)], ['Contatto', contatto(Z.contatto)],
      ['Falciata', `spicchio di ${num(Z.falciata.ampiezza)}°, avviso ${s(Z.falciata.avviso)}, ${num(Z.falciata.danno)} danno`],
      ['Falci spettrali', `${Z.falci.quante} falci a ventaglio, avviso ${s(Z.falci.avviso)}, ${num(Z.falci.danno)} danno ciascuna`],
      ['Passo della Morte', `un attacco su ${Z.passoOgni}: un cerchio sotto di te, avviso ${s(Z.passo.avviso)}, ${num(Z.passo.danno)} danno`],
      ['Fase 2', `sotto il ${pc(Z.fase2.soglia)} della salute: più veloce, e ${Z.detriti.quanti} detriti a raggiera da ${num(Z.detriti.danno)} danno`],
      ['Resiste', 'Sepolto e Interramento durano metà; Maledetto toglie un decimo'],
      ['Premio', `${Z.premio.cera} Cera; il Mondo è completato`],
    ],
  });

  // ——— Mappa e stanze ———
  const M = MAPPA, PE = PERCORSO;
  v({
    id: 'mappa-mondo', categoria: 'mappa', nome: 'Mappa del Mondo', apertura: 'Una griglia di stanze che si toccano dai lati: cambia a ogni Veglia.',
    testo: 'In alto a sinistra la minimappa mostra le stanze vicine; nella pausa c\'è la mappa intera. Le stanze già viste hanno il simbolo di quello che contengono.',
    righe: [
      ['Stanze', `da ${M.stanze.minimo} a ${M.stanze.massimo}, compresi ingresso, Campanaro e capo`],
      ['Ingresso', `vuoto, con almeno ${M.porteIngresso} porte aperte; le stanze accanto danno i primi Echi`],
      ['Carte', `${PE.quanteCarte} a ogni stanza ripulita`], ['Ondate', `una ogni ${s(PE.intervallo)}; più lontano dall'ingresso, più nemici`],
      ['Build', `al massimo ${PE.echi} Echi e ${PE.doni} doni, più la Lanterna`],
    ],
  });
  v({ id: 'mappa-affinita', categoria: 'mappa', nome: 'Stanza d\'affinità', sprite: { chiave: MEDAGLIONE.luce, tag: ['idle'] }, apertura: 'Il medaglione sopra la porta mostra un\'affinità.', righe: [['Carte', 'Echi nuovi e livelli degli Echi di quell\'affinità; dalla Luce anche livelli della Lanterna']] });
  v({ id: 'mappa-dono', categoria: 'mappa', nome: 'Stanza del dono', sprite: { chiave: 'Porta_Dono', tag: ['idle'] }, apertura: 'Sopra la porta, il medaglione del dono.', righe: [['Carte', `doni (${DONI.length} possibili)`]] });
  v({ id: 'mappa-tesoro', categoria: 'mappa', nome: 'Tesoro', apertura: 'In un vicolo cieco, dietro una porta chiusa a chiave.', righe: [['Forziere', `${STANZE_SPECIALI.tesoro.carte} carte di grado ${STANZE_SPECIALI.tesoro.gradi.map(nomeGrado).join(' o ')}: camminaci sopra per aprirlo`]] });
  v({ id: 'mappa-sosta', categoria: 'mappa', nome: 'Sosta', apertura: 'L\'ultima stanza prima del capo.', righe: [['Fonte', 'camminaci sopra: riempie la fiaschetta'], ['Altare', 'il negozio: spendi le Lacrime di Lumen'], ...SOSTA.map((x) => [x.nome, `${x.prezzo} Lacrime: ${x.testo.charAt(0).toLowerCase()}${x.testo.slice(1)}`] as [string, string])] });
  v({
    id: 'mappa-elite', categoria: 'mappa', nome: 'Stanza d\'élite', alias: ['élite'], apertura: 'Un teschio rosso sopra il medaglione della porta.',
    testo: 'Dentro i nemici sono più forti e hanno un anello d\'oro ai piedi; arriva un\'ondata in più. Ripulita, dopo le carte della sua ricompensa c\'è un Reliquiario.',
    righe: [['Salute dei nemici', `+${pc(ELITE_STANZE.salute - 1)}`], ['Ondata in più', `${ELITE_STANZE.ondataInPiu.ricaduti} Ricaduti, ${ELITE_STANZE.ondataInPiu.cantori} Cantore, ${ELITE_STANZE.ondataInPiu.portabara} Portabara e ${ELITE_STANZE.ondataInPiu.prefiche} Prefica`], ['Quante', `da ${ELITE_STANZE.minimo} a ${ELITE_STANZE.massimo} per Mondo, mai attaccate`], ['Premio', `${ELITE_STANZE.reliquiari} Reliquiario`]],
  });
  v({ id: 'mappa-capo', categoria: 'mappa', nome: 'Stanza del capo', apertura: 'Stanza doppia in fondo alla mappa: entrato, le porte si chiudono alle spalle.', righe: [['Si apre', 'con la chiave del Campanaro'], ['Dentro', Z.nome]] });
  v({ id: 'mappa-chiusa', categoria: 'mappa', nome: 'Porta chiusa a chiave', apertura: 'Porta sempre a un vicolo cieco, mai sulla strada per il capo.', righe: [['Si apre', 'con una chiave (tasto «Apri» davanti alla porta, o E)'], ['Dietro', `il Tesoro, oppure una stanza con la ricompensa doppia (${PE.giriDoppia} giri di carte)`], ['Quante', `da ${M.serrate.minimo} a ${M.serrate.massimo} per Mondo`]] });
  v({ id: 'mappa-candele', categoria: 'mappa', nome: 'Porta delle candele', apertura: 'Esclusiva del Lampionaio: solo la sua Lanterna accende le candele.', righe: [['Quando c\'è', `nel ${pc(M.candele.probabilita)} delle Veglie`], ['Candele', `${M.candele.quante}, in stanze diverse, vicino ai muri: colpiscile con la Lanterna`], ['Dietro', `una stanza con la ricompensa doppia (${PE.giriDoppia} giri di carte)`]] });

  // ——— Oggetti ———
  const RS = ROMPIBILI_STANZE;
  for (const t of ROMPIBILI.tipi) {
    const contiene = [t.gocce && `${t.gocce} gocce di Cera`, t.frammenti && 'un frammento di mosaico (dopo la prima caduta)', t.olio && 'una chiazza d\'olio', t.luce && 'una luce nel buio', t.id !== 'lanterna' && `una chiave nel ${pc(RS.chiave)} dei casi`].filter(Boolean).join(', ');
    v({ id: `oggetto-${t.id}`, categoria: 'oggetti', nome: t.id === 'lanterna' ? 'Lanterna a terra' : t.nome, sprite: { chiave: t.sprite, tag: ['idle'] }, apertura: 'Si rompe colpendola; finché è in piedi fa da ostacolo.', righe: [['Contiene', contiene || '—'], ['Per stanza', `da ${RS.quanti.min} a ${RS.quanti.max} oggetti da rompere`]] });
  }
  v({ id: 'oggetto-chiave', categoria: 'oggetti', nome: 'Chiave', sprite: { chiave: 'Chiave', tag: ['idle'] }, apertura: 'Apre una porta chiusa a chiave.', righe: [['Da dove', `urne e giare (${pc(RS.chiave)}), e la chiave sicura: la ricompensa di una stanza lontana dall'ingresso`]] });
  v({ id: 'oggetto-lacrima', categoria: 'oggetti', nome: 'Lacrime di Lumen', alias: ['Lacrime', 'Lacrima'], apertura: 'Le gocce azzurre che lasciano i nemici battuti: la moneta della Sosta.', testo: 'Volano verso di te quando sei vicino, e tutte insieme quando la stanza è ripulita. Si spendono all\'altare della Sosta; a fine Veglia si perdono.', righe: [['Ricaduto, Cantore', `${LACRIME.ricaduto}`], ['Nemico d\'élite', `${LACRIME.elite}`], ['Campanaro', `${LACRIME.campanaro}`]] });
  v({
    id: 'oggetto-reliquiario', categoria: 'oggetti', nome: 'Reliquiario', apertura: `${RELIQUIARIO_STANZE.carte} carte speciali.`,
    testo: 'Un\'Unione se è pronta, gli amuleti del Rosario che non hai ancora e il potenziamento doppio: scegli due volte un\'arma o un dono che hai, e sale di un livello.',
    righe: [['Da dove', 'stanze d\'élite, il Campanaro, l\'altare della Sosta'], ['Amuleti', `${RELIQUIARIO_STANZE.amuleti} (uno se c\'è l\'Unione)`]],
  });
  v({
    id: 'oggetto-rosario', categoria: 'oggetti', nome: 'Rosario', alias: ['Peccato', 'amuleti', 'grani'], apertura: `${ROSARIO_STANZE.grani} grani per gli amuleti accesi.`,
    testo: 'Ogni amuleto dà un vantaggio e ha un rovescio, e occupa i suoi grani. Nella pausa li accendi e li spegni toccandoli. Se gli amuleti accesi chiedono più grani di quanti ne hai sei in Peccato: subisci il doppio del danno.',
    righe: [['Grani', `${ROSARIO_STANZE.grani}`], ['Peccato', `danno subito × ${1 + ROSARIO_STANZE.peccato}`]],
  });
  for (const a of AMULETI) {
    const t = AMULETI_STANZE[a.id];
    v({ id: `amuleto-${a.id}`, categoria: 'oggetti', nome: a.nome, sottotitolo: `Amuleto · ${a.grani} ${a.grani === 1 ? 'grano' : 'grani'}`, sprite: { chiave: `Icona_Amuleto_${a.id}`, tag: ['idle'] }, apertura: t.vantaggio, righe: [['Rovescio', t.rovescio === 'Nessuno.' ? 'nessuno' : t.rovescio]] });
  }
  v({
    id: 'oggetto-cappella', categoria: 'oggetti', nome: 'Cappella', alias: ['Ceri', 'Cero', 'Pegno', 'Seconda candela'], apertura: 'Dal titolo: la Cera che riporti accende i Ceri.',
    testo: `Ogni livello di un Cero si compra con la Cera. Prima della Veglia accendi solo alcuni livelli: ognuno vale un punto, e i punti crescono di ${CERI_STANZE.budget.perMondo} a ogni Mondo completato. Il Pegno sceglie un'affinità che trovi di sicuro tra gli Echi d'inizio; la Seconda candela ti rialza una volta per Veglia.`,
    righe: [['Punti all\'inizio', `${CERI_STANZE.budget.base}`], ['Pegno', `${PEGNO.costo} Cera`], ['Seconda candela', `${SECONDA_CANDELA.costo} Cera, ti rialzi con il ${pc(SECONDA_CANDELA.salute)} della salute`]],
  });
  v({ id: 'oggetto-frammento', categoria: 'oggetti', nome: 'Frammento', alias: ['frammenti'], sprite: { chiave: 'Frammento', tag: ['idle'] }, apertura: `${FRAMMENTI.perReliquiario} frammenti completano un mosaico.`, righe: [['Da dove', `le urne, dopo la tua prima caduta`]] });
  v({
    id: 'oggetto-mosaici', categoria: 'oggetti', nome: 'Mosaici e Vetrate', alias: ['mosaico', 'Vetrata'], sprite: { chiave: MOSAICI_STANZE[0].arte, tag: ['idle'] },
    apertura: 'In ogni Veglia cerchi il mosaico successivo: tre frammenti lo completano.',
    testo: 'La prima volta che completi un mosaico si accende la sua Vetrata e il suo dono entra nelle carte, dalla Veglia dopo. Completato di nuovo, dà il Bagliore e un po\' di Cera.',
    righe: MOSAICI_STANZE.map((m, i) => [`${i + 1}. ${m.nome}`, `sblocca ${nomeDono(m.dono)}`]).concat([['Di nuovo', `il Bagliore e ${MOSAICI.cera} Cera`]]) as [string, string][],
  });

  // ——— Meccaniche ———
  const G = GRAZIA_STANZA;
  const numeriMeccaniche: Record<string, [string, string][]> = {
    'meccanica-attacco': [['Ricarica', s(LANTERNA_STANZE.livelli[0].ricarica)], ['Mira automatica', `entro ${num(ATTACCO.miraMassima)} px`]],
    'meccanica-grazia': [['Finestra', `ultimi ${s(G.finestra)} prima del colpo`], ['Sfioro', `un proiettile entro ${num(G.sfioro)} px`], ['Dura', s(G.durata)], ['Danno', `+${pc(G.danno)}`], ['Velocità', `+${pc(G.velocita)}`], ['Rallentatore', `${pc(G.rallentatore.scala)} per ${s(G.rallentatore.durata)}`]],
    'meccanica-quiete': [['Tu', `${s(COMBATTIMENTO_STANZA.quiete)} dopo un colpo`], ['I nemici', `${s(N.quiete)} per ogni arma`], ['Reazioni', `${s(STATI_CERTI.quiete)} sullo stesso nemico`]],
    'meccanica-critico': [['Danno', `× ${MOLTIPLICA_CRITICO}`]],
    'meccanica-fiaschetta': [['Sorsi', `${FIASCHETTA.sorsi} (di più con il Calice riverso)`], ['Beve', `sotto il ${pc(FIASCHETTA_STANZA.soglia)} della salute`], ['Cura', `${pc(FIASCHETTA.cura)} della salute massima in ${s(FIASCHETTA.durata)}`]],
    'meccanica-echi': [['Al massimo', `${PE.echi} Echi, più la Lanterna`], ['Livelli', '5, il quinto è il Potenziale ★']],
    'meccanica-carte': [['Carte', `${PE.quanteCarte} per stanza ripulita`]],
    'meccanica-devozione': [['Reazioni', `× ${D.reazione.map(num).join(' / ')} con 1 / 2 / 3 armi`]],
    'meccanica-cera': [['Campanaro', `${K.premio.cera}`], ['Capo del Mondo 1', `${Z.premio.cera}`], ['Mondo completato', `${CERA_STANZE.mondo}`], ['Mosaico già fatto', `${MOSAICI.cera}`]],
  };
  for (const m of MECCANICHE) v({ id: m.id, categoria: 'meccaniche', nome: m.nome, sottotitolo: m.inglese ? `Meccanica (${m.inglese})` : 'Meccanica', apertura: m.apertura, testo: m.testo, righe: numeriMeccaniche[m.id] ?? [] });

  // ——— Glossario ———
  for (const g of [...GLOSSARIO].sort((a, b) => a.parola.localeCompare(b.parola, 'it'))) {
    v({ id: `glossario-${g.parola.toLowerCase().replace(/[^a-zà-ù0-9]+/gi, '-')}`, categoria: 'glossario', nome: g.parola, sottotitolo: g.inglese ? `in inglese: ${g.inglese}` : undefined, testo: g.testo, righe: g.vedi ? [['Vedi', voci.find((x) => x.id === g.vedi)?.nome ?? '']] : [] });
  }

  return voci.sort((a, b) => CATEGORIE.findIndex((c) => c.id === a.categoria) - CATEGORIE.findIndex((c) => c.id === b.categoria));
}

/** Le parole che portano a una voce: nome, alias, e le parole del glossario. Le più lunghe prima. */
export function paroleCollegate(voci: Voce[]): { parola: RegExp; id: string }[] {
  // i nomi delle schede contano le maiuscole (la «campana» del Campanaro non è l'Eco Campana); il glossario no
  const elenco: { testo: string; id: string; maiuscole: boolean }[] = [];
  for (const x of voci) {
    if (x.categoria === 'glossario') continue;
    for (const t of [x.nome, ...(x.alias ?? [])]) elenco.push({ testo: t, id: x.id, maiuscole: true });
  }
  for (const x of voci) if (x.categoria === 'glossario' && !elenco.some((e) => e.testo.toLowerCase() === x.nome.toLowerCase())) elenco.push({ testo: x.nome, id: x.id, maiuscole: false });
  elenco.sort((a, b) => b.testo.length - a.testo.length);
  const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return elenco.map((e) => ({ parola: new RegExp(`(^|[^\\p{L}])(${esc(e.testo)})(?![\\p{L}])`, e.maiuscole ? 'u' : 'iu'), id: e.id }));
}
