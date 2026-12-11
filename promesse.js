/* Rafiq Omra — scène 4 : « Rafiq n'est pas une agence ».
   La vidéo d'origine est un déplacement de caméra le long de la Kaaba. Ici le défilement fait avancer la caméra,
   image par image, et la Kaaba reste au même endroit de l'écran : ce sont les arcades qui glissent derrière elle.
   Trois phrases apparaissent mot à mot. La scène reste ensuite figée derrière la lettre, qui passe par-dessus.
   Sans ce script, ou si l'appareil demande moins d'animations : la vidéo, les trois phrases, puis la lettre. */
(function () {
  "use strict";

  var zone = document.getElementById("fin");
  var scene = document.getElementById("promesse");
  var canvas = document.getElementById("promesse-toile");
  if (!zone || !scene || !canvas || !canvas.getContext) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.requestAnimationFrame || !("IntersectionObserver" in window)) return;
  if (!(window.CSS && CSS.supports && CSS.supports("position", "sticky"))) return;

  var course = zone.querySelector(".promesse-course");
  var boite = scene.querySelector(".kaaba");
  var video = boite.querySelector("video");
  var voile = scene.querySelector(".promesse-voile");
  var ombre = scene.querySelector(".promesse-ombre");
  var ctx = canvas.getContext("2d");
  if (!course || !voile || !ombre) return;

  /* ---------- Réglages ---------- */
  var N = 62;                    // images de la séquence
  var RATIO = 16 / 9;
  var KAABA = { x0: 0.32, x1: 0.4225, y0: 0.49, y1: 0.428 }; // centre de la Kaaba dans la première et la dernière image
  var JEUX = {
    paysage: { dossier: "media/kaaba-pas/d/", x0: 0, x1: 1 },
    portrait: { dossier: "media/kaaba-pas/m/", x0: 0, x1: 0.7 }
  };
  /* Chaque phrase : [début de l'apparition, fin de l'apparition, début de la sortie, fin de la sortie], en part de la course.
     0 = la scène vient de se figer, 1 = la lettre arrive en bas de l'écran. */
  var TEMPS = [[-0.12, 0.05, 0.27, 0.33], [0.35, 0.5, 0.61, 0.67], [0.69, 0.84, 0.99, 1.07]];

  /* ---------- Les phrases, découpées en mots ---------- */
  var lignes = Array.prototype.map.call(scene.querySelectorAll(".promesse-ligne"), function (el, i) {
    var mots = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    var spans = mots.map(function (m, j) {
      var s = document.createElement("span");
      s.className = "mot"; s.textContent = m;
      el.appendChild(s);
      if (j < mots.length - 1) el.appendChild(document.createTextNode(" "));
      return s;
    });
    return { el: el, mots: spans, t: TEMPS[i] || TEMPS[TEMPS.length - 1] };
  });

  /* ---------- Outils ---------- */
  function borne(v, a, b) { a = a || 0; b = b === undefined ? 1 : b; return v < a ? a : v > b ? b : v; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function doux(t) { t = borne(t); return t * t * (3 - 2 * t); }
  function n2(v) { return Math.round(v * 100) / 100; }

  /* ---------- Chargement des images : d'abord une sur huit, puis le reste ---------- */
  var ordre = [];
  (function () {
    var vu = {}, i;
    function ajoute(n) { if (n >= 0 && n < N && !vu[n]) { vu[n] = 1; ordre.push(n); } }
    ajoute(0);
    for (i = 8; i < N; i += 8) ajoute(i);
    ajoute(N - 1);
    for (i = 4; i < N; i += 8) ajoute(i);
    for (i = 0; i < N; i++) ajoute(i);
  })();
  var jeu = null, chargementPermis = false;
  function prendreJeu(cle) {
    if (jeu && jeu.cle === cle) return;
    jeu = { cle: cle, def: JEUX[cle], images: new Array(N), aCharger: 0, enCours: 0 };
    if (chargementPermis) charger();
  }
  function charger() {
    var j = jeu;
    while (j.enCours < 4 && j.aCharger < ordre.length) {
      (function (i) {
        var im = new Image();
        j.enCours++;
        im.decoding = "async";
        im.onload = function () { j.images[i] = im; j.enCours--; if (j === jeu) { sale = true; lancer(); charger(); } };
        im.onerror = function () { j.enCours--; if (j === jeu) charger(); };
        im.src = j.def.dossier + ("00" + i).slice(-3) + ".webp";
      })(ordre[j.aCharger++]);
    }
  }
  function imageProche(i) {
    var t = jeu.images;
    if (t[i]) return t[i];
    for (var d = 1; d < N; d++) {
      if (i - d >= 0 && t[i - d]) return t[i - d];
      if (i + d < N && t[i + d]) return t[i + d];
    }
    return null;
  }

  /* ---------- Mesures ---------- */
  var W = 0, H = 0, bw = 1, bh = 1, k = 1, longueur = 1, paysage = true, enScene = false;
  var sale = true, cible = 0, cur = 0, actif = false, boucle = 0;

  function effacer() { // retour à la version simple
    lignes.forEach(function (l) {
      l.el.style.opacity = l.el.style.transform = "";
      l.mots.forEach(function (m) { m.style.opacity = m.style.transform = ""; });
    });
    voile.style.opacity = ombre.style.opacity = ""; scene.style.removeProperty("--raccord");
  }

  function mesurer() {
    var assezHaut = window.innerHeight >= 560;
    if (assezHaut !== enScene) {
      enScene = assezHaut;
      document.documentElement.classList.toggle("scene-promesse", enScene);
      canvas.hidden = !enScene;
      if (video) { // en scène, c'est le dessin qui remplace la vidéo : elle ne se charge pas
        if (enScene) { video.removeAttribute("data-play"); if (!video.paused) video.pause(); }
        else video.setAttribute("data-play", "view");
      }
      if (!enScene) effacer();
    }
    if (!enScene) return;
    W = scene.clientWidth; H = scene.clientHeight;
    paysage = W >= H;
    prendreJeu(paysage ? "paysage" : "portrait");
    longueur = Math.max(1, course.offsetHeight);
    bw = boite.clientWidth; bh = boite.clientHeight;
    var kk = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / Math.max(1, bw * bh)));
    var cw = Math.round(bw * kk), ch = Math.round(bh * kk);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    k = kk;
    sale = true;
  }

  /* ---------- Rendu ---------- */
  function rendu() {
    var p = cur;

    /* La caméra : elle avance du début à la fin de la course, avec une lente avancée vers la Kaaba */
    var u = borne((p + 0.1) / 1.15);
    var f = u * (N - 1), i0 = Math.floor(f), reste = f - i0;
    var a = imageProche(i0);
    if (a) {
      /* Pour que la Kaaba reste en place pendant que la caméra avance, l'image doit déborder un peu de l'écran.
         Sur un écran moins large que la vidéo, le recadrage fournit déjà ce débord : on agrandit moins. */
      var couvre = Math.max(bh, bw / RATIO);
      var z0 = paysage ? Math.max(1.07, 1.15 * (bw / RATIO) / couvre) : 1;
      var z = z0 + (paysage ? 0.07 : 0.05) * u;
      var hi = couvre * z, li = hi * RATIO;                         // taille de l'image entière à l'écran
      var cx = mix(KAABA.x0, KAABA.x1, u), cy = mix(KAABA.y0, KAABA.y1, u);
      var ox = borne((paysage ? 0.35 : 0.5) * bw - li * cx, bw - li * jeu.def.x1, -li * jeu.def.x0); // la Kaaba garde sa place
      var oy = borne((paysage ? 0.42 : 0.5) * bh - hi * cy, bh - hi, 0);
      var dx = ox + li * jeu.def.x0, dw = li * (jeu.def.x1 - jeu.def.x0);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.globalAlpha = 1;
      ctx.drawImage(a, dx, oy, dw, hi);
      if (reste > 0.02 && i0 + 1 < N) {
        var b = imageProche(i0 + 1);
        if (b && b !== a) { ctx.globalAlpha = reste; ctx.drawImage(b, dx, oy, dw, hi); ctx.globalAlpha = 1; }
      }
    }

    /* Les phrases : chaque mot monte à sa place l'un après l'autre, puis la phrase entière s'efface vers le haut */
    for (var i = 0; i < lignes.length; i++) {
      var l = lignes[i], t = l.t, n = l.mots.length;
      var arrive = (p - t[0]) / (t[1] - t[0]), part = doux((p - t[2]) / (t[3] - t[2]));
      var pasMot = 0.62 / n;
      for (var j = 0; j < n; j++) {
        var v = doux((arrive - j * pasMot) / (1 - (n - 1) * pasMot));
        l.mots[j].style.opacity = n2(v);
        l.mots[j].style.transform = "translate3d(0," + n2((1 - v) * 0.42) + "em,0)";
      }
      l.el.style.opacity = n2(1 - part);
      l.el.style.transform = "translate3d(0," + n2(-part * 28) + "px,0)";
      l.el.style.visibility = arrive <= 0 || part >= 1 ? "hidden" : "visible";
    }

    voile.style.opacity = n2(borne((p + 0.3) / 0.22));
    scene.style.setProperty("--raccord", n2(1 - borne((p + 0.02) / 0.12))); // le haut de la scène garde la couleur du hadith jusqu'à ce qu'elle soit en place, puis la brume se lève
    ombre.style.opacity = n2(0.5 * doux((p - 0.98) / 0.3)); // la scène s'assombrit quand la lettre passe devant
  }

  function tic() {
    boucle = 0;
    if (enScene) {
      cible = borne(-zone.getBoundingClientRect().top / longueur, -0.5, 1.6);
      var ecart = cible - cur;
      if (Math.abs(ecart) > 0.3) { cur = cible; sale = true; } // arrivée par un saut : pas de rattrapage
      else if (Math.abs(ecart) > 0.0004) { cur += ecart * 0.2; sale = true; }
      else if (cur !== cible) { cur = cible; sale = true; }
      if (sale) { sale = false; rendu(); }
    }
    if (actif && enScene) boucle = requestAnimationFrame(tic);
  }
  function lancer() { if (!boucle) boucle = requestAnimationFrame(tic); }

  new IntersectionObserver(function (es) {
    actif = es[0].isIntersecting;
    if (actif) lancer();
  }).observe(zone);
  /* Les images ne se chargent qu'à l'approche de la scène */
  var guet = new IntersectionObserver(function (es) {
    if (!es[0].isIntersecting) return;
    guet.disconnect();
    chargementPermis = true;
    if (jeu) charger();
  }, { rootMargin: "150% 0px" });
  guet.observe(zone);

  if ("ResizeObserver" in window) new ResizeObserver(function () { mesurer(); lancer(); }).observe(scene);
  window.addEventListener("resize", function () { mesurer(); lancer(); });
  window.addEventListener("load", function () { mesurer(); lancer(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { mesurer(); lancer(); });

  mesurer();
  if (enScene) { cur = cible = borne(-zone.getBoundingClientRect().top / longueur, -0.5, 1.6); rendu(); }
  lancer();
})();
