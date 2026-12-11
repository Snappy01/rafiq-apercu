/* Rafiq Omra : les vidéos, le bouton qui suit, et l'envoi de la lettre. */
(function () {
  "use strict";

  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Version d'aperçu (github.io) ----------
     Ce n'est pas le vrai site : on demande aux moteurs de recherche de l'ignorer, et les pages
     qui n'existent que sur rafiqomra.fr (espace client, pages légales, icône) y renvoient. Rien de tout cela ne joue sur le vrai domaine. */
  if (/github\.io$/.test(location.hostname)) {
    const robots = document.createElement("meta");
    robots.name = "robots"; robots.content = "noindex, nofollow";
    document.head.appendChild(robots);
    document.querySelectorAll('a[href="/espace/"], a[href$=".html"], link[href="/favicon.png"]').forEach(function (el) {
      el.setAttribute("href", "https://rafiqomra.fr/" + el.getAttribute("href").replace(/^\//, ""));
    });
  }

  /* ---------- Vidéos : elles ne tournent que lorsqu'on les regarde ---------- */
  function jouer(video, oui) {
    if (!video || calme) return;
    if (oui) {
      const p = video.play();
      if (p && p.catch) p.catch(function () {});
    } else {
      video.pause();
    }
  }

  if ("IntersectionObserver" in window) {
    /* Chaque vidéo tourne quand elle est à l'écran, et s'arrête quand elle en sort. */
    const vues = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) { jouer(e.target, e.isIntersecting); });
    }, { threshold: 0.2 });
    document.querySelectorAll("video[data-play]").forEach(function (v) {
      if (calme) { v.removeAttribute("autoplay"); v.pause(); }
      vues.observe(v);
    });

    /* ---------- Bouton qui suit : visible dès qu'on a quitté le haut de page, sauf devant la lettre ---------- */
    const dock = document.getElementById("dock");
    const lettre = document.getElementById("lettre-form");
    if (dock && lettre) {
      const etat = { haut: true, lettre: false };
      const maj = function () { dock.classList.toggle("is-on", !etat.haut && !etat.lettre); };
      const surScroll = function () {
        const haut = window.scrollY < window.innerHeight * 0.5;
        if (haut !== etat.haut) { etat.haut = haut; maj(); }
      };
      window.addEventListener("scroll", surScroll, { passive: true });
      surScroll();
      new IntersectionObserver(function (e) { etat.lettre = e[0].isIntersecting; maj(); }, { rootMargin: "0px 0px -20% 0px" }).observe(lettre);
    }
  }

  /* ---------- « Écrire à Rafiq » : aller à la lettre ----------
     De loin, un défilement animé traverserait toutes les scènes en une seconde. À la place : un fondu, on arrive, le fondu se lève.
     De près (moins d'un écran et demi), le défilement doux du navigateur suffit. */
  const feuille = document.getElementById("lettre-form");
  if (feuille && !calme) {
    document.querySelectorAll('a[href="#lettre-form"]').forEach(function (lien) {
      lien.addEventListener("click", function (e) {
        const distance = Math.abs(feuille.getBoundingClientRect().top);
        if (distance < window.innerHeight * 1.5 || document.querySelector(".passage")) return;
        e.preventDefault();
        const rideau = document.createElement("div");
        rideau.className = "passage";
        document.body.appendChild(rideau);
        void rideau.offsetWidth;
        rideau.classList.add("is-on");
        setTimeout(function () {
          const racine = document.documentElement;
          racine.style.scrollBehavior = "auto";
          feuille.scrollIntoView({ block: "start" });
          racine.style.scrollBehavior = "";
          if (history.replaceState) history.replaceState(null, "", "#lettre-form");
          feuille.setAttribute("tabindex", "-1");
          feuille.focus({ preventScroll: true });
          requestAnimationFrame(function () { requestAnimationFrame(function () {
            rideau.classList.remove("is-on");
            setTimeout(function () { if (rideau.parentNode) rideau.parentNode.removeChild(rideau); }, 520);
          }); });
        }, 260);
      });
    });
  }

  /* ---------- Envoi de la lettre ----------
     Même contrat que le site actuel : POST /api/form, formulaire « contact », champs email + message.
     En local (aperçu), rien n'est envoyé. */
  const EN_LIGNE = !/claude|localhost|127\.0\.0\.1|github\.io$/.test(location.hostname) && location.protocol.indexOf("http") === 0;

  async function envoyer(donnees) {
    if (!EN_LIGNE) return "apercu";
    try {
      const corps = new URLSearchParams(Object.assign({ "form-name": "contact" }, donnees)).toString();
      const r = await fetch("/api/form", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: corps
      });
      return r.ok ? "ok" : "erreur";
    } catch (err) {
      return "erreur";
    }
  }

  const form = document.getElementById("lettre-form");
  if (form) {
    const etat = document.getElementById("f-etat");
    const email = document.getElementById("f-email");
    const bouton = form.querySelector('button[type="submit"]');

    const dire = function (texte, genre) {
      etat.textContent = texte;
      etat.className = "lettre-etat" + (genre ? " is-" + genre : "");
    };

    email.addEventListener("input", function () { email.removeAttribute("aria-invalid"); });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      const d = new FormData(form);
      const val = function (n) { return String(d.get(n) || "").trim(); };

      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val("email"))) {
        email.setAttribute("aria-invalid", "true");
        dire("Indiquez votre adresse e-mail pour que Rafiq puisse vous répondre.", "erreur");
        email.focus();
        return;
      }

      /* Un robot a rempli le champ piège : on fait comme si c'était parti. */
      if (val("adresse")) { dire("Envoyé à Rafiq. Il vous répond par e-mail, sous 3 jours maximum.", "ok"); return; }

      const lignes = [
        val("prenom") && "Prénom : " + val("prenom"),
        val("voyageurs") && "Voyageurs : " + val("voyageurs"),
        val("quand") && "Période : " + val("quand"),
        val("reservations") && "Réservations : " + val("reservations")
      ].filter(Boolean);
      const message = (lignes.join("\n") + "\n\n" + (val("message") || "(pas de message)")).trim();

      bouton.disabled = true;
      dire("Envoi en cours…");
      const resultat = await envoyer({ email: val("email"), message: message });
      bouton.disabled = false;

      /* Avec lettre.js, la feuille se plie et s'envole, puis laisse un mot de confirmation. Sinon, le message s'affiche ici. */
      const envol = window.rafiqEnvol;
      if (resultat === "ok") {
        dire("");
        if (!(envol && envol("Lettre envoyée à Rafiq.", "Il vous répond par e-mail, sous 3 jours maximum."))) dire("Envoyé à Rafiq. Il vous répond par e-mail, sous 3 jours maximum.", "ok");
        form.reset();
      } else if (resultat === "apercu") {
        dire("");
        if (!(envol && envol("Aperçu : rien n'est envoyé.", "Sur le site en ligne, cette lettre arrive chez Rafiq."))) dire("Aperçu local : rien n'est envoyé. Sur le site en ligne, ce message arrive chez Rafiq.", "ok");
      } else {
        dire("Le message n'est pas parti. Vérifiez votre connexion, puis renvoyez-le.", "erreur");
      }
    });
  }
})();
