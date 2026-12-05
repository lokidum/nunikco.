// Landscaping worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in landscaping.logic.js.
import { mountSimple } from './kit.js';
import { result } from './landscaping.logic.js';

mountSimple('landscaping', result);
