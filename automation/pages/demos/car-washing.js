// Car detailing worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in car-washing.logic.js.
import { mountSimple } from './kit.js';
import { result } from './car-washing.logic.js';

mountSimple('car-washing', result);
