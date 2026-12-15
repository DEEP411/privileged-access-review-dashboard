"use strict";

const {node, byId, badge, metrics, table, download} = UI;
const {samples, cohort, fields} = AccessData;
const {policy, scan, comparePolicy} = ReviewEngine;
const {classify} = AccessModel;

const sampleName = "Synthetic sample";
const pageSize = 12;
const storageKey = "privileged-access-review:" + policy.id + ":" + policy.date;
const sampleDecisions = loadDecisions();
let dataset = sampleName;
let asOf = policy.date;
let decisions = sampleDecisions;
let entries = [];
let current = null;
let page = 0;
let unexported = false;

function loadDecisions() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return new Map(Array.isArray(saved) ? saved.filter(item => Array.isArray(item) &&
      samples.some(record => record.id === item[0]) && item[1] &&
      ["Keep", "Recommend revoke", "Escalate"].includes(item[1].disposition) &&
      typeof item[1].rationale === "string" && typeof item[1].savedAt === "string") : []);
  } catch {
    return new Map();
  }
}

function setDataset(records, name, date) {
  unexported = false;
  dataset = name;
  asOf = date;
  decisions = name === sampleName ? sampleDecisions : new Map();
  entries = records.map(record => {
    const {findings, exceptions} = scan(record, asOf, true);
    const rank = findings.some(item => item.severity === "High") ? 2 : Number(findings.length > 0);
    const evidence = [...findings, ...exceptions].map((item, index) => ({...item, id: record.id + "-F" + (index + 1)}));
    const searchable = [record.id, record.account, record.role, record.privilege, record.system, record.owner]
      .join(" ").toLowerCase();
    return {record, rank, count: findings.length, evidence, searchable};
  }).sort((a, b) => b.rank - a.rank || b.count - a.count || a.record.id.localeCompare(b.record.id));
  resetFilters();
}

function resetFilters() {
  byId("filter").value = "all";
  byId("search").value = "";
  page = 0;
  current = null;
  render();
}

function filteredEntries() {
  const term = byId("search").value.trim().toLowerCase();
  const filter = byId("filter").value;
  return entries.filter(entry => {
    if (term && !entry.searchable.includes(term)) return false;
    switch (filter) {
      case "high": return entry.rank === 2;
      case "flagged": return entry.rank > 0;
      case "unreviewed": return entry.record.status === "Enabled" && !decisions.has(entry.record.id);
      case "reviewed": return decisions.has(entry.record.id);
      default: return true;
    }
  });
}

function renderQueue(visible) {
  const rows = visible.map(entry => {
    const {record, rank, count} = entry;
    const button = node("button", [node("span", record.id), node("small", record.account)],
      {class: "link entry", type: "button", "aria-pressed": String(record.id === current)});
    button.addEventListener("click", () => {
      current = record.id;
      render();
      byId("record-title").focus();
    });
    const disposition = decisions.get(record.id)?.disposition;
    return [
      button,
      node("span", [record.role, node("small", record.system)], {class: "entry"}),
      badge(rank === 2 ? "High · " + count : rank === 1 ? "Review · " + count : "Clear",
        rank === 2 ? "alert" : rank === 1 ? "warn" : "neutral"),
      badge(disposition ? "Reviewed" : (record.status === "Disabled" ? "Disabled" : "Pending"), disposition ? "done" : "neutral"),
    ];
  });
  const queue = byId("queue");
  if (!rows.length) {
    queue.replaceChildren(node("p", "No grants match your filters.", {class: "muted"}));
    return;
  }
  const listing = table(["Grant", "Role and system", "Priority", "Review"], rows);
  listing.tBodies[0].rows[visible.findIndex(entry => entry.record.id === current)]?.classList.add("selected");
  queue.replaceChildren(listing);
}

