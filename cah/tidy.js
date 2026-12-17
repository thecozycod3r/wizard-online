// Display-only clean-up of the imported card text, shared by the page (app.js) and the referee server, which sends the cards.
// Convention tags like "(Pax East 2014)" are dropped, and the "repeat your answer here" marker on two prompts becomes a
// token that the page's fill() replaces with the first answer.
export const SAME='\u2063SAME\u2063';  // invisible-separator token, never in real card text
export function tidy(cards){for(const c of cards){c.text=c.text.replace(/\s*\(Pax (?:East|Prime)[^)]*\)\s*$/i,'').replace(/_*\[SAME CARD AGAIN\]_*|\(SAME CARD AGAIN\)\s*/gi,SAME)
  .replace(/(^|[^#\w])([A-Za-z]+)(_{2,})/g,'$1$2 $3').replace(/(_{2,})([A-Za-z])/g,'$1 $2');}}  // "loves___" → "loves ___" (not #hashtag___ or ___2)
