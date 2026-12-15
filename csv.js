(function (root) {
  "use strict";

  const required = ["id", "account", "role", "privilege", "system", "status", "owner", "granted"];
  const dates = ["granted", "lastUsed", "expires", "assignmentEnd", "exceptionUntil"];

  function rowsOf(csv) {
    const source = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    const rows = [];
    let row = [];
    let value = "";
    let inQuote = false;
    let quoteClosed = false;

    function field() {
      row.push(value);
      value = "";
      quoteClosed = false;
    }

    function line() {
      field();
      if (row.some(cell => cell.trim())) rows.push(row);
      row = [];
    }

    for (let index = 0; index < source.length; index++) {
      const character = source[index];
      if (inQuote) {
        if (character !== '"') value += character;
        else if (source[index + 1] === '"') {
          value += '"';
          index++;
        } else {
          inQuote = false;
          quoteClosed = true;
        }
      } else if (character === ",") field();
      else if (character === "\n") line();
      else if (character === '"' && !value && !quoteClosed) inQuote = true;
      else {
        if (quoteClosed || character === '"') throw new Error("Malformed CSV quoting.");
        value += character;
      }
    }
    if (inQuote) throw new Error("A quoted CSV field is missing its closing quote.");
    line();
    return rows;
  }

  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value))) return false;
    return new Date(value).toISOString().slice(0, 10) === value;
  }

  function parse(csv, fields, asOf) {
    if (!validDate(asOf)) throw new Error("Enter a valid policy review date.");
    const [rawHeaders, ...rows] = rowsOf(csv);
    if (!rawHeaders || !rows.length) throw new Error("Include a header and at least one access grant.");
    if (rows.length > 5000) throw new Error("A file can contain at most 5,000 grants.");
    const headers = rawHeaders.map(value => value.trim());
    if (new Set(headers).size !== headers.length || headers.some(name => !fields.includes(name))) {
      throw new Error("Use unique columns from the sample CSV.");
    }
    const missing = required.filter(name => !headers.includes(name));
    if (missing.length) throw new Error("Missing columns: " + missing.join(", ") + ".");

    const ids = new Set();
    return rows.map((cells, index) => {
      const fail = reason => { throw new Error("Grant row " + (index + 1) + ": " + reason); };
      if (cells.length !== headers.length) fail("the number of cells differs from the header.");
      const values = new Map(cells.map((value, column) => [headers[column], value.trim()]));
      const record = Object.fromEntries(fields.map(name => [name, values.get(name) || ""]));
      if (required.some(name => name !== "owner" && !record[name])) fail("a required field is empty.");
      if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(record.id)) fail("grant ID must use 1–40 letters, numbers, periods, underscores, or hyphens.");
      if (ids.has(record.id)) fail("grant ID " + record.id + " is duplicated.");
      ids.add(record.id);
      if (!["Enabled", "Disabled"].includes(record.status)) fail("status must be Enabled or Disabled.");
      if (dates.some(name => record[name] && !validDate(record[name]))) fail("use valid YYYY-MM-DD dates.");
      if (record.granted > asOf || record.lastUsed > asOf || (record.lastUsed && record.lastUsed < record.granted)) {
        fail("grant and activity dates must fit the review date.");
      }
      const exceptionFields = ["exceptionId", "exceptionPrivilege", "exceptionUntil"].filter(name => record[name]);
      if (exceptionFields.length !== 0 && exceptionFields.length !== 3) fail("supply all three exception fields together.");
      if (Object.values(record).some(value => value.length > 1000)) fail("fields must be 1,000 characters or fewer.");
      return record;
    });
  }

  function serialize(records, fields) {
    const quote = value => '"' + String(value ?? "").replaceAll('"', '""') + '"';
    return [fields.join(","), ...records.map(record => fields.map(name => quote(record[name])).join(","))].join("\r\n");
  }

  const csv = {parse, serialize};
  if (typeof module !== "undefined") module.exports = csv;
  else root.AccessCsv = csv;
})(globalThis);
