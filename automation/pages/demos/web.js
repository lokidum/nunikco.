// Website worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in web.logic.js.
import { mountSimple } from './kit.js';
import { result } from './web.logic.js';

mountSimple('web', result);
