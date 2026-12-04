/*
 * Titolo: la prima schermata del gioco (tappa del 4/12, al posto del menu dei personaggi del survivor). Dietro, una stanza
 * della cripta al buio con il Lampionaio fermo nella sua luce (disegnata da Phaser, a pixel interi); davanti, in HTML, il logo,
 * il sottotitolo e i pulsanti: GIOCA (o CONTINUA e NUOVA VEGLIA se c'è una Veglia salvata), IL LAMPIONAIO, COME SI GIOCA,
 * IMPOSTAZIONI, COMPENDIO (la wiki, src/sistema/compendio.ts). La prima volta GIOCA passa dalla presentazione del Lampionaio (src/sistema/presentazione.ts).
 * Si entra e si esce con una dissolvenza a retino. Su telefono e tablet in verticale chiede di ruotarli.
 * Tastiera: frecce su e giù tra i pulsanti, Invio, Esc chiude le finestre. Indietro chiude le finestre; dal titolo esce.
 * Il survivor non si vede più da qui: lo apre solo il Laboratorio (scheda Schermate).
 */
import Phaser from 'phaser';
import { PERSONAGGI } from '../data/personaggi';
import { LUCE } from '../data/mondo';
import { STANZA } from '../data/stanze';
import { TITOLO } from '../data/titolo';
import { FIRMA } from '../sistema/firma';
import { misureHud, bordiHud } from '../sistema/arte';
import { CHIAVI_ALONE, CHIAVI_BUIO, creaBuio } from '../sistema/luce';
import { MISURA, creaStanza, misuraStanza } from '../sistema/stanza';
import { PROFONDITA } from '../sistema/effetti';
import { Caso } from '../sistema/caso';
import { caricaVeglia, cancellaVeglia } from '../sistema/veglia-salvata';
import { Impostazioni } from '../sistema/impostazioni';
import { ComeSiGioca } from '../sistema/come-si-gioca';
import { CappellaStanze } from '../sistema/cappella-stanze';
import { Presentazione } from '../sistema/presentazione';
import { Compendio } from '../sistema/compendio';
import { presentazioneVista, segnaPresentazione } from '../sistema/tutorial';
import { adattaScritte, avvisoRuota, chiudiConferma, conferma, dissolvenza, scrittaPixel, tastoScritta, testoLungo } from '../sistema/ui-stanze';
import type { Stanze } from './Stanze';

export class Titolo extends Phaser.Scene {
  private radice!: HTMLElement;
  private principale!: HTMLElement; // logo e pulsanti
  private logo!: HTMLCanvasElement;
  private ruota!: HTMLElement;
  private impostazioni!: Impostazioni;
  private come!: ComeSiGioca;
  private cappella!: CappellaStanze; // la Cappella delle stanze (4/12)
  private presentazione!: Presentazione;
  compendio!: Compendio; // pubblico per il LAB e le prove
  private giocatore!: Phaser.GameObjects.Sprite;
  private buio!: Phaser.GameObjects.Image;
  private alone!: Phaser.GameObjects.Image;
  private misureBuio = { w: 0, h: 0 };
  private casoLuce = new Caso(STANZA.seme);
  private attesaTremolio = 0;
  private fiamma = 1;
  private uscendo = false;
  private px = 0;
  private py = 0;

  constructor() {
    super('Titolo');
  }

