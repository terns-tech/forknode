/* Vendor map: reads assets/vendors.json. Third-party strings are only ever set as text. */
(function () {
  "use strict";
  var S = window.SITE || {};
  var $ = function (id) { return document.getElementById(id); };
  document.title = "Vendor map - " + (S.company || "terns.tech"); // app.js sets the home title

  document.querySelectorAll("[data-vm-mail]").forEach(function (a) {
    a.href = "mailto:" + (S.email || "") + "?subject=" + encodeURIComponent("Vendor map: " + a.getAttribute("data-vm-mail"));
  });

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function link(url, text) {
    var a = el("a", "", text);
    if (/^https?:\/\//.test(url)) a.href = url;
    a.target = "_blank";
    a.rel = "noopener nofollow";
    return a;
  }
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
    a.id = "v-" + v.name.replace(/\W+/g, "-").toLowerCase();
    a.appendChild(el("p", "vm-level", "Not verified"));
    a.appendChild(el("h3", "", v.name));
    var where = el("p", "vm-where", v.city + ", " + v.country + " ");
    if (v.citySource) where.appendChild(link(v.citySource, "source"));
    else where.appendChild(el("em", "", "(city unconfirmed)"));
    a.appendChild(where);
    a.appendChild(claims("Processes mentioned:", v.processes));
    a.appendChild(claims("Materials mentioned:", v.materials));
    a.appendChild(claims("Certificates mentioned:", v.certificates));
    a.appendChild(claims("Minimum order:", v.moq ? [{ name: v.moq.text, source: v.moq.source }] : []));
    var foot = el("p", "vm-links");
    foot.appendChild(link(v.website, "Website and contact"));
    if (v.reviews) foot.appendChild(link(v.reviews, "Reviews elsewhere"));
    a.appendChild(foot);
    a.appendChild(el("p", "fine", "Checked " + v.checked));
    return a;
  }

  var map = null, markers = [];
  function startMap() {
    if (!window.maplibregl) return null;
    try {
      var m = new maplibregl.Map({
        container: "map", style: "https://tiles.openfreemap.org/styles/positron",
        center: [30, 28], zoom: 1.4, cooperativeGestures: true
      });
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }));
      return m;
    } catch (e) { $("map").textContent = "The map could not load. The list below has every vendor."; return null; }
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
      box.appendChild(el("p", "", v.processes.map(function (p) { return p.name; }).join(", ")));
      var more = el("a", "", "See sources");
      more.href = "#v-" + v.name.replace(/\W+/g, "-").toLowerCase();
      box.appendChild(more);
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

  function options(select, values) {
    values.filter(function (v, i) { return values.indexOf(v) === i; }).sort().forEach(function (v) {
      var o = el("option", "", v); o.value = v; select.appendChild(o);
    });
  }
  function names(list) { return list.map(function (x) { return x.name; }); }

  $("filters").addEventListener("submit", function (e) { e.preventDefault(); });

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
      var size = e.data.size.map(function (v) { return v.toFixed(1); }).join(" x ");
      out.textContent = "Overall size " + size + " mm. " + e.data.bodies + (e.data.bodies === 1 ? " body." : " bodies.");
    };
    file.arrayBuffer().then(function (buffer) { cadWorker.postMessage(buffer, [buffer]); }, fail);
  });

  fetch("assets/vendors.json").then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).then(function (all) {
    all.sort(function (a, b) { return a.name.localeCompare(b.name); });
    options($("process"), [].concat.apply([], all.map(function (v) { return names(v.processes); })));
    options($("cert"), [].concat.apply([], all.map(function (v) { return names(v.certificates); })));
    options($("material"), [].concat.apply([], all.map(function (v) { return names(v.materials); })));
    options($("country"), all.map(function (v) { return v.country; }));
    map = startMap();

    function apply() {
      var q = $("q").value.trim().toLowerCase(), p = $("process").value, c = $("country").value,
        cert = $("cert").value, mat = $("material").value, nomoq = $("nomoq").checked;
      var list = all.filter(function (v) {
        return (!q || (v.name + " " + v.city + " " + v.country).toLowerCase().indexOf(q) > -1) &&
          (!p || names(v.processes).indexOf(p) > -1) &&
          (!c || v.country === c) &&
          (!mat || names(v.materials).indexOf(mat) > -1) &&
          (!cert || names(v.certificates).indexOf(cert) > -1) &&
          (!nomoq || (v.moq && /^no /i.test(v.moq.text)));
      });
      $("cards").replaceChildren.apply($("cards"), list.map(card));
      $("count").textContent = list.length + " of " + all.length + " vendors";
      drawMarkers(list);
    }
    $("filters").addEventListener("input", apply);
    apply();
  }).catch(function () {
    $("count").textContent = "The vendor list could not load. Please try again.";
  });
})();
