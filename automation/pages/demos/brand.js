// Brand worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in brand.logic.js.
import { mountSimple } from './kit.js';
import { result } from './brand.logic.js';

mountSimple('brand', result);
