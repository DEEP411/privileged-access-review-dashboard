# Privileged Access Review Dashboard

A browser-based portfolio project for reviewing privileged grants. The dashboard puts high-priority grants first, shows the fields behind each finding, and records a reviewer’s decision and rationale.

## Results on synthetic grants

On the same **138 labeled synthetic grants**, adding assignment-end checks and scoped approval evidence reduced false positives from **16 to 1** and missed findings from **11 to 1**.

| Policy | Correct flags | False positives | Missed findings | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | 66 | 16 | 11 | 80.5% | 85.7% |
| Enhanced | 76 | 1 | 1 | 98.7% | 98.7% |

An exact match requires the same grant ID and finding type. The comparison includes 18 walkthrough cases and 120 generated records based on labeled scenarios. These are controlled synthetic results. Similar scenarios repeat in the generated set, and the project has no production validation or measured time savings.

## Run the demo

Open [index.html](index.html) in a current browser. To test imports, use **Download sample CSV**, then load that file with the included review date. CSV records are processed in the browser. Sample decisions persist in the same browser when storage is available. Export decisions on an imported file before leaving the page.

1. Search for **GR-001**. Check the cited evidence for an excess permission and stale access.
2. Record a disposition and explain the decision. Export the JSON log and inspect the policy version, timestamp, rationale, and evidence IDs.
3. Compare **GR-007** and **GR-008**. The enhanced rules recognize a valid approval and detect an enabled grant on an ended assignment.
4. Inspect **GR-017** and **GR-018**. A missing structured end date causes a missed finding. A missing structured approval causes a false positive. Reviewer notes provide context for both.

## Interview talking points

| Question | Design decision |
| --- | --- |
| How does an exception work? | An approval must match the specific grant’s permission and remain valid on the review date. It can suppress only an excess-privilege flag. An ended assignment invalidates that exception. |
| Why use rules and a model together? | Rules make every finding reproducible. A local Naive Bayes classifier groups findings in the evidence summary. It has no authority to flag, suppress, or approve a grant. Its categorization has basic behavior tests, while the precision and recall table measures the rules. |
| What makes a decision auditable? | The JSON log contains the grant ID, review date, policy version, disposition, rationale, timestamp, and cited policy evidence. It is a portable decision log. A production deployment would need reviewer identity, durable history, and access controls. |
| What would you verify before production use? | Check with the policy owner that the allowlist, inactivity cutoff, and approval scope reflect actual controls. Evaluate against a separately labeled sample drawn from real exports. Measure review agreement and analyst effort. |

## Source and tests

- `engine.js` contains the baseline and enhanced policy checks and evaluation.
- `access-data.js` contains the synthetic records and explicit scenario labels.
- `csv.js` validates CSV shape, dates, and grant IDs before scanning.
- `model.js` contains the local topic classifier.
- `access.js` handles the review queue, decision form, and export.
- `build.cjs` bundles the HTML template, CSS, and scripts into the portable demo.

Run `node build.cjs` to rebuild and `node --test review.test.cjs` to verify policy boundaries, the synthetic benchmark, CSV imports, and classifier behavior. No package installation is required. The prototype was developed with AI assistance.
