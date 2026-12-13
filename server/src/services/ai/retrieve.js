// Finds the team's workflows and assumptions closest to a request by the words they share.
// A team has tens of these, not millions, so plain word overlap is enough and needs no vector index.

const STOP_WORDS = new Set(
  ('the and for with that this from into when then than are was were has have had not but you your our '
    + 'its can will all any how what who why where which about after before over under them they their')
    .split(' '),
);

/** The distinct meaningful words of `text`: lowercase, three letters or more, common words removed. */
export function words(text) {
  const found = String(text).toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return new Set(found.filter((word) => word.length >= 3 && !STOP_WORDS.has(word)));
}

/** Up to `limit` items sharing at least one word with `request`, most shared words first. */
export function rank(request, items, limit = 3) {
  const wanted = words(request);
  return items
    .map((item, index) => ({ item, index, score: [...words(item.text)].filter((word) => wanted.has(word)).length }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map(({ item }) => item);
}
