// Hotels worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in hotels.logic.js.
import { mountSimple } from './kit.js';
import { result } from './hotels.logic.js';

mountSimple('hotels', result);
