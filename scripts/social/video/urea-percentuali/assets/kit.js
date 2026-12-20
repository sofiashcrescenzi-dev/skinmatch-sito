// IL KIT DEI VIDEO DI SKINMATCH (Nanni, 20/12/2026): tempi della voce, entrate dei titoli, cartelli, camera, scheda coi
// prezzi e chiusura (mezzelune, striscia dei sei toni, logo, test, medico). Si carica dopo gsap e dopo assets/tempi.js.
(function () {
  const V = 0.15; // la voce parte a 0,15 s
  const F = (window.TEMPI || []).map(([s, e]) => [s + V, e + V]);
  const tl = gsap.timeline({ paused: true });
  const E = "power3.out", U = "power2.in", M = "power2.inOut", S = "sine.inOut";
  let seme = window.SEME || 7;
  const rnd = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  const NS = "http://www.w3.org/2000/svg";
  const el = (g, tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); g.appendChild(e); return e; };
  const $ = (s) => document.querySelector(s);
  const camera = (s, cx, cy, sx = 540, sy = 960) => ({ scale: s, x: sx - s * cx, y: sy - s * cy });
  const mostra = (sel, t) => tl.set(sel, { autoAlpha: 1 }, t);
  const nascondi = (sel, t) => tl.set(sel, { autoAlpha: 0 }, t);
  const entra = (sel, t) => {
    tl.set(sel, { autoAlpha: 1, y: 0 }, t);
    tl.fromTo(sel + " .riga", { y: 70, rotation: 2, opacity: 0 }, { y: 0, rotation: 0, opacity: 1, duration: 0.45, ease: E, stagger: 0.07 }, t);
  };
  const esce = (sel, t) => tl.to(sel, { autoAlpha: 0, y: -50, duration: 0.25, ease: U }, t);
  const cartello = (sel, t) => { tl.set(sel, { autoAlpha: 1 }, t); tl.fromTo(sel, { scale: 0.7, y: 20, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.4, ease: "back.out(2)" }, t); };
  const via = (sel, t) => tl.to(sel, { autoAlpha: 0, scale: 0.8, duration: 0.2 }, t);
  const scatto = (sel, t) => { tl.set(sel, { autoAlpha: 1 }, t); tl.fromTo(sel, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: "back.out(2.5)" }, t); };
  const disegna = (sel, t, d = 0.8, st = 0.1) => tl.fromTo(sel, { attr: { "stroke-dasharray": "1 1", "stroke-dashoffset": 1 } }, { attr: { "stroke-dashoffset": 0 }, duration: d, ease: "power2.out", stagger: st }, t);
  // la scheda: entra da sotto, la foto sale, i due prezzi scattano uno dopo l'altro
  const scheda = (sel, t, dopo = 1.2) => {
    mostra(sel, t);
    tl.fromTo(sel, { y: 900, rotation: 4 }, { y: 0, rotation: 0, duration: 0.6, ease: E }, t);
    tl.fromTo(sel + " img", { y: 120, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: E }, t + 0.3);
    tl.fromTo(sel + " .prezzo", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: "back.out(2)", stagger: dopo }, t + 0.9);
    tl.to(sel + " img", { rotation: -4, duration: 1.2, yoyo: true, repeat: 1, ease: S }, t + 1.6);
  };
  // la chiusura standard: #fine contiene #tTest, (#tMedico), #lune, #striscia, #firma
  const chiusura = (tTest, tMedico, fine) => {
    mostra("#fine", tTest - 0.05);
    tl.fromTo("#fine", { clipPath: "circle(0px at 540px 890px)" }, { clipPath: "circle(1400px at 540px 890px)", duration: 0.6, ease: M }, tTest - 0.05);
    mostra("#lune", tTest + 0.3);
    tl.fromTo("#lunaS", { x: -60, y: -20, rotation: -40, transformOrigin: "37px -37px" }, { x: 0, y: 0, rotation: 0, duration: 0.8, ease: "back.out(1.8)" }, tTest + 0.3);
    tl.fromTo("#lunaD", { x: 60, y: 20, rotation: 40, transformOrigin: "41px -31px" }, { x: 0, y: 0, rotation: 0, duration: 0.8, ease: "back.out(1.8)" }, tTest + 0.38);
    entra("#tTest", tTest + 0.35);
    mostra("#striscia", tTest + 0.6);
    tl.fromTo("#striscia i", { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: E, stagger: 0.07 }, tTest + 0.6);
    mostra("#firma", tTest + 1.3);
    tl.fromTo("#firma", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: E }, tTest + 1.3);
    tl.to("#lune", { rotation: 360, duration: 1.0, ease: "power3.inOut", transformOrigin: "50% 50%" }, tTest + 1.6);
    tl.fromTo("#cta", { scale: 1 }, { scale: 1.1, duration: 0.2, yoyo: true, repeat: 1, ease: S, transformOrigin: "0% 50%" }, tTest + 2.3);
    if (tMedico != null) {
      esce("#tTest", tMedico - 0.2);
      entra("#tMedico", tMedico);
      tl.to("#lune", { scale: 1.05, duration: 1.4, yoyo: true, repeat: 1, ease: S, transformOrigin: "50% 50%" }, tMedico);
    }
    tl.fromTo("#cta", { scale: 1 }, { scale: 1.1, duration: 0.2, yoyo: true, repeat: 1, ease: S, transformOrigin: "0% 50%" }, fine - 1.2);
    tl.to({}, { duration: 0.01 }, fine - 0.01);
  };
  // window.RITMO (20/12): la voce accelerata dopo, senza rifare l'animazione. La linea del tempo resta sui tempi di prima
  // (tempi.js e i secondi scritti a mano) e una linea esterna la fa scorrere più veloce dello stesso fattore della voce:
  // RITMO = tempo di prima / tempo nuovo (per esempio 1,10 / 1,17). La voce parte a 0,15 s, come sempre.
  const finisci = () => {
    let main = tl;
    if (window.RITMO) {
      const D = tl.duration();
      main = gsap.timeline({ paused: true });
      main.to(tl, { time: V, duration: V, ease: "none" });
      main.to(tl, { time: D, duration: (D - V) * window.RITMO, ease: "none" });
    }
    window.__timelines = window.__timelines || {}; window.__timelines["main"] = main; main.seek(0);
  };
  window.K = { F, tl, E, U, M, S, rnd, el, $, NS, camera, mostra, nascondi, entra, esce, cartello, via, scatto, disegna, scheda, chiusura, finisci };
})();