function renderSummary(record, evidence) {
  const groups = Map.groupBy(evidence, item => item.severity === "Info" ? "Approval evidence" : classify(item.type + " " + item.evidence));
  const lines = [...groups].map(([topic, items]) => node("p", [
    node("strong", topic + " · "), items.map(item => item.type).join(", "),
    ...items.flatMap(item => [" ", node("a", "[" + item.id + "]", {href: "#" + item.id})]),
  ]));
  byId("access-summary").replaceChildren(...(lines.length ? lines : [node("p",
    record.status === "Disabled" ? "This grant is disabled. The policy evaluates enabled grants." :
      "The policy found zero issues in the supplied fields. Check any source note before deciding."
  )]));
}

function renderRecord(entry) {
  byId("record").hidden = !entry;
  byId("clear").hidden = Boolean(entry);
  byId("save-status").textContent = "";
  if (!entry) return;

  const {record, evidence} = entry;
  const saved = decisions.get(record.id);
  const disabled = record.status === "Disabled";
  byId("record-title").textContent = record.id + " · " + record.account;
  byId("record-status").replaceChildren(badge(saved?.disposition || record.status, saved ? "done" : "neutral"));
  const facts = [
    ["System", record.system], ["Role", record.role], ["Permission", record.privilege],
    ["Last activity", record.lastUsed || "No recorded use"], ["Granted", record.granted],
    ["Expires", record.expires || "—"], ["Assignment ends", record.assignmentEnd || "—"],
    ["Owner", record.owner || "Unassigned"],
  ];
  byId("record-fields").replaceChildren(...facts.flatMap(([label, value]) => [node("dt", label), node("dd", value)]));
  byId("record-note").hidden = !record.note;
  byId("record-note").textContent = record.note;
  renderSummary(record, evidence);
  byId("record-findings").replaceChildren(...(evidence.length ? evidence.map(item => node("li", [
    node("strong", item.type + ". "), item.evidence, " ", node("code", "[" + item.id + "]"),
  ], {id: item.id, tabindex: "-1"})) : [node("li", "No automatic findings.")]));

  byId("decision").value = saved?.disposition || "";
  byId("reason").value = saved?.rationale || "";
  byId("decision").disabled = byId("reason").disabled = byId("save").disabled = disabled;
  byId("review-hint").textContent = disabled ? "Review decisions apply to enabled grants." :
    dataset === sampleName ? "Saved sample decisions stay in this browser when storage is available." :
      "Export reviewed grants to keep the decisions from this file.";
}

function render() {
  const rows = filteredEntries();
  const pages = Math.ceil(rows.length / pageSize);
  page = Math.max(0, Math.min(page, pages - 1));
  const visible = rows.slice(page * pageSize, (page + 1) * pageSize);
  if (!visible.some(item => item.record.id === current)) current = visible[0]?.record.id;

  byId("dataset-name").textContent = dataset;
  byId("dataset-date").textContent = " · Policy date " + asOf;
  byId("load-sample").hidden = dataset === sampleName;
  metrics(byId("overview"), [
    ["Grant records", entries.length],
    ["High-priority grants", entries.filter(item => item.rank === 2).length],
    ["Grants flagged", entries.filter(item => item.rank > 0).length],
    ["Human decisions", decisions.size],
  ]);
  byId("result-count").textContent = rows.length + " of " + entries.length + " grants · highest priority first";
  byId("pages").hidden = pages <= 1;
  byId("page-label").textContent = "Page " + (page + 1) + " of " + pages;
  byId("prev").disabled = page === 0;
  byId("next").disabled = page >= pages - 1;
  byId("export").disabled = decisions.size === 0;
  renderQueue(visible);
  renderRecord(visible.find(item => item.record.id === current));
}

