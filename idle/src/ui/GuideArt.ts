import lanternfall from './art/guide/lanternfall.webp';
import pit from './art/guide/cinder-pit.webp';
import duel from './art/guide/fight-sim.webp';
import ledger from './art/guide/ledger.webp';
import sutler from './art/guide/sutler.webp';
import workshop from './art/guide/workshop.webp';
import magic from './art/guide/magic.webp';
import ember from './art/guide/ember-rite.webp';
import frost from './art/guide/winter-vigil.webp';
import storm from './art/guide/storm-litany.webp';
import shade from './art/guide/shade.webp';
import vault from './art/guide/vault.webp';
import catacombs from './art/guide/catacombs.webp';

export const guideArt = { lanternfall, pit, duel, ledger, sutler, workshop, magic, shade, vault, catacombs };

export const spellbookArt = { ember, frost, storm };

const illustrations = import.meta.glob<string>('./art/chronicle/*.webp', { eager: true, import: 'default', query: '?url' });
export const illustration = (id: string) => illustrations[`./art/chronicle/${id}.webp`]!;

const activeQuestArt: Record<string, string> = { supper: 'supper-active', seam: 'seam-active', blade: 'blade-active' };
export const openErrandArt = (id: string, fallback?: string) => activeQuestArt[id] ?? fallback ?? id;
