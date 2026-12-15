(function (root) {
  "use strict";

  const training = {
    "Entitlement policy": ["excess privilege outside allowlist assigned role permissions escalation",
      "unknown role missing from access policy entitlement catalog"],
    "Grant lifecycle": ["stale access last used grant inactivity no recorded use idle",
      "expired grant enabled account past expiry", "retired assignment terminated or transferred former assignment"],
    "Ownership": ["missing owner empty owner field ownership unclear",
      "missing owner assignment orphaned grant"],
  };

  // Multinomial Naive Bayes with Laplace smoothing. The model ranks subjects
  // for the summary. The policy engine exclusively controls flagging.
  const tokens = text => text.toLowerCase().match(/[a-z]+/g) || [];
  const classes = Object.entries(training).map(([label, examples]) => {
    const words = examples.flatMap(tokens);
    const counts = new Map();
    for (const word of words) counts.set(word, (counts.get(word) || 0) + 1);
    return {label, counts, total: words.length, documents: examples.length};
  });
  const vocabulary = new Set(classes.flatMap(item => [...item.counts.keys()]));
  const documentCount = classes.reduce((sum, item) => sum + item.documents, 0);

  function classify(text) {
    const words = tokens(text).filter(word => vocabulary.has(word));
    if (!words.length) return "Other finding";
    const scores = classes.map(item => ({
      label: item.label,
      score: words.reduce((sum, word) =>
        sum + Math.log(((item.counts.get(word) || 0) + 1) / (item.total + vocabulary.size)),
      Math.log(item.documents / documentCount)),
    })).sort((a, b) => b.score - a.score);
    return scores[0].score - scores[1].score < 1e-9 ? "Other finding" : scores[0].label;
  }

  if (typeof module !== "undefined") module.exports = {classify};
  else root.AccessModel = {classify};
})(globalThis);
