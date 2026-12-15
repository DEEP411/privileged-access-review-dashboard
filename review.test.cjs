"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {policy, scan, comparePolicy} = require("./engine.js");
const {samples, cohort, fields} = require("./access-data.js");
const csv = require("./csv.js");
const {classify} = require("./model.js");

const record = id => samples.find(item => item.id === id);
const scanSample = (id, enhanced = true) => scan(record(id), policy.date, enhanced);
const types = result => result.findings.map(item => item.type).sort();

test("stale access uses an inclusive 90-day cutoff and grant date when there is no usage", () => {
  assert.deepEqual(types(scanSample("GR-011")), ["Stale access"]);
  assert.deepEqual(types(scanSample("GR-014")), []);
  assert.deepEqual(types(scanSample("GR-005")), ["Stale access"]);
});

test("disabled grants are out of scope and expiry date is inclusive", () => {
  assert.deepEqual(types(scanSample("GR-006")), []);
  assert.deepEqual(types(scanSample("GR-013")), []);
  assert.deepEqual(types(scanSample("GR-003")), ["Expired grant", "Missing owner"]);
});

test("scope, expiry, missing owner, retired assignment, and unknown role take precedence correctly", () => {
  assert.deepEqual(types(scanSample("GR-007", false)), ["Excess privilege"]);
  assert.equal(scanSample("GR-007").exceptions[0].type, "Approved exception");
  assert.deepEqual(types(scanSample("GR-008")), ["Retired assignment"]);
  assert.deepEqual(types(scanSample("GR-015")), ["Unknown role"]);
  assert.deepEqual(types(scanSample("GR-016")), ["Excess privilege", "Retired assignment"]);
  const expiryCase = {...record("GR-007"), exceptionUntil: policy.date, owner: ""};
  assert.deepEqual(types(scan(expiryCase, policy.date, true)), ["Missing owner"]);
  assert.deepEqual(types(scan(expiryCase, "2026-12-16", true)), ["Excess privilege", "Missing owner"]);
  assert.deepEqual(types(scan({...expiryCase, exceptionPrivilege: "Run backup"}, policy.date, true)), ["Excess privilege", "Missing owner"]);
});

test("role lookup only considers roles in the policy", () => {
  assert.deepEqual(types(scan({...record("GR-002"), role: "constructor"}, policy.date, true)), ["Unknown role"]);
});

test("baseline and enhanced policy remain comparable and residual cases visible", () => {
  const set = [...samples, ...cohort];
  const baseline = comparePolicy(set, policy.date, false);
  const enhanced = comparePolicy(set, policy.date, true);
  assert.equal(set.length, 138);
  assert.deepEqual([baseline.correct, baseline.falsePositives.length, baseline.missed.length], [66, 16, 11]);
  assert.deepEqual([enhanced.correct, enhanced.falsePositives.length, enhanced.missed.length], [76, 1, 1]);
  assert.equal(enhanced.falsePositives[0].source, "GR-018");
  assert.equal(enhanced.missed[0].source, "GR-017");
});

test("CSV handles escaped quotes, line breaks, and the entire template", () => {
  const rows = [{...record("GR-007"), note: 'Approval record, "renewal"\nLine two'}];
  assert.equal(csv.parse(csv.serialize(rows, fields), fields, policy.date)[0].note, rows[0].note);
  assert.equal(csv.parse(csv.serialize(cohort, fields), fields, policy.date).length, 120);
});

test("CSV rejects duplicate grants, invalid dates, and incomplete exceptions", () => {
  const good = record("GR-007");
  for (const [data, expected] of [
    [[good, good], /duplicated/],
    [[{...good, granted: "2026-02-30"}], /dates/],
    [[{...good, exceptionUntil: ""}], /exception fields/],
  ]) {
    assert.throws(() => csv.parse(csv.serialize(data, fields), fields, policy.date), expected);
  }
  assert.throws(() => csv.parse('id,account\n"open', fields, policy.date), /closing quote/);
});

test("local classifier groups findings independently of the rule engine", () => {
  assert.equal(classify("Missing owner. The owner field is empty."), "Ownership");
  assert.equal(classify("Retired assignment transfer"), "Grant lifecycle");
  assert.equal(classify("Unknown role missing from the role allowlist"), "Entitlement policy");
});