  create(): void {
    this.uscendo = false;
    const pg = PERSONAGGI[0];
    document.documentElement.style.setProperty('--accento', pg.colore);
    // la stanza dietro: l'ingresso della cripta, al buio, con il Lampionaio fermo nella sua luce
    // la stanza doppia: è più larga dello schermo, così ai lati non si vede il vuoto
    misuraStanza(true);
    this.cameras.main.setBackgroundColor(STANZA.colori.fondo);
    creaStanza(this, TITOLO.seme);
    this.px = Math.round(MISURA.larghezza * 0.6);
    this.py = Math.round(MISURA.altezza * 0.45);
    this.giocatore = this.add.sprite(this.px, this.py, pg.sprite).setOrigin(0.5, 1).setDepth(PROFONDITA.personaggio);
    if (this.anims.exists(`${pg.sprite}:idle`)) this.giocatore.play(`${pg.sprite}:idle`);
    this.giocatore.setFlipX(true); // guarda verso il centro dello schermo, dove stanno i pulsanti
    this.misureBuio = this.creaBuio();
    this.buio = this.add.image(0, 0, CHIAVI_BUIO[1]).setOrigin(0).setScrollFactor(0).setDepth(PROFONDITA.buio);
    this.alone = this.add.image(this.px, this.py - LUCE.altezza, CHIAVI_ALONE[1]).setDepth(PROFONDITA.terreno + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.inquadra();

    // l'interfaccia HTML
    const interfaccia = document.getElementById('interfaccia')!;
    interfaccia.replaceChildren();
    this.radice = document.createElement('div');
    this.radice.className = 'titolo';
    this.principale = document.createElement('div');
    this.principale.className = 'titolo-colonna';
    this.impostazioni = new Impostazioni(this.radice, true, () => this.torna(), { cancellato: () => this.componi() });
    this.come = new ComeSiGioca(this.radice, () => this.torna());
    this.cappella = new CappellaStanze(this.radice, () => this.torna());
    this.presentazione = new Presentazione(this.radice, this, () => this.torna());
    this.compendio = new Compendio(this.radice, this, () => this.torna());
    this.ruota = avvisoRuota();
    if (FIRMA) {
      const f = document.createElement('span');
      f.className = 'firma';
      f.textContent = FIRMA;
      this.radice.append(f);
    }
    this.radice.prepend(this.principale);
    this.radice.append(this.ruota);
    interfaccia.append(this.radice);
    this.componi();
    this.controllaVerso();
    dissolvenza(this.radice, 'entra', TITOLO.dissolvenza);

    window.addEventListener('keydown', this.tasto);
    this.scale.on('resize', this.ridimensiona, this);
    window.addEventListener('resize', this.ridisponi);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', this.tasto);
      window.removeEventListener('resize', this.ridisponi);
      this.scale.off('resize', this.ridimensiona, this);
      this.presentazione.chiudi(false);
      this.radice.remove();
    });
  }

  update(_t: number, delta: number): void {
    this.attesaTremolio -= delta / 1000;
    if (this.attesaTremolio <= 0) {
      this.attesaTremolio = LUCE.intervalloTremolio;
      this.fiamma = this.casoLuce.intero(0, CHIAVI_BUIO.length - 1);
    }
    const cam = this.cameras.main;
    const bx = this.px - cam.scrollX - Math.floor(this.misureBuio.w / 2);
    const by = this.py - LUCE.altezza - cam.scrollY - Math.floor(this.misureBuio.h / 2);
    this.buio.setTexture(CHIAVI_BUIO[this.fiamma]).setPosition(bx, by);
    this.alone.setTexture(CHIAVI_ALONE[this.fiamma]);
  }

  /**
   * La telecamera: il Lampionaio a TITOLO.lampionaioX della larghezza, un po' sotto la metà dello schermo, senza uscire
   * dalla stanza (muri compresi); se la stanza è più bassa dello schermo, sta al centro.
   */
  private inquadra(): void {
    const W = this.scale.width, H = this.scale.height;
    const x0 = -STANZA.muroLati, x1 = MISURA.larghezza + STANZA.muroLati - W;
    const y0 = -STANZA.muroAlto, alta = MISURA.altezza + STANZA.muroAlto + STANZA.muroBasso;
    const sx = Phaser.Math.Clamp(this.px - W * TITOLO.lampionaioX, x0, Math.max(x0, x1));
    const sy = alta <= H ? y0 - (H - alta) / 2 : Phaser.Math.Clamp(this.py - H * 0.62, y0, y0 + alta - H);
    this.cameras.main.setScroll(Math.round(sx), Math.round(sy));
  }

  /** Il buio, grande il doppio dello schermo: il Lampionaio non sta al centro e il buio deve coprire anche l'altro lato. */
  private creaBuio(): { w: number; h: number } {
    const W = this.scale.width, H = this.scale.height;
    return creaBuio(this, 2 * W, 2 * H, LUCE.raggio, Math.min(W, H));
  }

  /** I pulsanti: dipendono dalla Veglia salvata. */
  private componi(): void {
    const salvata = caricaVeglia();
    this.logo = scrittaPixel(TITOLO.nome, 'titolo-logo', getComputedStyle(document.documentElement).getPropertyValue('--accento').trim());
    const pulsanti = document.createElement('div');
    pulsanti.className = 'titolo-pulsanti';
    if (salvata) {
      pulsanti.append(
        tastoScritta('Continua', () => this.avvia(true), 'primario'),
        tastoScritta('Nuova Veglia', () => conferma(this.radice, 'La Veglia in corso andrà persa. Cominciarne una nuova?', 'Nuova Veglia', () => {
          cancellaVeglia();
          this.gioca();
        }), 'secondario'),
      );
    } else {
      pulsanti.append(tastoScritta('Gioca', () => this.gioca(), 'primario'));
    }
    // i pulsanti secondari in due colonne: Il Lampionaio e Compendio, Come si gioca e Impostazioni
    const altri = document.createElement('div');
    altri.className = 'titolo-secondari';
    altri.append(
      tastoScritta('Cappella', () => this.apri(() => this.cappella.apri()), 'secondario piccolo'),
      tastoScritta('Il Lampionaio', () => this.apri(() => this.presentazione.apri(null)), 'secondario piccolo'),
      tastoScritta('Compendio', () => this.apri(() => this.compendio.apri()), 'secondario piccolo'),
      tastoScritta('Come si gioca', () => this.apri(() => this.come.apri()), 'secondario piccolo'),
      tastoScritta('Impostazioni', () => this.apri(() => this.impostazioni.apri()), 'secondario piccolo'),
    );
    pulsanti.append(altri);
    const parti: HTMLElement[] = [this.logo, testoLungo(TITOLO.sottotitolo, 'stanze-testo titolo-sottotitolo'), pulsanti];
    if (matchMedia('(pointer: fine)').matches) parti.push(testoLungo(TITOLO.rigaComputer, 'stanze-testo titolo-riga'));
    this.principale.replaceChildren(...parti);
    this.disponi();
  }

  /** GIOCA: la prima volta passa dalla presentazione del Lampionaio. */
  private gioca(): void {
    if (presentazioneVista()) {
      this.avvia(false);
      return;
    }
    this.apri(() => this.presentazione.apri(() => {
      segnaPresentazione();
      this.avvia(false);
    }));
  }

  /** Entra nella Veglia (nuova o quella salvata) con la dissolvenza a retino. */
  private avvia(riprendi: boolean): void {
    if (this.uscendo) return;
    this.uscendo = true;
    const v = riprendi ? caricaVeglia() : null;
    dissolvenza(this.radice, 'esce', TITOLO.dissolvenza, () => {
      if (v) (this.scene.get('Stanze') as Stanze).daRiprendere = v;
      this.scene.start('Stanze');
    });
  }

  /** Apre una finestra (impostazioni, come si gioca, presentazione) al posto della colonna dei pulsanti. */
  private apri(fai: () => void): void {
    this.principale.hidden = true;
    fai();
  }

  private torna(): void {
    this.principale.hidden = false;
    this.disponi();
    this.principale.querySelector<HTMLButtonElement>('.primario')?.focus({ preventScroll: true });
  }

  /** Tasto Indietro: chiude la conferma o la finestra aperta; dal titolo lascia fare al sistema (esce). */
  indietro(): boolean {
    if (chiudiConferma(this.radice)) return true;
    if (this.impostazioni.eAperta) this.impostazioni.indietro();
    else if (this.come.eAperta) this.come.chiudi();
    else if (this.presentazione.eAperta) this.presentazione.chiudi();
    else if (this.compendio.eAperto) this.compendio.chiudi();
    else if (this.cappella.eAperta) this.cappella.chiudi();
    else return false;
    return true;
  }

  /** Per il Laboratorio e le prove: apre una delle finestre del titolo. */
  labApri(cosa: 'impostazioni' | 'come' | 'presentazione' | 'compendio' | 'cappella'): void {
    this.indietro();
    if (cosa === 'impostazioni') this.apri(() => this.impostazioni.apri());
    else if (cosa === 'cappella') this.apri(() => this.cappella.apri());
    else if (cosa === 'compendio') this.apri(() => this.compendio.apri());
    else if (cosa === 'come') this.apri(() => this.come.apri());
    else this.apri(() => this.presentazione.apri(null));
  }

  private readonly ridisponi = (): void => this.disponi();

  private ridimensiona(): void {
    this.misureBuio = this.creaBuio();
    this.inquadra();
    this.controllaVerso();
    this.disponi();
  }

  /** Telefono o tablet in verticale: il gioco è in orizzontale, si chiede di ruotarlo. */
  private controllaVerso(): void {
    this.ruota.hidden = !(matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth);
  }

  /** Misure: il logo il più grande possibile (ingrandimento intero) entro TITOLO.logo; il resto a pixel interi. */
  private disponi(): void {
    if (!this.radice) return;
    const m = misureHud(), b = bordiHud(m);
    const larga = Math.floor((m.W * TITOLO.logo.larghezza) / Number(this.logo.dataset.l));
    const alta = Math.floor((m.H * 0.16) / Number(this.logo.dataset.a));
    this.logo.dataset.k = String(Math.max(2, Math.min(TITOLO.logo.ingrandimento, larga, alta)));
    this.principale.style.left = `${Math.max(b.s, Math.round(m.W * 0.07)) * m.px}px`;
    adattaScritte(this.radice, m);
    this.impostazioni.disponi();
    this.come.disponi();
    this.presentazione.disponi();
    this.compendio.disponi();
    this.cappella.disponi();
  }

  /** Frecce su e giù: si passa da un pulsante all'altro della finestra in vista; Esc chiude le finestre. */
  private readonly tasto = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') {
      if (this.indietro()) e.preventDefault();
      return;
    }
    if (e.code !== 'ArrowDown' && e.code !== 'ArrowUp' && e.code !== 'KeyW' && e.code !== 'KeyS') return;
    const strato = this.radice.querySelector<HTMLElement>('.ui-conferma') ?? [...this.radice.querySelectorAll<HTMLElement>('.stanze-pausa')].find((p) => !p.hidden) ?? this.principale;
    const tasti = [...strato.querySelectorAll<HTMLButtonElement>('button')].filter((t) => t.offsetParent !== null);
    if (!tasti.length) return;
    const i = tasti.indexOf(document.activeElement as HTMLButtonElement);
    const giu = e.code === 'ArrowDown' || e.code === 'KeyS';
    const n = i < 0 ? 0 : (i + (giu ? 1 : tasti.length - 1)) % tasti.length;
    tasti[n].focus();
    e.preventDefault();
  };
}
