// Massage studio worked example (simple pattern): the buttons change the result.
// The default result is already in the page's HTML; the working out is in massage-parlours.logic.js.
import { mountSimple } from './kit.js';
import { result } from './massage-parlours.logic.js';

mountSimple('massage-parlours', result);
