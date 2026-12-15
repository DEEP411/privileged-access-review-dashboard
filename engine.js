(function (root) {
  "use strict";

  const policy = {
    id: "PAR-2.0",
    date: "2026-12-15",
    staleDays: 90,
    roles: {
      "Support Analyst": ["Read tickets"],
      "Platform Engineer": ["Read logs", "Restart service"],
      "Identity Admin": ["Manage identities"],
      "Vendor Operator": ["Read logs"],
      "Service Account": ["Run backup"],
      "Backup Admin": ["Run backup", "Restore backup"],
    },
  };
  const day = 86400000;

  function ageInDays(date, asOf) {
    return (Date.parse(asOf) - Date.parse(date)) / day;
  }

  function scan(record, asOf, includeLifecycle) {
    const {role, privilege, lastUsed, granted, owner, expires, status, assignmentEnd,
      exceptionId, exceptionPrivilege, exceptionUntil} = record;
    const findings = [];
    const exceptions = [];
    if (status === "Disabled") return {findings, exceptions};

    const ended = includeLifecycle && assignmentEnd && ageInDays(assignmentEnd, asOf) > 0;
    if (ended) {
      findings.push({type: "Retired assignment", severity: "High",
        evidence: "The assignment ended on " + assignmentEnd + " and the grant is enabled."});
    }

    const activity = lastUsed || granted;
    const idleDays = ageInDays(activity, asOf);
    if (idleDays >= policy.staleDays) {
      findings.push({type: "Stale access", severity: "Medium",
        evidence: (lastUsed ? "Last used " : "Unused since grant on ") + activity +
          " (" + idleDays + " days as of " + asOf + ")."});
    }

    const allowed = Object.hasOwn(policy.roles, role) ? policy.roles[role] : null;
    if (!allowed) {
      findings.push({type: "Unknown role", severity: "Medium",
        evidence: role + " is missing from the role allowlist."});
    } else if (!allowed.includes(privilege)) {
      const exceptionApplies = includeLifecycle && !ended && exceptionId &&
        exceptionPrivilege === privilege && exceptionUntil && ageInDays(exceptionUntil, asOf) <= 0;
      if (exceptionApplies) {
        exceptions.push({type: "Approved exception", severity: "Info",
          evidence: exceptionId + " covers " + privilege + " through " + exceptionUntil +
            ". Other policy checks still apply."});
      } else {
        findings.push({type: "Excess privilege", severity: "High",
          evidence: privilege + " falls outside the allowlist for " + role + "."});
      }
    }

    if (!owner.trim()) findings.push({type: "Missing owner", severity: "Medium", evidence: "The owner field is empty."});
    if (expires && ageInDays(expires, asOf) > 0) {
      findings.push({type: "Expired grant", severity: "High",
        evidence: "The grant expired on " + expires + " and is enabled."});
    }

    return {findings, exceptions};
  }

  function comparePolicy(records, asOf, includeLifecycle) {
    const annotated = new Set(records.flatMap(record => record.truth.map(type => record.id + ":" + type)));
    const predicted = records.flatMap(record => scan(record, asOf, includeLifecycle).findings.map(finding => ({
      ...finding, source: record.id,
    })));
    const predictedKeys = new Set(predicted.map(item => item.source + ":" + item.type));
    const falsePositives = predicted.filter(item => !annotated.has(item.source + ":" + item.type));
    const missed = records.flatMap(record => record.truth.filter(type => !predictedKeys.has(record.id + ":" + type))
      .map(type => ({type, source: record.id, evidence: record.note})));
    const correct = predicted.length - falsePositives.length;
    return {
      correct, falsePositives, missed,
      precision: predicted.length ? correct / predicted.length : null,
      recall: annotated.size ? correct / annotated.size : null,
    };
  }

  const engine = {policy, scan, comparePolicy};
  if (typeof module !== "undefined") module.exports = engine;
  else root.ReviewEngine = engine;
})(globalThis);
