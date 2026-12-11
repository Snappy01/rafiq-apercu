/* Rafiq Omra — scènes 1 et 2.
   Scène 1 : la fenêtre en arc s'ouvre jusqu'à remplir l'écran, et la vue s'élargit sur toute la mosquée.
   Scène 2 : le défilement fait avancer la foule autour de la Kaaba, image par image.
   Sans ce script, ou si l'appareil demande moins d'animations, le hero reste tel quel : la vidéo dans sa fenêtre. */
(function () {
  "use strict";

  var entree = document.getElementById("entree");
  var canvas = document.getElementById("toile-canvas");
  if (!entree || !canvas || !canvas.getContext) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.requestAnimationFrame || !("IntersectionObserver" in window)) return;
  if (!(window.CSS && CSS.supports && CSS.supports("clip-path", 'path("M0 0L1 1Z")'))) return;

  var fixe = entree.querySelector(".entree-fixe");
  var contenu = entree.querySelector(".entree-contenu");
  var texte = entree.querySelector(".hero-texte");
  var barre = entree.querySelector(".hero-barre");
  var repere = document.getElementById("repere");
  var toile = document.getElementById("toile");
  var voile = document.getElementById("toile-voile");
  var aube = document.getElementById("toile-aube");
  var recit = document.getElementById("recit");
  var tours = document.getElementById("tours");
  var toursN = document.getElementById("tours-n");
  var toursPoint = document.getElementById("tours-point");
  if (!fixe || !contenu || !repere || !toile || !recit || !tours) return;

  var video = repere.querySelector("video");
  var lignes = Array.prototype.map.call(recit.querySelectorAll(".recit-ligne"), function (el) {
    return { el: el, de: parseFloat(el.dataset.de), a: parseFloat(el.dataset.a) };
  });
  var ctx = canvas.getContext("2d");

  /* ---------- Réglages de la scène ---------- */
  var N = 60;                 // images de la séquence
  var RATIO = 16 / 9;         // format de la vidéo d'origine
  var CX = 0.451, CY = 0.45;   // centre de la Kaaba dans l'image (parts de la largeur et de la hauteur)
  var NUIT = "6,12,25";       // le bleu nuit qui entoure l'image sur téléphone
  var A_FIN = 0.24;           // part du défilement consacrée à l'ouverture de la fenêtre
  var ARC = 0.175;            // hauteur de la pointe de l'arc, en part de la hauteur de la fenêtre
  var FONDU = 0.035;          // durée d'apparition d'une phrase, en part du défilement
  var TOURS_DE = 0.29, TOURS_A = 0.9;

  /* Chaque jeu d'images couvre une bande verticale de la vidéo d'origine (x0 à x1, en parts de la largeur).
     Écran large : l'image entière. Écran en hauteur : la bande autour de la Kaaba, plus légère. */
  var JEUX = {
    paysage: { dossier: "media/foule/d/", x0: 0, x1: 1 },
    portrait: { dossier: "media/foule/m/", x0: 0.1948, x1: 0.7154 }
  };
  var VIDEO = { x0: CX - 0.5 * (9 / 14) / RATIO, x1: CX + 0.5 * (9 / 14) / RATIO }; // la vidéo de la fenêtre, au format 9:14

  /* ---------- Mise en route ---------- */
  document.documentElement.classList.add("scene");
  toile.hidden = false; recit.hidden = false; tours.hidden = false;
  if (video) video.removeAttribute("data-play"); // main.js ne la pilote plus : c'est la scène qui décide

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
        im.onload = function () { j.images[i] = im; j.enCours--; if (j === jeu) { sale = true; charger(); } };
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
  var W = 0, H = 0, k = 1, total = 1, paysage = true;
  var dep = { x: 0, y: 0, w: 1, h: 1 }; // la fenêtre en arc, au repos
  function mesurer() {
    var f = fixe.getBoundingClientRect();
    var r = repere.getBoundingClientRect();
    W = fixe.clientWidth; H = fixe.clientHeight;
    paysage = W >= H;
    prendreJeu(paysage ? "paysage" : "portrait");
    total = Math.max(1, entree.offsetHeight - H);
    dep = { x: r.left - f.left, y: r.top - f.top, w: r.width, h: r.height };
    var kk = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H)));
    var cw = Math.round(W * kk), ch = Math.round(H * kk);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    k = kk;
    sale = true;
  }

  /* ---------- Outils ---------- */
  function borne(v, a, b) { a = a || 0; b = b === undefined ? 1 : b; return v < a ? a : v > b ? b : v; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function doux(t) { t = borne(t); return t * t * (3 - 2 * t); }
  function elan(t) { t = borne(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function n2(v) { return Math.round(v * 100) / 100; }

  /* Arc brisé, mêmes proportions que le masque CSS des autres fenêtres. */
  function chemin(x, y, w, h, c) {
    return "M" + n2(x) + " " + n2(y + h) + "V" + n2(y + c) +
      "C" + n2(x) + " " + n2(y + c * 0.543) + " " + n2(x + w * 0.24) + " " + n2(y + c * 0.243) + " " + n2(x + w * 0.5) + " " + n2(y) +
      "C" + n2(x + w * 0.76) + " " + n2(y + c * 0.243) + " " + n2(x + w) + " " + n2(y + c * 0.543) + " " + n2(x + w) + " " + n2(y + c) +
      "V" + n2(y + h) + "Z";
  }

  /* ---------- Rendu ---------- */
  var cible = 0, cur = 0, sale = true, actif = false, boucle = 0, tourAffiche = 0;

  /* Dessine une bande de l'image d'origine. (ox, oy) est le coin haut-gauche de l'image entière, s sa hauteur à l'écran. */
  function tracer(src, bande, s, ox, oy, alpha) {
    var lw = s * RATIO;
    ctx.globalAlpha = alpha;
    ctx.drawImage(src, ox + lw * bande.x0, oy, lw * (bande.x1 - bande.x0), s);
  }

  function rendu() {
    var p = cur;
    var pA = borne(p / A_FIN), e = elan(pA);
    var pB = borne((p - A_FIN) / (1 - A_FIN));

    /* La fenêtre : de l'arc au plein écran */
    var x = mix(dep.x, 0, e), y = mix(dep.y, 0, e), w = mix(dep.w, W, e), h = mix(dep.h, H, e);
    toile.style.clipPath = e >= 1 ? "none" : 'path("' + chemin(x, y, w, h, dep.h * ARC * (1 - e)) + '")';
    toile.style.opacity = borne(p / 0.012);

    /* Le cadrage. Au repos : la Kaaba remplit la fenêtre, comme la vidéo qu'elle remplace.
       À l'arrivée, écran large : l'image couvre tout, la Kaaba un peu à gauche pour laisser la place aux phrases.
       À l'arrivée, écran en hauteur : l'image est posée en bas, le ciel de nuit et les phrases au-dessus. */
    var s0 = Math.max(dep.h, dep.w / (RATIO * (VIDEO.x1 - VIDEO.x0)));
    var ox0 = dep.x + dep.w / 2 - s0 * RATIO * CX, oy0 = dep.y + (dep.h - s0) / 2;
    var s1, ox1, oy1;
    if (paysage) {
      s1 = Math.max(H, W / RATIO);
      ox1 = borne(0.4 * W - s1 * RATIO * CX, W - s1 * RATIO, 0);
      oy1 = (H - s1) / 2;
    } else {
      s1 = Math.max(Math.min(W / (RATIO * 0.385), 0.8 * H), W / (RATIO * 0.5)); // la Kaaba entière, bords visibles
      ox1 = W / 2 - s1 * RATIO * CX;
      oy1 = H - s1;
    }
    var s = mix(s0, s1, e), ox = mix(ox0, ox1, e), oy = mix(oy0, oy1, e);
    var z = 1 + (paysage ? 0.08 : 0.04) * pB; // lente avancée vers la Kaaba pendant la scène 2
    var kx = ox + s * RATIO * CX, ky = oy + s * CY;
    ox = kx - (kx - ox) * z; oy = ky - (ky - oy) * z; s *= z;

    /* L'image : deux images voisines fondues, pour un mouvement continu */
    var f = p * (N - 1), i0 = Math.floor(f), reste = f - i0;
    var a = imageProche(i0);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgb(" + NUIT + ")";
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    if (a) {
      tracer(a, jeu.def, s, ox, oy, 1);
      if (reste > 0.02 && i0 + 1 < N) {
        var b = imageProche(i0 + 1);
        if (b && b !== a) tracer(b, jeu.def, s, ox, oy, reste);
      }
    } else if (video && video.readyState >= 2 && video.videoWidth) {
      tracer(video, VIDEO, s, ox, oy, 1);
    }
    ctx.globalAlpha = 1;
    if (!paysage && e > 0) { // le haut de l'image se fond dans la nuit
      var g = ctx.createLinearGradient(0, oy, 0, oy + 0.26 * s);
      g.addColorStop(0, "rgba(" + NUIT + "," + n2(e) + ")");
      g.addColorStop(1, "rgba(" + NUIT + ",0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 1, oy - 2, w + 2, 0.26 * s + 2);
    }

    /* Le hero s'efface pendant que la fenêtre grandit */
    var o = 1 - borne(pA / 0.5);
    contenu.style.opacity = o;
    contenu.style.visibility = o <= 0 ? "hidden" : "visible";
    var glisse = "translate3d(0," + n2(-56 * pA) + "px,0)";
    texte.style.transform = glisse;
    barre.style.transform = glisse;

    /* Les phrases, une à la fois */
    var fort = 0;
    for (var i = 0; i < lignes.length; i++) {
      var l = lignes[i];
      var entre = doux((p - l.de) / FONDU), sort = doux((p - (l.a - FONDU)) / FONDU);
      var v = entre * (1 - sort);
      if (v > fort) fort = v;
      l.el.style.opacity = n2(v);
      l.el.style.setProperty("--dy", n2((1 - entre) * 30 - sort * 30) + "px");
    }
    voile.style.opacity = n2(fort);

    /* La fin : l'aube monte du bas de l'image, de la couleur du ciel de Fajr qui ouvre la section suivante.
       Quand la scène se libère, son bord inférieur a exactement la couleur de ce qui arrive : pas de coupure. */
    if (aube) {
      var av = doux((p - 0.895) / 0.105);
      aube.style.opacity = av > 0 ? 1 : 0;
      aube.style.setProperty("--a1", n2(av * 46) + "%");
      aube.style.setProperty("--a2", n2(av * 118) + "%");
    }

    /* Les sept tours */
    var tv = doux((p - (TOURS_DE - 0.03)) / 0.03) * (1 - doux((p - TOURS_A) / 0.03));
    tours.style.opacity = n2(tv);
    var faits = borne((p - TOURS_DE) / (TOURS_A - TOURS_DE)) * 7;
    var angle = -Math.PI / 2 - faits * 2 * Math.PI; // sens inverse des aiguilles, comme le tawaf
    toursPoint.setAttribute("cx", n2(24 + 19 * Math.cos(angle)));
    toursPoint.setAttribute("cy", n2(24 + 19 * Math.sin(angle)));
    var tour = Math.min(7, Math.floor(faits) + 1);
    if (tour !== tourAffiche) { tourAffiche = tour; toursN.textContent = "Tour " + tour + " sur 7"; }

    /* Au repos, c'est la vraie vidéo qui tourne dans la fenêtre */
    if (video) {
      if (p < 0.008) { if (video.paused) { var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } }
      else if (!video.paused) video.pause();
    }
  }

  function tic() {
    boucle = 0;
    var haut = entree.getBoundingClientRect().top;
    cible = borne(-haut / total);
    if (cible === 0 && cur === 0 && sale) mesurer(); // au repos, on recale la fenêtre (polices chargées, etc.)
    var ecart = cible - cur;
    if (Math.abs(ecart) > 0.3) { cur = cible; sale = true; } // arrivée par un saut (lien, retour arrière) : pas de rattrapage
    else if (Math.abs(ecart) > 0.0004) { cur += ecart * 0.2; sale = true; }
    else if (cur !== cible) { cur = cible; sale = true; }
    if (sale) { sale = false; rendu(); }
    if (actif) boucle = requestAnimationFrame(tic);
  }
  function lancer() { if (!boucle) boucle = requestAnimationFrame(tic); }

  new IntersectionObserver(function (es) {
    actif = es[0].isIntersecting;
    if (actif) lancer();
  }).observe(entree);

  if ("ResizeObserver" in window) new ResizeObserver(function () { mesurer(); lancer(); }).observe(fixe);
  window.addEventListener("resize", function () { mesurer(); lancer(); });
  window.addEventListener("load", function () { mesurer(); lancer(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { mesurer(); lancer(); });

  mesurer();
  cur = cible = borne(-entree.getBoundingClientRect().top / total);
  rendu();
  lancer();
  function demarrer() { chargementPermis = true; charger(); }
  if ("requestIdleCallback" in window) requestIdleCallback(demarrer, { timeout: 800 }); else setTimeout(demarrer, 300);
})();
