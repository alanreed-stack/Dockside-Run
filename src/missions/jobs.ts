// Cash and the best-ever cash record. The jobs themselves are in missions.ts.
import { S } from '../state';
import { saveGarage } from './shop';

const BEST_KEY = 'dockside-best';
export function loadBest() { try { S.best = +localStorage.getItem(BEST_KEY) || 0; } catch (e) { /* storage blocked */ } }

export function earn(n: number) {
  S.cash = Math.max(0, S.cash + n);
  if (S.cash > S.best) { S.best = S.cash; try { localStorage.setItem(BEST_KEY, String(S.best)); } catch (e) { /* storage blocked */ } }
  saveGarage();
}
