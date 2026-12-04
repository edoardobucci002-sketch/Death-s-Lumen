/*
 * Stanze: il gioco a stanze (pivot del 12/11), accanto al survivor e raggiungibile solo dal link di prova.
 * Passo 2 della fetta verticale: una stanza chiusa da muri, il Lampionaio che cammina con il joystick o con WASD,
 * la telecamera che lo tiene al centro, luce e buio come nel survivor.
 * Passo 3: l'attacco a tasto con la Lanterna (src/sistema/attacco.ts): tasto in basso a destra sul telefono, clic e J su computer.
 * Passo 4: i nemici (src/sistema/nemici-stanza.ts) a ondate, la salute del Lampionaio, la Grazia dalla schivata perfetta
 * e «Sei caduto» con Ricomincia e Menu. Dal 13/11: Quiete (tempo senza danni dopo un colpo), attimo al rallentatore della
 * Grazia, joystick disegnati dal codice (src/sistema/joystick-stanze.ts). Passo 5: il Cerchio di luce caricato colpendo
 * (src/sistema/abilita-stanza.ts), con il pulsante accanto al joystick d'attacco o Spazio.
 * Passo 6: tre stanze (src/sistema/percorso.ts) collegate da porte (src/sistema/porte.ts): a stanza ripulita le 3 carte
 * (le strisce del survivor, src/sistema/doni.ts), poi si aprono 2 o 3 porte con la ricompensa mostrata; ci si passa a
 * retino. Gli Echi sono le armi automatiche del survivor (Arsenale), con i nemici nella sua Orda. Dal 17/11 le stanze sono
 * una mappa alla Isaac (src/sistema/mappa.ts); dal 18/11 la porta del Boss si apre con la chiave del Campanaro, entrati dal
 * Boss le porte si chiudono alle spalle e arriva Seth (src/sistema/seth.ts); battuto lui, «Mondo 1 completato». Tesoro e
 * Sosta (18/11): al centro un oggetto da toccare, il forziere (3 carte rare) e la fonte (fiaschetta piena).
 * Il gioco a stanze è in orizzontale: sul telefono in verticale si ferma e chiede di ruotarlo.
 * Pausa con il pulsante in alto a destra (area di tocco di 44 punti), P o Esc, Indietro e quando l'app va in secondo piano:
 * Riprendi, la mappa, Impostazioni, Come si gioca e Torna al titolo (con conferma). Dal 4/12 si arriva dal titolo
 * (src/scene/Titolo.ts) con una dissolvenza a retino, la prima Veglia ha i suggerimenti (src/sistema/tutorial.ts) e le
 * schermate di fine dicono stanze, tempo e nemici, con Riprova e Titolo.
 * La logica avanza a passo fisso (60 al secondo), il disegno arrotonda tutto al pixel.
 * Nell'indirizzo, per le prove: ?stanze (salta il titolo), ?tutorial=1 (i suggerimenti anche nelle prove automatiche).
 */
import Phaser from 'phaser';
import { voce } from '../sistema/asset';
import { bordiHud, ingr, misura, misureHud, posa, retino } from '../sistema/arte';
import { TOCCO_MINIMO } from '../data/hud';
import { entraInPartita, esciDallaPartita } from '../sistema/indietro';
import { BASE, PERSONAGGI, type Personaggio } from '../data/personaggi';
import { LUCE, PIEDI_SEGNAPOSTO } from '../data/mondo';
import { ABILITA_STANZA, ATTACCO, COMBATTIMENTO_STANZA, GRAZIA_STANZA, IMPATTO, JOYSTICK_STANZE, ONDATA, PERCORSO, PORTE, STANZA } from '../data/stanze';
import { Arsenale, type Bonus } from '../sistema/armi';
import { CODICE_AFFINITA, F } from '../sistema/armi-colpo';
import { FONTE } from '../sistema/nemici-stanza';
import { NUMERI_UNIONI_STANZE } from '../data/unioni-stanze';
import { iconaUnione, livelloDonoUnione, type IdUnione, type Unione } from '../data/unioni';
import { LIVELLO_ARMA_UNIONE_STANZE, UNIONI_STANZE } from '../data/unioni-stanze';
import { Rivelazione } from '../sistema/rivelazione';
import { Percorso } from '../sistema/percorso';
import { CANDELA_SPENTA, MURI, Porte, SIMBOLO_CANDELA, SIMBOLO_CHIAVE, davantiAlMuro, type Muro } from '../sistema/porte';
import { CANDELA_ICONA, CHIAVE_DISEGNO, GOCCIA, telaDisegno } from '../sistema/oggetti';
import { Doni, type Dono } from '../sistema/doni';
import { ComparsaCarte } from '../sistema/comparsa-carte';
import { ECHI_STANZE, LANTERNA_STANZE } from '../data/armi-stanze';
import { PASSIVI, RICARICA_MINIMA, SPECCHIO_STANZE, effettoDono, ricaricaDono, type IdDono, type Passivo } from '../data/doni';
import { Impatto } from '../sistema/impatto';
import { ABILITA } from '../data/abilita';
import { BOT_STANZE } from '../data/bot';
import { BotStanze } from '../sistema/bot-stanze';
import { SimStanze } from '../sistema/sim-stanze';
import { AbilitaStanza } from '../sistema/abilita-stanza';
import { FiaschettaStanza } from '../sistema/fiaschetta-stanza';
import { FIASCHETTA } from '../data/sopravvivenza';
import { ARTE_JOYSTICK, preparaJoystickStanze } from '../sistema/joystick-stanze';
import { NemiciStanza } from '../sistema/nemici-stanza';
import { BarraSalute } from '../sistema/barra-salute';
import { POTENZIALI } from '../data/armi-stanze';
import { vibra } from '../sistema/mobile';
import { carica, salva } from '../sistema/salvataggio';
import { Caso } from '../sistema/caso';
import { DONI_MOSAICI, MOSAICI, MOSAICI_STANZE } from '../data/mosaici';
import { Comandi } from '../sistema/comandi';
import { Effetti, PROFONDITA } from '../sistema/effetti';
import { AttaccoATasto } from '../sistema/attacco';
import { COLPI } from '../data/armi';
import { audioAttivo, impostaAudio, suona } from '../sistema/audio';
import { Impostazioni } from '../sistema/impostazioni';
import { ComeSiGioca } from '../sistema/come-si-gioca';
import { Compendio } from '../sistema/compendio';
import { registra, salvaScoperte } from '../sistema/scoperte';
import { AFFINITA_ARMI } from '../data/stati';
import { UNIONI_STANZE as UNIONI_SCOPERTE } from '../data/unioni-stanze';
import { Tutorial, type LetturaTutorial } from '../sistema/tutorial';
import { TITOLO } from '../data/titolo';
import { adattaScritte, avvisoRuota, chiudiConferma, conferma, dissolvenza, pannello, scrittaPixel as scrittaUi, tastoScritta as tastoUi } from '../sistema/ui-stanze';
import { CHIAVI_ALONE, CHIAVI_BUIO, creaBuio } from '../sistema/luce';
import { Ombre } from '../sistema/ombre';
import { MISURA, areaCamminabile, creaStanza, eDoppia, misuraStanza } from '../sistema/stanza';
import { tela } from '../sistema/scritte';
import { LabStanze } from '../sistema/lab-stanze';
import { RompibiliStanza } from '../sistema/rompibili-stanza';
import { BAGLIORE } from '../data/sopravvivenza';
import { BarraCapo } from '../sistema/barra-capo';
import { CAMPANARO } from '../data/campanaro';
import { SETH } from '../data/seth';
import { ID_PORTABARA, ID_PREFICA, ID_SETH, ID_SPARGICENERE } from '../sistema/orda';
import { ROMPIBILI_STANZE } from '../data/rompibili';
import { MAPPA, MINIMAPPA, STANZE_SPECIALI } from '../data/mappa';
import { disegnaMinimappa } from '../sistema/minimappa';
import { CANDELE_LAB, generaMappa, opposto, type Mappa } from '../sistema/mappa';
import { fotografa, ripristina, type Foto } from '../sistema/fotografia';
import { VERSIONE_VEGLIA, cancellaVeglia, caricaVeglia, salvaVeglia, type VegliaSalvata } from '../sistema/veglia-salvata';
import { AMULETI_STANZE_NUMERI as AS, ELITE_STANZE, LACRIME, RELIQUIARIO_STANZE, ROSARIO_STANZE, SOSTA, SOSTA_NUMERI, type VoceSosta } from '../data/ricompense';
import { AMULETI, amuleto, type IdAmuleto } from '../data/rosario';
import { CERA_STANZE, SECONDA_CANDELA } from '../data/meta';
import { metaStanze } from '../sistema/salvataggio';
import { NegozioSosta } from '../sistema/sosta';
import { LACRIMA_DISEGNO } from '../sistema/oggetti';
import { ID_CAMPANARO as ID_CAMPANARO_ORDA } from '../sistema/orda';

const PASSO = 1 / 60;
const PASSO_MS = 1000 * PASSO;
const RITARDO_MASSIMO_MS = 250; // dopo un blocco lungo non recupera all'infinito
const DONO = Object.fromEntries(PASSIVI.map((q) => [q.id, q])) as Record<IdDono, Passivo>;

/** Il gioco a stanze si raggiunge solo dal link di prova, in sviluppo e nelle prove automatiche. */
export const STANZE_DISPONIBILI = import.meta.env.VITE_CANALE === 'prova' || import.meta.env.DEV || navigator.webdriver === true;

/** I campi della scena che passano da una stanza all'altra (salvataggio della Veglia in corso). */
const CAMPI_VEGLIA = ['salute', 'saluteMassima', 'extra', 'grazia', 'inQuiete', 'rallentatore', 'fermoColpo', 'lampoFerita', 'feritaAnim',
  'quiete', 'statGrazia', 'guardaX', 'guardaY', 'versoSinistra', 'inMoto', 'orologio', 'schivatePerfette', 'ferite', 'ondate', 'giriCarte',
  'attesaTremolio', 'fiamma', 'casoLuce', 'scrittaVita', 'avvisoVita', 'attesaCapo', 'durataPassaggio', 'portaScelta', 'velocita',
  'rigenerazione', 'scudo', 'dannoLanterna', 'x', 'y', 'graziaDa', 'curaMano', 'ceriAccesi', 'ceriSpenti', 'vetrataNuova', 'attesaLucciola'] as const;

export class Stanze extends Phaser.Scene {
  pg!: Personaggio;
  x = 0; // piedi del personaggio, in pixel di gioco (il pavimento va da 0, 0 a larghezza, altezza)
  y = 0;
  giocatore!: Phaser.GameObjects.Sprite;
  pausa = false;
  pausaLab = false;
  ruota = false; // telefono in verticale: il gioco aspetta che venga ruotato
  readonly lab = new LabStanze(this);
  private chiaveSprite = '';
  private velocita = 0;
  private versoSinistra = false;
  private inMoto = false;
  private accumulo = 0;
  seme: number = ONDATA.seme;
  /** Il bot che gioca al posto del giocatore (null = gioca il giocatore). Con ?bot va veloce e senza disegno. */
  bot: BotStanze | null = null;
  private botVeloce = false;
  /** Il resoconto della partita per le simulazioni del bot (window.__sim alla fine). */
  sim = new SimStanze();
  private comandi!: Comandi;
  private casoLuce = new Caso(STANZA.seme); // solo per il tremolio: non tocca la logica
  private attesaTremolio = 0;
  private fiamma = 1;
  private buio!: Phaser.GameObjects.Image;
  private ombra!: Ombre; // l'ombra a terra del personaggio
  private alone!: Phaser.GameObjects.Image;
  private misureBuio = { w: 0, h: 0 };
  private radice!: HTMLElement;
  private tastoPausa!: HTMLButtonElement;
  private minimappa?: HTMLCanvasElement; // nell'angolo in alto (passo 4 della mappa, 18/11)
  private contatori!: HTMLDivElement; // sotto la minimappa: Cera della Veglia e chiavi (18/11)
  private numeroCera!: HTMLSpanElement;
  private numeroChiavi!: HTMLSpanElement;
  private numeroCandele!: HTMLSpanElement;
  private contati = '';
  private tastoApri!: HTMLButtonElement; // «Apri»: compare davanti a una porta chiusa a chiave, con una chiave in tasca (18/11)
  private portaDaAprire = -1;
  private ultimoAvviso = ''; // la scritta sopra la testa in corso: una diversa la sostituisce subito
  private candela!: Phaser.GameObjects.Image; // la candela della porta delle candele, se la stanza ne ha una (18/11)
  private giriCarte = 1; // giri di carte ancora da scegliere in questa stanza (2 dietro una porta chiusa a chiave)
  private mappaPausa!: HTMLCanvasElement; // la mappa intera nella pausa
  private pannelloPausa!: HTMLElement;
  private avvisoRuota!: HTMLElement;
  private impostazioni!: Impostazioni; // dalla pausa (4/12)
  private come!: ComeSiGioca;
  compendio!: Compendio; // la wiki, dalla pausa (4/12)
  private attesaScoperte = 0; // secondi alla prossima lettura delle scoperte del Compendio
  tutorial!: Tutorial; // i suggerimenti della prima Veglia (4/12)
  private readonly lettura: LetturaTutorial = { x: 0, y: 0, telefono: false, fermo: false, colpi: 0, nemici: 0, avviso: false, schivate: 0, abilitaPronta: false, abilitaUsata: 0, porteAperte: false, carteAperte: false, sorsi: 0 };
  private colpiTirati = 0; // colpi della Lanterna in questa Veglia, anche a vuoto (per i suggerimenti)
  private sorsiBevuti = 0;
  private readonly telefono = matchMedia('(pointer: coarse)').matches; // i suggerimenti parlano di tocchi o di tasti
  private uscendo = false; // si sta tornando al titolo (dissolvenza in corso)
  lineaJoystick!: HTMLElement; // la linea invisibile al centro: il LAB la può mostrare
  attacco!: AttaccoATasto;
  private effetti!: Effetti;
  private guardaX = 1; // dove guarda il personaggio (l'ultima direzione in cui ha camminato), lunga 1
  private guardaY = 0;
  private readonly puntoCorpo = { x: 0, y: 0 }; // riusato: niente allocazioni nel ciclo di gioco
  // passo 4: salute, ferite, Grazia, morte, nemici e ondate
  salute = 0;
  saluteMassima = 0;
  extra = 0; // salute in più (Falce al potenziale): assorbe i colpi prima della salute, dura tutta la Veglia, al massimo POTENZIALI.falce.tetto della massima
  immortale = false; // LAB
  morto = false;
  grazia = 0; // secondi di Grazia rimasti
  graziaDa = 0; // secondi dall'inizio della Grazia in corso (Sudario: la tiene fino a NUMERI_UNIONI_STANZE.stanze.sudario.fino in tutto)
  private sudarioTiene = false;
  sudarioSecondi = 0; // secondi di Grazia tenuti dal Sudario (per le simulazioni)
  private rivelazione!: Rivelazione; // l'animazione della scoperta di un'Unione (la stessa del survivor)
  private unioniScoperte = new Set<IdUnione>(); // Unioni delle stanze già scoperte su questo dispositivo
  schivatePerfette = 0; // in questa stanza (per il LAB e le prove)
  ferite = 0; // colpi subiti (per il LAB e le prove)
  private feriteIngresso = 0; // le ferite entrando nella stanza (Ultimo cero: stanza ripulita senza ferite)
  private mosaiciLab: number | null = null; // ?mosaici=N (prove e simulazioni): N mosaici completati e urne con frammenti
  vetrataNuova = ''; // il mosaico completato per la prima volta in questa Veglia (per la fine e il LAB)
  // i doni dei mosaici (19/11), dalla build: li aggiorna ricalcola
  private fiammaCustodita = 0;
  private corona = 0;
  private manoTesa = 0;
  curaMano = 0; // salute curata da Mano tesa in questa Veglia (LAB e prove)
  ceriAccesi = 0; // Ultimo cero: ceri accesi e spenti in questa Veglia (simulazioni)
  ceriSpenti = 0;
  ondate = 0; // ondate comparse
  ondateAutomatiche = true; // LAB: spente, la stanza resta vuota finché non si chiama un nemico
  nemici!: NemiciStanza;
  abilita!: AbilitaStanza;
  fiaschetta!: FiaschettaStanza; // sorsi contati, si beve da sola sotto il 15% di salute (17/11)
  /** Statistiche che le carte potranno migliorare (passo 6): Quiete del Lampionaio e Grazia. Si azzerano in create. */
  quiete: number = COMBATTIMENTO_STANZA.quiete;
  readonly statGrazia = { durata: 0, danno: 0, velocita: 0, finestra: 0, sfioro: 0 };
  private inQuiete = 0; // secondi di Quiete rimasti
  private rallentatore = 0; // secondi veri di rallentatore rimasti
  private fermoColpo = 0; // fermo d'impatto del Lampionaio: secondi in cui non si muove
  private impatto!: Impatto;
  private lampoFerita = 0;
  private feritaAnim = 0; // secondi dell'animazione hurt rimasti (0 se lo sprite non ce l'ha)
  private colpiVisti = 0;
  private durataMossa = 0; // secondi dell'animazione attack (0 se lo sprite non ce l'ha) // per far ripartire l'animazione attack a ogni colpo nuovo
  private attesaFine = 0;
  private orologio = 0;
  private scrittaVita = 0;
  private scrittaGrazia!: Phaser.GameObjects.Image;
  private avvisoVita = 0; // la scritta sopra la testa per la porta del capo (aperta, o chiusa quando ci si spinge contro)
  private avviso!: Phaser.GameObjects.Image;
  private attesaCapo = 0; // nella stanza del Boss: secondi alla fine provvisoria
  private oggetto!: Phaser.GameObjects.Image; // il forziere del tesoro o la fonte della Sosta, al centro della stanza (18/11)
  private barra!: BarraSalute;
  private barraCapo!: BarraCapo; // la salute del Campanaro, in cima allo schermo (17/11)
  private pannelloFine!: HTMLElement;
  // passo 6: build (Echi e doni), percorso, porte, carte, passaggio tra le stanze
  arsenale!: Arsenale;
  rompibili!: RompibiliStanza; // urne, giare e lanterne (dal 16/11), con Cera, mosaico, olio e luce
  percorso!: Percorso;
  porte!: Porte;
  // la mappa del Mondo (17/11, src/sistema/mappa.ts): generata con il seme a ogni Veglia; si gira di porta in porta
  mappa!: Mappa;
  /** LAB: la prossima Veglia (Ricomincia) usa questo seme, per avere un'altra mappa. */
  semeDopo: number | null = null;
  /** La Veglia salvata da riprendere al prossimo avvio della scena (la mette il titolo con «Continua»). */
  daRiprendere: VegliaSalvata | null = null;
  /** L'ultima fotografia fatta entrando in una stanza (per il LAB e le prove). */
  ultimaFoto: VegliaSalvata | null = null;
  private ingressi = 0; // stanze in cui si è entrati in questa Veglia (per le prove: ?foto=N tiene la fotografia dell'N-esimo)
  private fotoDaTenere = -1;
  /** LAB e prove: le porte aperte non si attraversano (per provare i muri). */
  porteBloccate = false;
  private verso: number[] = []; // dove porta ogni porta della stanza (indice della mappa), nell'ordine di porte.muri
  private durataPassaggio: number = PERCORSO.passaggio;
  doni!: Doni;
  private comparsa!: ComparsaCarte;
  private readonly bonus: Bonus = { danno: 0, ricarica: 1, area: 0, quantita: 0, durata: 0, critico: 0 };
  private dannoLanterna: number = LANTERNA_STANZE.livelli[0].danno; // il colpo più debole del livello: il più forte va all'arsenale (forbice)
  private rigenerazione = 0; // salute al secondo (Erbe amare)
  private scudo = 0; // parte di danno tolta (Scudo di ferro)
  private passaggio = 0; // secondi di passaggio a retino rimasti (0 = nessuno)
  private portaScelta = -1;
  private velaPassaggio!: HTMLElement;
  finita = false; // la fetta è completata
  // il Mondo 1 completo (4/12): Reliquiari, potenziamenti, negozio della Sosta, Rosario nella pausa, Lacrime
  private reliquiari = 0; // Reliquiari da aprire dopo le carte della stanza (stanza d'élite, Campanaro)
  private potenziamenti = 0; // giri del potenziamento ancora da scegliere
  private scelta: 'stanza' | 'tesoro' | 'reliquiario' | 'potenziamento' = 'stanza'; // la scelta di carte aperta
  private altare!: Phaser.GameObjects.Image; // il negozio della Sosta, accanto alla fonte
  private negozio!: NegozioSosta;
  private rosarioPausa!: HTMLElement; // gli amuleti nella pausa: si accendono e si spengono toccandoli
  private numeroLacrime!: HTMLSpanElement;
  private attesaLucciola = 0; // secondi al prossimo abbaglio della Lucciola
  private lontanoDallAltare = true; // il negozio si riapre solo dopo essersi allontanati dall'altare
  private dalNegozio = false; // le carte aperte vengono dal negozio: scelte, si torna al negozio

