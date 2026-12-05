// Services worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in services.logic.js.
import { mountSimple } from './kit.js';
import { result } from './services.logic.js';

mountSimple('services', result);
