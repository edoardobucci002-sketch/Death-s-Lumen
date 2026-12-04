/*
 * Schermata del titolo, presentazione del Lampionaio, «Come si gioca» e suggerimenti della prima Veglia (tappa del 4/12):
 * testi e numeri leggibili da Edoardo. Le scritte dei titoli e dei pulsanti sono in Tiny5 maiuscolo; le righe lunghe in EB Garamond.
 */

export const TITOLO = {
  nome: "Death's Lumen",
  sottotitolo: 'Attraversa la Veglia, stanza dopo stanza', // da rivedere
  // su computer, sotto i pulsanti: i comandi in una riga
  rigaComputer: 'WASD per muoverti · clic per attaccare · Spazio per l\'abilità',
  // il logo: al massimo questi pixel di gioco per pixel della lettera, e non più largo di questa parte dello schermo
  logo: { ingrandimento: 9, larghezza: 0.42 },
  // dissolvenza a retino (16 gradini) all'apertura del titolo e quando si entra o si esce dalla Veglia, in secondi
  dissolvenza: 0.5,
  // la stanza dietro il titolo: il Lampionaio sta a questa parte della larghezza dello schermo
  lampionaioX: 0.68,
  seme: 7, // il seme della stanza disegnata dietro (pavimento e facciata)
} as const;

/** La presentazione del Lampionaio: si vede la prima volta che si preme GIOCA, poi dal titolo. */
export const PRESENTAZIONE = {
  arma: 'Colpisce con la Lanterna in un arco davanti a sé: tocco o J verso il nemico più vicino, trascina o clic per mirare.',
  abilita: 'Ogni colpo a segno carica il Cerchio di luce: pieno, si accende intorno a lui, ferisce e abbaglia.',
  grazia: 'Schiva un attacco all\'ultimo istante: la Grazia ti rende più forte e più veloce per qualche secondo.',
  ritratto: 0.78, // il ritratto è alto al massimo questa parte dello schermo (ingrandimento intero)
} as const;

/** Le righe di «Come si gioca»: comando e spiegazione su telefono, comando e spiegazione su computer. */
export const COME_SI_GIOCA: { telefono: string; computer: string; testo: string; testoComputer?: string }[] = [
  { telefono: 'Pollice a sinistra', computer: 'WASD o frecce', testo: 'Muoviti: il joystick compare dove appoggi il pollice, nella metà sinistra dello schermo.', testoComputer: 'Muoviti.' },
  { telefono: 'Joystick a destra', computer: 'Clic o J', testo: 'Attacca: tocca per colpire il nemico più vicino, trascina per mirare e lascia per colpire.', testoComputer: 'Attacca: il clic colpisce verso il puntatore, J il nemico più vicino.' },
  { telefono: 'Tasto accanto', computer: 'Spazio', testo: 'Cerchio di luce: si carica colpendo; quando è pieno, usalo.' },
  { telefono: 'Schiva all\'ultimo', computer: 'Schiva all\'ultimo', testo: 'Grazia: ogni attacco nemico ha un avviso a terra. Esci all\'ultimo istante e diventi più forte.' },
  { telefono: 'Da sola', computer: 'Da sola', testo: 'Fiaschetta: quando la salute è molto bassa bevi da solo un sorso.' },
  { telefono: 'Tocca la carta', computer: '1 · 2 · 3', testo: 'Ripulita la stanza scegli una carta tra tre; il simbolo sulla porta dice che cosa troverai dopo.' },
  { telefono: 'Tasto in alto', computer: 'P o Esc', testo: 'Pausa: la mappa del Mondo, le impostazioni e il ritorno al titolo.' },
];

/** Lo scopo, in fondo a «Come si gioca». */
export const SCOPO = 'Attraversa le stanze della cripta, trova la chiave del Campanaro e affronta il capo del Mondo. Se cadi, la Veglia ricomincia: le carte cambiano ogni volta.';

/**
 * I suggerimenti della prima Veglia, nell'ordine in cui possono comparire. Ognuno compare quando serve e sparisce quando
 * l'hai fatto (o dopo «dura» secondi, se è solo da leggere). Il testo cambia tra telefono e computer.
 */
export type IdSuggerimento = 'muoviti' | 'attacca' | 'porta' | 'grazia' | 'abilita' | 'fiaschetta' | 'carte';
export const SUGGERIMENTI: { id: IdSuggerimento; titolo: string; telefono: string; computer: string; dura: number }[] = [
  { id: 'muoviti', titolo: 'Muoviti', telefono: 'Appoggia il pollice nella metà sinistra e trascinalo.', computer: 'WASD o le frecce.', dura: 0 },
  { id: 'attacca', titolo: 'Attacca', telefono: 'Tocca il joystick a destra; trascinalo per mirare.', computer: 'Clic verso il puntatore, oppure J.', dura: 0 },
  { id: 'porta', titolo: 'Scegli una porta', telefono: 'Il simbolo sopra la porta dice la ricompensa della stanza dopo.', computer: 'Il simbolo sopra la porta dice la ricompensa della stanza dopo.', dura: 7 },
  { id: 'grazia', titolo: 'Grazia', telefono: 'Prima di colpire il nemico mostra un avviso a terra: esci all\'ultimo istante.', computer: 'Prima di colpire il nemico mostra un avviso a terra: esci all\'ultimo istante.', dura: 8 },
  { id: 'abilita', titolo: 'Cerchio di luce pronto', telefono: 'Tocca il tasto accanto al joystick d\'attacco.', computer: 'Premi Spazio.', dura: 0 },
  { id: 'fiaschetta', titolo: 'Fiaschetta', telefono: 'Con poca salute bevi da solo un sorso. Si riempie nelle Soste.', computer: 'Con poca salute bevi da solo un sorso. Si riempie nelle Soste.', dura: 6 },
  { id: 'carte', titolo: 'Scegli una carta', telefono: 'Tocca la carta che vuoi: arma nuova, potenziamento o dono.', computer: 'Clic sulla carta, oppure 1, 2 o 3.', dura: 0 },
];

/** Quanto bisogna camminare (pixel di gioco) perché «Muoviti» sia fatto. */
export const SOGLIA_CAMMINO = 120;
