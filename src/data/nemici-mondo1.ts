/**
 * I nemici nuovi del Mondo 1 (4/12, scelti da Edoardo tra cinque proposte): il Portabara, la Spargicenere e la Prefica.
 * Ognuno ha una sagoma sua (largo e basso con la bara sopra la testa, piccola e tonda con l'urna, alta e sottile col velo
 * viola) e un modo diverso di cambiare la stanza: il Portabara carica in linea retta, la Spargicenere chiude la strada con
 * la cenere, la Prefica protegge un alleato. Ogni attacco ha l'avviso a terra (rosso da vicino, arancione da lontano) e
 * lascia spazio alla schivata perfetta. Distanze in pixel di gioco tra i piedi, tempi in secondi.
 * Sprite: bozze V1 del 4/12 fatte con PixelLab (NEMICI/<Nome>/<Nome>_V1.aseprite), da ridisegnare da Edoardo.
 * Tutti i numeri sono di Claude, da rivedere.
 */
export const NEMICI_MONDO1 = {
  // carica: si ferma, a terra compare una striscia rossa larga fino al muro (l'avviso), poi corre dritto lungo la striscia;
  // contro il muro (o un'urna) resta stordito, ed è il momento di colpirlo
  portabara: {
    sprite: 'Portabara', // V1 del 4/12: idle, walk, attack (abbassa la bara come un ariete), special (la corsa), death
    salute: 110, // da 7 a 9 colpi della Lanterna al livello 1: è il più robusto, ma da stordito non si difende
    velocita: 50, // cammina più lento del Ricaduto (60)
    raggio: 20,
    contatto: [4, 8], // danno a chi lo tocca, da… a…
    carica: {
      minima: 60, // carica solo se sei più lontano di così…
      massima: 340, // …e più vicino di così; se no cammina verso di te
      prima: 1.5, // secondi dalla comparsa alla prima carica possibile
      ricarica: 3, // secondi tra la fine di una carica (o dello stordimento) e la prossima
      avviso: 0.8, // la striscia rossa che si riempie; la direzione è decisa all'inizio
      larghezza: 44, // della striscia (come la Carica del Campanaro)
      velocita: 430, // della corsa (il Lampionaio cammina a 270)
      corsa: 520, // px al massimo di una corsa (oltre si ferma da solo, senza stordirsi)
      danno: 20, // a chi prende in pieno (una volta per corsa)
      stordito: 1.4, // secondi fermo dopo aver sbattuto contro il muro o un'urna
      recupero: 0.5, // secondi fermo dopo una corsa finita senza sbattere
    },
    // élite: dopo la prima corsa, subito una seconda con un avviso più corto, verso dove sei adesso
    elite: { seconda: 0.5 },
  },
  // da lontano: si tiene a distanza, poi pesca la cenere dall'urna e la lancia ad arco; dove cadrà compaiono cerchi
  // arancioni in fila sulla tua strada (uno su di te, gli altri davanti e dietro); caduta, la cenere brucia ancora un poco
  spargicenere: {
    sprite: 'Spargicenere', // V1 del 4/12: idle, walk, attack (pesca e lancia), death (l'urna si rompe)
    salute: 45, // 3 o 4 colpi della Lanterna al livello 1
    velocita: 45,
    raggio: 15,
    contatto: [2, 4],
    distanza: { minima: 220, massima: 300 }, // sotto si allontana, sopra si avvicina (il Cantore: 200–250)
    portata: 440, // lancia solo se sei entro questa distanza
    primoLancio: 1.6,
    ricarica: 3.4, // secondi tra la fine di un lancio e l'inizio del successivo
    avviso: 1.1, // dai cerchi a terra alla caduta della cenere
    lancio: 0.45, // dentro l'avviso: in questi secondi pesca e lancia (l'animazione attack), poi la cenere è in volo
    recupero: 0.3,
    cerchi: { quanti: 3, raggio: 30, passo: 62, danno: 14 }, // passo: distanza tra i centri, in fila sulla tua strada
    braci: { durata: 1.5, danno: 5 }, // dove la cenere è caduta: brucia chi ci passa (segue la Quiete del personaggio)
    mano: [30, 70], // da dove parte la cenere: px in avanti e in alto dai piedi (sullo sprite V1)
    volo: 46, // quanto sale l'arco della cenere sopra la retta, in px
    elite: { cerchi: 5 },
  },
  // non attacca: lega un alleato con un filo di luce viola, e finché lei vive e il filo regge l'alleato prende meno danno;
  // si tiene dietro di lui, dalla parte opposta alla tua. Senza alleati scappa
  prefica: {
    sprite: 'Prefica', // V1 del 4/12: idle, walk, attack (alza le mani e lancia il filo), death (il velo vuoto cade)
    salute: 55, // 4 colpi della Lanterna al livello 1
    velocita: 70,
    raggio: 14,
    contatto: [2, 4],
    portata: 260, // lega solo chi è entro questa distanza da lei
    rottura: 360, // oltre questa distanza il filo si spezza
    avviso: 0.7, // il gesto del filo (non è un attacco: niente avviso a terra, solo l'animazione)
    prima: 0.8, // secondi dalla comparsa al primo filo
    ricarica: 1.5, // secondi dopo un filo spezzato (o l'alleato battuto) prima di lanciarne un altro
    riduzione: 0.5, // l'alleato legato prende metà danno
    dietro: 80, // px dietro l'alleato, dalla parte opposta alla tua
    fuga: 240, // senza alleati resta almeno così lontana da te
    mani: [14, 78], // da dove parte il filo: px in avanti e in alto dai piedi (sullo sprite V1)
    elite: { fili: 2 },
  },
  colori: {
    striscia: '#5a1014', // la striscia della carica che si riempie (come lo spicchio del Ricaduto)
    strisciaBordo: '#e0503c',
    corsa: '#ff9c7a', // la striscia nell'istante della carica
    cerchio: '#5a3010', // il cerchio della cenere che si riempie
    cerchioBordo: '#f0a030', // arancione: gli avvisi a distanza (decisione di Edoardo del 13/11)
    cenere: '#8a8178', // i grumi di cenere in volo
    brace: '#f78404', // la cenere caduta che brucia
    braceScura: '#3a2a22',
    filo: '#b45cff', // il filo della Prefica
    filoLuce: '#f1d8ff',
    velo: '#8a3cd0', // l'anello viola ai piedi dell'alleato legato
    stordito: '#f6e08a', // le stelline sopra il Portabara stordito
  },
} as const;
