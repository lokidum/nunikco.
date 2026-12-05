// Removalist worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in removalists.logic.js.
import { mountSimple } from './kit.js';
import { result } from './removalists.logic.js';

mountSimple('removalists', result);
