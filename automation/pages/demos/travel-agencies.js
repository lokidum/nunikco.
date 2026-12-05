// Travel agency worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in travel-agencies.logic.js.
import { mountSimple } from './kit.js';
import { result } from './travel-agencies.logic.js';

mountSimple('travel-agencies', result);
