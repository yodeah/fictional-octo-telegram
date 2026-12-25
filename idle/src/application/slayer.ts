// What the Gaoler's screen asks of the session. Hunting the task goes through application/hunt.ts.

import { takeTask } from '../rules/farm.ts';
import { abandonTask, buyWare, skipTask } from '../rules/slayer.ts';
import { outcome, type Action } from './session.ts';

export const newTask: Action<null> = (draft, now) => outcome(takeTask(draft, now));

export const passTask: Action<null> = draft => outcome(skipTask(draft));

export const dropTask: Action<null> = draft => outcome(abandonTask(draft));

export const slayerPurchase = (ware: string): Action<null> => draft => outcome(buyWare(draft, ware));
