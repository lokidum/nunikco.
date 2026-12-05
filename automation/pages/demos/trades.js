// Trades hub worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in trades.logic.js.
import { mountSimple } from './kit.js';
import { result } from './trades.logic.js';

mountSimple('trades', result);
