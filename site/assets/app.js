/* Reads window.SITE (assets/site-config.js) and wires up the page. No dependencies, no network calls. */
(function () {
  "use strict";
  var S = window.SITE || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // ---- fill text from config -------------------------------------------------
  $$("[data-site]").forEach(function (el) {
    var v = S[el.getAttribute("data-site")];
    if (v) { el.textContent = v; } else if (el.getAttribute("data-site") !== "company") { el.textContent = ""; }
  });
  if (S.company) {
    document.title = S.company + " - Robot enclosure and wire harness assembly in India";
  }

  // ---- contact rows ------------------------------------------------------------
  var email = S.email || "";
  var mail = $("[data-site-mail]");
  if (mail) { mail.textContent = email; mail.href = "mailto:" + email; }

  function show(row, on) { var el = $('[data-row="' + row + '"]'); if (el) el.hidden = !on; }
  if (S.phone) {
    var tel = $("[data-site-tel]"); tel.textContent = S.phone; tel.href = "tel:" + S.phone.replace(/[^+\d]/g, ""); show("phone", true);
  }
  if (S.whatsapp) {
    $("[data-site-wa]").href = "https://wa.me/" + S.whatsapp.replace(/\D/g, ""); show("whatsapp", true);
  }
  if (S.linkedin) { $("[data-site-linkedin]").href = S.linkedin; show("linkedin", true); }
  show("address", !!S.address);
  if (!S.legalName) { var ln = $('[data-site="legalName"]'); if (ln) ln.hidden = true; }

  // ---- copy email --------------------------------------------------------------
  var copyBtn = $("[data-copy-email]");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var done = function () { copyBtn.textContent = "Copied"; setTimeout(function () { copyBtn.textContent = "Copy"; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(email).then(done); } else { done(); }
    });
  }

  // ---- mobile nav --------------------------------------------------------------
  var toggle = $(".nav-toggle"), nav = $("#nav");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    $$("a", nav).forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }); });
  }

  // ---- optional images: drop any that have not been added yet ------------------
  $$("img[data-optional]").forEach(function (img) {
    var hide = function () { img.style.display = "none"; };
    if (img.complete && !img.naturalWidth) { hide(); } else { img.addEventListener("error", hide); }
  });

  // ---- footer year -------------------------------------------------------------
  var y = $("#year"); if (y) y.textContent = new Date().getFullYear();

  // ---- scroll reveal -----------------------------------------------------------
  var targets = $$("[data-rv]");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    targets.forEach(function (t) { io.observe(t); });
  } else { targets.forEach(function (t) { t.classList.add("in"); }); }

  // ---- RFQ form ----------------------------------------------------------------
  var form = $("#rfq"), status = $("#form-status");
  function setStatus(msg, cls) { status.textContent = msg; status.className = "status " + (cls || ""); }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = form.elements, bad = false;
      ["name", "email"].forEach(function (n) {
        var ok = f[n].value.trim() && (n !== "email" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f[n].value.trim()));
        f[n].classList.toggle("invalid", !ok); if (!ok) bad = true;
      });
      if (bad) { setStatus("Please add your name and a valid email address.", "err"); return; }

      var data = {
        name: f.name.value.trim(), company: f.company.value.trim(), email: f.email.value.trim(),
        need: f.need.value, qty: f.qty.value, country: f.country.value.trim(), message: f.message.value.trim()
      };

      if (S.formEndpoint) {
        setStatus("Sending...", "");
        fetch(S.formEndpoint, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(data) })
          .then(function (r) { if (!r.ok) throw new Error(r.status); form.reset(); setStatus("Thank you - we'll reply " + (S.replyTime || "soon") + ".", "ok"); })
          .catch(function () { setStatus("Could not send. Please email us directly at " + email + ".", "err"); });
        return;
      }

      var subject = "Quote request: " + data.need + " (" + data.qty + " pcs)" + (data.company ? " - " + data.company : "");
      var body = [
        "Hello" + (S.company ? " " + S.company : "") + ",", "",
        "I would like a quote for: " + data.need,
        "Quantity: " + data.qty,
        data.country ? "Ship to: " + data.country : "",
        "",
        data.message || "(details to follow)",
        "",
        "Regards,", data.name
      ].concat(data.company ? [data.company] : [], [data.email]).filter(function (l, i, a) { return l !== "" || a[i - 1] !== ""; }).join("\n");
      var url = "mailto:" + email + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
      setStatus("Opening your email app... If nothing opens, email " + email + " directly.", "ok");
      window.location.href = url;
    });
  }
})();