  constructor() {
    super('Stanze');
  }

  create(): void {
    // nella fetta c'è solo il Lampionaio (decisione di Edoardo del 12/11)
    this.pg = PERSONAGGI[0];
    // ?seme=N: un'altra partita (ondate, carte); ?bot: gioca il bot, veloce e senza disegno (npm run sim-stanze);
    // ?esplora=1: il bot sceglie carte e porte a caso. Dal LAB il bot gioca invece alla velocità normale
    const parametri = new URLSearchParams(location.search);
    // ?riprendi=1 (per le prove): riprende la Veglia salvata come «Continua» del titolo
    if (parametri.get('riprendi') === '1' && !this.daRiprendere) this.daRiprendere = caricaVeglia();
    const riprendi = this.daRiprendere;
    this.daRiprendere = null;
    this.seme = riprendi?.seme ?? this.semeDopo ?? (Number(parametri.get('seme')) || ONDATA.seme);
    this.semeDopo = null;
    this.ultimaFoto = null;
    this.ingressi = 0;
    this.fotoDaTenere = parametri.has('foto') ? Number(parametri.get('foto')) : -1;
    if (parametri.get('candele') === '1') CANDELE_LAB.sempre = true; // per le prove: la porta delle candele c'è sempre
    this.mosaiciLab = parametri.has('mosaici') ? Math.max(0, Math.min(MOSAICI_STANZE.length, Number(parametri.get('mosaici')) || 0)) : null;
    this.vetrataNuova = '';
    this.mappa = generaMappa(this.seme, this.pg.id);
    this.porteBloccate = false;
    this.botVeloce = parametri.has('bot');
    this.bot = this.botVeloce ? new BotStanze() : null;
    if (!riprendi && !this.bot) cancellaVeglia(); // una Veglia nuova prende il posto di quella salvata
    if (this.bot && parametri.get('esplora') === '1') this.bot.esplorando(this.seme);
    this.sim = new SimStanze();
    document.documentElement.style.setProperty('--accento', this.pg.colore);
    this.chiaveSprite = this.textures.exists(this.pg.sprite) ? this.pg.sprite : PERSONAGGI[0].sprite;
    // la scena si riusa: tutto si azzera qui
    this.pausa = this.pausaLab = this.ruota = this.versoSinistra = this.inMoto = false;
    this.accumulo = this.attesaTremolio = 0;
    this.guardaX = 1;
    this.guardaY = 0;
    this.fiamma = 1;
    this.casoLuce = new Caso(STANZA.seme);
    this.velocita = BASE.velocita * (1 + this.pg.velocita);
    this.extra = 0;
    this.saluteMassima = this.salute = BASE.salute + this.pg.salute; // nel gioco a stanze niente rigenerazione (da rivedere)
    this.morto = this.immortale = false;
    this.ondateAutomatiche = true;
    this.fermoColpo = 0;
    this.grazia = this.inQuiete = this.rallentatore = this.lampoFerita = this.feritaAnim = this.attesaFine = this.orologio = this.scrittaVita = this.avvisoVita = this.attesaCapo = 0;
    this.quiete = COMBATTIMENTO_STANZA.quiete;
    const G = GRAZIA_STANZA;
    Object.assign(this.statGrazia, { durata: G.durata, danno: G.danno, velocita: G.velocita, finestra: G.finestra, sfioro: G.sfioro });
    this.anims.globalTimeScale = 1;
    this.schivatePerfette = this.ferite = this.ondate = 0;
    this.passaggio = 0;
    this.portaScelta = -1;
    this.finita = false;
    this.colpiTirati = this.sorsiBevuti = 0;
    this.uscendo = false;
    // si comincia al centro dell'ingresso della mappa: vuoto, sicuro, con le porte già aperte (Edoardo, 17/11)
    misuraStanza(eDoppia('ingresso'));
    this.x = Math.round(MISURA.larghezza / 2);
    this.y = Math.round(MISURA.altezza / 2);
    this.cameras.main.setBackgroundColor(STANZA.colori.fondo);

    creaStanza(this, this.semeStanza(this.mappa.ingresso + 1));
    this.giocatore = this.add.sprite(0, 0, this.chiaveSprite).setDepth(PROFONDITA.personaggio);
    this.ombra = new Ombre(this, 1);
    if (voce(this, this.chiaveSprite)?.versioneFile === 0) {
      this.giocatore.setOrigin(PIEDI_SEGNAPOSTO.x / this.giocatore.frame.realWidth, PIEDI_SEGNAPOSTO.y / this.giocatore.frame.realHeight);
    } else {
      this.giocatore.setOrigin(0.5, 1);
    }
    this.anima('idle');
    this.durataMossa = this.durataAnim('attack');
    this.misureBuio = creaBuio(this, this.scale.width, this.scale.height);
    this.buio = this.add.image(0, 0, CHIAVI_BUIO[1]).setOrigin(0).setScrollFactor(0).setDepth(PROFONDITA.buio);
    this.alone = this.add.image(0, 0, CHIAVI_ALONE[1]).setDepth(PROFONDITA.terreno + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.effetti = new Effetti(this);
    this.impatto = new Impatto(this);
    this.nemici = new NemiciStanza(this, new Caso(this.seme), this.effetti, this.impatto);
    Object.assign(this.bonus, { danno: 0, ricarica: 1, area: 0, quantita: 0, durata: 0, critico: 0 });
    this.arsenale = new Arsenale(this, this.nemici.orda, new Caso(this.seme + 2), this.bonus, this.effetti);
    // la Lanterna a mano e il Cerchio di luce feriscono attraverso l'arsenale: bonus, stato di Luce, reazioni, numeri
    // potenziali degli Echi (gioco a stanze): interrompere gli attacchi, le lapidi che fanno da muro, il Cerchio che abbaglia
    this.arsenale.interrompi = (j) => this.nemici.interrompi(j);
    this.arsenale.inAvviso = (j) => this.nemici.inAvviso(j);
    this.arsenale.campo = { x0: STANZA.muroLati, y0: STANZA.muroAlto, x1: 0, y1: 0 };
    // le Unioni delle stanze (19/11): Fuochi erranti e Stormo del lutto hanno l'effetto delle stanze; i capi non muoiono all'istante
    this.arsenale.unioniStanze = true;
    this.arsenale.eCapo = (j) => this.nemici.eCapo(j);
    this.campoArmi();
    this.nemici.muri = this.arsenale.muri;
    this.nemici.statoArma = (j) => this.arsenale.statoDaFuori(j, CODICE_AFFINITA.luce, F.abilita);
    // Midollo Splendente: il cieco che ferisce un altro conta come Abbacinio
    this.nemici.colpoArma = (j, danno, dx, dy, fonte) => this.arsenale.colpoDaFuori(j, danno, dx, dy, CODICE_AFFINITA.luce,
      fonte === FONTE.lanterna ? F.lanterna : fonte === FONTE.midollo ? F.lamaDiLuce : fonte === FONTE.brace ? F.brace : F.abilita);
    this.arsenale.moltBersaglio = (j) => this.moltBersaglio(j);
    this.percorso = new Percorso(this.arsenale, this.mappa, this.seme);
    this.percorso.personaggio = this.pg.id;
    // la meta della Cappella (4/12): Ceri accesi entro il budget, Seconda candela, Pegno. Il bot gioca senza (?meta=max per provarla)
    this.percorso.meta = metaStanze(carica(), parametri.get('meta') ?? (this.bot ? '0' : null));
    this.percorso.pegno = this.percorso.meta.pegno;
    this.percorso.secondaCandela = this.percorso.meta.secondaCandela;
    // ?amuleto=martire (simulazioni e prove): la Veglia parte con quell'amuleto acceso
    const amu = AMULETI.find((a) => a.id === parametri.get('amuleto'));
    if (amu) this.percorso.amuleti.push(amu.id);
    this.reliquiari = this.potenziamenti = 0;
    this.scelta = 'stanza';
    this.attesaLucciola = 0;
    this.percorso.entra(this.mappa.ingresso);
    // ?potenziale=candela (per le simulazioni): la partita parte con quell'Eco già al livello 5
    const eco = ECHI_STANZE.find((a) => a.id === parametri.get('potenziale'));
    if (eco) {
      this.arsenale.aggiungi(eco);
      while (this.arsenale.livello(eco) < eco.livelli.length) this.arsenale.potenzia(eco);
    }
    // ?unione=faroDeiMorti (per le simulazioni, 19/11): la partita parte con l'arma al livello 4 e il dono al massimo, già
    // unita; con &unita=0 la stessa build senza l'Unione (per confrontare)
    const un = UNIONI_STANZE.find((u) => u.id === parametri.get('unione'));
    if (un) {
      if (un.arma === LANTERNA_STANZE.id) this.percorso.livelloLanterna = LIVELLO_ARMA_UNIONE_STANZE;
      else {
        const a = ECHI_STANZE.find((x) => x.id === un.arma)!;
        this.arsenale.aggiungi(a);
        while (this.arsenale.livello(a) < LIVELLO_ARMA_UNIONE_STANZE) this.arsenale.potenzia(a);
      }
      this.percorso.passivi[un.dono] = livelloDonoUnione(un.dono);
      if (parametri.get('unita') !== '0') this.arsenale.unisci(this.percorso.armaUnione(un)!);
      else this.percorso.senzaUnioni = true;
    }
    // ?dono=manoTesa (per le simulazioni, 19/11): la partita parte con quel dono al massimo (anche un dono dei mosaici)
    const donoSim = PASSIVI.find((q) => q.id === parametri.get('dono'));
    if (donoSim) this.percorso.passivi[donoSim.id] = donoSim.massimo;
    this.porte = new Porte(this);
    // l'oggetto di tesoro e Sosta (segnaposto: il simbolo del medaglione, ingrandito 3 volte)
    this.oggetto = this.add.image(MISURA.larghezza / 2, MISURA.altezza / 2, 'stanze-simbolo-tesoro').setScale(3).setDepth(PROFONDITA.aTerra - 1).setVisible(false);
    // l'altare del negozio della Sosta (4/12, segnaposto: la Lacrima ingrandita 4 volte), a destra della fonte
    if (!this.textures.exists('stanze-altare')) {
      const c = this.textures.createCanvas('stanze-altare', LACRIMA_DISEGNO[0].length, LACRIMA_DISEGNO.length)!;
      const g = c.context, col: Record<string, string> = { B: LACRIME.colore.bordo, L: LACRIME.colore.corpo, W: LACRIME.colore.luce };
      LACRIMA_DISEGNO.forEach((r, y) => [...r].forEach((k, x) => { if (k !== '.') { g.fillStyle = col[k]; g.fillRect(x, y, 1, 1); } }));
      c.refresh();
    }
    this.altare = this.add.image(0, 0, 'stanze-altare').setScale(4).setDepth(PROFONDITA.aTerra - 1).setVisible(false);
    this.candela = this.add.image(0, 0, CANDELA_SPENTA).setOrigin(0.5, 1).setScale(MAPPA.candele.ingrandimento).setDepth(PROFONDITA.aTerra - 1).setVisible(false);
    this.mostraPorte();
    this.barra = new BarraSalute(this, this.salute);
    const scritta = 'stanze-scritta-grazia';
    if (!this.textures.exists(scritta)) this.textures.addCanvas(scritta, tela('Grazia', '#86c5e8', '#000000'));
    this.scrittaGrazia = this.add.image(0, 0, scritta).setOrigin(0.5, 1).setScale(2).setDepth(PROFONDITA.barra).setVisible(false);
    this.avviso = this.add.image(0, 0, scritta).setOrigin(0.5, 1).setDepth(PROFONDITA.barra).setVisible(false);

    const interfaccia = document.getElementById('interfaccia')!;
    interfaccia.replaceChildren();
    preparaJoystickStanze(this.pg.colore);
    document.documentElement.style.setProperty('--opacita-comandi', String(JOYSTICK_STANZE.opacita));
    this.comandi = new Comandi(interfaccia, {
      metaSinistra: true, mouseAttacca: true, classe: 'joystick-stanze',
      arte: { base: ARTE_JOYSTICK.movimentoBase, pomello: ARTE_JOYSTICK.movimentoPomello },
    });
    this.creaInterfaccia(interfaccia);
    // i suggerimenti: non per il bot né per le prove automatiche (tranne con ?tutorial=1)
    this.tutorial = new Tutorial(this.radice, !!this.bot || (navigator.webdriver === true && parametri.get('tutorial') !== '1'));
    this.rivelazione = new Rivelazione(interfaccia, () => {
      if (!this.fermo()) this.anims.resumeAll();
    });
    this.unioniScoperte = new Set(carica().unioniStanzeScoperte);
    this.rompibili = new RompibiliStanza(this, this.nemici.orda, this.arsenale, interfaccia, this.seme, this.effetti, () => this.cambiaLuce());
    this.rompibili.nuovaStanza(this.semeStanza(this.mappa.ingresso + 1), 0, null); // l'ingresso è vuoto
    this.nemici.ostacoli = this.rompibili;
    // i nemici battuti lasciano le Lacrime di Lumen (4/12); il Patto di sangue cura
    this.nemici.battuto = (x, y, tipo, elite) => {
      const n = tipo === ID_CAMPANARO_ORDA ? LACRIME.campanaro : elite ? LACRIME.elite : tipo === ID_SETH ? 0 : LACRIME.ricaduto;
      if (n > 0) this.rompibili.lasciaLacrime(x, y, n);
      if (this.percorso.ha('pattoDiSangue') && !this.morto) this.salute = Math.min(this.saluteMassima, this.salute + AS.pattoDiSangue.cura);
    };
    // Mosaici e Vetrate (19/11): il mosaico da cercare è il primo non ancora completato; le urne hanno frammenti dopo la prima caduta
    const meta = carica(), completati = this.mosaiciLab ?? meta.mosaici;
    this.percorso.mosaici = completati;
    this.rompibili.mosaiciAperti = this.mosaiciLab !== null || meta.caduteStanze >= MOSAICI.cadute;
    this.rompibili.scegliMosaico(completati < MOSAICI_STANZE.length ? completati : new Caso(this.seme + 7).intero(0, MOSAICI_STANZE.length - 1));
    this.rompibili.completo = () => this.mosaicoCompleto();
    this.attacco = new AttaccoATasto(this, this.radice, this.effetti, () => this.fermo(), (cx, cy) => {
      const px = misureHud().px, cam = this.cameras.main;
      return { x: cam.scrollX + cx / px, y: cam.scrollY + cy / px };
    }, () => this.corpo(), (verso) => this.mira(verso), (angolo) => this.colpisci(angolo));
    this.abilita = new AbilitaStanza(this, this.radice, this.pg.colore, () => this.fermo());
    this.fiaschetta = new FiaschettaStanza();
    // le carte: verticali (Carta_Stanza), con le carte decise dal percorso e la spiegazione del survivor
    const nessuno = new Set<never>();
    this.doni = new Doni(this.radice, this.arsenale, LANTERNA_STANZE, this.percorso.passivi, new Caso(this.seme + 3),
      () => ({ usati: this.percorso.graniUsati(), totale: ROSARIO_STANZE.grani, unioni: false, scoperte: nessuno, metaRaccolta: 0 }), () => {}, () => true);
    this.doni.stanze = true;
    this.doni.aggiungiRimescolate(this.percorso.meta.rimescolate - this.doni.rimaste); // le rimescolate vengono solo dal Cero della scelta e dalla Sosta
    this.radice.querySelector<HTMLElement>('.doni-aiuto')?.setAttribute('hidden', '');
    this.doni.verticali = PERCORSO.carte; // in fila, perché lo schermo è in orizzontale, e compaiono a pop
    this.comparsa = new ComparsaCarte(this);
    if (riprendi) {
      this.riprendiVeglia(riprendi);
      this.rompibili.scegliMosaico(this.rompibili.indiceMosaico); // il disegno del mosaico che si stava cercando
    }
    this.ricalcola();
    this.effetti.preparaFendente(this.attacco.raggio, this.attacco.ampiezza);
    this.disponi();
    this.controllaVerso();

    this.scale.on('resize', this.ridimensiona, this);
    entraInPartita();
    this.game.events.on('sfondo', this.apriPausa, this);
    window.addEventListener('keydown', this.tasto);
    window.addEventListener('resize', this.ridisponi); // anche quando il LAB cambia una misura senza cambiare lo schermo
    if (!this.botVeloce) dissolvenza(this.radice, 'entra', TITOLO.dissolvenza); // dal titolo o da Riprova: a retino dal nero
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.ridimensiona, this);
      this.tutorial.distruggi();
      salvaScoperte();
      esciDallaPartita();
      this.game.events.off('sfondo', this.apriPausa, this);
      window.removeEventListener('keydown', this.tasto);
      window.removeEventListener('resize', this.ridisponi);
      this.comandi.distruggi();
      this.attacco.distruggi();
      this.abilita.distruggi();
      this.doni.distruggi();
      this.rompibili.distruggi();
      this.comparsa.ferma();
      this.anims.globalTimeScale = 1;
      this.radice.remove();
    });
    this.disegna(0);
  }

  update(_t: number, delta: number): void {
    if (this.botVeloce) {
      // simulazione: niente disegno, la logica corre più veloce possibile fino alla fine della partita
      const fine = performance.now() + BOT_STANZE.msPerFotogramma;
      while (!this.morto && !this.finita && performance.now() < fine) this.passo(PASSO);
      return;
    }
    // dopo la morte: una breve attesa, poi «Sei caduto» (si ferma anche lei con la pausa del LAB e con il telefono da ruotare)
    if (this.morto && this.attesaFine > 0 && !this.pausaLab && !this.ruota) {
      this.attesaFine -= delta / 1000;
      if (this.attesaFine <= 0) this.mostraFine();
    }
    // il passaggio a retino tra due stanze: a metà si cambia stanza
    if (this.passaggio > 0 && !this.pausa && !this.pausaLab && !this.ruota) this.avanzaPassaggio(delta / 1000);
    if (this.tutorial.attivo && !this.pausa && !this.pausaLab && !this.ruota && !this.morto) this.tutorial.aggiorna(this.leggiTutorial(), delta / 1000);
    if ((this.attesaScoperte -= delta / 1000) <= 0) {
      this.attesaScoperte = 1;
      this.leggiScoperte();
    }
    if (this.fermo()) {
      this.accumulo = 0;
      this.disegna(0);
      return;
    }
    // l'attimo al rallentatore della Grazia: parte al 60% e torna normale con una curva morbida. La logica avanza sempre
    // 60 volte al secondo vero, ma a passi più corti: così tutto si muove a ogni fotogramma e non va a scatti
    let scala = 1;
    if (this.rallentatore > 0) {
      this.rallentatore -= delta / 1000;
      const R = GRAZIA_STANZA.rallentatore, t = Phaser.Math.Clamp(1 - this.rallentatore / R.durata, 0, 1);
      scala = R.scala + (1 - R.scala) * t * t * (3 - 2 * t);
    }
    this.anims.globalTimeScale = scala;
    const tempo = delta * scala;
    this.accumulo = Math.min(this.accumulo + delta, RITARDO_MASSIMO_MS);
    while (this.accumulo >= PASSO_MS) {
      this.passo(PASSO * scala);
      this.accumulo -= PASSO_MS;
    }
    this.effetti.aggiorna(tempo / 1000, this.x, this.y - COLPI.corpo);
    this.disegna(tempo / 1000);
  }

  /** Il tocco breve e J: verso il nemico più vicino entro ATTACCO.miraMassima (dai piedi ai piedi). */
  private mira(verso: { x: number; y: number }): boolean {
    const i = this.nemici.vicino(this.x, this.y, ATTACCO.miraMassima);
    if (i < 0) return false;
    const dx = this.nemici.x[i] - this.x, dy = this.nemici.y[i] - this.y, l = Math.hypot(dx, dy);
    if (l < 0.5) return false;
    verso.x = dx / l;
    verso.y = dy / l;
    return true;
  }

  /** Il colpo della Lanterna è partito: ferisce i nemici dentro l'arco (in Grazia fa più male). */
  private colpisci(angolo: number): void {
    this.colpiTirati++;
    const presi = this.nemici.colpisci(this.x, this.y, angolo, this.attacco.raggio, this.attacco.ampiezza, this.dannoLanterna);
    this.rompibili.rompibili.colpitoArco(this.x, this.y, angolo, this.attacco.raggio, this.attacco.ampiezza);
    // la candela della porta delle candele: la Lanterna la accende se il colpo la prende (18/11)
    const q = this.percorso.qui;
    if (q.candela === 1) {
      const dx = this.candela.x - this.x, dy = this.candela.y - this.y, d = Math.hypot(dx, dy);
      const mezza = (this.attacco.ampiezza * Math.PI) / 360, scarto = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - angolo));
      if (d <= this.attacco.raggio + MAPPA.candele.tocco && (d <= MAPPA.candele.tocco || scarto <= mezza + Math.asin(Math.min(1, MAPPA.candele.tocco / d)))) this.accendiCandela();
    }
    this.abilita.colpo(presi); // l'abilità si carica solo così
    if (presi > 0) {
      // impatto: un attimo fermo anche il Lampionaio, lo schermo trema appena, un colpo sordo
      if (this.nemici.fermoImpatto) this.fermoColpo = IMPATTO.fermo;
      this.effetti.scuoti(IMPATTO.scossa.forza, IMPATTO.scossa.durata);
      suona('impatto');
    }
  }

  /**
   * Statistiche dalla build: doni (solo quelli che nelle stanze funzionano), livello della Lanterna e Grazia. Si chiama a
   * ogni passo (senza creare niente): la Grazia cambia il danno di tutte le armi.
   */
  private ricalcola(): void {
    const p = this.percorso.passivi, per = (id: IdDono): number => effettoDono(DONO[id], p[id]);
    const b = this.bonus, area = per('stoppinoLungo'), meta = this.percorso.meta, ha = (id: IdAmuleto): boolean => this.percorso.ha(id);
    b.danno = per('saleNero') + (this.grazia > 0 ? this.statGrazia.danno : 0) + this.percorso.ceri * DONI_MOSAICI.cero.danno // Ultimo cero
      + meta.danno + (ha('lanternaCieca') ? AS.lanternaCieca.danno : 0) // Cero della forza, Lanterna cieca
      + (ha('sangueFreddo') && this.salute < AS.sangueFreddo.sotto * this.saluteMassima ? AS.sangueFreddo.danno : 0); // Sangue freddo
    this.fiammaCustodita = per('fiammaCustodita');
    this.corona = per('coronaIncrinata');
    this.manoTesa = per('manoTesa');
    this.nemici.brace = per('braceNelPetto');
    b.ricarica = Math.max(RICARICA_MINIMA, ricaricaDono(DONO.clessidra, p.clessidra));
    b.area = area;
    // lo Specchio delle stanze (17/11): colpi in più e il loro danno, livello per livello (SPECCHIO_STANZE)
    const sp = p.specchio;
    b.quantita = (sp > 0 ? SPECCHIO_STANZE.colpi[sp - 1] : 0) + (ha('specchioRotto') ? AS.specchioRotto.colpi : 0); // Specchio rotto (4/12)
    b.riflesso = sp > 0 ? SPECCHIO_STANZE.danno[sp - 1] : 1;
    b.durata = per('ceraVotiva');
    b.critico = per('chiodoDiBara');
    // salute massima: Cuore di cera, Cero della vita, Martire (4/12)
    const massima = (BASE.salute + this.pg.salute + per('cuoreDiCera')) * (1 + meta.salute) * (1 + (ha('martire') ? AS.martire.salute : 0));
    if (massima > this.saluteMassima) this.salute += massima - this.saluteMassima; // più salute massima: la salute sale
    this.saluteMassima = massima;
    if (this.salute > massima) this.salute = massima;
    this.fiaschetta?.impostaMassimo(FIASCHETTA.sorsi + Math.round(per('lacrimaDiLumen')) + this.percorso.sorsiComprati); // il Calice riverso: +1 sorso per livello; la Sosta
    this.velocita = BASE.velocita * (1 + this.pg.velocita + per('aliDiFalena') + meta.velocita + (this.rompibili && this.rompibili.bagliore > 0 ? BAGLIORE.velocita : 0));
    // l'abilità: il Cero del rito toglie colpi per caricarla, i Ceri gemelli ne aggiungono e la fanno durare di più
    if (this.abilita) {
      this.abilita.colpi = Math.max(1, Math.round(ABILITA_STANZA.colpi * (1 - meta.rito)) + (ha('ceriGemelli') ? AS.ceriGemelli.colpi : 0));
      this.abilita.moltDurata = ha('ceriGemelli') ? 1 + AS.ceriGemelli.durata : 1;
    }
    // le Lacrime di Lumen: quanto vale una (Cero delle anime, Cuore avido) e da dove volano (Cero del raccolto; a stanza
    // ripulita da ovunque)
    if (this.rompibili) {
      this.rompibili.valoreLacrima = (1 + meta.lacrime) * (ha('cuoreAvido') ? 1 + AS.cuoreAvido.lacrime : 1);
      this.rompibili.raggioLacrime = this.percorso.fase === 'lotta' ? LACRIME.raccolta * (1 + meta.raccolta) : 1e5;
    }
    this.rigenerazione = per('erbeAmare');
    this.scudo = per('scudoDiFerro');
    this.statGrazia.finestra = (GRAZIA_STANZA.finestra + per('campanellaDArgento')) * (ha('danzaMacabra') ? 1 + AS.danzaMacabra.finestra : 1);
    this.statGrazia.durata = GRAZIA_STANZA.durata * (ha('danzaMacabra') ? AS.danzaMacabra.durata : 1); // Danza macabra (4/12)
    // la Lanterna a mano: i numeri del suo livello nel gioco a stanze (data/armi-stanze.ts), danno a intervallo
    const L = LANTERNA_STANZE.livelli, liv = L[Math.min(L.length, this.percorso.livelloLanterna) - 1];
    this.dannoLanterna = liv.danno;
    this.arsenale.intervalloDaFuori(F.lanterna, liv.danno, liv.dannoMassimo);
    this.arsenale.ricalcolaForbici(); // gli Echi: così anche un numero cambiato dal LAB vale subito
    this.arsenale.intervalloDaFuori(F.abilita, ABILITA_STANZA.colpo.danno, ABILITA_STANZA.colpo.dannoMassimo); // il colpo del Cerchio di luce
    this.attacco.ricarica = liv.ricarica * b.ricarica;
    this.attacco.raggio = liv.raggio * (1 + area);
    this.attacco.ampiezza = liv.ampiezza * (this.arsenale.unitaId(LANTERNA_STANZE.id) ? 1 + NUMERI_UNIONI_STANZE.faro.arco : 1); // Faro dei morti
    this.attacco.spalle = liv.spalle;
    // la mossa dura quanto l'animazione attack, se lo sprite ce l'ha; il colpo ferisce quando l'asta cala
    const mossa = this.durataMossa;
    this.attacco.durataPosa = mossa > 0 ? mossa : ATTACCO.posa;
    this.attacco.anticipo = mossa > 0 ? Math.min(ATTACCO.anticipo, mossa) : 0;
  }

  /** Il Lampionaio subisce un colpo (se non è in Quiete, o sempre con «forza»): lampo, scossa, vibrazione; poi la Quiete; a zero salute cade. */
  ferisci(danno: number, forza = false): void {
    if ((this.inQuiete > 0 && !forza) || this.morto) return;
    if (this.rompibili.bagliore > 0 && !forza) return; // il Bagliore: nessun danno
    const C = COMBATTIMENTO_STANZA;
    if (!forza && this.corona > 0 && this.nemici.daCapo) danno *= 1 + DONI_MOSAICI.corona.subito; // Corona incrinata
    // il Rosario (4/12): lo Specchio rotto fa subire di più, il Peccato il doppio; il Martire libera l'onda sacra
    if (this.percorso.ha('specchioRotto')) danno *= 1 + AS.specchioRotto.dannoSubito;
    if (this.percorso.peccato) danno *= 1 + ROSARIO_STANZE.peccato;
    if (!forza && this.percorso.ha('martire')) this.ondaMartire();
    this.ferite++;
    if (this.percorso.ceri > 0) {
      this.percorso.ceri--; // Ultimo cero: ogni ferita ne spegne uno
      this.ceriSpenti++;
      this.avvisa('Un cero si spegne');
    }
    this.inQuiete = this.quiete;
    this.lampoFerita = C.lampo;
    this.feritaAnim = this.durataAnim('hurt');
    this.effetti.scuoti(C.scossa.forza, C.scossa.durata);
    suona('danno');
    vibra('media');
    if (this.immortale) return;
    // la salute in più va via per prima
    let netto = danno * (1 - this.scudo);
    const assorbito = Math.min(this.extra, netto);
    this.extra -= assorbito;
    netto -= assorbito;
    this.sim.ferita(Math.min(this.salute, netto));
    this.salute = Math.max(0, this.salute - netto);
    if (this.salute <= 0 && this.percorso.secondaCandela && !this.percorso.secondaCandelaUsata) {
      // la Seconda candela (4/12): una volta per Veglia ti rialzi con una parte della salute, intoccabile per un attimo
      this.percorso.secondaCandelaUsata = true;
      this.salute = this.saluteMassima * SECONDA_CANDELA.salute;
      this.inQuiete = SECONDA_CANDELA.invulnerabilita;
      this.avvisa('Ritorna... O, Lumen.');
      suona('alba');
      vibra('forte');
      return;
    }
    if (this.salute <= 0) {
      this.morto = true;
      if (!this.bot) {
        cancellaVeglia(); // caduto: la Veglia salvata non c'è più
        const s = carica(); // le cadute aprono i mosaici (19/11)
        s.caduteStanze++;
        salva(s);
      }
      this.attesaFine = C.attesaFine;
      this.grazia = 0;
      this.comandi.lascia();
      this.attacco.lascia();
      this.tastoPausa.hidden = true;
      suona('morte');
      vibra('forte');
      this.chiudiSim(false);
    }
  }

  /** Schivata perfetta: parte la Grazia (più danno e più velocità per qualche secondo; una nuova non accorcia quella in corso). */
  iniziaGrazia(): void {
    if (this.grazia <= 0) this.graziaDa = 0;
    this.grazia = Math.max(this.grazia, this.statGrazia.durata);
    this.rallentatore = GRAZIA_STANZA.rallentatore.durata; // un attimo al rallentatore: si sente che è riuscita
    this.scrittaVita = COMBATTIMENTO_STANZA.scritta.durata;
    suona('speciale');
    vibra('leggera');
  }

  /** Il centro del corpo del personaggio, da cui partono i colpi (sempre lo stesso oggetto). */
  private corpo(): { x: number; y: number } {
    this.puntoCorpo.x = this.x;
    this.puntoCorpo.y = this.y - COLPI.corpo;
    return this.puntoCorpo;
  }

  /** Il gioco è fermo: pausa, Laboratorio aperto, telefono da ruotare, Lampionaio caduto, carte aperte, passaggio, fine. */
  fermo(): boolean {
    return this.pausa || this.pausaLab || this.ruota || this.morto || this.doni?.aperta || this.passaggio > 0 || this.finita || !!this.rivelazione?.attiva || !!this.negozio?.eAperto;
  }

  /**
   * Tasto Indietro: apre la pausa e basta; dentro la pausa chiude solo la conferma, le impostazioni o «Come si gioca»
   * (si riprende solo dal pulsante); dalla fine torna al titolo.
   */
  indietro(): boolean {
    if (this.negozio?.eAperto) this.negozio.chiudi();
    else if (!this.pannelloFine.hidden) this.alTitolo();
    else if (!this.pausa) this.apriPausa();
    else if (!chiudiConferma(this.radice)) {
      if (this.impostazioni.eAperta) this.impostazioni.indietro();
      else if (this.come.eAperta) this.come.chiudi();
      else if (this.compendio.eAperto) this.compendio.chiudi();
    }
    return true;
  }

  /** Torna al titolo con la dissolvenza a retino (la Veglia resta salvata all'ingresso della stanza). */
  alTitolo(): void {
    if (this.uscendo) return;
    this.uscendo = true;
    dissolvenza(this.radice, 'esce', TITOLO.dissolvenza, () => this.scene.start('Titolo'));
  }

  /**
   * Le scoperte del Compendio (4/12), una volta al secondo: armi, Echi, doni e Unioni presi, i loro stati, i nemici in campo,
   * il tipo di stanza, le meccaniche successe. Si salvano sul dispositivo una volta per stanza. Il bot non registra niente.
   * Oggetti rotti e reazioni fatte si collegheranno quando lo sblocco del Compendio si accende (vedi roadmap).
   */
  private leggiScoperte(): void {
    if (this.bot) return;
    registra('arma-lanterna');
    registra('abilita-cerchio');
    registra('mappa-mondo');
    registra('meccanica-veglia');
    const aff = new Set<string>(['luce']);
    for (const p of this.arsenale.possedute) {
      registra(`arma-${p.arma.id}`);
      const a = (AFFINITA_ARMI as Record<string, string>)[p.arma.id];
      if (a) aff.add(a);
      registra('meccanica-echi');
    }
    for (const a of aff) registra(`stato-${a}`);
    if (aff.size > 1) registra('stati-reazioni');
    registra('stati-affinita');
    for (const id of Object.keys(this.percorso.passivi)) if (this.percorso.passivi[id as IdDono]) registra(`dono-${id}`);
    for (const u of UNIONI_SCOPERTE) if (this.arsenale.unitaId(u.arma)) registra(`unione-${u.id}`);
    if (this.nemici.vivi() > 0) {
      registra('nemico-ricaduto');
      registra('nemico-cantore');
      registra('meccanica-avvisi');
      // i nemici nuovi del Mondo 1 (4/12): solo quando sono comparsi davvero
      const o = this.nemici.orda;
      for (let i = 0; i < o.numero; i++) {
        if (o.tipo[i] === ID_PORTABARA) registra('nemico-portabara');
        else if (o.tipo[i] === ID_SPARGICENERE) registra('nemico-spargicenere');
        else if (o.tipo[i] === ID_PREFICA) registra('nemico-prefica');
      }
    }
    const tipo = this.percorso.qui.tipo;
    if (tipo === 'campanaro') registra('capo-campanaro');
    if (tipo === 'boss') { registra('capo-seth'); registra('mappa-capo'); }
    if (tipo === 'tesoro') registra('mappa-tesoro');
    if (tipo === 'sosta') registra('mappa-sosta');
    if (this.percorso.chiavi > 0) registra('oggetto-chiave');
    // il Mondo 1 completo (4/12)
    if (this.percorso.qui.elite) registra('mappa-elite');
    if (this.rompibili.lacrime > 0) registra('oggetto-lacrima');
    if (this.scelta === 'reliquiario' && this.doni.aperta) registra('oggetto-reliquiario');
    if (this.percorso.amuleti.length) registra('oggetto-rosario');
    for (const id of this.percorso.amuleti) registra(`amuleto-${id}`);
    if (this.colpiTirati > 0) registra('meccanica-attacco');
    if (this.grazia > 0) registra('meccanica-grazia');
    if (this.sorsiBevuti > 0) registra('meccanica-fiaschetta');
    if (this.doni.aperta) { registra('meccanica-carte'); registra('rarita-fioca'); }
    if (this.ferite > 0) registra('meccanica-quiete');
    if (this.colpiTirati > 0) registra('meccanica-danno');
  }

  /** Lo stato che serve ai suggerimenti, nello stesso oggetto di sempre. */
  private leggiTutorial(): LetturaTutorial {
    const l = this.lettura;
    l.x = this.x;
    l.y = this.y;
    l.telefono = this.telefono;
    l.fermo = this.fermo();
    l.colpi = this.colpiTirati;
    l.nemici = this.nemici.vivi();
    l.avviso = this.nemici.qualcunoInAvviso();
    l.schivate = this.schivatePerfette + this.nemici.schivate;
    l.abilitaPronta = this.abilita.pronta();
    l.porteAperte = this.porte.aperte;
    l.carteAperte = !!this.doni?.aperta;
    l.sorsi = this.sorsiBevuti;
    return l;
  }

  apriPausa(): void {
    if (this.pausa || this.morto || this.finita) return;
    this.pausa = true;
    this.rivelazione.salta();
    this.doni.sospesa = true;
    this.rompibili.nascondiMosaico();
    this.comandi.lascia();
    this.attacco.lascia();
    this.anims.pauseAll();
    disegnaMinimappa(this.mappaPausa, this.mappa, this.percorso.corrente, null);
    this.componiRosario();
    this.pannelloPausa.hidden = false;
    this.disponi();
  }

  /**
   * Il Rosario nella pausa (4/12): i grani usati e un pulsante per ogni amuleto trovato, che lo accende o lo spegne. Sopra
   * i grani si è in Peccato (danno subito doppio).
   */
  private componiRosario(): void {
    const p = this.percorso, r = this.rosarioPausa;
    r.hidden = p.amuleti.length === 0;
    if (r.hidden) return r.replaceChildren();
    const usati = p.graniUsati(), tot = ROSARIO_STANZE.grani;
    const testa = this.scrittaPixel(`Rosario: ${usati} grani di ${tot} occupati${p.peccato ? ' — Peccato' : ''}`, 'stanze-etichetta');
    const tasti = p.amuleti.map((id) => {
      const a = amuleto(id), acceso = p.ha(id);
      const b = tastoUi(`${a.nome} ${a.grani}`, () => {
        p.commutaAmuleto(id);
        this.cambiaLuce();
        this.componiRosario();
        adattaScritte(this.radice);
      }, 'piccolo');
      b.setAttribute('aria-pressed', String(acceso));
      return b;
    });
    r.replaceChildren(testa, ...tasti);
    adattaScritte(r);
  }

  riprendi(): void {
    if (this.impostazioni.eAperta || this.come.eAperta || this.compendio.eAperto) return; // prima si chiudono loro
    this.pausa = false;
    this.doni.sospesa = false;
    this.pannelloPausa.hidden = true;
    if (!this.fermo()) this.anims.resumeAll();
  }

  /** Un passo di logica: niente disegno qui. */
  private passo(dt: number): void {
    this.attesaTremolio -= dt;
    if (this.attesaTremolio <= 0) {
      this.attesaTremolio = LUCE.intervalloTremolio;
      this.fiamma = this.casoLuce.intero(0, CHIAVI_BUIO.length - 1);
    }
    this.orologio += dt;
    if (this.grazia > 0) {
      // Sudario (Velo funebre unito): con un nemico dentro il velo la Grazia non scade, fino a 9 s in tutto (stanze.sudario.fino)
      this.graziaDa += dt;
      const tiene = this.graziaDa + this.grazia < NUMERI_UNIONI_STANZE.stanze.sudario.fino && this.arsenale.sudario();
      if (tiene !== this.sudarioTiene) {
        this.sudarioTiene = tiene;
        this.arsenale.tingiVelo(tiene);
      }
      if (!tiene) this.grazia -= dt;
      else this.sudarioSecondi += dt;
    } else if (this.sudarioTiene) {
      this.sudarioTiene = false;
      this.arsenale.tingiVelo(false);
    }
    if (this.inQuiete > 0) this.inQuiete -= dt;
    if (this.lampoFerita > 0) this.lampoFerita -= dt;
    if (this.feritaAnim > 0) this.feritaAnim -= dt;
    if (this.scrittaVita > 0) this.scrittaVita -= dt;
    if (this.avvisoVita > 0) this.avvisoVita -= dt;
    this.ricalcola();
    if (this.rigenerazione > 0) this.salute = Math.min(this.saluteMassima, this.salute + this.rigenerazione * dt);
    this.comandi.aggiorna();
    let dx = this.comandi.dx, dy = this.comandi.dy;
    if (this.bot && !this.morto) {
      this.bot.guida(this.x, this.y, this.nemici, this.velocita * (1 + (this.grazia > 0 ? this.statGrazia.velocita : 0)), this.attacco.raggio,
        COMBATTIMENTO_STANZA.raggio, this.salute / this.saluteMassima, this.abilita.pronta(), ABILITA.cerchioDiLuce.raggio);
      dx = this.bot.dx;
      dy = this.bot.dy;
      // stanza vuota con un oggetto da usare (forziere, fonte, la chiave a terra): dritto sull'oggetto
      if (this.percorso.fase === 'porte' && this.nemici.vivi() === 0 && this.oggetto.visible && this.oggettoDaUsare()) {
        const ox = this.oggetto.x - this.x, oy = this.oggetto.y - this.y, d = Math.hypot(ox, oy);
        if (d > 2) {
          dx = ox / d;
          dy = oy / d;
        }
      }
      if (this.bot.colpisce && this.attacco.attesa <= 0) this.attacco.automatico();
      if (this.bot.abilita) this.abilita.usa();
    }
    // durante il fermo d'impatto il Lampionaio non avanza (il resto della stanza sì)
    const fermoColpo = this.fermoColpo > 0;
    if (fermoColpo) this.fermoColpo -= dt;
    const passo = fermoColpo ? 0 : this.velocita * (1 + (this.grazia > 0 ? this.statGrazia.velocita : 0)) * dt;
    this.inMoto = dx !== 0 || dy !== 0;
    if (dx < 0) this.versoSinistra = true;
    else if (dx > 0) this.versoSinistra = false;
    if (this.inMoto) {
      const l = Math.hypot(dx, dy);
      this.guardaX = dx / l;
      this.guardaY = dy / l;
    }
    // i muri: i piedi restano dentro l'area camminabile
    const a = areaCamminabile();
    this.x = Phaser.Math.Clamp(this.x + dx * passo, a.x0, a.x1);
    this.y = Phaser.Math.Clamp(this.y + dy * passo, a.y0, a.y1);
    // urne, giare e lanterne intere: ci si sbatte contro
    this.rompibili.spingiPersonaggio(this.x, this.y, COMBATTIMENTO_STANZA.raggio);
    this.x = Phaser.Math.Clamp(this.rompibili.spintoX, a.x0, a.x1);
    this.y = Phaser.Math.Clamp(this.rompibili.spintoY, a.y0, a.y1);
    this.attacco.aggiorna(dt, this.guardaX, this.guardaY);
    // l'abilità (il cerchio segue il Lampionaio e rallenta chi c'è dentro), poi i nemici: il colpo più forte che arriva
    // in questo passo e le schivate perfette (finestra e sfioro vengono dalla Grazia del Lampionaio)
    this.abilita.aggiorna(dt, this.x, this.y, this.nemici, ABILITA_STANZA.colpo.danno);
    this.nemici.finestra = this.statGrazia.finestra;
    this.nemici.sfioro = this.statGrazia.sfioro;
    const mezzaL = this.scale.width / 2, mezzaA = this.scale.height / 2;
    this.arsenale.senzaBersagli = this.nemici.orda.numero === 0; // senza nemici gli Echi non sparano (Edoardo, 18/11)
    this.arsenale.aggiorna(dt, this.x, this.y, this.guardaX, this.guardaY, mezzaL, mezzaA);
    // il Cerchio di luce acceso rompe ciò che tocca; poi olio, raccolta di gocce e frammenti, Bagliore
    if (this.abilita.attiva > 0) this.rompibili.rompibili.colpitoDa(this.x, this.y - COLPI.corpo, ABILITA.cerchioDiLuce.raggio);
    this.rompibili.aggiorna(dt, this.x, this.y, mezzaL, mezzaA, COMBATTIMENTO_STANZA.raggio);
    // le zone che curano (Acqua santa al potenziale): dentro una pozza si recupera salute
    const cura = this.arsenale.cura(this.saluteMassima);
    if (cura > 0 && !this.morto) this.salute = Math.min(this.saluteMassima, this.salute + cura * dt);
    // Stormo del lutto: i nemici beccati che sono morti entro poco curano
    if (this.arsenale.curaLutto > 0) {
      if (!this.morto) this.salute = Math.min(this.saluteMassima, this.salute + this.arsenale.curaLutto);
      this.sim.curaLutto(this.arsenale.curaLutto);
      this.arsenale.curaLutto = 0;
    }
    // Acquasantiera: i sorsi guadagnati con le uccisioni nelle pozze (a fiaschetta piena il sorso diventa una pozza che cura)
    this.arsenale.fiaschettaPiena = this.fiaschetta.sorsi >= this.fiaschetta.massimo;
    if (this.arsenale.sorsiGuadagnati > 0) {
      this.fiaschetta.sorsi = Math.min(this.fiaschetta.massimo, this.fiaschetta.sorsi + this.arsenale.sorsiGuadagnati);
      this.arsenale.sorsiGuadagnati = 0;
    }
    // la fiaschetta automatica: sotto la soglia si beve da sola, e il sorso cura una parte della salute massima in un secondo
    // Patto di sangue: niente fiaschetta; Cuore avido: cura la metà (4/12)
    const sorso = this.fiaschetta.aggiorna(dt, this.salute, this.saluteMassima, !this.morto && !this.percorso.ha('pattoDiSangue'));
    if (sorso > 0 && !this.morto) {
      this.salute = Math.min(this.saluteMassima, this.salute + sorso * this.saluteMassima * (this.percorso.ha('cuoreAvido') ? AS.cuoreAvido.cura : 1));
      this.sorsiBevuti++;
    }
    // la Falce al potenziale ruba salute solo a salute piena: diventa salute in più (sotto il massimo il furto si perde)
    if (this.arsenale.rubato > 0) {
      if (!this.morto && this.salute >= this.saluteMassima) this.extra = Math.min(POTENZIALI.falce.tetto * this.saluteMassima, this.extra + this.arsenale.rubato);
      this.arsenale.rubato = 0;
    }
    this.nemici.lama = this.arsenale.lama(); // la Lama di luce accieca chi schivi
    this.nemici.midollo = this.arsenale.unitaId('lamaDiLuce'); // Midollo Splendente: i ciechi si colpiscono tra loro
    const danno = this.nemici.aggiorna(dt, this.x, this.y, mezzaL, mezzaA);
    if (danno > 0) this.ferisci(danno);
    // la Lucciola (4/12): ogni tanto abbaglia chi è vicino
    if (this.percorso.ha('lucciola') && (this.attesaLucciola -= dt) <= 0) {
      this.attesaLucciola = AS.lucciola.pausa;
      this.abbagliaVicini(AS.lucciola.raggio, false);
    }
    if (this.nemici.schivate > 0) {
      this.schivatePerfette += this.nemici.schivate;
      // Mano tesa: ogni schivata perfetta cura
      if (this.manoTesa > 0 && !this.morto) {
        const cura = Math.min(this.saluteMassima - this.salute, this.manoTesa * this.nemici.schivate);
        this.salute += cura;
        this.curaMano += cura;
      }
      this.nemici.schivate = 0;
      if (!this.morto) this.iniziaGrazia();
    }
    this.sim.passo(dt, this.salute);
    if (this.morto) return;
    // la stanza del Boss: battuto Seth, dopo un attimo la fine del Mondo 1
    if (this.percorso.fase === 'fine' && (this.attesaCapo -= dt) <= 0) {
      this.mostraFineFetta();
      return;
    }
    // il percorso: ondate della stanza, carte a stanza ripulita (con «ondate automatiche» spente nel LAB resta fermo)
    if (this.ondateAutomatiche && this.percorso.aggiorna(dt, this.nemici, this.x, this.y)) this.apriCarte();
    // le chiavi raccolte da urne e giare (18/11)
    if (this.rompibili.chiavi > 0) {
      this.percorso.chiavi += this.rompibili.chiavi;
      this.rompibili.chiavi = 0;
      this.avvisa('Una chiave');
    }
    // tesoro e Sosta, la chiave sicura: camminando contro l'oggetto lo si usa
    if (this.percorso.fase === 'porte' && this.oggetto.visible && (!this.percorso.qui.ripulita || this.chiaveATerra())
      && Math.hypot(this.x - this.oggetto.x, this.y - this.oggetto.y) < STANZE_SPECIALI.tocco) this.usaOggetto();
    // l'altare della Sosta (4/12): camminandoci contro si apre il negozio (poi bisogna allontanarsi per riaprirlo)
    if (this.percorso.fase === 'porte' && this.altare.visible && !this.bot) {
      const d = Math.hypot(this.x - this.altare.x, this.y - this.altare.y);
      if (d < STANZE_SPECIALI.tocco && this.lontanoDallAltare) {
        this.lontanoDallAltare = false;
        this.comandi.lascia();
        this.attacco.lascia();
        this.negozio.apri();
      } else if (d > STANZE_SPECIALI.tocco * 2) this.lontanoDallAltare = true;
    }
    // le porte aperte: camminandoci contro si passa alla stanza accanto (il bot prima usa l'oggetto, se gli serve)
    if (this.percorso.fase === 'porte' && !this.porteBloccate && !(this.bot && this.oggettoDaUsare())) {
      let k = this.bot ? this.bot.scegliPorta(this.mappa, this.percorso.corrente, this.verso, this.porte.ricompense, this.arsenale.possedute.map((p) => p.arma), this.percorso.chiavi, this.percorso.candeleAccese) : this.porte.attraversata(this.x, this.y);
      // il bot apre con una chiave la porta chiusa a chiave che ha scelto (lui non sbaglia porta)
      if (this.bot && k >= 0 && this.porte.ricompense[k] === 'serratura' && this.percorso.chiavi > 0) this.apriSerratura(k);
      if (this.porte.chiuse[k]) k = -1; // la porta del capo senza la chiave, o chiusa a chiave, non si attraversa
      // contro una porta chiusa: con la chiave compare «Apri» (la porta non si apre da sola, Edoardo 18/11); se no l'avviso
      const kc = k < 0 && !this.bot ? this.porte.controChiusa(this.x, this.y) : -1;
      const serratura = kc >= 0 && this.porte.ricompense[kc] === 'serratura';
      this.mostraApri(serratura && this.percorso.chiavi > 0 ? kc : -1);
      const candele = kc >= 0 && this.porte.ricompense[kc] === 'candele', [accese, tutte] = this.percorso.contaCandele();
      const testo = serratura ? 'Serve una chiave' : candele ? `Accendi le candele: ${accese} di ${tutte}` : 'Serve la chiave del Campanaro';
      if (kc >= 0 && this.portaDaAprire < 0 && (this.avvisoVita <= 0 || this.ultimoAvviso !== testo)) this.avvisa(testo);
      if (k >= 0 && this.botVeloce) {
        // simulazione: niente passaggio a retino, si cambia stanza subito
        this.portaScelta = k;
        this.nuovaStanza();
      } else if (k >= 0) this.attraversa(k);
    } else if (this.portaDaAprire >= 0) this.mostraApri(-1);
  }

  /** L'oggetto della stanza: il forziere del tesoro o la fonte della Sosta (spenti quando sono già stati usati). */
  private mostraOggetto(): void {
    const q = this.percorso.qui;
    this.candela.setVisible(q.candela > 0).setTexture(q.candela === 2 ? SIMBOLO_CANDELA : CANDELA_SPENTA);
    if (q.candela > 0) this.mettiCandela();
    const s = this.percorso.qui, speciale = s.tipo === 'tesoro' || s.tipo === 'sosta', chiave = this.chiaveATerra();
    // nella Sosta (4/12): la fonte a sinistra, l'altare del negozio a destra
    const d = s.tipo === 'sosta' ? SOSTA_NUMERI.distanza : 0;
    this.oggetto.setVisible(speciale || chiave).setPosition(MISURA.larghezza / 2 - d, MISURA.altezza / 2);
    this.altare.setVisible(s.tipo === 'sosta').setPosition(MISURA.larghezza / 2 + d, MISURA.altezza / 2);
    if (chiave) {
      this.oggetto.setTexture(SIMBOLO_CHIAVE).clearTint(); // la chiave sicura, a terra al centro (segnaposto: il simbolo ×3)
      return;
    }
    if (!speciale) return;
    this.oggetto.setTexture(s.tipo === 'tesoro' ? 'stanze-simbolo-tesoro' : 'stanze-simbolo-sosta');
    if (s.ripulita) this.oggetto.setTint(0x55504a).setTintMode(Phaser.TintModes.MULTIPLY);
    else this.oggetto.clearTint();
  }

  /** C'è un oggetto che serve ancora: il forziere chiuso, o la fonte con la fiaschetta non piena. */
  oggettoDaUsare(): boolean {
    const s = this.percorso.qui;
    if (this.chiaveATerra()) return true;
    if (s.ripulita) return false;
    return s.tipo === 'tesoro' || (s.tipo === 'sosta' && this.fiaschetta.sorsi < this.fiaschetta.massimo);
  }

  /** Usa l'oggetto: il forziere apre il Reliquiario del tesoro; la fonte riempie la fiaschetta (se non è già piena). */
  usaOggetto(): void {
    const s = this.percorso.qui;
    if (this.percorso.fase === 'porte' && this.chiaveATerra()) {
      // la chiave sicura (18/11)
      s.chiavePresa = true;
      this.percorso.chiavi++;
      this.avvisa('Una chiave');
      this.mostraOggetto();
      this.aggiornaMinimappa();
      return;
    }
    if (s.ripulita || this.percorso.fase !== 'porte') return;
    if (s.tipo === 'sosta') {
      if (this.fiaschetta.sorsi >= this.fiaschetta.massimo) {
        if (this.avvisoVita <= 0) this.avvisa('La fiaschetta è già piena');
        return;
      }
      this.fiaschetta.sorsi = this.fiaschetta.massimo;
      this.percorso.ripulita();
      this.avvisa('La fiaschetta è piena');
      if (!this.bot) suona('cura');
      this.mostraOggetto();
      this.aggiornaMinimappa();
      this.mostraPorte();
    } else if (s.tipo === 'tesoro') {
      this.percorso.fase = 'carte';
      this.radice.classList.add('con-carte');
      this.comandi.lascia();
      this.attacco.lascia();
      this.giriCarte = 0;
      this.scelta = 'tesoro';
      this.mostraCarte(this.percorso.carteTesoro(), 'Un tesoro');
    }
  }

  /** Il Martire (4/12): l'onda sacra di un colpo subito, che interrompe gli attacchi e consacra chi è vicino. */
  private ondaMartire(): void {
    this.abbagliaVicini(AS.martire.raggio, true);
    this.effetti.reazione(this.x, this.y - COLPI.corpo, AS.martire.raggio, '#dcc07a', '#5a4a20', 0.35);
  }

  /** I nemici entro r: lo stato di Luce (Lucciola) o del Sacro con l'attacco interrotto (Martire). */
  private abbagliaVicini(r: number, sacro: boolean): void {
    const o = this.nemici.orda;
    for (let j = 0; j < o.numero; j++) {
      if (Math.hypot(o.x[j] - this.x, o.y[j] - this.y) > r + o.raggio[j]) continue;
      this.arsenale.statoDaFuori(j, sacro ? CODICE_AFFINITA.sacro : CODICE_AFFINITA.luce, F.abilita);
      if (sacro && !this.nemici.eCapo(j)) this.nemici.interrompi(j);
    }
  }

  /** Il negozio della Sosta (4/12): applica la voce comprata e toglie le Lacrime. Potenziamento e Reliquiario aprono le carte. */
  compra(v: VoceSosta): boolean {
    const p = this.percorso, r = this.rompibili;
    if (Math.floor(r.lacrime) < v.prezzo || (p.comprate[v.id] ?? 0) >= v.quante) return false;
    if (v.id === 'pane' && this.salute >= this.saluteMassima) {
      if (!this.bot) this.avvisa('La salute è già piena');
      return false;
    }
    r.lacrime -= v.prezzo;
    p.comprate[v.id] = (p.comprate[v.id] ?? 0) + 1;
    if (v.id === 'pane') this.salute = Math.min(this.saluteMassima, this.salute + SOSTA_NUMERI.pane * this.saluteMassima * (p.ha('cuoreAvido') ? AS.cuoreAvido.cura : 1));
    else if (v.id === 'sorso') {
      p.sorsiComprati++;
      this.ricalcola();
      this.fiaschetta.sorsi = Math.min(this.fiaschetta.massimo, this.fiaschetta.sorsi + 1);
    } else if (v.id === 'rimescolata') this.doni.aggiungiRimescolate(1);
    else if (v.id === 'potenziamento') this.potenziamenti++;
    else if (v.id === 'reliquiario') this.reliquiari++;
    if (!this.bot) {
      suona(v.id === 'pane' ? 'cura' : 'reliquiario');
      vibra('leggera');
    }
    this.sim.compra(v.id);
    if (v.id === 'potenziamento' || v.id === 'reliquiario') {
      this.negozio.nascondi();
      this.scelta = 'stanza';
      this.giriCarte = 0;
      this.dalNegozio = true;
      if (!this.prossimaScelta()) {
        this.dalNegozio = false;
        if (!this.bot) this.negozio.apri();
      }
    }
    return true;
  }

  /** Le Lacrime spese nella Sosta in questa Veglia. */
  private lacrimeSpese(): number {
    let n = 0;
    for (const v of SOSTA) n += (this.percorso.comprate[v.id] ?? 0) * v.prezzo;
    return n;
  }

  /** LAB: apre subito un Reliquiario (dopo le carte in corso, se ce ne sono). */
  reliquiarioLab(): void {
    this.reliquiari++;
    if (this.doni.aperta) return;
    this.scelta = 'stanza';
    this.giriCarte = 0;
    if (this.percorso.fase === 'lotta' || this.percorso.fase === 'attesa') this.percorso.fase = 'porte';
    this.prossimaScelta();
  }

  /** LAB: apre il negozio della Sosta, ovunque si sia. */
  negozioLab(): void {
    this.comandi.lascia();
    this.attacco.lascia();
    this.negozio.apri();
  }

  /** LAB: dov'è l'altare della Sosta (per andarci contro). */
  posizioneAltare(): { x: number; y: number } {
    return { x: this.altare.x, y: this.altare.y };
  }

  /** Il bot nella Sosta: compra finché può, nell'ordine di BOT_STANZE.sosta. */
  private botCompra(): void {
    for (let giro = 0; giro < 10; giro++) {
      const v = BOT_STANZE.sosta.map((id) => SOSTA.find((x) => x.id === id)!).find((x) => Math.floor(this.rompibili.lacrime) >= x.prezzo
        && (this.percorso.comprate[x.id] ?? 0) < x.quante && (x.id !== 'pane' || this.salute < this.saluteMassima * BOT_STANZE.paneSotto));
      if (!v || !this.compra(v)) return;
    }
  }

  /** Un'ondata di nemici, lontano dal Lampionaio (LAB). */
  nuovaOndata(): void {
    this.nemici.ondata(this.x, this.y);
    this.ondate++;
  }

  /** Ultimo cero: la stanza è ripulita senza ferite, si accende un cero (fino al massimo del dono). */
  private accendiCero(): void {
    const massimo = Math.round(effettoDono(DONO.ultimoCero, this.percorso.passivi.ultimoCero));
    if (massimo <= 0 || this.ferite !== this.feriteIngresso || this.percorso.ceri >= massimo) return;
    this.percorso.ceri++;
    this.ceriAccesi++;
    this.avvisa(`Un cero si accende (${this.percorso.ceri})`);
  }

  /** Fiamma custodita e Corona incrinata: il danno in più sul nemico j (1 = niente in più). */
  private moltBersaglio(j: number): number {
    if (this.fiammaCustodita <= 0 && this.corona <= 0) return 1;
    const o = this.nemici.orda;
    let m = 1;
    if (this.fiammaCustodita > 0) {
      const dx = o.x[j] - this.x, dy = o.y[j] - this.y, r = DONI_MOSAICI.fiamma.raggio + o.raggio[j];
      if (dx * dx + dy * dy <= r * r) m += this.fiammaCustodita;
    }
    if (this.corona > 0 && this.nemici.eCapo(j)) m += this.corona;
    return m;
  }

  /**
   * Il mosaico della Veglia è completo (19/11): la prima volta la sua Vetrata si accende nella Cappella e il suo dono entra
   * nelle carte dalla Veglia dopo; un mosaico già completato dà la Cera. Il bot e le prove (?mosaici=) non salvano niente.
   */
  mosaicoCompleto(): void {
    const k = this.rompibili.indiceMosaico, m = MOSAICI_STANZE[k];
    if (k === this.percorso.mosaici && !this.vetrataNuova) {
      this.vetrataNuova = m.nome;
      if (!this.bot && this.mosaiciLab === null) {
        const s = carica();
        if (s.mosaici === k) {
          s.mosaici = k + 1;
          salva(s);
        }
      }
      this.avvisa(`Vetrata accesa: ${m.nome}`);
    } else {
      this.rompibili.cera += MOSAICI.cera;
      this.avvisa(`Mosaico ritrovato: +${MOSAICI.cera} Cera`);
    }
  }

  /** Stanza ripulita: le carte. Scelta la carta, si aprono le porte. */
  apriCarte(): void {
    this.accendiCero();
    if (this.percorso.ricompensa === 'chiave') {
      // la stanza della chiave sicura (18/11): niente carte, la chiave a terra al centro
      this.sim.stanzaRipulita(this.percorso.stanza, this.salute);
      this.percorso.ripulita();
      this.mostraOggetto();
      this.mostraPorte();
      suona('campana');
      return;
    }
    this.giriCarte = this.percorso.qui.doppia ? PERCORSO.giriDoppia : 1; // dietro una porta chiusa a chiave: la ricompensa doppia
    this.percorso.fase = 'carte';
    this.radice.classList.add('con-carte');
    const carte = this.percorso.carte();
    this.comandi.lascia();
    this.attacco.lascia();
    this.sim.stanzaRipulita(this.percorso.stanza, this.salute);
    if (this.percorso.miniboss && !this.morto) {
      // il Campanaro battuto: un sorso della fiaschetta (17/11), Cera e un Reliquiario (4/12), oltre alle carte della porta scelta
      this.fiaschetta.premio(CAMPANARO.premio.sorsi); // a fiaschetta piena si beve subito
      this.rompibili.cera += CAMPANARO.premio.cera;
      this.reliquiari += RELIQUIARIO_STANZE.campanaro;
      suona('cura');
    }
    // la stanza d'élite (4/12): dopo le carte, il Reliquiario (due con le Ossa d'élite)
    if (this.percorso.qui.elite) this.reliquiari += this.percorso.ha('ossaDelite') ? AS.ossaDelite.reliquiari : ELITE_STANZE.reliquiari;
    this.scelta = 'stanza';
    this.mostraCarte(carte, 'Un nuovo dono', () => this.percorso.carte());
  }

  /**
   * Le carte da scegliere (a stanza ripulita, il tesoro, un Reliquiario, un giro del potenziamento); il bot sceglie da solo.
   * rimescola: le carte nuove se si rimescola (4/12; senza, la scelta non si rimescola).
   */
  private mostraCarte(carte: Dono[], titolo: string, rimescola: (() => Dono[]) | null = null): void {
    if (!carte.length) {
      this.dopoCarta(null);
      return;
    }
    if (this.bot) {
      this.sim.offerte(carte);
      const d = this.bot.scegliCarta(carte, LANTERNA_STANZE.id);
      this.sim.carta(d);
      this.dopoCarta(d);
      return;
    }
    suona(this.scelta === 'reliquiario' ? 'reliquiario' : 'livello');
    this.doni.mostraReliquiario(carte, (d) => this.dopoCarta(d), titolo, rimescola);
    this.comparsa.suCarte([...this.radice.querySelectorAll<HTMLElement>('.doni-carta')], this.doni.zoomCarte, misureHud());
  }

  /** Apre la prossima scelta in attesa: un giro del potenziamento, un altro giro della ricompensa doppia, un Reliquiario. */
  private prossimaScelta(): boolean {
    let carte: Dono[] = [], titolo = '', rimescola: (() => Dono[]) | null = null;
    if (this.potenziamenti > 0) {
      this.potenziamenti--;
      this.scelta = 'potenziamento';
      carte = this.percorso.cartePotenziamento();
      titolo = 'Un potenziamento';
      rimescola = () => this.percorso.cartePotenziamento();
    } else if (this.scelta === 'stanza' && this.giriCarte > 0) {
      carte = this.percorso.carte(); // la ricompensa doppia: un altro giro di carte
      titolo = 'Un altro dono';
      rimescola = () => this.percorso.carte();
    } else if (this.reliquiari > 0) {
      this.reliquiari--;
      this.scelta = 'reliquiario';
      carte = this.percorso.carteReliquiario();
      titolo = 'Un reliquiario';
    }
    if (!carte.length) return false;
    this.ricalcola();
    if (this.percorso.fase === 'porte') this.percorso.fase = 'carte';
    this.radice.classList.add('con-carte');
    this.comandi.lascia();
    this.attacco.lascia();
    this.mostraCarte(carte, titolo, rimescola);
    return true;
  }

  private dopoCarta(d: Parameters<Percorso['scegli']>[0] | null): void {
    this.comparsa.ferma();
    this.radice.classList.remove('con-carte');
    const chiave = this.percorso.chiave, scelta = this.scelta;
    // le carte della stanza e del tesoro ripuliscono la stanza; Reliquiario, potenziamento e Sosta no (4/12)
    if (d && (scelta === 'stanza' || scelta === 'tesoro')) this.percorso.scegli(d);
    else if (d) this.percorso.applica(d);
    else if (scelta === 'stanza' || scelta === 'tesoro') this.percorso.ripulita();
    if (d?.tipo === 'potenziamento') this.potenziamenti += RELIQUIARIO_STANZE.potenziamento.giri;
    if (d?.tipo === 'amuleto') {
      if (this.bot && this.percorso.peccato) this.percorso.commutaAmuleto(d.amuleto.id); // il bot non va in Peccato
      this.cambiaLuce(); // la Lanterna cieca e la Lucciola cambiano la luce
    }
    if (scelta === 'stanza' && d) this.giriCarte--;
    if (scelta === 'stanza' && !d) this.giriCarte = 0;
    if (this.prossimaScelta()) return;
    this.scelta = 'stanza';
    if (this.percorso.fase === 'carte') this.percorso.fase = 'porte'; // finite le scelte, le porte si aprono
    if (this.dalNegozio) {
      this.dalNegozio = false;
      if (!this.bot) {
        // dal negozio della Sosta: scelte le carte, si torna al negozio
        this.ricalcola();
        this.mostraPorte();
        this.negozio.apri();
        return;
      }
    }
    if (!chiave && this.percorso.chiave) this.avvisa('La porta del capo è aperta'); // il Campanaro battuto: la chiave
    else if (d?.tipo === 'unione') this.avvisa(d.unione.nome);
    else if (d?.tipo === 'amuleto') this.avvisa(d.amuleto.nome);
    this.mostraOggetto(); // il forziere del tesoro, aperto
    this.ricalcola();
    this.effetti.preparaFendente(this.attacco.raggio, this.attacco.ampiezza); // la carta può aver cambiato la Lanterna
    this.mostraPorte();
    suona('campana');
    this.scopriUnioni();
  }

  /**
   * Un'Unione si scopre quando arma e dono arrivano ai livelli che servono (19/11, come nel survivor): la prima volta su
   * questo dispositivo parte l'animazione della scoperta, che resta finché non si tocca; la carta arriva alla stanza dopo.
   */
  scopriUnioni(): void {
    if (this.bot) return;
    const nuove = this.percorso.unioniPronte().filter((u) => !this.unioniScoperte.has(u.id));
    if (!nuove.length) return;
    for (const u of nuove) this.unioniScoperte.add(u.id);
    if (!this.immortale) {
      const s = carica();
      s.unioniStanzeScoperte = [...this.unioniScoperte];
      salva(s);
    }
    this.anims.pauseAll();
    this.comandi.lascia();
    this.attacco.lascia();
    suona('reliquiario');
    vibra('media');
    for (const u of nuove) this.mostraScoperta(u);
  }

  /** LAB: le Unioni tornano da scoprire (l'animazione ricompare). */
  dimenticaScoperte(): void {
    this.unioniScoperte.clear();
  }

  /** L'animazione della scoperta di un'Unione (anche dal LAB). */
  mostraScoperta(u: Unione): void {
    const arma = this.percorso.armaUnione(u) ?? ECHI_STANZE.find((a) => a.id === u.arma) ?? LANTERNA_STANZE, dono = DONO[u.dono];
    this.rivelazione.mostra({
      nome: u.nome, ricetta: `${arma.nome} ${LIVELLO_ARMA_UNIONE_STANZE} + ${dono.nome} ${livelloDonoUnione(u.dono)}`,
      arma: arma.icona, dono: dono.icona, unione: iconaUnione(u.id),
    });
  }

  /**
   * Le porte della stanza in cui si è: a stanza da ripulire chiuse e senza medaglione; a stanza vuota (ingresso, ripulita)
   * aperte, con il medaglione della ricompensa della stanza dopo.
   */
  private mostraPorte(): void {
    this.aggiornaMinimappa();
    const p = this.percorso.porte();
    this.verso = p.verso;
    if (this.percorso.fase !== 'porte') {
      this.porte.chiudi(p.muri);
      return;
    }
    this.porte.imposta(p.muri, p.ricompense, p.chiuse, p.elite);
    this.porte.apri();
  }

  /** LAB: le porte della stanza in cui si è, di nuovo (è cambiata la chiave del Campanaro). */
  ridisegnaPorte(): void {
    this.mostraPorte();
  }

  /** Il seme del disegno della stanza n (lastre, muri e rompibili; n = indice della mappa + 1): separato dal caso della logica. */
  semeStanza(n: number): number {
    return (this.seme ^ Math.imul(n, 0x9e3779b1)) >>> 0;
  }

  /** Il Lampionaio entra nella porta k: passaggio a retino, a metà si cambia stanza. */
  attraversa(k: number): void {
    if (this.passaggio > 0 || this.percorso.fase !== 'porte' || k < 0 || k >= this.verso.length || this.porte.chiuse[k]) return;
    this.portaScelta = k;
    // verso una stanza già ripulita il passaggio è più veloce (Edoardo, 17/11)
    this.durataPassaggio = this.mappa.stanze[this.verso[k]].ripulita ? PERCORSO.passaggioRipulita : PERCORSO.passaggio;
    this.passaggio = this.durataPassaggio;
    this.comandi.lascia();
    this.attacco.lascia();
  }

  private avanzaPassaggio(dt: number): void {
    const prima = this.passaggio, meta = this.durataPassaggio / 2;
    this.passaggio = Math.max(0, this.passaggio - dt);
    if (prima > meta && this.passaggio <= meta) this.nuovaStanza();
    // il retino si infittisce fino al nero, poi si dirada (16 = tutto nero)
    const t = this.passaggio > meta ? 1 - (this.passaggio - meta) / meta : this.passaggio / meta;
    const livello = Math.round(16 * Phaser.Math.Clamp(t, 0, 1));
    this.velaPassaggio.hidden = this.passaggio <= 0 || livello <= 0;
    if (!this.velaPassaggio.hidden && this.velaPassaggio.dataset.livello !== String(livello)) {
      this.velaPassaggio.dataset.livello = String(livello);
      this.velaPassaggio.style.backgroundImage = `url(${retino(livello)})`;
    }
  }

  /** Si passa dalla porta scelta: si entra nella stanza accanto dalla porta sul muro opposto (chi esce a destra entra da sinistra). */
  nuovaStanza(): void {
    const k = this.portaScelta, muro = this.porte.muri[k];
    if (!muro) return;
    this.entraInStanza(this.verso[k], MURI[opposto(MURI.indexOf(muro))]);
  }

  /**
   * Entra nella stanza i della mappa, davanti alla porta sul muro «da» (null: al centro, per il LAB). Lastre e rompibili
   * sono sempre gli stessi per quella stanza (i rompibili già rotti restano rotti); una stanza già ripulita è vuota e aperta.
   */
  entraInStanza(i: number, da: Muro | null, ripresa = false): void {
    salvaScoperte(); // le scoperte del Compendio si scrivono sul dispositivo una volta per stanza
    if (!ripresa) this.percorso.qui.rotti = this.rompibili.rotti(); // la stanza che si lascia ricorda cosa è rotto
    if (!ripresa) this.rompibili.raccogliLacrime(); // le Lacrime rimaste a terra, prima della fotografia
    // il punto di controllo (19/11): la Veglia si salva prima di entrare; riprendendola si rifà questo stesso ingresso
    const foto = this.fotografaVeglia(i, da);
    this.ultimaFoto = foto;
    if (this.ingressi++ === this.fotoDaTenere) (window as unknown as { __foto?: VegliaSalvata }).__foto = foto;
    if (!this.bot) salvaVeglia(foto);
    this.nemici.svuota();
    // la stanza d'élite (4/12): i nemici nascono con più salute (Ossa d'élite: ancora di più)
    const sm = this.mappa.stanze[i];
    this.nemici.saluteElite = sm.elite && !sm.ripulita ? ELITE_STANZE.salute * (this.percorso.ha('ossaDelite') ? 1 + AS.ossaDelite.salute : 1) : 0;
    this.lontanoDallAltare = true;
    this.percorso.entra(i);
    this.feriteIngresso = this.ferite;
    const s = this.percorso.qui;
    misuraStanza(eDoppia(s.tipo)); // Campanaro e Boss: la stanza doppia (18/11)
    this.campoArmi();
    creaStanza(this, this.semeStanza(i + 1));
    const vuota = s.tipo === 'ingresso' || s.tipo === 'tesoro' || s.tipo === 'sosta' || s.tipo === 'boss';
    this.rompibili.nuovaStanza(this.semeStanza(i + 1), s.rotti, vuota ? null : MISURA.doppia ? ROMPIBILI_STANZE.arena : ROMPIBILI_STANZE.quanti);
    this.mostraOggetto();
    if (this.percorso.fase === 'lotta') this.sim.entra(this.percorso.stanza, this.percorso.ricompensa, this.salute, s.distanza, s.tipo);
    this.mostraPorte();
    const p = da ? davantiAlMuro(da, PORTE.entrata) : { x: MISURA.larghezza / 2, y: MISURA.altezza / 2 };
    this.x = Math.round(p.x);
    this.y = Math.round(p.y);
    // guarda verso il centro della stanza
    this.guardaX = da === 'sinistra' ? 1 : da === 'destra' ? -1 : 0;
    this.guardaY = da === 'alto' ? 1 : da === 'basso' || !da ? -1 : 0;
    // il Boss: le porte si sono chiuse alle spalle (mostraPorte); battuto Seth, dopo un attimo la fine del Mondo 1
    if (s.tipo === 'boss') this.attesaCapo = this.botVeloce ? 0 : PERCORSO.attesaCapo;
    if (s.tipo === 'sosta' && this.bot) this.botCompra();
  }

  /**
   * La fotografia della Veglia (salvataggio della partita in corso, 19/11): tutto ciò che passa da una stanza all'altra.
   * Mappa, carte, chiavi, Cera, salute, sorsi, Echi con i loro tempi e i generatori del caso: riprendendo, la Veglia
   * va avanti identica. Un sistema nuovo che deve passare tra le stanze si aggiunge qui (e nasce salvabile).
   */
  fotografaVeglia(verso: number, da: Muro | null): VegliaSalvata {
    const scalari = (o: object): string[] => Object.keys(o).filter((k) => !ArrayBuffer.isView((o as Record<string, unknown>)[k]));
    const sistemi: Record<string, Foto> = {
      scena: fotografa(this, [], CAMPI_VEGLIA),
      percorso: fotografa(this.percorso), // con la mappa: stanze ripulite, vasi rotti, chiavi, candele
      arsenale: fotografa(this.arsenale, ['possedute']),
      nemici: fotografa(this.nemici, [], scalari(this.nemici)), // all'ingresso la stanza è vuota: bastano contatori e caso
      orda: fotografa(this.nemici.orda, [], scalari(this.nemici.orda)),
      mondo1: fotografa(this.nemici.mondo1, [], scalari(this.nemici.mondo1)), // Portabara, Spargicenere, Prefica (4/12)
      rompibili: fotografa(this.rompibili),
      doni: fotografa(this.doni, ['carte']),
      fiaschetta: fotografa(this.fiaschetta),
      abilita: fotografa(this.abilita, [], ['carica', 'usi', 'attiva', 'ritmo', 'primo']),
      attacco: fotografa(this.attacco, [], ['attesa', 'posa', 'carica', 'angolo', 'dx', 'dy', 'colpi', 'richiesta', 'rAuto', 'rDX', 'rDY']),
      sim: fotografa(this.sim),
    };
    if (this.bot) sistemi.bot = fotografa(this.bot);
    return {
      versione: VERSIONE_VEGLIA, personaggio: this.pg.id, seme: this.seme, stanza: this.percorso.stanza, verso, da,
      echi: this.arsenale.possedute.map((p) => ({ id: p.arma.id, livello: p.livello })), sistemi,
    };
  }

  /** Rimette la Veglia salvata nella scena appena creata e rifà l'ingresso nella stanza in cui si stava entrando. */
  private riprendiVeglia(v: VegliaSalvata): void {
    for (const e of v.echi) {
      const eco = ECHI_STANZE.find((a) => a.id === e.id);
      if (!eco) continue;
      this.arsenale.aggiungi(eco);
      while (this.arsenale.livello(eco) < e.livello) this.arsenale.potenzia(eco);
    }
    const S = v.sistemi;
    ripristina(this, S.scena);
    ripristina(this.percorso, S.percorso);
    ripristina(this.arsenale, S.arsenale);
    for (const p of this.arsenale.possedute) p.unita = this.arsenale.unita(p.arma); // le Unioni (19/11): si salvano in arsenale.unite
    ripristina(this.nemici, S.nemici);
    ripristina(this.nemici.orda, S.orda);
    if (S.mondo1) ripristina(this.nemici.mondo1, S.mondo1); // le Veglie salvate prima del 4/12 non lo hanno
    ripristina(this.rompibili, S.rompibili);
    ripristina(this.doni, S.doni);
    ripristina(this.fiaschetta, S.fiaschetta);
    ripristina(this.abilita, S.abilita);
    ripristina(this.attacco, S.attacco);
    ripristina(this.sim, S.sim);
    if (this.bot && S.bot) ripristina(this.bot, S.bot);
    this.ingressi = 0;
    this.entraInStanza(v.verso, v.da as Muro | null, true);
  }

  /** Il riquadro in cui volano gli Echi (lapidi, grani del Rosario): il pavimento della stanza in cui si è, normale o doppia. */
  private campoArmi(): void {
    const c = this.arsenale.campo!;
    c.x1 = MISURA.larghezza - STANZA.muroLati;
    c.y1 = MISURA.altezza - STANZA.muroBasso;
  }

  /** LAB: il personaggio guarda in questa direzione (per colpire con J dove serve). */
  guardaVerso(dx: number, dy: number): void {
    this.guardaX = dx;
    this.guardaY = dy;
    this.versoSinistra = dx < 0;
  }

  /**
   * La candela in un punto a caso della stanza, vicino ai muri, lontano dalle porte e dai vasi (Edoardo, 18/11). Con il seme
   * della stanza: tornando, è sempre allo stesso posto.
   */
  /** Dove sta la candela della stanza in cui si è (per il LAB). */
  posizioneCandela(): { x: number; y: number } {
    return { x: this.candela.x, y: this.candela.y };
  }

  private mettiCandela(): void {
    const C = MAPPA.candele, a = areaCamminabile(), caso = new Caso((this.semeStanza(this.percorso.corrente + 1) ^ 0x51ed270b) >>> 0);
    const cx = MISURA.larghezza / 2, cy = MISURA.altezza / 2, porte = [cx, a.y0, a.x0, cy, a.x1, cy, cx, a.y1];
    let x = cx, y = cy;
    for (let t = 0; t < 60; t++) {
      const muro = caso.intero(0, 3), d = caso.intero(C.dalMuro.min, C.dalMuro.max);
      x = muro === 1 ? a.x0 + d : muro === 2 ? a.x1 - d : caso.intero(Math.round(a.x0 + C.dalMuro.min), Math.round(a.x1 - C.dalMuro.min));
      y = muro === 0 ? a.y0 + d : muro === 3 ? a.y1 - d : caso.intero(Math.round(a.y0 + C.dalMuro.min), Math.round(a.y1 - C.dalMuro.min));
      let libero = !this.rompibili.vicinoAVaso(x, y, C.vasi);
      for (let k = 0; k < porte.length && libero; k += 2) libero = Math.hypot(x - porte[k], y - porte[k + 1]) >= C.porte;
      if (libero) break;
    }
    this.candela.setPosition(Math.round(x), Math.round(y));
  }

  /** Accende la candela della stanza in cui si è; con tutte e tre accese, la porta delle candele si apre (18/11). */
  accendiCandela(): void {
    const q = this.percorso.qui;
    if (q.candela !== 1) return;
    q.candela = 2;
    const [accese, tutte] = this.percorso.contaCandele();
    this.mostraOggetto();
    this.aggiornaMinimappa();
    if (this.percorso.fase === 'porte') this.mostraPorte();
    if (this.bot) return;
    this.avvisa(accese >= tutte ? 'La porta delle candele è aperta' : `Candele accese: ${accese} di ${tutte}`);
    suona(accese >= tutte ? 'alba' : 'campana');
    vibra('media');
  }

  /** La chiave sicura è a terra in questa stanza (ripulita e non ancora raccolta). */
  chiaveATerra(): boolean {
    const s = this.percorso.qui;
    return s.ricompensa === 'chiave' && s.ripulita && !s.chiavePresa;
  }

  /** Il pulsante «Apri» per la porta chiusa a chiave k (-1: nascosto). */
  private mostraApri(k: number): void {
    if (k === this.portaDaAprire) return;
    this.portaDaAprire = k;
    this.tastoApri.hidden = k < 0;
  }

  /** Apre con una chiave la porta chiusa a chiave k della stanza in cui si è (18/11). */
  apriSerratura(k: number): void {
    if (k < 0 || this.porte.ricompense[k] !== 'serratura' || !this.percorso.apriSerratura(this.verso[k])) return;
    this.mostraApri(-1);
    this.mostraPorte();
    if (!this.bot) {
      this.avvisa('Porta aperta');
      suona('campana');
      vibra('media');
    }
  }

  /** I contatori sotto la minimappa (Cera della Veglia e chiavi): si riscrivono solo quando cambiano. */
  private aggiornaContatori(): void {
    const [accese, tutte] = this.percorso.contaCandele();
    const lacrime = Math.floor(this.rompibili.lacrime);
    const testo = `${this.rompibili.cera}|${this.percorso.chiavi}|${accese}|${lacrime}`;
    if (testo === this.contati) return;
    this.contati = testo;
    this.numeroLacrime.textContent = String(lacrime);
    this.numeroCera.textContent = String(this.rompibili.cera);
    this.numeroChiavi.textContent = String(this.percorso.chiavi);
    this.numeroCandele.textContent = `${accese}/${tutte}`;
  }

  /** Una scritta breve sopra la testa del Lampionaio (la porta del capo), per PERCORSO.avviso secondi. */
  avvisa(testo: string): void {
    this.ultimoAvviso = testo;
    const chiave = `stanze-avviso-${testo}`;
    if (!this.textures.exists(chiave)) this.textures.addCanvas(chiave, tela(testo, PORTE.colori.echi, '#000000'));
    this.avviso.setTexture(chiave);
    this.avvisoVita = PERCORSO.avviso;
    if (!this.bot) suona('campana');
  }

  /** Fine della partita: il resoconto per le simulazioni (window.__sim), solo quando gioca il bot. */
  private chiudiSim(completata: boolean): void {
    if (!this.bot) return;
    (window as unknown as { __sim?: unknown }).__sim = this.sim.risultato({
      seme: this.seme, completata, tesoro: !!this.mappa.stanze[this.mappa.tesoro]?.ripulita, sosta: !!this.mappa.stanze[this.mappa.sosta]?.ripulita, stanza: this.percorso.stanza, salute: this.salute, saluteMassima: this.saluteMassima,
      uccisi: this.nemici.uccisi, rinascite: this.nemici.rinascite, schivate: this.schivatePerfette, colpiLanterna: this.attacco.colpi,
      usiAbilita: this.abilita.usi, livelloLanterna: this.percorso.livelloLanterna, arsenale: this.arsenale,
      doni: this.percorso.doniInGioco().filter((id) => this.percorso.passivi[id] > 0).map((id) => `${DONO[id].nome} ${this.percorso.passivi[id]}`),
      sudarioSecondi: this.sudarioSecondi, accecatiPolvere: this.nemici.accecatiPolvere,
      mondo: { lacrime: Math.floor(this.rompibili.lacrime + this.lacrimeSpese()), lacrimeRimaste: Math.floor(this.rompibili.lacrime), elite: this.mappa.stanze.filter((x) => x.elite && x.ripulita).length,
        amuleti: this.percorso.amuletiAccesi().map((id) => amuleto(id).nome), secondaCandela: this.percorso.secondaCandelaUsata },
      mosaici: { completato: this.vetrataNuova, frammenti: this.rompibili.frammentiCaduti, ceriAccesi: this.ceriAccesi, ceriSpenti: this.ceriSpenti, ceri: this.percorso.ceri, curaMano: Math.round(this.curaMano), dannoBrace: Math.round(this.arsenale.dannoFonti[F.brace]) },
    });
  }

  /** La fine del Mondo 1, battuto Seth (18/11): nemici battuti, schivate perfette, Cera, la build presa; Ricomincia e Menu. */
  private mostraFineFetta(): void {
    this.finita = true;
    if (!this.bot) cancellaVeglia(); // il Mondo 1 completato: la Veglia è finita
    this.sim.stanzaRipulita(this.percorso.stanza, this.salute); // la battaglia contro Seth, per le simulazioni
    this.chiudiSim(true);
    if (this.botVeloce) return;
    if (this.nemici.sethBattuto > 0) this.rompibili.cera += SETH.premio.cera + CERA_STANZE.mondo; // il premio di Seth e del Mondo completato (4/12)
    if (!this.immortale) {
      const sv = carica(); // i Mondi completati fanno crescere il budget dei Ceri (4/12)
      sv.mondiCompletati++;
      salva(sv);
    }
    this.comandi.lascia();
    this.attacco.lascia();
    this.tastoPausa.hidden = true;
    const p = this.percorso, righe: string[] = [this.rigaStanze(), `Tempo ${this.tempoVeglia()}`, `${this.nemici.uccisi} nemici battuti`, `${this.schivatePerfette} schivate perfette`, `Lanterna ${p.livelloLanterna}`];
    const cera = this.rompibili.portaCera(!this.immortale && !this.bot);
    if (cera > 0) righe.push(`Cera +${cera}`);
    for (const e of this.arsenale.possedute) righe.push(`${e.arma.nome} ${e.livello}`);
    for (const id of p.doniInGioco()) if (p.passivi[id]) righe.push(`${DONO[id].nome} ${p.passivi[id]}`);
    for (const id of p.amuletiAccesi()) righe.push(amuleto(id).nome);
    this.pannelloFine.replaceChildren(
      this.scrittaPixel('Mondo 1 completato', 'stanze-titolo'),
      ...righe.map((t) => this.scrittaPixel(t, 'stanze-etichetta')),
      this.rigaFine('Nuova Veglia'),
    );
    this.pannelloFine.hidden = false;
    suona('alba');
    this.disponi();
  }

  /**
   * La telecamera tiene il personaggio sempre al centro, come nel survivor: il buio è grande quanto lo schermo e segue
   * la lanterna, quindi con il personaggio fuori centro lascerebbe scoperto un pezzo di stanza. Oltre i muri c'è il fondo scuro.
   */
  private disegna(dt: number): void {
    const w = this.scale.width, h = this.scale.height;
    const px = Math.round(this.x), py = Math.round(this.y);
    const cam = this.cameras.main;
    cam.setScroll(px - Math.floor(w / 2) + this.effetti.scossaX, py - Math.floor(h / 2) + this.effetti.scossaY);
    // durante il colpo il personaggio guarda dove colpisce e si sporge un poco (segnaposto dell'animazione attack)
    const colpo = this.attacco.posa > 0, sl = colpo ? ATTACCO.slancio : 0;
    this.giocatore.setPosition(px + Math.round(this.attacco.dx * sl), py + Math.round(this.attacco.dy * sl)).setFlipX(colpo ? this.attacco.dx < 0 : this.versoSinistra);
    // caduto: l'animazione death una volta sola; ferito: hurt, che interrompe anche il colpo
    const cade = this.morto && this.haAnim('death');
    const nuovo = this.attacco.colpi !== this.colpiVisti;
    this.colpiVisti = this.attacco.colpi;
    const tag = this.morto ? (cade ? 'death' : 'idle') : this.feritaAnim > 0 ? 'hurt' : colpo ? 'attack' : this.inMoto && !this.fermo() ? 'walk' : 'idle';
    this.anima(tag, tag === 'attack' && nuovo);
    // ferito: lampo bianco, poi lampeggia finché è in Quiete; in Grazia si illumina a lampi; caduto senza death: steso e scuro
    const C = COMBATTIMENTO_STANZA;
    this.giocatore.setAngle(this.morto && !cade ? (this.versoSinistra ? 90 : -90) : 0);
    this.giocatore.setVisible(this.morto || this.inQuiete <= 0 || Math.floor(this.orologio * C.lampeggio) % 2 === 0);
    if (this.morto && !cade) this.giocatore.setTint(0x5a4a4a).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (this.morto) this.giocatore.clearTint();
    else if (this.lampoFerita > 0) this.giocatore.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else if (this.grazia > 0 && Math.floor(this.orologio * GRAZIA_STANZA.lampi) % 2 === 0) this.giocatore.setTint(GRAZIA_STANZA.alone).setTintMode(Phaser.TintModes.ADD);
    else if (this.rompibili.bagliore > 0 && Math.floor(this.orologio * (this.rompibili.bagliore < BAGLIORE.ultimi ? BAGLIORE.lampiFine : BAGLIORE.lampi)) % 2 === 0) this.giocatore.setTint(BAGLIORE.alone).setTintMode(Phaser.TintModes.ADD);
    else this.giocatore.clearTint();
    this.scrittaGrazia.setPosition(px, py - C.scritta.sopra).setVisible(this.scrittaVita > 0);
    this.avviso.setPosition(px, py - C.scritta.sopra - (this.scrittaVita > 0 ? 24 : 0)).setScale(2).setVisible(this.avvisoVita > 0);
    this.barra.disegna(px, py, this.salute, this.saluteMassima, dt, !this.morto, this.extra);
    const F = this.fiaschetta;
    this.barra.disegnaPallini(px, py, F.sorsi, F.massimo, F.bevendo, F.premiBevuti, dt, !this.morto);
    this.nemici.disegna(cam, px, py);
    // l'ombra segue il corpo quando si sporge per colpire; resta anche mentre lampeggia in Quiete e da caduto
    this.ombra.inizia();
    this.ombra.ombra(this.giocatore, this.giocatore.x, py);
    this.ombra.fine();
    const capo = this.nemici.indiceCapo(), o = this.nemici.orda;
    this.barraCapo.aggiorna(capo >= 0 ? o.salute[capo] / o.saluteMassima[capo] : null, capo >= 0 && o.tipo[capo] === ID_SETH);
    this.aggiornaContatori();
    this.arsenale.disegna();
    this.abilita.disegna(px, py - COLPI.corpo);
    this.impatto.disegna(dt);
    this.attacco.disegna();
    const bx = px - cam.scrollX - Math.floor(this.misureBuio.w / 2);
    const by = py - LUCE.altezza - cam.scrollY - Math.floor(this.misureBuio.h / 2);
    this.rompibili.disegna(cam, this.fiamma, dt);
    this.porte.luce(px, py);
    this.buio.setTexture(this.rompibili.buio(CHIAVI_BUIO[this.fiamma], this.fiamma, bx, by, this.misureBuio.w, this.misureBuio.h, cam)).setPosition(bx, by);
    this.alone.setTexture(CHIAVI_ALONE[this.fiamma]).setPosition(px, py - LUCE.altezza);
  }

  /** Avvia un'animazione; se lo sprite non ha quel tag, resta su idle. death e attack si giocano una volta sola. */
  private anima(tag: string, daCapo = false): void {
    const chiave = this.haAnim(tag) ? `${this.chiaveSprite}:${tag}` : `${this.chiaveSprite}:idle`;
    const una = tag === 'death' || tag === 'attack';
    const a = this.giocatore.anims;
    // già in corso, oppure finita e ferma sull'ultimo fotogramma (death, attack): non si ricomincia
    if (!daCapo && a.currentAnim?.key === chiave && (a.isPlaying || una)) return;
    this.giocatore.play({ key: chiave, repeat: una ? 0 : -1 });
  }

  /** Lo sprite del personaggio ha il tag di Aseprite «tag»? */
  private haAnim(tag: string): boolean {
    return this.anims.exists(`${this.chiaveSprite}:${tag}`);
  }

  /** Quanto dura un'animazione del personaggio, in secondi (0 se lo sprite non ha quel tag). */
  durataAnim(tag: string): number {
    const a = this.anims.get(`${this.chiaveSprite}:${tag}`);
    if (!a) return 0;
    let ms = 0;
    for (const f of a.frames) ms += f.duration;
    return ms / 1000;
  }

  /** «Sei caduto»: quanti nemici sono stati battuti, Ricomincia (la stessa stanza da capo) e Menu. */
  private mostraFine(): void {
    const n = this.nemici.uccisi;
    const conto = this.scrittaPixel(`${n} ${n === 1 ? 'nemico battuto' : 'nemici battuti'}`, 'stanze-etichetta');
    const cera = this.rompibili.portaCera(!this.immortale && !this.bot);
    this.pannelloFine.replaceChildren(
      this.scrittaPixel('Sei caduto', 'stanze-titolo'),
      this.scrittaPixel(this.rigaStanze(), 'stanze-etichetta'),
      this.scrittaPixel(`Tempo ${this.tempoVeglia()}`, 'stanze-etichetta'),
      conto,
      ...(cera > 0 ? [this.scrittaPixel(`Cera +${cera}`, 'stanze-etichetta')] : []),
      this.rigaFine('Riprova'),
    );
    this.pannelloFine.hidden = false;
    this.disponi();
  }

  /** «Riprova» (o «Nuova Veglia») e «Titolo», in fila, in fondo alle schermate di fine. */
  private rigaFine(ancora: string): HTMLElement {
    const riga = document.createElement('div');
    riga.className = 'stanze-riga';
    riga.append(this.tastoScritta(ancora, () => this.scene.restart()), this.tastoScritta('Titolo', () => this.alTitolo()));
    return riga;
  }

  /** «3 stanze attraversate»: le stanze in cui si è entrati dopo l'ingresso. */
  private rigaStanze(): string {
    const n = this.percorso.stanza;
    return `${n} ${n === 1 ? 'stanza attraversata' : 'stanze attraversate'}`;
  }

  /** Il tempo della Veglia, in minuti e secondi (senza le pause). */
  private tempoVeglia(): string {
    const s = Math.floor(this.orologio);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  /** Il Bagliore allarga la luce del personaggio (BAGLIORE.luce); finito, torna com'era. */
  cambiaLuce(): void {
    // nelle simulazioni veloci non si disegna niente: il buio non serve (e senza disegno non si può creare)
    if (!this.botVeloce) this.misureBuio = creaBuio(this, this.scale.width, this.scale.height, LUCE.raggio * this.fattoreLuce());
    this.ricalcola();
  }

  /** Quanto è grande la luce: il Bagliore la allarga, la Lanterna cieca la spegne quasi, la Lucciola la allarga (4/12). */
  private fattoreLuce(): number {
    const p = this.percorso;
    return (this.rompibili && this.rompibili.bagliore > 0 ? BAGLIORE.luce : 1) * (p?.ha('lanternaCieca') ? AS.lanternaCieca.luce : 1) * (p?.ha('lucciola') ? 1 + AS.lucciola.luce : 1);
  }

  private ridimensiona(): void {
    this.misureBuio = creaBuio(this, this.scale.width, this.scale.height, LUCE.raggio * this.fattoreLuce());
    this.controllaVerso();
    this.disponi();
  }

  /** Telefono o tablet in verticale: il gioco a stanze si ferma e chiede di ruotarlo (decisione di Edoardo del 12/11). */
  private controllaVerso(): void {
    const verticale = matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth;
    if (verticale === this.ruota) return;
    this.ruota = verticale;
    this.avvisoRuota.hidden = !verticale;
    if (verticale) {
      this.comandi.lascia();
      this.attacco?.lascia();
      this.anims.pauseAll();
    } else if (!this.fermo()) this.anims.resumeAll();
  }

  /** Pulsante della pausa, pannello della pausa provvisoria e avviso di rotazione (HTML sopra il gioco). */
  private creaInterfaccia(interfaccia: HTMLElement): void {
    this.radice = document.createElement('div');
    this.radice.className = 'stanze';
    this.tastoPausa = document.createElement('button');
    this.tastoPausa.type = 'button';
    this.tastoPausa.className = 'hud-pausa-tasto stanze-tasto-pausa';
    this.tastoPausa.setAttribute('aria-label', 'Pausa');
    this.tastoPausa.append(this.iconaPausa());
    this.tastoPausa.addEventListener('click', () => this.apriPausa());
    this.pannelloPausa = pannello('stanze-pausa-veglia');
    const riprendi = this.tastoScritta('Riprendi', () => this.riprendi());
    riprendi.classList.add('primario');
    this.mappaPausa = document.createElement('canvas');
    this.mappaPausa.className = 'stanze-mappa-pausa';
    // impostazioni e «Come si gioca» prendono il posto della pausa e ci tornano; «Torna al titolo» chiede conferma
    const torna = (): void => {
      this.pannelloPausa.hidden = !this.pausa;
      this.disponi();
    };
    const riga = document.createElement('div');
    riga.className = 'stanze-riga';
    riga.append(
      tastoUi('Impostazioni', () => { this.pannelloPausa.hidden = true; this.impostazioni.apri(); }, 'piccolo'),
      tastoUi('Come si gioca', () => { this.pannelloPausa.hidden = true; this.come.apri(); }, 'piccolo'),
      tastoUi('Compendio', () => { this.pannelloPausa.hidden = true; this.compendio.apri(); }, 'piccolo'),
      tastoUi('Torna al titolo', () => conferma(this.pannelloPausa, 'Tornare al titolo? La Veglia resta salvata all\'ingresso di questa stanza.', 'Titolo', () => this.alTitolo()), 'piccolo'),
    );
    this.rosarioPausa = document.createElement('div');
    this.rosarioPausa.className = 'stanze-rosario';
    this.pannelloPausa.append(this.scrittaPixel('Pausa', 'stanze-titolo'), this.mappaPausa, this.rosarioPausa, riprendi, riga);
    // il negozio della Sosta (4/12)
    this.negozio = new NegozioSosta(this.radice, () => this.rompibili.lacrime, (id) => this.percorso.comprate[id] ?? 0, (v) => this.compra(v), () => {
      if (!this.fermo()) this.anims.resumeAll();
    });
    this.impostazioni = new Impostazioni(this.radice, false, torna);
    this.come = new ComeSiGioca(this.radice, torna);
    this.compendio = new Compendio(this.radice, this, torna);
    this.minimappa = document.createElement('canvas');
    this.minimappa.className = 'stanze-minimappa';
    this.avvisoRuota = avvisoRuota();
    this.velaPassaggio = document.createElement('div');
    this.velaPassaggio.className = 'stanze-passaggio';
    this.velaPassaggio.hidden = true;
    this.pannelloFine = pannello('stanze-fine');
    this.lineaJoystick = document.createElement('div');
    this.lineaJoystick.className = 'stanze-linea';
    this.lineaJoystick.hidden = true;
    // sotto la minimappa: la Cera della Veglia e le chiavi (Edoardo, 18/11), numeri in Jersey 10
    this.contatori = document.createElement('div');
    this.contatori.className = 'stanze-contatori';
    this.numeroCera = document.createElement('span');
    this.numeroChiavi = document.createElement('span');
    this.numeroCandele = document.createElement('span');
    this.numeroLacrime = document.createElement('span');
    for (const [disegno, numero] of [[LACRIMA_DISEGNO, this.numeroLacrime], [GOCCIA, this.numeroCera], [CHIAVE_DISEGNO, this.numeroChiavi], [CANDELA_ICONA, this.numeroCandele]] as const) {
      const riga = document.createElement('div'), icona = telaDisegno(disegno);
      icona.className = 'stanze-contatore-icona';
      icona.dataset.l = String(icona.width);
      icona.dataset.a = String(icona.height);
      riga.append(icona, numero);
      this.contatori.append(riga);
    }
    this.contati = '';
    this.tastoApri = this.tastoScritta('Apri', () => this.apriSerratura(this.portaDaAprire));
    this.tastoApri.classList.add('stanze-apri');
    this.tastoApri.hidden = true;
    this.portaDaAprire = -1;
    this.radice.append(this.lineaJoystick, this.minimappa, this.contatori, this.tastoApri, this.tastoPausa, this.velaPassaggio, this.pannelloPausa, this.pannelloFine, this.avvisoRuota);
    this.barraCapo = new BarraCapo(this.radice);
    interfaccia.append(this.radice);
    this.aggiornaMinimappa();
    this.disponi();
  }

  /** Il pulsante della pausa, disegnato dal codice: un quadrato scuro con il bordo del personaggio e due barre (segnaposto). */
  private iconaPausa(): HTMLCanvasElement {
    const l = STANZA.pausa.lato, c = document.createElement('canvas');
    c.width = c.height = l;
    c.className = 'stanze-scritta';
    const g = c.getContext('2d')!;
    const r = (x: number, y: number, w: number, h: number, colore: string): void => { g.fillStyle = colore; g.fillRect(x, y, w, h); };
    // contorno nero, bordo nel colore del personaggio, fondo scuro e due barre chiare con l'ombra (4/12: più leggibile)
    r(0, 0, l, l, '#000000');
    r(1, 1, l - 2, l - 2, this.pg.colore);
    r(2, 2, l - 4, l - 4, '#2a2119');
    r(2, 2, l - 4, 1, '#4a3c31');
    const barra = Math.max(2, Math.round(l / 6)), alta = l - 10;
    for (const [dx, col] of [[1, '#000000'], [0, '#efe3c8']] as const) {
      r(Math.round(l / 2) - barra - 1 + dx, 5 + dx, barra, alta, col);
      r(Math.round(l / 2) + 1 + dx, 5 + dx, barra, alta, col);
    }
    return c;
  }

  private tastoScritta(testo: string, azione: () => void): HTMLButtonElement {
    return tastoUi(testo, azione);
  }

  /** Una scritta in Tiny5 a pixel interi: un pixel della lettera = 3 pixel di gioco (come nei pulsanti). */
  private scrittaPixel(testo: string, classe: string): HTMLCanvasElement {
    return scrittaUi(testo, classe);
  }

  /** Misure e posizioni dell'interfaccia: dipendono dallo schermo. */
  private disponi(): void {
    if (!this.radice) return;
    const m = misureHud(), b = bordiHud(m), { lato, ingrandimento: z } = STANZA.pausa;
    this.attacco?.disponi(m, b);
    if (this.attacco) this.abilita?.disponi(m, this.attacco.riquadro);
    this.pannelloPausa.style.backgroundSize = this.pannelloFine.style.backgroundSize = this.velaPassaggio.style.backgroundSize = `${4 * m.px}px ${4 * m.px}px`;
    this.barra?.scala(ingr('salute', m));
    // pulsante piccolo, ma l'area di tocco arriva comunque a TOCCO_MINIMO punti (regola dei 44 punti)
    posa(this.tastoPausa, m.W - b.d - lato * z, b.a, m);
    misura(this.tastoPausa, lato, lato, z, m);
    misura(this.tastoPausa.firstElementChild as HTMLElement, lato, lato, z, m);
    this.tastoPausa.style.setProperty('--margine-tocco', `${Math.max(4, Math.ceil((TOCCO_MINIMO - lato * z * m.px) / 2))}px`);
    // la minimappa: in alto a sinistra, o a destra accanto alla pausa (MINIMAPPA.lato, dal LAB)
    if (this.minimappa?.dataset.l) {
      const w = Number(this.minimappa.dataset.l), h = Number(this.minimappa.dataset.a), zm = MINIMAPPA.ingrandimento;
      const mx = MINIMAPPA.lato === 'destra' ? m.W - b.d - lato * z - 4 - w * zm : b.s;
      posa(this.minimappa, mx, b.a, m);
      misura(this.minimappa, w, h, zm, m);
      // i contatori subito sotto, allineati a lei; icone ingrandite come la minimappa, numeri in Jersey 10
      posa(this.contatori, mx, b.a + h * zm + 3, m);
      this.contatori.style.fontSize = `${Math.round(10 * zm * m.px)}px`;
      for (const c of this.contatori.querySelectorAll<HTMLCanvasElement>('canvas')) misura(c, Number(c.dataset.l), Number(c.dataset.a), zm, m);
    }
    // «Apri»: in basso al centro, tra i due joystick
    if (this.tastoApri) {
      this.tastoApri.style.left = '50%';
      this.tastoApri.style.transform = 'translateX(-50%)';
      this.tastoApri.style.bottom = `${(b.b + 24) * m.px}px`;
    }
    if (this.mappaPausa.dataset.l) {
      // nella pausa: grande quanto MINIMAPPA.ingrandimentoPausa, o meno se non ci sta (al massimo 80% della larghezza e 45% dell'altezza)
      const w = Number(this.mappaPausa.dataset.l), h = Number(this.mappaPausa.dataset.a);
      const zp = Math.max(1, Math.min(MINIMAPPA.ingrandimentoPausa, Math.floor((m.W * 0.8) / w), Math.floor((m.H * 0.45) / h)));
      misura(this.mappaPausa, w, h, zp, m);
    }
    adattaScritte(this.radice, m);
    this.impostazioni?.disponi();
    this.come?.disponi();
    this.compendio?.disponi();
    this.negozio?.disponi();
    this.tutorial?.disponi();
  }

  private ridisponi = (): void => this.disponi();

  /** La minimappa nell'angolo: si ridisegna entrando in una stanza (e quando il LAB cambia la mappa). */
  aggiornaMinimappa(): void {
    if (!this.minimappa) return;
    disegnaMinimappa(this.minimappa, this.mappa, this.percorso.corrente, MINIMAPPA.finestra);
    this.disponi();
  }

  private tasto = (e: KeyboardEvent): void => {
    if (this.morto && e.code !== 'KeyM') return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (this.radice.querySelector('.ui-conferma')) return; // la conferma si chiude da sola con Esc
      if (this.negozio.eAperto) {
        this.negozio.chiudi();
        e.preventDefault();
        return;
      }
      if (this.impostazioni.eAperta) this.impostazioni.chiudi();
      else if (this.come.eAperta) this.come.chiudi();
      else if (this.compendio.eAperto) return; // il Compendio gestisce i suoi tasti
      else if (this.pausa) this.riprendi();
      else this.apriPausa();
    } else if (e.code === 'KeyJ') {
      if (!this.fermo()) this.attacco.automatico();
    } else if (e.code === 'Space') {
      this.abilita.usa();
    } else if (e.code === 'KeyE') {
      if (this.portaDaAprire >= 0) this.apriSerratura(this.portaDaAprire); // la porta chiusa a chiave (18/11)
    } else if (e.code === 'KeyM') {
      impostaAudio(!audioAttivo());
    } else {
      return;
    }
    e.preventDefault();
  };
}
