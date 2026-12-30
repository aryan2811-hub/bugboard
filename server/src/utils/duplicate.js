// Duplicate-bug detection by keyword overlap of titles.
//
// How it works (easy to explain):
// 1. Split a title into keywords, lowercased, punctuation removed.
// 2. Drop common stopwords ("the", "is", "on", ...) that carry no meaning.
// 3. Lightly stem each word ("crashes" -> "crash", "loading" -> "load")
//    so small word-form differences still match.
// 4. Similarity = shared keywords / keywords in the shorter title
//    (the "overlap coefficient"). If at least half of the shorter
//    title's keywords appear in the other title, we warn the user.
//    Threshold: 0.5, and at least 2 shared keywords (so a one-word
//    coincidence never triggers a warning).

const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'to', 'of',
  'in', 'on', 'at', 'for', 'with', 'and', 'or', 'not', 'no', 'when',
  'after', 'before', 'while', 'it', 'its', 'this', 'that', 'from', 'by',
  'as', 'does', 'do', 'did', 'can', 'cannot', 'cant', 'into', 'out',
]);

const DUPLICATE_THRESHOLD = 0.5;

function stem(word) {
  if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith('ed')) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith('es')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s')) return word.slice(0, -1);
  return word;
}

function keywords(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOPWORDS.has(word))
    .map(stem);
}

function similarity(titleA, titleB) {
  const a = new Set(keywords(titleA));
  const b = new Set(keywords(titleB));
  if (a.size === 0 || b.size === 0) return { score: 0, shared: 0 };
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return { score: shared / Math.min(a.size, b.size), shared };
}

function isSimilar(titleA, titleB) {
  const { score, shared } = similarity(titleA, titleB);
  return shared >= 2 && score >= DUPLICATE_THRESHOLD;
}

// Given a new title and existing bugs, return the similar ones,
// most similar first.
function findDuplicates(title, existingBugs) {
  return existingBugs
    .map((bug) => ({ bug, ...similarity(title, bug.title) }))
    .filter(({ score, shared }) => shared >= 2 && score >= DUPLICATE_THRESHOLD)
    .sort((x, y) => y.score - x.score)
    .map(({ bug }) => bug);
}

module.exports = { keywords, similarity, isSimilar, findDuplicates, DUPLICATE_THRESHOLD };
