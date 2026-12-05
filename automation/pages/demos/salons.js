// Salon worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in salons.logic.js.
import { mountSimple } from './kit.js';
import { result } from './salons.logic.js';

mountSimple('salons', result);
