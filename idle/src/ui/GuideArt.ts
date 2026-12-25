import lanternfall from './art/guide/lanternfall.jpg';
import pit from './art/guide/cinder-pit.jpg';
import duel from './art/guide/fight-sim.jpg';
import ledger from './art/guide/ledger.jpg';
import sutler from './art/guide/sutler.jpg';
import workshop from './art/guide/workshop.jpg';
import magic from './art/guide/magic.jpg';
import ember from './art/guide/ember-rite.jpg';
import frost from './art/guide/winter-vigil.jpg';
import storm from './art/guide/storm-litany.jpg';
import shade from './art/guide/shade.jpg';
import vault from './art/guide/vault.jpg';
import catacombs from './art/guide/catacombs.jpg';

export const guideArt = { lanternfall, pit, duel, ledger, sutler, workshop, magic, shade, vault, catacombs };

export const spellbookArt = { ember, frost, storm };

const illustrations = import.meta.glob<string>('./art/chronicle/*.jpg', { eager: true, import: 'default', query: '?url' });
export const illustration = (id: string) => illustrations[`./art/chronicle/${id}.jpg`]!;

const activeQuestArt: Record<string, string> = { supper: 'supper-active', seam: 'seam-active', blade: 'blade-active' };
export const openErrandArt = (id: string, fallback?: string) => activeQuestArt[id] ?? fallback ?? id;
