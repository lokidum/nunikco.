// Cleaning worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in cleaning.logic.js.
import { mountSimple } from './kit.js';
import { result } from './cleaning.logic.js';

mountSimple('cleaning', result);
