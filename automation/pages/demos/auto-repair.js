// Mechanic worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in auto-repair.logic.js.
import { mountSimple } from './kit.js';
import { result } from './auto-repair.logic.js';

mountSimple('auto-repair', result);
