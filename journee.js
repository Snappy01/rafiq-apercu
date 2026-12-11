/* Rafiq Omra — scène 3 : la journée qui passe, de Fajr à Isha.
   La section se fige ; le défilement fait passer d'une prière à la suivante et change le ciel de la page.
   Écran large : les cinq fenêtres défilent à l'horizontale. Écran en hauteur : une seule fenêtre où les photos se fondent,
   et un soleil qui suit le contour de l'arc (au zénith à Dhuhr, couché à Isha).
   Sans ce script, ou si l'appareil demande moins d'animations, la section reste une rangée de cinq fenêtres. */
(function () {
  "use strict";

  var section = document.getElementById("prieres");
  if (!section) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.requestAnimationFrame || !("IntersectionObserver" in window)) return;
  if (!(window.CSS && CSS.supports && CSS.supports("position", "sticky"))) return;

  var fixe = section.querySelector(".jour-fixe");
  var cadre = section.querySelector(".jour-cadre");
  var arcade = section.querySelector(".arcade");
  var soleil = document.getElementById("soleil");
  var piste = document.getElementById("soleil-piste");
  var trace = document.getElementById("soleil-trace");
  var astre = document.getElementById("soleil-astre");
  var halo = document.getElementById("soleil-halo");
  if (!fixe || !cadre || !arcade || !soleil) return;

  var prieres = Array.prototype.map.call(arcade.querySelectorAll(".priere"), function (li) {
    return { li: li, arche: li.querySelector(".arche"), img: li.querySelector("img"), texte: li.querySelector(".priere-texte") };
  });
  var N = prieres.length;
  if (N < 2) return;

  /* ---------- Les cinq ciels, et la couleur du texte qui va avec ---------- */
  /* Chaque couleur est donnée à une position de la journée : 0 = Fajr, 1 = Dhuhr, 2 = Asr, 3 = Maghrib, 4 = Isha.
     Entre Maghrib et Isha, le ciel passe par un mauve de crépuscule et le texte bascule vite du foncé au clair,
     pour ne jamais se retrouver gris sur gris. */
  var ENCRE = [22, 48, 42], BLANC = [255, 255, 255], VERT = [44, 97, 82];
  var CIEL = [[0, [243, 228, 230]], [1, [250, 250, 243]], [2, [246, 234, 207]], [3, [243, 201, 170]], [3.5, [92, 66, 98]], [4, [13, 23, 43]]];
  var PLUME = [[0, ENCRE], [3.22, ENCRE], [3.38, BLANC], [4, BLANC]];
  var PLUME2 = [[0, [90, 109, 102]], [2, [86, 100, 88]], [3, [84, 82, 70]], [3.22, [84, 82, 70]], [3.38, [222, 210, 220]], [4, [176, 190, 208]]];
  var PLUME_AR = [[0, VERT], [3.22, VERT], [3.38, [244, 196, 160]], [4, [233, 167, 124]]];
  var COURSE = [0.07, 0.5, 0.71, 0.93, 1]; // où se trouve le soleil sur le contour de l'arc, à chaque prière
  /* Après Isha : la nuit, puis l'aube du lendemain, jusqu'au fond clair de la section qui suit (« Un premier jour, par exemple »).
     0 = nuit d'Isha, 1 = jour levé. */
  var AUBE = [[0, [13, 23, 43]], [0.3, [13, 23, 43]], [0.56, [104, 96, 126]], [0.8, [243, 228, 230]], [1, [248, 249, 245]]];
  var AUBE_DE = 0.785, AUBE_A = 0.865;

  /* ---------- Outils ---------- */
  function borne(v, a, b) { a = a || 0; b = b === undefined ? 1 : b; return v < a ? a : v > b ? b : v; }
  function doux(t) { t = borne(t); return t * t * (3 - 2 * t); }
  function n2(v) { return Math.round(v * 100) / 100; }
  function entre(table, t) { // valeur entre deux prières voisines
    var i = Math.min(N - 2, Math.floor(t)), f = t - i;
    return table[i] + (table[i + 1] - table[i]) * f;
  }
  function couleur(etapes, t) {
    var i = 0;
    while (i < etapes.length - 2 && t > etapes[i + 1][0]) i++;
    var a = etapes[i], b = etapes[i + 1], f = borne((t - a[0]) / (b[0] - a[0]));
    return "rgb(" + Math.round(a[1][0] + (b[1][0] - a[1][0]) * f) + "," + Math.round(a[1][1] + (b[1][1] - a[1][1]) * f) + "," + Math.round(a[1][2] + (b[1][2] - a[1][2]) * f) + ")";
  }

  /* ---------- Mesures ---------- */
  var W = 0, H = 0, total = 1, pas = 0, longueur = 0, paysage = true, enScene = false;
  var sale = true, cible = 0, cur = 0, actif = false, boucle = 0;

  function effacer() { // retour à la rangée simple
    fixe.removeAttribute("style"); arcade.style.transform = ""; cadre.style.opacity = cadre.style.visibility = "";
    prieres.forEach(function (q) {
      q.li.style.transform = q.li.style.opacity = "";
      q.arche.style.opacity = ""; q.img.style.transform = "";
      q.texte.style.opacity = ""; q.texte.style.removeProperty("--dy");
    });
  }

  function mesurer() {
    var assezHaut = window.innerHeight >= 560;
    if (assezHaut !== enScene) {
      enScene = assezHaut;
      document.documentElement.classList.toggle("scene-jour", enScene);
      if (enScene) soleil.removeAttribute("hidden"); else soleil.setAttribute("hidden", ""); // un <svg> n'a pas de propriété .hidden
      if (!enScene) effacer();
    }
    if (!enScene) return;
    W = fixe.clientWidth; H = fixe.clientHeight;
    paysage = W >= H;
    total = Math.max(1, section.offsetHeight - H);
    if (paysage) {
      pas = prieres[1].li.offsetLeft - prieres[0].li.offsetLeft;
    } else {
      /* Le chemin du soleil : le contour de l'arc, un peu à l'extérieur */
      var c = cadre.getBoundingClientRect(), r = prieres[0].arche.getBoundingClientRect();
      var m = 13, x = r.left - c.left - m, y = r.top - c.top - m * 1.25, w = r.width + 2 * m, bas = r.bottom - c.top, e = w * 0.7;
      var d = "M" + n2(x) + " " + n2(bas) + "V" + n2(y + e) +
        "C" + n2(x) + " " + n2(y + e * 0.543) + " " + n2(x + w * 0.24) + " " + n2(y + e * 0.243) + " " + n2(x + w * 0.5) + " " + n2(y) +
        "C" + n2(x + w * 0.76) + " " + n2(y + e * 0.243) + " " + n2(x + w) + " " + n2(y + e * 0.543) + " " + n2(x + w) + " " + n2(y + e) +
        "V" + n2(bas);
      piste.setAttribute("d", d); trace.setAttribute("d", d);
      longueur = trace.getTotalLength();
      trace.style.strokeDasharray = n2(longueur);
    }
    sale = true;
  }

  /* ---------- Rendu ---------- */
  function rendu() {
    /* Le défilement avance par paliers : chaque prière reste un moment à l'écran avant de céder la place */
    var brut = borne((cur - 0.026) / 0.734) * (N - 1);
    var i0 = Math.min(N - 2, Math.floor(brut));
    var t = i0 + doux((brut - i0 - 0.2) / 0.6);

    var aube = borne((cur - AUBE_DE) / (AUBE_A - AUBE_DE));
    var reste = 1 - borne(aube / 0.42); // les fenêtres et le texte s'effacent dans la nuit, avant que le jour ne se lève
    cadre.style.opacity = n2(reste);
    cadre.style.visibility = reste <= 0 ? "hidden" : "visible";
    fixe.style.setProperty("--ciel", aube > 0 ? couleur(AUBE, aube) : couleur(CIEL, t));
    fixe.style.setProperty("--plume", couleur(PLUME, t));
    fixe.style.setProperty("--plume2", couleur(PLUME2, t));
    fixe.style.setProperty("--plume-ar", couleur(PLUME_AR, t));

    var i, q, d, ad;
    if (paysage) {
      arcade.style.transform = "translate3d(" + n2(-t * pas) + "px,0,0)";
      for (i = 0; i < N; i++) {
        q = prieres[i]; d = i - t; ad = Math.min(Math.abs(d), 1);
        q.li.style.transform = "scale(" + n2(1 - 0.2 * doux(ad)) + ")";
        q.li.style.opacity = n2(1 - 0.5 * doux(ad));
        q.arche.style.opacity = "";
        q.img.style.transform = "translate3d(" + n2(borne(d, -2, 2) * -7) + "%,0,0) scale(1.18)"; // la photo glisse moins vite que sa fenêtre
        q.texte.style.opacity = n2(1 - Math.min(ad * 1.9, 1));
        q.texte.style.removeProperty("--dy");
      }
    } else {
      arcade.style.transform = "";
      for (i = 0; i < N; i++) {
        q = prieres[i]; d = i - t;
        var vu = i === 0 ? 1 : borne(t - (i - 1)); // chaque photo apparaît par-dessus la précédente
        q.li.style.transform = q.li.style.opacity = "";
        q.arche.style.opacity = n2(vu);
        q.img.style.transform = "scale(" + n2(1.14 - 0.14 * doux(borne(t - (i - 1) + (i === 0 ? 1 : 0)))) + ")";
        q.texte.style.opacity = n2(1 - Math.min(Math.abs(d) * 2.3, 1));
        q.texte.style.setProperty("--dy", n2(d * 26) + "px");
      }
      var s = entre(COURSE, t), pt = trace.getPointAtLength(longueur * s);
      trace.style.strokeDashoffset = n2(longueur * (1 - s));
      astre.setAttribute("cx", n2(pt.x)); astre.setAttribute("cy", n2(pt.y));
      halo.setAttribute("cx", n2(pt.x)); halo.setAttribute("cy", n2(pt.y));
      var jourRestant = 1 - borne((t - (N - 2) - 0.3) / 0.55); // le soleil se couche avant Isha
      astre.style.opacity = n2(jourRestant); halo.style.opacity = n2(0.22 * jourRestant);
      trace.style.opacity = n2(0.25 + 0.75 * jourRestant);
    }
  }

  function tic() {
    boucle = 0;
    if (enScene) {
      cible = borne(-section.getBoundingClientRect().top / total);
      var ecart = cible - cur;
      if (Math.abs(ecart) > 0.3) { cur = cible; sale = true; } // arrivée par un saut : pas de rattrapage
      else if (Math.abs(ecart) > 0.0004) { cur += ecart * 0.2; sale = true; }
      else if (cur !== cible) { cur = cible; sale = true; }
      if (sale) { sale = false; rendu(); }
    }
    if (actif && enScene) boucle = requestAnimationFrame(tic);
  }
  function lancer() { if (!boucle) boucle = requestAnimationFrame(tic); }

  prieres.forEach(function (q) { q.img.loading = "eager"; });

  new IntersectionObserver(function (es) {
    actif = es[0].isIntersecting;
    if (actif) lancer();
  }).observe(section);
  if ("ResizeObserver" in window) new ResizeObserver(function () { mesurer(); lancer(); }).observe(fixe);
  window.addEventListener("resize", function () { mesurer(); lancer(); });
  window.addEventListener("load", function () { mesurer(); lancer(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { mesurer(); lancer(); });

  mesurer();
  if (enScene) { cur = cible = borne(-section.getBoundingClientRect().top / total); rendu(); }
  lancer();
})();
