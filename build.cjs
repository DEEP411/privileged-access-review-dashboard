"use strict";

const {readFileSync, writeFileSync} = require("node:fs");
const {join} = require("node:path");

const read = name => readFileSync(join(__dirname, name), "utf8").replace(/^\uFEFF/, "");
const embed = (tag, data) => "<" + tag + ">\n" +
  data.replace(new RegExp("</" + tag, "gi"), "<\\/" + tag) + "\n</" + tag + ">";

const sourceFiles = ["engine.js", "access-data.js", "csv.js", "model.js", "ui.js", "access.js"];
writeFileSync(join(__dirname, "index.html"), [
  "<!doctype html>",
  '<html lang="en" data-app="access">',
  "<head>",
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  "<title>Privileged Access Review Dashboard</title>",
  embed("style", read("style.css")),
  "</head>",
  "<body>",
  read("access-body.html"),
  ...sourceFiles.map(name => embed("script", read(name))),
  "</body>",
  "</html>",
].join("\n"));
