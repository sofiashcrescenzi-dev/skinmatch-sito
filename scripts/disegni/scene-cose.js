/* LE SCENE DI INTEGRATORI, CATEGORIE E FAMIGLIE (Nanni, 28/12/2026): a sinistra la persona o il gesto, a destra la cosa vera, da vicino.
   Gli stessi patti di scene.js: mai lo sguardo in camera, mai un disturbo sul viso, nessuna marca e nessuna scritta. */
Object.assign(Scene.TUTTE, (() => {
  const C = Cose, { P, fondo, mano, persona, nuca } = C;
  const LATTE = ['#F6EFE6', '#E2D2C0'], TERRA = ['#C98A5E', '#A06545'], SALVIA = ['#A9B59F', '#7F8D75'];
  return {
    // ---- gli integratori
    'sostegno-capelli': [() => nuca('lunghi', 'ambra', 'nero', LATTE, ['#EBC3A6', '#C78E68'], -30, 4.3, -10) + P(-150, 120, 1.05, C.pettine(), -6) + mano('pinza', 'ambra', { x: -330, y: 104, s: 1, r: -40, sp: true, apre: .5, tela: 'latte' }), C.bulbo],
    'pelle-idratazione': [() => persona('samira', { verso: 1, giu: .25, sorriso: .7 }, -20, 1.1), C.avocado],
    'tono-collagene': [() => persona('pietro', { verso: 1, giu: .5, inclina: -4 }, -30, 1.12) + mano('viso', 'chiara', { x: -300, y: 330, s: 1.02, r: 18, apre: .3, tela: 'salvia' }), C.collagene],
    'preparazione-sole': [() => nuca('lunghi', 'miele', 'cacao', LATTE, ['#FFF1D8', '#EDB98A'], -40, 3.5, 40, C.cappello()), C.carote],
    'unghie-fragili': [() => fondo('#EBC3A6', '#C78E68', .25) + mano('dorso', 'chiara', { x: -215, y: 60, s: 1.75, r: 8, apre: .35, tela: 'cacao' }), C.unghiaStrati],
    'imperfezioni-interno': [() => persona('karim', { verso: 1, giu: .1, sorriso: .8, inclina: -6 }, -34, 1.14), C.zucca],
    equilibrio: [() => fondo('#E4E6D8', '#BFC7B0', .35) + mano('presa', 'bruna', { x: -230, y: 90, s: 1.35, r: 14, largo: 44, tela: 'latte', ogg: `<g transform="translate(0 -390) rotate(180) scale(1.25)">${C.forchetta()}</g>` }), C.piatto],
    vegana: [() => persona('chiara', { verso: -1, giu: .2, sorriso: .7 }, -30), C.cassetta],
    riposo: [() => C.dorme('ines'), C.comodino],
    ferro: [() => fondo('#F6E7DA', '#DDB595', .35) + P(-200, -130, 1.2, C.cucchiaio()) + mano('pinza', 'ambra', { x: -430, y: 110, s: 1.05, r: -78, sp: true, apre: .2, tela: 'latte' }), C.vaso],
    energia: [() => persona('elisa', { verso: 1, giu: .9, inclina: -9 }, -40, 1.05, 330) + mano('pugno', 'miele', { x: -205, y: 214, s: 1.05, r: 8, tela: 'cuoio' }), C.carica],
    calma: [() => persona('amara', { chiusi: 1, sorriso: .5, inclina: 4 }, -20, 1.1), C.mandorle],
    difese: [() => persona('lucia', { verso: -1, giu: .4 }, -30, 1.12, 340, C.sciarpa()), C.arancia],
    ossa: [() => persona('livia', { verso: -1, giu: .7, sorriso: .4 }, -30, 1), C.osso],
    'vitamina-d': [() => persona('sorella', { verso: 1, giu: 0, inclina: -7 }, -14, 1.2, 320), C.vetro],
    'omega-3': [() => fondo('#F6E7DA', '#DDB595', .35) + mano('pinza', 'bruna', { x: -160, y: -70, s: 1.25, r: 8, sp: true, apre: 1.9, tela: 'latte', ogg: P(0, 0, 1, C.spicchio(), 0) }) + (C.goccia(-150, 130, 1.5) + C.goccia(-128, 300, 1.8)).replace(/#CFE3D8/g, '#FBE7A8').replace(/#96B9A6/g, '#DDB04A'), C.trancia],
    // ---- le categorie
    'cat-detergenti': [() => fondo('#E4E6D8', '#B3BEA9', .35) + `<g transform="translate(-120 20) scale(1.25)">${Mani2.lavano('miele', { apre: .5, tela: 'latte', mezzo: '' })}</g>` + C.mezzaSchiuma() + C.bolla(-250, -170, 62) + C.bolla(-130, -230, 40) + C.bolla(-60, 190, 46), C.bolle],
    'cat-sieri': [() => fondo('#F6E7DA', '#DDB595', .35) + mano('pinza', 'miele', { x: -150, y: -210, s: 1.1, r: 6, sp: true, apre: .9, tela: 'cacao', ogg: P(0, 0, 1.25, C.pipetta()) }), C.gocciaSiero],
    'cat-creme': [() => fondo('#EBC3A6', '#C78E68', .2) + C.vasetto(-196, 206, 356, 232) + mano('appoggiata', 'ambra', { x: -168, y: 172, s: 1.2, r: 32, sp: true, tela: 'salvia' }) + P(-160, 190, .9, C.tre('M-60 14C-62 -20 -30 -40 0 -34C16 -58 34 -54 34 -40C56 -30 66 -6 56 14C30 30 -36 30 -60 14Z', C.CREMA, 11, 7)), () => C.ricciolo(300, 10, 640)],
    'cat-solari': [() => persona('ines', { verso: 1, giu: .2, sorriso: .6 }, -30, 1.25, 320, '', C.riga('M218 318C226 330 238 338 254 342', '#FFFDF8', 13) + C.riga('M214 302C220 306 226 308 232 309', '#FFFDF8', 11)), C.velo],
    'cat-attivi': [() => fondo('#6B5040', '#2A1B14', 0) + `<circle cx="-470" cy="-60" r="420" fill="#F6CE92" opacity=".16"/><circle cx="-470" cy="-60" r="270" fill="#F6CE92" opacity=".22"/>` + persona('elisa', { verso: -1, giu: .7, fondo: false }, -20, 1.1), C.tubettoSera],
    'cat-maschere': [() => persona('chiara', { chiusi: 1, sorriso: .3 }, -30, 1.2, 310, '', C.argilla()), C.ciotola],
    'cat-occhi': [() => persona('amara', { chiusi: 1, inclina: -3 }, 0, 1.55, 290, '', C.patchViso()), C.patch],
    'cat-cerotti': [() => fondo('#EBC3A6', '#C78E68', .25) + mano('pinza', 'bruna', { x: -190, y: 10, s: 1.25, r: -14, sp: true, apre: .1, tela: 'latte', ogg: P(70, 30, 1, C.cerotto(108)) }), C.cerottoPelle],
    'cat-shampoo': [() => nuca('corto', 'ambra', 'cacao', LATTE, ['#EDF0E4', '#BFC7B0'], -30, 4.6, 90, C.SCHIUMATESTA()), C.filoShampoo],
    'cat-capelli': [() => nuca('corto', 'chiara', 'rame', SALVIA, ['#F3E0CF', '#DDB595'], -20, 4.9, 60) + mano('viso', 'chiara', { x: -180, y: -130, s: 1.15, r: 74, apre: .7, tela: 'latte' }), C.ciocca],
    'cat-barba': [() => persona('karim', { verso: -1, giu: .3, inclina: 3 }, -20, 1.5, 372) + mano('viso', 'ambra', { x: -300, y: 420, s: 1.3, r: 24, apre: .2, tela: 'latte' }), C.pennello],
    'cat-integratori': [() => fondo('#F3E0CF', '#D9A884', .35) + mano('presa', 'miele', { x: -220, y: 40, s: 1.45, r: 6, largo: 150, tela: 'salvia', ogg: P(0, -30, 1.45, C.bicchiere()) }), C.capsule],
    // ---- le famiglie
    'fam-medicale': [() => fondo('#EDF0E4', '#B9C3AC', .4) + mano('pinza', 'chiara', { x: -170, y: -120, s: 1.15, r: 4, sp: true, apre: 1.1, tela: 'latte', ogg: P(0, 110, 1.15, C.provetta()) }), C.beuta],
    'fam-alta-cosmesi': [() => C.velluto() + mano('appoggiata', 'chiara', { x: -90, y: 130, s: 1.35, r: 4, sp: true, tela: 'latte' }), C.cristallo],
    'fam-k-beauty': [() => persona('elisa', { chiusi: 1, sorriso: .8 }, -20, 1.15) + mano('viso', 'miele', { x: -330, y: 300, s: 1.1, r: 26, apre: .1, tela: 'latte' }), C.strati],
    'fam-farmacia': [() => C.cassetti() + C.aperto() + mano('pinza', 'miele', { x: -150, y: 262, s: 1, r: -40, sp: true, apre: .8, tela: 'latte', ogg: C.tre(C.cerchio(4, 0, 38), ['#FFF6EA', '#E9D3BC', '#B4937A'], 10, 7) }), C.mortaio],
  };
})());
