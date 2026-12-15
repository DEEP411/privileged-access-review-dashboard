"use strict";

const UI = (() => {
  function node(tag, content, props = {}) {
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(props)) {
      if (value != null) element.setAttribute(name, value);
    }
    if (content != null) element.append(...[].concat(content));
    return element;
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function badge(text, tone = "neutral") {
    return node("span", text, {class: "badge " + tone});
  }

  function metrics(target, items) {
    target.replaceChildren(...items.map(([label, value]) =>
      node("div", [node("dt", label), node("dd", String(value))])
    ));
  }

  function table(headers, rows) {
    const headerRow = node("tr", headers.map(name => node("th", name, {scope: "col"})));
    const bodyRows = rows.map(row => node("tr", row.map((cell, index) => node(index ? "td" : "th", cell,
      index ? {} : {scope: "row"}))));
    return node("table", [node("thead", headerRow), node("tbody", bodyRows)]);
  }

  function download(filename, text, contentType) {
    const url = URL.createObjectURL(new Blob([text], {type: contentType}));
    const link = node("a", null, {href: url, download: filename});
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return {node, byId, badge, metrics, table, download};
})();
