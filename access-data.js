(function (root) {
  "use strict";

  const samples = [
    ["GR-001", "Avery Example", "Support Analyst", "Manage identities", "Identity Center", ["Stale access", "Excess privilege"], {lastUsed: "2026-08-12"}],
    ["GR-002", "Jordan Example", "Identity Admin", "Manage identities", "Identity Center", []],
    ["GR-003", "vendor-demo-03", "Vendor Operator", "Read logs", "Observability", ["Missing owner", "Expired grant"], {owner: "", expires: "2026-12-01"}],
    ["GR-004", "Riley Example", "Platform Engineer", "Restart service", "Operations Console", []],
    ["GR-005", "backup-service-05", "Service Account", "Run backup", "Backup Console", ["Stale access"], {lastUsed: ""}],
    ["GR-006", "Morgan Example", "Support Analyst", "Read tickets", "Service Desk", [], {lastUsed: "2026-07-07", status: "Disabled"}],
    ["GR-007", "Casey Example", "Platform Engineer", "Restore backup", "Backup Console", [],
      {exceptionId: "EX-07", exceptionPrivilege: "Restore backup", exceptionUntil: "2026-12-31",
        note: "A temporary cross-team exception covers this backup permission."}],
    ["GR-008", "Taylor Example", "Identity Admin", "Manage identities", "Identity Center", ["Retired assignment"],
      {assignmentEnd: "2026-12-12", note: "The owner transferred out of Identity Operations."}],
    ["GR-009", "vendor-demo-09", "Vendor Partner", "Restart service", "Operations Console", ["Unknown role"]],
    ["GR-010", "Drew Example", "Backup Admin", "Restore backup", "Backup Console", []],
    ["GR-011", "backup-service-11", "Service Account", "Run backup", "Backup Console", ["Stale access"], {lastUsed: "2026-09-16"}],
    ["GR-012", "Jamie Example", "Support Analyst", "Read tickets", "Service Desk", ["Missing owner"], {owner: ""}],
    ["GR-013", "vendor-demo-13", "Vendor Operator", "Read logs", "Observability", [], {expires: "2026-12-15"}],
    ["GR-014", "Alex Example", "Platform Engineer", "Read logs", "Observability", [], {lastUsed: "2026-09-17"}],
    ["GR-015", "Lab Partner", "Vendor Partner", "Read logs", "Observability", ["Unknown role"],
      {exceptionId: "EX-15", exceptionPrivilege: "Read logs", exceptionUntil: "2026-12-31"}],
    ["GR-016", "Roster Example", "Platform Engineer", "Restore backup", "Backup Console", ["Excess privilege", "Retired assignment"],
      {assignmentEnd: "2026-12-14", exceptionId: "EX-16", exceptionPrivilege: "Restore backup", exceptionUntil: "2026-12-31"}],
    ["GR-017", "Departed Example", "Identity Admin", "Manage identities", "Identity Center", ["Retired assignment"],
      {note: "Directory handoff records show the owner left. The assignment end date is absent from the grant feed."}],
    ["GR-018", "Exception Example", "Platform Engineer", "Restore backup", "Backup Console", [],
      {note: "Review evidence confirms a still-valid backup approval. The grant feed has no structured approval fields."}],
  ].map(([id, account, role, privilege, system, truth, overrides]) => make({
    id, account, role, privilege, system, truth, ...overrides,
  }));

  function make(overrides) {
    return {
      owner: "Demo Operations", lastUsed: "2026-12-09", granted: "2026-07-01",
      expires: "", status: "Enabled", assignmentEnd: "", exceptionId: "",
      exceptionPrivilege: "", exceptionUntil: "", note: "", ...overrides,
    };
  }

  // Each scenario declares its expected findings independently of scan().
  // Repetitions vary identifiers, roles, activity dates, and exception IDs.
  const populations = [
    {count: 40, truth: []},
    {count: 16, truth: ["Stale access"], lastUsed: "2026-08-14"},
    {count: 12, truth: ["Excess privilege"], privilege: "Manage identities"},
    {count: 8, truth: ["Expired grant"], expires: "2026-11-30"},
    {count: 6, truth: ["Missing owner"], owner: ""},
    {count: 8, truth: ["Retired assignment"], assignmentEnd: "2026-12-01"},
    {count: 10, truth: [], privilege: "Restore backup", exceptionPrivilege: "Restore backup", exceptionUntil: "2026-12-20"},
    {count: 6, truth: ["Excess privilege"], privilege: "Restore backup", exceptionPrivilege: "Restore backup", exceptionUntil: "2026-12-01"},
    {count: 4, truth: ["Excess privilege"], privilege: "Restore backup", exceptionPrivilege: "Run backup", exceptionUntil: "2026-12-20"},
    {count: 4, truth: ["Missing owner"], owner: "", privilege: "Restore backup", exceptionPrivilege: "Restore backup", exceptionUntil: "2026-12-15"},
    {count: 6, truth: [], privilege: "Manage identities", status: "Disabled", assignmentEnd: "2026-07-05"},
  ];
  const cohort = [];
  for (const {count, ...scenario} of populations) {
    for (let index = 0; index < count; index++) {
      const number = cohort.length + 1;
      const suffix = String(number).padStart(3, "0");
      const analyst = number % 2 === 0;
      const lastUsed = scenario.lastUsed ? "2026-08-" + String(10 + index % 18).padStart(2, "0")
        : "2026-12-" + String(1 + index % 12).padStart(2, "0");
      cohort.push(make({
        id: "LAB-" + suffix, account: "sample-account-" + suffix, system: analyst ? "Service Desk" : "Operations Console",
        role: analyst ? "Support Analyst" : "Platform Engineer", privilege: analyst ? "Read tickets" : "Read logs",
        ...scenario, lastUsed, exceptionId: scenario.exceptionPrivilege ? "EX-LAB-" + suffix : "",
      }));
    }
  }

  const fields = ["id", "account", "role", "privilege", "system", "status", "owner", "granted", "lastUsed",
    "expires", "assignmentEnd", "exceptionId", "exceptionPrivilege", "exceptionUntil", "note"];
  const data = {samples, cohort, fields};
  if (typeof module !== "undefined") module.exports = data;
  else root.AccessData = data;
})(globalThis);
