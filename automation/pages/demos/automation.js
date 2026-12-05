// Automation worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in automation.logic.js.
import { mountSimple } from './kit.js';
import { result } from './automation.logic.js';

mountSimple('automation', result);