function renderEvaluation() {
  const records = [...samples, ...cohort];
  const scenarios = [["Baseline", false], ["Enhanced", true]];
  const percent = value => value == null ? "—" : (value * 100).toFixed(1) + "%";
  const rows = scenarios.map(([label, enabled]) => {
    const result = comparePolicy(records, policy.date, enabled);
    return [label, result.correct, result.falsePositives.length, result.missed.length,
      percent(result.precision), percent(result.recall)].map(String);
  });
  byId("evaluation-context").textContent = records.length + " labeled synthetic grants (" + samples.length +
    " walkthrough cases and " + cohort.length + " generated scenario records). The comparison uses the same dataset and exact grant ID and finding type.";
  byId("benchmark").append(table(
    ["Policy", "Correct flags", "False positives", "Missed findings", "Precision", "Recall"], rows
  ));
  const examples = [
    ["GR-007", "Flagged a backup permission", "Recognized a valid approval through December 31"],
    ["GR-008", "Missed an ended assignment", "Flagged the enabled grant after the assignment ended"],
    ["GR-017", "Missed a departed owner", "Still missed without a structured assignment end date"],
    ["GR-018", "Flagged a backup permission", "Still flagged without structured approval evidence"],
  ];
  byId("cases").append(table(["Sample grant", "Baseline", "Enhanced"], examples));
}

byId("decision-form").addEventListener("submit", event => {
  event.preventDefault();
  const entry = entries.find(item => item.record.id === current);
  if (!entry || entry.record.status === "Disabled") return;
  const disposition = byId("decision").value;
  const rationale = byId("reason").value.trim();
  if (!rationale) {
    byId("save-status").textContent = "Enter a reason for the decision.";
    byId("reason").focus();
    return;
  }
  decisions.set(current, {disposition, rationale, savedAt: new Date().toISOString()});
  if (dataset !== sampleName) unexported = true;
  let savedMessage = "Decision saved for " + current + ".";
  if (dataset === sampleName) {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...sampleDecisions]));
    } catch {
      savedMessage += " Browser storage is unavailable. Export before closing.";
    }
  }
  const savedId = current;
  render();
  if (current === savedId) {
    byId("save").focus({preventScroll: true});
    byId("save-status").textContent = savedMessage;
  } else {
    byId("filter").focus();
    byId("status").textContent = savedMessage;
  }
});

byId("import-form").addEventListener("submit", async event => {
  event.preventDefault();
  const file = byId("csv-file").files[0];
  if (!file) return;
  const date = byId("as-of").value;
  const submit = byId("import-button");
  submit.disabled = true;
  try {
    if (file.size > 2_000_000) throw new Error("Use a CSV smaller than 2 MB.");
    const records = AccessCsv.parse(await file.text(), fields, date);
    if (unexported && !confirm("Replace the current dataset and discard its unexported decisions?")) return;
    setDataset(records, "Imported CSV", date);
    byId("status").textContent = "";
    byId("import-status").textContent = "Loaded " + records.length + " grants from " + file.name + ".";
    byId("search").focus();
  } catch (error) {
    byId("import-status").textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

for (const [control, event] of [["filter", "change"], ["search", "input"]]) {
  byId(control).addEventListener(event, () => {
    page = 0;
    render();
    byId("status").textContent = "";
  });
}
for (const [control, change] of [["prev", -1], ["next", 1]]) {
  byId(control).addEventListener("click", () => {
    page += change;
    render();
    if (byId(control).disabled) byId(change < 0 ? "next" : "prev").focus();
  });
}
byId("clear").addEventListener("click", () => {
  resetFilters();
  byId("search").focus();
});
byId("load-sample").addEventListener("click", () => {
  if (unexported && !confirm("Return to the sample and discard unexported decisions?")) return;
  setDataset(samples, sampleName, policy.date);
  byId("status").textContent = "Synthetic sample loaded.";
  byId("import-status").textContent = "";
  byId("search").focus();
});
byId("template").addEventListener("click", () =>
  download("synthetic-access-grants.csv", AccessCsv.serialize(cohort, fields), "text/csv;charset=utf-8")
);
byId("export").addEventListener("click", () => {
  const log = entries.filter(item => decisions.has(item.record.id)).map(({record, evidence}) => ({
    grantId: record.id,
    ...decisions.get(record.id),
    evidence,
    sourceNote: record.note || null,
  }));
  download("privileged-access-review.json", JSON.stringify({policy: policy.id, asOf, source: dataset, decisions: log}, null, 2),
    "application/json");
  unexported = false;
  byId("status").textContent = "Decision log exported (" + log.length + " grants).";
});

byId("as-of").value = policy.date;
renderEvaluation();
setDataset(samples, sampleName, policy.date);
