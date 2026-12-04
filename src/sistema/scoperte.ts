/*
 * Le scoperte del Compendio: le voci che il giocatore ha già incontrato (un'arma presa, un nemico visto, una stanza
 * visitata…), ricordate sul dispositivo (chiave dl-compendio). Per ora il Compendio è tutto aperto (COMPENDIO.tuttoAperto),
 * ma il gioco registra già: il giorno in cui lo sblocco si accende, le voci scoperte restano aperte.
 * Il LAB può far vedere il Compendio come a un giocatore nuovo (vistaDaNuovo) e dimenticare le scoperte.
 */
import { COMPENDIO } from '../data/compendio';
import { leggi, scrivi } from './mobile';

const CHIAVE = 'dl-compendio';
let scoperte: Set<string> | null = null;
let cambiate = false;
/** LAB: il Compendio come lo vedrebbe un giocatore nuovo, anche se è tutto aperto. */
export const VISTA_LAB = { daNuovo: false };

function insieme(): Set<string> {
  if (scoperte) return scoperte;
  try {
    scoperte = new Set(JSON.parse(leggi(CHIAVE) ?? '[]') as string[]);
  } catch {
    scoperte = new Set();
  }
  return scoperte;
}

/** Segna una voce come scoperta (si salva con salvaScoperte, al massimo una volta per stanza). */
export function registra(id: string): void {
  const s = insieme();
  if (s.has(id)) return;
  s.add(id);
  cambiate = true;
}

export function salvaScoperte(): void {
  if (!cambiate || !scoperte) return;
  scrivi(CHIAVE, JSON.stringify([...scoperte]));
  cambiate = false;
}

export const scoperta = (id: string): boolean => insieme().has(id);

/** La voce si legge? Personaggio e glossario sempre; il resto se è tutto aperto o se è stata scoperta. */
export function aperta(id: string, categoria: string): boolean {
  if (categoria === 'personaggio' || categoria === 'glossario') return true;
  if (COMPENDIO.tuttoAperto && !VISTA_LAB.daNuovo) return true;
  return scoperta(id);
}

export function dimenticaScoperte(): void {
  scoperte = new Set();
  cambiate = false;
  scrivi(CHIAVE, '[]');
}

export const quanteScoperte = (): number => insieme().size;
