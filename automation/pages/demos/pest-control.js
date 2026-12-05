// Pest control worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in pest-control.logic.js.
import { mountSimple } from './kit.js';
import { result } from './pest-control.logic.js';

mountSimple('pest-control', result);
