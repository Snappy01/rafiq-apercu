/* Rafiq Omra — scène 5 : la lettre.
   1. « Salam Rafiq, » se trace lettre par lettre quand la feuille arrive à l'écran, puis le reste de la lettre apparaît.
   2. À l'envoi, la feuille se plie en trois, montre son dos (« Pour Rafiq ») et s'envole. Il reste un mot de confirmation.
   Sans ce script, ou si l'appareil demande moins d'animations : la lettre est simplement là, et l'envoi affiche son message. */
(function () {
  "use strict";

  var form = document.getElementById("lettre-form");
  if (!form) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window)) return;

  var racine = document.documentElement;
  var corps = form.querySelector(".lettre-corps");
  var salut = corps && corps.querySelector("p");
  if (!salut) return;

  /* ---------- 1. « Salam Rafiq, » ---------- */
  var texte = salut.textContent.trim();
  var lu = document.createElement("span");     // pour les lecteurs d'écran : la phrase entière, d'un seul tenant
  lu.className = "vh"; lu.textContent = texte;
  var trace = document.createElement("span");  // pour l'œil : une lettre après l'autre
  trace.setAttribute("aria-hidden", "true");
  var retard = 0;
  texte.split("").forEach(function (c, i) {
    var s = document.createElement("span");
    s.className = "salut-c";
    s.textContent = c;
    s.style.setProperty("--t", Math.round(retard) + "ms");
    retard += c === " " ? 150 : 62 + ((i * 37) % 5) * 9; // un rythme d'écriture, pas de machine
    trace.appendChild(s);
  });
  salut.textContent = "";
  salut.className = "salut";
  salut.appendChild(lu); salut.appendChild(trace);
  form.style.setProperty("--salut", Math.round(retard) + "ms");
  racine.classList.add("lettre-vive");

  function ecrire() { form.classList.add("est-ecrite"); }
  var guet = new IntersectionObserver(function (es) {
    if (!es[0].isIntersecting) return;
    guet.disconnect(); ecrire();
  }, { rootMargin: "0px 0px -22% 0px" });
  guet.observe(salut);
  form.addEventListener("focusin", ecrire); // quelqu'un arrive au clavier : on n'attend pas

  /* ---------- 2. Le pli et l'envol ---------- */
  var peutPlier = !!form.animate && window.CSS && CSS.supports && CSS.supports("transform-style", "preserve-3d");

  function el(cls, parent) { var d = document.createElement("div"); d.className = cls; parent.appendChild(d); return d; }

  /* Une copie de la feuille telle qu'elle est remplie, dont on ne montre qu'un tiers */
  function tiers(parent, n, w, h3) {
    var face = el("pli-face pli-devant pli-devant-" + n, parent);
    var copie = form.cloneNode(true);
    copie.removeAttribute("id");
    copie.className = "lettre pli-copie est-ecrite";
    Array.prototype.forEach.call(copie.querySelectorAll("[id],[for]"), function (x) { x.removeAttribute("id"); x.removeAttribute("for"); });
    copie.style.width = w + "px";
    copie.style.top = -n * h3 + "px";
    face.appendChild(copie);
    return face;
  }

  function confirmer(titre, detail) {
    var p = document.createElement("div");
    p.className = "partie";
    var c = el("partie-contenu", p);
    c.setAttribute("role", "status"); c.tabIndex = -1;
    var t = document.createElement("p"); t.className = "partie-titre"; t.textContent = titre; c.appendChild(t);
    var d = document.createElement("p"); d.className = "partie-detail"; d.textContent = detail; c.appendChild(d);
    var b = document.createElement("button"); b.type = "button"; b.className = "partie-encore"; b.textContent = "Écrire une autre lettre"; c.appendChild(b);
    b.addEventListener("click", function () {
      form.removeChild(p);
      form.classList.remove("est-partie", "est-ecrite");
      racine.classList.remove("lettre-partie");
      void form.offsetWidth; // la salutation se retrace
      ecrire();
      var premier = form.querySelector("input.blanc");
      if (premier) premier.focus({ preventScroll: true });
    });
    form.appendChild(p);
    form.classList.add("est-partie");
    racine.classList.add("lettre-partie");
    c.focus({ preventScroll: true });
  }

  /* Appelé par main.js une fois la lettre envoyée. Renvoie true si l'animation prend la suite. */
  window.rafiqEnvol = function (titre, detail) {
    if (!peutPlier || !racine.classList.contains("scene-promesse")) return false;
    var zone = form.parentNode;
    var w = form.offsetWidth, h = form.offsetHeight, h3 = h / 3;
    if (!w || !h) return false;

    var pli = document.createElement("div");
    pli.className = "pli"; pli.setAttribute("aria-hidden", "true"); pli.inert = true;
    pli.style.cssText = "left:" + form.offsetLeft + "px;top:" + form.offsetTop + "px;width:" + w + "px;height:" + h + "px";
    var vol = el("pli-vol", pli);
    var C = el("pli-volet pli-c", vol); C.style.height = h3 + "px";
    tiers(C, 2, w, h3);
    var B = el("pli-volet pli-b", C); B.style.height = h3 + "px";
    tiers(B, 1, w, h3);
    var dosB = el("pli-face pli-dos pli-adresse", B);
    dosB.innerHTML = '<span class="pli-pour">Pour Rafiq</span><span class="pli-ar" lang="ar" dir="rtl">رفيق</span>';
    var A = el("pli-volet pli-a", B); A.style.height = h3 + "px";
    tiers(A, 0, w, h3);
    el("pli-face pli-dos", A);

    zone.appendChild(pli);
    form.classList.add("est-pliee"); // la vraie feuille s'efface, la copie prend sa place au même endroit

    var doux = "cubic-bezier(.45,0,.2,1)";
    A.animate([{ transform: "rotateX(0deg)" }, { transform: "rotateX(-179deg)" }], { duration: 620, easing: doux, fill: "forwards" });
    B.animate([{ transform: "rotateX(0deg)" }, { transform: "rotateX(-178deg)" }], { duration: 680, delay: 520, easing: doux, fill: "forwards" });
    /* Le volet du haut, une fois pris entre les deux autres, ne doit plus dépasser */
    /* (par la visibilité et non l'opacité : animer l'opacité aplatirait le volet et montrerait son recto à l'envers) */
    A.animate([{ visibility: "visible", offset: 0 }, { visibility: "visible", offset: 0.5 }, { visibility: "hidden", offset: 0.5 }, { visibility: "hidden", offset: 1 }], { duration: 680, delay: 520, easing: doux, fill: "forwards" });
    /* L'ombre du pli : chaque volet s'assombrit un peu en se rabattant */
    [[A, 620, 0], [B, 680, 520]].forEach(function (v) {
      Array.prototype.forEach.call(v[0].children, function (f) {
        if (!f.classList.contains("pli-face")) return;
        var o = el("pli-ombre", f);
        o.animate([{ opacity: 0 }, { opacity: 0.22, offset: 0.5 }, { opacity: 0 }], { duration: v[1], delay: v[2], easing: "linear", fill: "forwards" });
      });
    });
    var depart = vol.animate([
      { transform: "translate3d(0,0,0) rotate(0deg) scale(1)", opacity: 1, offset: 0 },
      { transform: "translate3d(0,10px,0) rotate(-2deg) scale(.94)", opacity: 1, offset: 0.24, easing: "cubic-bezier(.5,0,.85,.4)" },
      { transform: "translate3d(6vw,-70vh,0) rotate(9deg) scale(.62)", opacity: 1, offset: 0.8, easing: "linear" },
      { transform: "translate3d(9vw,-125vh,0) rotate(13deg) scale(.5)", opacity: 0, offset: 1 }
    ], { duration: 1500, delay: 1260, easing: "ease-out", fill: "forwards" });

    var fini = false;
    function fin() {
      if (fini) return; fini = true;
      if (pli.parentNode) pli.parentNode.removeChild(pli);
      form.classList.remove("est-pliee");
      confirmer(titre, detail);
    }
    depart.onfinish = fin; depart.oncancel = fin;
    setTimeout(fin, 6000); // onglet en arrière-plan : on termine quand même
    return true;
  };
})();
