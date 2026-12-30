/* Vendor map: reads assets/vendors.json. Third-party strings are only ever set as text. */
(function () {
  "use strict";
  var S = window.SITE || {};
  var $ = function (id) { return document.getElementById(id); };
  document.title = "Vendor map - " + (S.company || "terns.tech"); // app.js sets the home title

  var EU = ["Austria", "Belgium", "Czechia", "Denmark", "Finland", "France", "Germany", "Hungary", "Italy", "Netherlands", "Poland", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden"];
  var IMAGES = { "CNC machining": "band-machined", "Sheet metal": "band-sheetmetal", "Welding": "tile-c", "Wire harness": "hero-harness", "Box build": "hero-enclosure" };
  var CHECKS = [
    ["Certificate is real: look up the number with the issuing body", "https://www.iafcertsearch.org/"],
    ["EU vendor: VAT ID is valid", "https://ec.europa.eu/taxation_customs/vies/"],
    ["Indian vendor: GST number and filing history", "https://services.gst.gov.in/services/searchtp"],
    ["Chinese vendor: business licence in the national registry", "https://www.gsxt.gov.cn/"],
    ["Material certificate received, and one part tested by an independent lab"],
    ["Written rule: no change of material, part or subcontractor without approval"],
    ["First sample approved and kept as the reference for repeat orders"],
    ["Dimensional report and photos seen before paying the balance"],
    ["Vendor confirmed in writing that they accept this kind of job and quantity"]
  ];
  var PAGE = 24;

  document.querySelectorAll("[data-vm-mail]").forEach(function (a) {
    a.href = "mailto:" + (S.email || "") + "?subject=" + encodeURIComponent("Vendor map: " + a.getAttribute("data-vm-mail"));
  });

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function link(url, text, cls) {
    var a = el("a", cls, text);
    if (/^https?:\/\//.test(url)) a.href = url;
    a.target = "_blank";
    a.rel = "noopener nofollow";
    return a;
  }
  function button(cls, text, onClick) {
    var b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }
  function names(list) { return (list || []).map(function (x) { return x.name; }); }
  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(key)) || [];
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* storage blocked: the page still works */ }
    return [];
  }

  var all = [], shown = PAGE, map = null, markers = [], cadSize = "";
  var picked = store("vm-shortlist"), done = store("vm-checks");

  function route(v) { // what buying from Germany involves
    if (v.country === "Germany") return ["In Germany", "ok"];
    if (EU.indexOf(v.country) > -1) return ["EU: no customs", "ok"];
    return ["Import steps", "warn"];
  }
  function noMinimum(v) { return !!(v.moq && /^no /i.test(v.moq.text)); }

  // ---- cards ------------------------------------------------------------------
  function claims(label, items) {
    var p = el("p", "vm-claims");
    p.appendChild(el("b", "", label + " "));
    if (!items.length) p.appendChild(document.createTextNode("none found"));
    items.forEach(function (c, i) {
      if (i) p.appendChild(document.createTextNode(", "));
      p.appendChild(link(c.source, c.name));
    });
    return p;
  }
  function card(v) {
    var a = el("article", "vm-card");
    var tags = el("p", "vm-tags"), r = route(v);
    var go = el("a", "vm-tag " + r[1], r[0]);
    go.href = "#germany";
    tags.appendChild(go);
    if (noMinimum(v)) tags.appendChild(link(v.moq.source, "No minimum", "vm-tag"));
    if (v.certificates.length) tags.appendChild(el("span", "vm-tag", v.certificates.length + " cert. mentioned"));
    a.appendChild(tags);
    a.appendChild(el("h3", "", v.name));
    a.appendChild(el("p", "vm-where", v.city + ", " + v.country + (v.citySource ? "" : " (city unconfirmed)")));
    a.appendChild(el("p", "vm-procs", names(v.processes).join(" · ")));

    var more = el("details");
    more.appendChild(el("summary", "", "Details and sources"));
    more.appendChild(claims("Processes:", v.processes));
    more.appendChild(claims("Materials:", v.materials || []));
    more.appendChild(claims("Certificates:", v.certificates));
    more.appendChild(claims("Minimum order:", v.moq ? [{ name: v.moq.text, source: v.moq.source }] : []));
    if (v.citySource) more.appendChild(claims("Location:", [{ name: v.city, source: v.citySource }]));
    more.appendChild(el("p", "fine", "Keyword matches, not verified. Checked " + v.checked));
    a.appendChild(more);

    var foot = el("p", "vm-links");
    foot.appendChild(link(v.website, "Website"));
    if (v.gallery) foot.appendChild(link(v.gallery, "Their products"));
    if (v.reviews) foot.appendChild(link(v.reviews, "Reviews"));
    a.appendChild(foot);

    var on = picked.indexOf(v.name) > -1, full = !on && picked.length >= 3;
    var save = button("vm-save" + (on ? " on" : ""), on ? "Shortlisted ✓" : full ? "Shortlist full (3)" : "Add to shortlist", function () { toggle(v.name); });
    save.setAttribute("aria-pressed", String(on));
    save.disabled = full;
    a.appendChild(save);
    return a;
  }

  // ---- shortlist and quote request -------------------------------------------
  function toggle(name) {
    var i = picked.indexOf(name);
    if (i > -1) picked.splice(i, 1); else if (picked.length < 3) picked.push(name);
    store("vm-shortlist", picked);
    renderShortlist();
    if (!$("results").hidden) renderList();
  }
  function renderShortlist() {
    var box = $("picked");
    box.replaceChildren();
    picked = picked.filter(function (n) { return all.some(function (v) { return v.name === n; }); });
    if (!picked.length) box.appendChild(el("p", "fine", "Nothing shortlisted yet. Pick a process above and add vendors."));
    picked.forEach(function (name, i) {
      var v = all.filter(function (x) { return x.name === name; })[0];
      var row = el("div", "vm-row");
      row.appendChild(el("b", "", (i ? "Backup: " : "Main: ") + v.name));
      row.appendChild(el("span", "", v.city + ", " + v.country + " · " + route(v)[0]));
      row.appendChild(link(v.website, "Website"));
      row.appendChild(button("vm-ghost", "Remove", function () { toggle(v.name); }));
      box.appendChild(row);
    });
  }
  function renderChecks() {
    CHECKS.forEach(function (c, i) {
      var li = el("li"), label = el("label"), box = el("input");
      box.type = "checkbox";
      box.checked = done.indexOf(i) > -1;
      box.addEventListener("change", function () {
        done = done.filter(function (x) { return x !== i; });
        if (box.checked) done.push(i);
        store("vm-checks", done);
      });
      label.appendChild(box);
      label.appendChild(el("span", "", c[0]));
      li.appendChild(label);
      if (c[1]) li.appendChild(link(c[1], "Open checker"));
      $("checks").appendChild(li);
    });
  }
  function writeRequest() {
    $("rfq-text").value = [
      "Subject: Quote request - [part name], [quantity] pieces", "",
      "Hello,", "",
      "We would like a quote for [part name]. Drawing and STEP file follow after an NDA.",
      "Overall size: " + (cadSize || "[L x W x H]") + " mm.",
      "Material and finish: [ ]. Quantities: 1, 10 and 50. Deliver to: [city], Germany.", "",
      "Please tell us:",
      "1. Do you accept this job at this quantity? If not, a one-line no is fine.",
      "2. Unit price, setup cost, lead time and delivery terms (DAP or DDP).",
      "3. What you make in-house and what you subcontract.",
      "4. Certificate numbers and the issuing body.", "",
      "Our conditions: no change of material, part or subcontractor without written approval;",
      "material certificate and dimensional report with each batch; balance paid after we see the report.", "",
      "Thank you"
    ].join("\n");
  }

  // ---- list, filters, map ------------------------------------------------------
  function filtered() {
    var q = $("q").value.trim().toLowerCase(), p = $("process").value, c = $("country").value,
      cert = $("cert").value, mat = $("material").value, nomoq = $("nomoq").checked;
    return all.filter(function (v) {
      return (!q || (v.name + " " + v.city + " " + v.country).toLowerCase().indexOf(q) > -1) &&
        (!p || names(v.processes).indexOf(p) > -1) &&
        (!c || (c === "EU" ? EU.indexOf(v.country) > -1 : v.country === c)) &&
        (!mat || names(v.materials).indexOf(mat) > -1) &&
        (!cert || names(v.certificates).indexOf(cert) > -1) &&
        (!nomoq || noMinimum(v));
    });
  }
  function renderList() {
    var list = filtered();
    $("cards").replaceChildren.apply($("cards"), list.slice(0, shown).map(card));
    if (!list.length) $("cards").appendChild(el("p", "", "No vendors match. Remove a filter."));
    $("more").hidden = list.length <= shown;
    $("count").textContent = list.length + " of " + all.length + " vendors";
    renderChips();
    drawMarkers(list);
  }
  function renderChips() {
    var box = $("chips");
    box.replaceChildren();
    ["q", "process", "country", "material", "cert", "nomoq"].forEach(function (id) {
      var f = $(id), value = f.type === "checkbox" ? (f.checked ? "No minimum" : "") : f.value;
      if (!value) return;
      var b = button("vm-chip", value + " ×", function () {
        if (f.type === "checkbox") f.checked = false; else f.value = "";
        shown = PAGE;
        renderList();
      });
      b.setAttribute("aria-label", "Remove filter " + value);
      box.appendChild(b);
    });
  }
  function drawMarkers(list) {
    markers.forEach(function (m) { m.remove(); });
    markers = [];
    if (!map) return;
    var seen = {};
    list.forEach(function (v) {
      var key = v.lat.toFixed(1) + "," + v.lng.toFixed(1);
      var n = seen[key] = (seen[key] || 0) + 1;
      var box = el("div", "vm-pop");
      box.appendChild(el("b", "", v.name));
      box.appendChild(el("p", "", v.city + ", " + v.country));
      box.appendChild(el("p", "", names(v.processes).join(", ")));
      box.appendChild(link(v.website, "Website"));
      var dot = el("button", "vm-dot");
      dot.type = "button";
      dot.setAttribute("aria-label", v.name);
      // fan out vendors that share a city so each stays clickable
      var angle = n * 2.4, radius = n === 1 ? 0 : 7 * Math.sqrt(n);
      markers.push(new maplibregl.Marker({ element: dot, offset: [radius * Math.cos(angle), radius * Math.sin(angle)] })
        .setLngLat([v.lng, v.lat])
        .setPopup(new maplibregl.Popup({ offset: 12 }).setDOMContent(box))
        .addTo(map));
    });
  }
  $("maptoggle").addEventListener("click", function () {
    var show = $("map").hidden;
    $("map").hidden = !show;
    this.textContent = show ? "Hide map" : "Show map";
    this.setAttribute("aria-pressed", String(show));
    if (!show) return;
    if (map) { map.resize(); return; }
    if (!window.maplibregl) return;
    try {
      map = new maplibregl.Map({ container: "map", style: "https://tiles.openfreemap.org/styles/positron", center: [30, 28], zoom: 1.2, cooperativeGestures: true });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
      drawMarkers(filtered());
    } catch (e) { $("map").textContent = "The map could not load. The list has every vendor."; }
  });

  function openResults(process) {
    $("process").value = process;
    $("results").hidden = false;
    shown = PAGE;
    renderList();
    $("results").scrollIntoView();
  }
  function categoryCard(label, value, count) {
    var b = button("vm-cat", "", function () {
      history.replaceState(null, "", value ? "#process=" + encodeURIComponent(value) : "#results");
      openResults(value);
    });
    if (IMAGES[value]) {
      var img = el("img");
      img.src = "assets/img/" + IMAGES[value] + ".webp";
      img.alt = "";
      img.loading = "lazy";
      b.appendChild(img);
    } else {
      var tile = el("i", "vm-noimg", label);
      tile.setAttribute("aria-hidden", "true");
      b.appendChild(tile);
    }
    b.appendChild(el("b", "", label));
    b.appendChild(el("span", "", count + " vendors"));
    return b;
  }

  function options(select, values) {
    values.filter(function (v, i) { return values.indexOf(v) === i; }).sort().forEach(function (v) {
      var o = el("option", "", v); o.value = v; select.appendChild(o);
    });
  }

  $("filters").addEventListener("submit", function (e) { e.preventDefault(); });
  $("filters").addEventListener("input", function () { shown = PAGE; renderList(); });
  $("more").addEventListener("click", function () { shown += PAGE; renderList(); });
  $("copy").addEventListener("click", function () {
    var t = $("rfq-text");
    var ok = function () { $("copied").textContent = "Copied"; };
    var manual = function () { t.select(); $("copied").textContent = "Press Ctrl or Cmd + C"; };
    if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(ok, manual); else manual();
  });
  renderChecks();
  writeRequest();

  // CAD check: the file goes to a worker in this browser and nowhere else.
  var cadWorker = null;
  $("cad").addEventListener("change", function () {
    var file = this.files[0], out = $("cad-out");
    if (cadWorker) cadWorker.terminate();
    if (!file) { out.textContent = ""; return; }
    if (!/\.(step|stp)$/i.test(file.name) || file.size > 50 * 1024 * 1024) {
      out.textContent = "Please choose a .step or .stp file up to 50 MB.";
      return;
    }
    out.textContent = "Reading in your browser. The first time can take a moment.";
    var fail = function () { out.textContent = "This file could not be read. Try exporting it again as STEP AP214."; };
    cadWorker = new Worker("assets/cad-worker.js");
    cadWorker.onerror = fail;
    cadWorker.onmessage = function (e) {
      if (e.data.error) return fail();
      cadSize = e.data.size.map(function (v) { return v.toFixed(1); }).join(" x ");
      out.textContent = "Overall size " + cadSize + " mm. " + e.data.bodies + (e.data.bodies === 1 ? " body." : " bodies.");
      writeRequest();
    };
    file.arrayBuffer().then(function (buffer) { cadWorker.postMessage(buffer, [buffer]); }, fail);
  });

  fetch("assets/vendors.json").then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).then(function (data) {
    all = data.sort(function (a, b) { return a.name.localeCompare(b.name); });
    var flat = function (key) { return [].concat.apply([], all.map(function (v) { return names(v[key]); })); };
    var processes = flat("processes");
    options($("process"), processes);
    options($("material"), flat("materials"));
    options($("cert"), flat("certificates"));
    options($("country"), all.map(function (v) { return v.country; }));
    var counts = {};
    processes.forEach(function (p) { counts[p] = (counts[p] || 0) + 1; });
    Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).forEach(function (p) {
      $("cats").appendChild(categoryCard(p, p, counts[p]));
    });
    $("cats").appendChild(categoryCard("All vendors", "", all.length));
    renderShortlist();
    var wanted = /^#process=(.+)$/.exec(location.hash);
    if (wanted && counts[decodeURIComponent(wanted[1])]) openResults(decodeURIComponent(wanted[1]));
  }).catch(function () {
    $("cats").textContent = "The vendor list could not load. Please try again.";
  });
})();
