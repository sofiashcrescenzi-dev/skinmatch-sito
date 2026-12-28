# I VOLTI DELLE MEZZELUNE, seconda mano (27/12/2026). Il PO: «il cartone rendilo un pochino ancora più elegante e autorevole».
# Mezzo volto in un riquadro 300x600: x=0 è il centro del viso, occhi a y=272, bocca a y=370, mento a y=436. Specchiato per la metà sinistra.
# Regole: proporzioni adulte (il viso è largo cinque occhi), piani di luce e ombra netti, tratti sottili, mai lo sguardo in camera.
import math, random

PELLI = {  # chiaro, base, ombra, ombra forte, labbra
    'chiara': ('#F7DFCD', '#EBC3A6', '#D3A07F', '#B07A5C', '#B4695A'),
    'miele': ('#EBC19D', '#D29E78', '#B47C57', '#8F5B3C', '#A35B49'),
    'ambra': ('#CD9468', '#A8714E', '#875437', '#643A24', '#8A4638'),
    'bruna': ('#93603F', '#744429', '#57301C', '#3B1E11', '#6B3026'),
}
CAPELLI = {  # luce, base, fondo
    'cacao': ('#7A5140', '#4A2C20', '#2E1C15'), 'nero': ('#4A342A', '#251711', '#140C08'), 'rame': ('#B9784F', '#8A4E30', '#5E301C'),
    'argento': ('#EFE7DE', '#C3B6AA', '#8E7F74'), 'grano': ('#E3BE93', '#BE9264', '#8E663F'),
}
ABITI = {'cacao': ('#4A2C20', '#2E1C15', '#6B4636'), 'latte': ('#FBF3EA', '#E6D6C6', '#FFFFFF'), 'salvia': ('#A9B59F', '#83917A', '#C3CCBB'), 'cuoio': ('#A8714E', '#7B4B33', '#C48D69')}
_n = 0


def volto(lato='r', pelle='chiara', capelli='cacao', taglio='raccolti', sguardo='lato', abito=('collo', 'cacao'), barba=None, occhiali=False, maturo=False, orecchino=False, fondo=('#F1D9C6', '#D9AE8C'), solo_viso=False, chignon=True, pezzi=None):
    global _n; _n += 1; k = pezzi or f'v{_n}'
    A, B, C, D, L = PELLI[pelle]; h0, h1, h2 = CAPELLI[capelli]
    gr = lambda i, st, v='x1="0" y1="0" x2="0" y2="1"': f'<linearGradient id="{k}{i}" gradientUnits="userSpaceOnUse" {v}>' + ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in st) + '</linearGradient>'
    viso = 'M0 112C62 112 104 152 107 226C109 264 107 300 99 330C90 362 64 402 38 422C25 432 12 436 0 436Z'
    d = (gr('f', ((0, fondo[0]), (1, fondo[1])), 'x1="0" y1="20" x2="300" y2="620"') + gr('p', ((0, A), (.55, B), (1, C)), 'x1="0" y1="200" x2="150" y2="380"')
         + gr('c', ((0, h0), (.4, h1), (1, h2)), 'x1="0" y1="80" x2="150" y2="330"') + gr('d', ((0, h1), (1, h2)), 'x1="40" y1="90" x2="150" y2="420"')
         + gr('n', ((0, C), (.5, B), (1, B)), 'x1="0" y1="430" x2="0" y2="560"') + f'<clipPath id="{k}v"><path d="{viso}"/></clipPath>'
         + f'<radialGradient id="{k}g" gradientUnits="userSpaceOnUse" cx="46" cy="312" r="46"><stop stop-color="{L}" stop-opacity=".26"/><stop offset="1" stop-color="{L}" stop-opacity="0"/></radialGradient>')
    ciocca = lambda p, c=h0, o=.55, w=1.3: f'<path d="{p}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" opacity="{o}"/>'
    dietro = davanti = ''
    # --- capelli
    if taglio == 'lunghi':       # riga in mezzo, dietro le spalle
        dietro = f'<path d="M0 82C86 82 142 130 144 226C146 340 156 440 182 580L70 580L60 420L0 300Z" fill="url(#{k}d)"/>'
        davanti = (f'<path d="M0 86C76 86 128 134 130 224C131 292 130 350 146 420C122 396 110 350 110 300C109 232 74 160 0 122Z" fill="url(#{k}c)"/>'
                   + ''.join(ciocca(f'M{2+i*3} {96+i*4}C{58+i*5} {112+i*6} {112+i*2} {168+i*8} {119+i} {250+i*10}C{120+i} {300+i*8} {122+i*2} {340+i*8} {134+i*2} {388+i*4}', o=.5 - i * .07) for i in range(5)))
    elif taglio == 'raccolti':   # tirati indietro, con lo chignon basso
        if chignon: dietro = f'<path d="M96 300C132 296 150 326 142 356C134 384 104 388 84 368Z" fill="url(#{k}d)"/>' + ciocca('M108 312C128 318 134 340 122 362', o=.4)
        davanti = (f'<path d="M0 88C70 86 118 132 117 222C117 240 114 254 110 264C108 236 98 204 80 184C58 160 30 148 0 144Z" fill="url(#{k}c)"/>'
                   + ''.join(ciocca(f'M{4+i*4} {142-i*10}C{46+i*4} {146-i*9} {88+i*3} {178-i*10} {106+i*1.6} {236-i*7}', o=.55 - i * .08) for i in range(5)))
    elif taglio == 'caschetto':  # corto, con la riga di lato
        dietro = f'<path d="M0 80C92 78 146 134 145 232C145 300 140 346 124 384C110 392 90 384 82 372L60 300L0 240Z" fill="url(#{k}d)"/>'
        davanti = (f'<path d="M0 82C86 80 136 134 135 228C135 290 131 338 116 376C106 352 109 318 108 288C106 236 84 196 40 172C26 164 12 158 0 156Z" fill="url(#{k}c)"/>'
                   + ''.join(ciocca(f'M{0} {150-i*13}C{50+i*4} {158-i*12} {106+i*4} {200-i*10} {112+i*4} {290-i*8}C{113+i*3.4} {320-i*4} {112+i*3.4} {340-i*4} {113+i*2.6} {360-i*8}', o=.6 - i * .08) for i in range(5)))
    elif taglio == 'ricci':      # volume morbido: il bordo ondeggia, dentro solo archi sottili
        r = random.Random(7); P = []
        for i in range(0, 241):
            t = -math.pi / 2 + i / 240 * 2.62; o = 1 + .016 * abs(math.sin(i * .21)) + .008 * math.sin(i * .13 + 1)
            P.append((max(0, 158 * o * math.cos(t)), 236 + 168 * o * math.sin(t)))
        bordo = 'M0 66L' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in P)
        dietro = f'<path d="{bordo}L84 380L70 300L0 260Z" fill="url(#{k}d)" stroke="{h2}" stroke-width="2" stroke-linejoin="round"/>'
        davanti = f'<path d="M0 70C66 70 116 118 122 190C124 214 118 236 111 250C108 226 100 206 88 194C82 176 64 172 54 162C38 150 18 152 0 148Z" fill="url(#{k}c)" stroke="{h1}" stroke-width="3" stroke-linejoin="round"/>'
        for _ in range(110):
            t = -math.pi / 2 + r.random() * 2.3; m = .62 + r.random() * .34; x, y = 158 * m * math.cos(t), 236 + 168 * m * math.sin(t)
            if x < 4 or (x < 112 and y > 168): continue
            s = 6 + r.random() * 6; davanti += ciocca(f'M{x-s:.0f} {y:.0f}a{s:.0f} {s:.0f} 0 0 1 {s*1.7:.0f} {-s*.3:.0f}', o=.42, w=1.2)
    elif taglio == 'corti':      # uomo: sfumati ai lati
        davanti = (f'<path d="M0 84C44 78 92 92 110 142C117 164 117 196 113 240L107 250C107 222 104 204 96 188C84 172 64 164 40 160C24 157 10 156 0 156Z" fill="url(#{k}c)"/>'
                   + f'<path d="M96 188C104 204 107 222 107 250L113 240C116 206 117 180 113 156Z" fill="{B}" opacity=".22"/>'
                   + ''.join(ciocca(f'M{2+i*17} {152+i*2}C{4+i*18} {128+i*2} {14+i*19} {106+i*4} {30+i*17} {94+i*8}', o=.5) for i in range(5)))
    elif taglio == 'velo':       # stoffa che incornicia, pieghe sottili
        dietro = f'<path d="M0 74C92 74 148 132 146 236C146 330 152 430 236 536L0 580Z" fill="url(#{k}d)"/>'
        davanti = (f'<path d="M0 78C84 78 134 132 132 232C131 312 122 372 74 424C52 448 24 456 0 458L0 438C12 438 25 434 38 424C64 404 92 364 101 330C109 300 109 262 107 228C102 172 60 134 0 130Z" fill="url(#{k}c)"/>'
                   + ciocca('M0 104C72 106 116 156 118 232C119 300 112 352 76 402', o=.5) + ciocca('M0 92C78 94 125 146 126 232C127 306 118 364 80 414', o=.35)
                   + f'<path d="M0 452C40 450 92 420 124 378C140 430 176 486 236 536C176 566 80 580 0 580Z" fill="url(#{k}c)"/>' + ciocca('M10 478C62 470 108 446 132 410', o=.5) + ciocca('M20 506C80 498 130 474 150 446', o=.4) + ciocca('M60 530C116 520 156 504 176 482', o=.3))
    # --- collo, spalle e abito
    collo = (f'<path d="M0 416L54 392C53 436 55 462 66 478C80 496 112 506 152 518C212 536 262 560 282 640L0 640Z" fill="url(#{k}n)"/>'
             f'<path d="M0 436C12 436 25 432 38 422L54 404C55 432 46 458 0 474Z" fill="{D}" opacity=".5"/>'
             f'<path d="M22 528C54 518 86 520 118 530" fill="none" stroke="{D}" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>')
    tipo, tinta = abito; a0, a1, a2 = ABITI[tinta]; d += gr('a', ((0, a0), (1, a1)), 'x1="40" y1="470" x2="220" y2="640"')
    vesti = {
        'collo': f'<path d="M0 452C26 452 48 446 60 436C62 460 66 476 78 486C104 500 134 504 166 514C230 534 278 566 296 640L0 640Z" fill="url(#{k}a)"/><path d="M0 482C30 482 56 474 72 462" fill="none" stroke="{a2}" stroke-width="1.5" opacity=".6"/><path d="M0 468C28 468 50 462 64 450" fill="none" stroke="{a2}" stroke-width="1.2" opacity=".35"/>',
        'giacca': f'<path d="M0 560C22 540 44 512 62 478C86 500 122 506 164 516C230 534 280 566 298 640L0 640Z" fill="url(#{k}a)"/><path d="M62 476C74 510 60 560 0 616L0 580C26 552 46 514 62 476Z" fill="{a2}" opacity=".9"/><path d="M62 476C92 506 104 530 96 560L74 566L82 584C60 606 40 622 26 640L0 640L0 616C52 566 74 518 62 476Z" fill="{a1}"/><path d="M96 560L74 566L82 584" fill="none" stroke="{a2}" stroke-width="1.4" opacity=".55"/>',
        'camicia': f'<path d="M0 548C20 530 44 506 60 470C84 496 122 506 164 516C230 534 280 566 298 640L0 640Z" fill="url(#{k}a)"/><path d="M60 464C80 482 96 502 100 524C76 526 48 536 22 562C14 552 6 544 0 540C24 520 48 494 60 464Z" fill="{a2}"/><path d="M100 524C76 526 48 536 22 562" fill="none" stroke="{a1}" stroke-width="2"/><path d="M4 560L4 640" stroke="{a1}" stroke-width="1.4" opacity=".7"/>',
        'scollo': f'<path d="M0 560C44 558 92 540 122 508C140 510 156 514 170 518C234 536 280 566 298 640L0 640Z" fill="url(#{k}a)"/><path d="M0 560C44 558 92 540 122 508" fill="none" stroke="{a2}" stroke-width="2.4" opacity=".7"/>',
    }[tipo]
    if taglio == 'velo': vesti = f'<path d="M150 512C230 530 280 566 298 640L0 640L0 560Z" fill="url(#{k}a)"/>'
    # --- viso: luce davanti, ombra di lato, zigomo
    orecchio = '' if taglio in ('velo', 'lunghi', 'caschetto') else f'<path d="M104 262C115 250 127 258 125 280C123 300 114 322 101 324Z" fill="{C}"/><path d="M109 270C117 264 121 272 119 284C117 296 112 306 107 310" fill="none" stroke="{D}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>' + (f'<circle cx="103" cy="322.500" r="3.8" fill="#F3E2CF"/><circle cx="101.800" cy="321.300" r="1.300" fill="#fff"/>' if orecchino else '')
    ombre = (f'<g clip-path="url(#{k}v)"><path d="M107 190C96 236 100 268 88 300C76 332 66 372 26 436L120 440L124 190Z" fill="{C}" opacity=".62"/>'
             f'<path d="M110 276C100 304 84 322 62 332C76 342 82 356 78 380L120 350Z" fill="{D}" opacity=".13"/>'
             f'<rect width="100" height="130" y="250" fill="url(#{k}g)"/><path d="M0 116C40 118 70 134 84 158C56 150 28 148 0 150Z" fill="{A}" opacity=".35"/>'
             f'<path d="M12 262C22 250 60 246 84 262C70 256 34 256 14 276Z" fill="{D}" opacity=".16"/></g>')
    naso = (f'<path d="M13 252C9 272 9 298 13 316C17 324 23 329 22 336C21 342 14 343 9 341C5 330 4 300 5 262Z" fill="{D}" opacity=".3"/>'
            f'<path d="M0 262C3 282 3 306 0 328Z" fill="{A}" opacity=".75"/><path d="M0 345C6 346 8 341 14 342C19 342 22 340 23 335C25 345 14 350 0 352Z" fill="{D}" opacity=".62"/><path d="M8 341C11 337 16 337.500 18 340C15 342.500 11 343 8 341Z" fill="{D}"/>')
    ciglia = h2 if capelli not in ('argento', 'grano') else '#4A3428'
    ix = 42 if sguardo == 'dentro' else 59
    if sguardo == 'chiusi' or sguardo == 'giu':
        occhio = (f'<path d="M27 273C38 259 62 257 75 270C63 284 39 286 27 273Z" fill="{C}" opacity=".55"/><path d="M30 263C42 252 62 251 75 261" fill="none" stroke="{D}" stroke-width="1.3" stroke-linecap="round" opacity=".55"/>'
                  f'<path d="M25 272C38 287 63 286 79 268C64 281 41 281.500 25 272Z" fill="{ciglia}"/><path d="M70 277.500L76 281M64 280.500L68 285" stroke="{ciglia}" stroke-width="1.300" stroke-linecap="round"/>')
    else:
        occhio = (f'<clipPath id="{k}o"><path d="M27 276C36 263 60 260 75 271C62 283 40 285 27 276Z"/></clipPath><path d="M27 276C36 263 60 260 75 271C62 283 40 285 27 276Z" fill="#F7EEE6"/>'
                  f'<g clip-path="url(#{k}o)"><circle cx="{ix}" cy="271.500" r="9.200" fill="#6B4430"/><circle cx="{ix}" cy="271.500" r="4.400" fill="#1C100B"/><path d="M24 268C40 258 62 256 80 268L80 262L24 258Z" fill="#2E1C15" opacity=".28"/><circle cx="{ix - 3}" cy="268.200" r="1.900" fill="#fff"/></g>'
                  f'<path d="M25 277.500C36 260 60 256.500 80 267.500C62 263.500 40 265 25 277.500Z" fill="{ciglia}"/><path d="M31 263C42 251 62 249.500 76 259" fill="none" stroke="{D}" stroke-width="1.300" stroke-linecap="round" opacity=".6"/>'
                  f'<path d="M36 281.500C48 285.500 62 283 72 275" fill="none" stroke="{D}" stroke-width="1.100" stroke-linecap="round" opacity=".55"/>')
    uomo = barba is not None
    ciglio = f'<path d="M{18} {251 if uomo else 249}C34 {237 if uomo else 238} 62 {234 if uomo else 232} 88 {249 if uomo else 247}C62 {242 if uomo else 238} 36 {247 if uomo else 243} {19} {258 if uomo else 254}C16 256 15 253 18 {251 if uomo else 249}Z" fill="{ciglia if capelli!="argento" else "#8E7F74"}" opacity=".94"/>'
    bocca = (f'<path d="M0 362.500C4 359.500 8 358.500 11 359.500C19 362 28 366.500 36 369C24 371.500 10 371 0 372Z" fill="{L}"/><path d="M0 372C10 371 24 371.500 36 369C29 380 15 385.500 0 385.500Z" fill="{L}" opacity=".74"/>'
             f'<path d="M0 372C12 370.800 26 371.800 39 367.500" fill="none" stroke="{D}" stroke-width="1.500" stroke-linecap="round"/><path d="M0 378C7 378 13 376.500 17 375C14 380 7 382 0 382Z" fill="{A}" opacity=".32"/><path d="M0 395C8 395 14 393 18 390C14 398 7 400 0 400Z" fill="{D}" opacity=".28"/>')
    if uomo: bocca = bocca.replace(f'fill="{L}"', f'fill="{L}" fill-opacity=".8"')
    pelo = ''
    if uomo:
        b1, b2 = (h1, h2)
        op = {'corta': .5, 'piena': .93}[barba]
        pelo = (f'<g clip-path="url(#{k}v)" opacity="{op}"><path d="M110 262C104 300 92 326 74 344C60 356 50 360 44 368C40 384 24 392 0 392L0 440L70 440L120 350Z" fill="{b2}"/><path d="M0 350C18 349 38 354 50 372L42 386C38 372 30 364 18 361C11 359.4 5 360 0 361Z" fill="{b2}"/></g>'
                + (ciocca('M96 322C84 356 62 392 34 416', c=h0, o=.35) + ciocca('M84 344C72 368 52 394 26 412', c=h0, o=.28) if barba == 'piena' else ''))
    eta = (('' if barba else f'<path d="M27 339C37 346 43 355 45 366" fill="none" stroke="{D}" stroke-width="1.200" stroke-linecap="round" opacity=".38"/>') + f'<path d="M34 290C44 296 56 296 66 291" fill="none" stroke="{D}" stroke-width="1.100" stroke-linecap="round" opacity=".45"/>'
           f'<path d="M82 262L93 257M83 268L95 268M82 274L92 279" stroke="{D}" stroke-width="1" stroke-linecap="round" opacity=".4"/><path d="M8 190C30 186 52 188 70 194M12 206C32 202 50 204 64 209" fill="none" stroke="{D}" stroke-width="1" stroke-linecap="round" opacity=".2"/>') if maturo else ''
    lenti = (f'<circle cx="52" cy="274" r="34" fill="#fff" fill-opacity=".1" stroke="#2E1C15" stroke-width="2.600"/><path d="M18 268C12 262 5 260 0 260M86 270L112 264" fill="none" stroke="#2E1C15" stroke-width="2.600" stroke-linecap="round"/><path d="M30 256C36 249 44 246 52 246" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>') if occhiali else ''
    corpo = (dietro + collo + vesti if taglio != 'velo' else dietro + collo + vesti) + orecchio + f'<path d="{viso}" fill="url(#{k}p)"/>' + ombre + eta + pelo + naso + occhio + ciglio + bocca + davanti + lenti
    if solo_viso: return d, corpo
    # PEZZI: tutto quello che non si muove da solo. Occhi, sopracciglia e bocca li disegna volti.js, fotogramma per fotogramma.
    if pezzi: return dict(defs=d, dietro=dietro, busto=collo + vesti, orecchio=orecchio, viso=f'<path d="{viso}" fill="url(#{k}p)"/>' + ombre, lineamenti=eta + pelo + naso,
                          davanti=davanti, lenti=lenti, col=dict(A=A, B=B, C=C, D=D, L=L, ciglia=ciglia, ciglio='#8E7F74' if capelli == 'argento' else ciglia), uomo=uomo, fondo=fondo)
    t = ' transform="matrix(-1 0 0 1 300 0)"' if lato == 'l' else ''
    return f'<svg class="volto" viewBox="0 20 300 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>{d}</defs><g{t}><rect width="300" height="640" fill="url(#{k}f)"/>{corpo}</g></svg>'


# La compagnia: otto persone fisse, ognuna una metà. Il nome serve solo a noi.
CHI = {
    'lucia': dict(pelle='chiara', capelli='rame', taglio='lunghi', sguardo='lato', abito=('giacca', 'cacao'), fondo=('#F3E0CF', '#DDB595')),
    'amara': dict(pelle='bruna', capelli='nero', taglio='ricci', sguardo='giu', abito=('scollo', 'latte'), orecchino=True, fondo=('#EBC3A6', '#C78E68')),
    'livia': dict(pelle='miele', capelli='argento', taglio='caschetto', sguardo='lato', abito=('collo', 'cacao'), maturo=True, occhiali=True, fondo=('#F1DCCB', '#D3A07F')),
    'karim': dict(pelle='ambra', capelli='nero', taglio='corti', sguardo='lato', abito=('camicia', 'latte'), barba='piena', fondo=('#E7C3A5', '#B98360')),
    'ines': dict(pelle='ambra', capelli='cacao', taglio='raccolti', sguardo='chiusi', abito=('collo', 'latte'), orecchino=True, fondo=('#F3E0CF', '#D9AE8C')),
    'pietro': dict(pelle='chiara', capelli='argento', taglio='corti', sguardo='lato', abito=('giacca', 'salvia'), barba='corta', maturo=True, fondo=('#EAD3BF', '#C99E7C')),
    'elisa': dict(pelle='miele', capelli='cacao', taglio='raccolti', sguardo='lato', abito=('camicia', 'cuoio'), orecchino=True, fondo=('#F6E7DA', '#DDB595')),
    # le due sorelle del vocale (27/12): stessa pelle, stessi lineamenti, stesso colore di capelli e stesse perle
    'chiara': dict(pelle='ambra', capelli='cacao', taglio='raccolti', sguardo='lato', abito=('collo', 'latte'), orecchino=True, fondo=('#F6E7DA', '#DDB595')),
    'sorella': dict(pelle='ambra', capelli='cacao', taglio='lunghi', sguardo='lato', abito=('scollo', 'salvia'), occhiali=True, fondo=('#F3E0CF', '#D9AE8C')),
    'samira': dict(pelle='miele', capelli='cacao', taglio='velo', sguardo='giu', abito=('collo', 'cacao'), fondo=('#F1DCCB', '#CFA07D')),
}
mezza = lambda nome, lato, **k: volto(lato=lato, **{**CHI[nome], **k})
# La stessa persona nelle due metà: guarda tutta dalla stessa parte («l» o «r»), o tiene gli occhi chiusi
def intero(nome, verso='r', **k):
    s = k.pop('sguardo', CHI[nome]['sguardo']); d = lambda l: s if s != 'lato' else ('lato' if l == verso else 'dentro')
    return tuple(mezza(nome, l, sguardo=d(l), chignon=False, **k) for l in 'lr')

# --- LA PERSONA INTERA (27/12, Nanni): un viso solo, 600x640, centro x=300. La mostrano le due mezzelune, ognuna la sua parte.
# Chi ha una CHIOMA sua non è più specchiato: riga di lato, ciocche diverse, chignon da una parte sola. È quello che toglie l'aria da manichino.
def _ciocche(righe, c, o, w): return ''.join(f'<path d="{p}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" opacity="{o}"/>' for p in righe)
CHIOME = {'elisa': dict(
    defs='<linearGradient id="elH" gradientUnits="userSpaceOnUse" x1="250" y1="70" x2="200" y2="280"><stop stop-color="#7D5342"/><stop offset=".45" stop-color="#4F2F23"/><stop offset="1" stop-color="#2E1C15"/></linearGradient>'
         '<linearGradient id="elK" gradientUnits="userSpaceOnUse" x1="290" y1="70" x2="420" y2="270"><stop stop-color="#6E4737"/><stop offset=".4" stop-color="#4A2C20"/><stop offset="1" stop-color="#26160F"/></linearGradient>'
         '<radialGradient id="elC" gradientUnits="userSpaceOnUse" cx="408" cy="352" r="62"><stop stop-color="#6A4535"/><stop offset=".6" stop-color="#432819"/><stop offset="1" stop-color="#26160F"/></radialGradient>',
    dietro='<path d="M378 316C404 296 446 306 456 338C466 372 444 404 410 402C388 401 376 390 372 372Z" fill="url(#elC)"/>'
           + _ciocche(('M390 322C416 312 440 324 444 348', 'M386 336C410 326 430 338 432 360C433 374 424 386 410 388', 'M384 352C402 344 418 352 418 366'), '#8C6350', .55, 1.4),
    davanti='<path d="M262 86C214 84 178 124 177 190C176 222 181 250 193 276C195 254 199 236 207 220C222 190 254 164 270 128C276 112 276 96 262 86Z" fill="url(#elH)"/>'
            '<path d="M262 86C290 64 352 68 388 104C420 136 428 192 419 236C416 252 412 266 407 278C406 252 402 232 392 214C372 180 318 170 284 138C270 124 262 106 262 86Z" fill="url(#elK)"/>'
            + _ciocche(('M260 94C222 98 194 134 190 188C189 212 190 232 194 252', 'M264 104C236 114 206 146 200 192C198 206 197 218 197 230', 'M267 116C250 132 222 156 210 190'), '#A47A63', .5, 1.3)
            + _ciocche(('M270 88C312 74 364 90 390 126C410 156 416 198 411 238', 'M268 98C306 94 360 108 386 146C400 170 408 198 408 226', 'M272 112C304 118 352 132 380 164C392 178 399 196 402 212', 'M280 126C308 142 350 152 376 178'), '#A47A63', .45, 1.3))}

# Chiara: raccolti in alto con la fascia da viso; la sorella: sciolti, lunghi, riga di lato
_GR = lambda i: (f'<linearGradient id="{i}H" gradientUnits="userSpaceOnUse" x1="250" y1="70" x2="190" y2="300"><stop stop-color="#7D5342"/><stop offset=".45" stop-color="#4F2F23"/><stop offset="1" stop-color="#2E1C15"/></linearGradient>'
                 f'<linearGradient id="{i}K" gradientUnits="userSpaceOnUse" x1="290" y1="70" x2="430" y2="300"><stop stop-color="#6E4737"/><stop offset=".4" stop-color="#4A2C20"/><stop offset="1" stop-color="#26160F"/></linearGradient>')
CHIOME['chiara'] = dict(
    defs=_GR('ch') + '<radialGradient id="chC" gradientUnits="userSpaceOnUse" cx="292" cy="28" r="80"><stop stop-color="#7A5140"/><stop offset=".55" stop-color="#4A2C20"/><stop offset="1" stop-color="#26160F"/></radialGradient>'
         '<linearGradient id="chF" gradientUnits="userSpaceOnUse" x1="180" y1="120" x2="420" y2="200"><stop stop-color="#C9D3C1"/><stop offset=".45" stop-color="#A9B59F"/><stop offset="1" stop-color="#75836C"/></linearGradient>',
    dietro='<path d="M246 74C224 40 244 -4 296 -8C350 -10 378 30 362 68C350 96 262 98 246 74Z" fill="url(#chC)"/>'
           + _ciocche(('M256 66C246 30 274 4 308 4C340 6 356 30 350 54', 'M268 74C262 42 284 22 308 22C330 24 340 40 336 60', 'M284 78C282 54 296 40 310 42C322 46 324 58 320 70'), '#A47A63', .5, 1.5),
    davanti='<path d="M300 76C228 74 178 122 177 200C176 226 182 252 193 280C195 254 198 236 205 218C220 184 254 160 300 150Z" fill="url(#chH)"/>'
            '<path d="M299 76C372 74 422 122 423 200C424 226 418 252 407 280C405 254 402 236 395 218C380 184 346 160 299 150Z" fill="url(#chK)"/>'
            + _ciocche(('M212 206C226 178 256 160 296 151', 'M204 222C216 184 250 152 290 141', 'M190 240C192 226 195 216 199 206'), '#A47A63', .5, 1.3) + _ciocche(('M388 206C374 178 344 160 304 151', 'M396 222C384 184 350 152 310 141', 'M410 240C408 226 405 216 401 206'), '#A47A63', .4, 1.3)
            + '<path d="M176 196C180 132 232 92 300 92C368 92 420 132 424 196L417 228C408 168 362 131 300 131C238 131 192 168 183 228Z" fill="url(#chF)"/><path d="M178 204C184 144 236 103 300 103C364 103 416 144 422 204" fill="none" stroke="#E3EADD" stroke-width="2" opacity=".7"/><path d="M182 222C190 162 240 124 300 124C360 124 410 162 418 222" fill="none" stroke="#5F6E57" stroke-width="1.6" opacity=".5"/>'
            '<path d="M352 98C366 84 392 88 398 104C402 120 384 130 366 126C352 122 344 110 352 98Z" fill="#93A189"/><path d="M356 104C368 94 384 96 390 106M360 116C372 108 384 110 392 114" fill="none" stroke="#DDE5D6" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>'
            + _ciocche(('M193 262C186 286 190 306 184 330', 'M407 258C416 280 410 300 417 322'), '#3A2218', .9, 2.2))
CHIOME['sorella'] = dict(
    defs=_GR('so') + '<linearGradient id="soD" gradientUnits="userSpaceOnUse" x1="180" y1="90" x2="420" y2="560"><stop stop-color="#4F2F23"/><stop offset="1" stop-color="#22130D"/></linearGradient>',
    dietro='<path d="M300 72C208 68 158 130 156 230C154 330 144 420 124 500C116 550 128 588 160 604H444C474 588 484 550 476 500C456 420 446 330 444 230C442 130 392 68 300 72Z" fill="url(#soD)"/>',
    davanti='<path d="M334 80C250 64 172 108 166 216C162 300 172 356 152 428C136 486 136 548 160 600C192 596 214 566 212 522C210 470 190 430 189 372C188 326 183 300 189 264C197 214 240 170 334 122Z" fill="url(#soH)"/>'
            '<path d="M334 80C402 74 440 130 437 220C434 300 430 352 450 424C466 486 464 548 440 600C408 594 388 566 390 522C392 470 410 430 411 372C412 324 416 292 410 256C402 206 378 158 334 122Z" fill="url(#soK)"/>'
            + _ciocche(('M330 86C254 78 184 124 178 220C174 304 184 360 166 432C152 490 150 540 164 588', 'M330 96C262 94 196 140 186 230C180 310 192 366 180 436C168 492 166 540 176 580', 'M331 108C276 112 214 150 194 232', 'M186 396C196 440 206 480 198 540'), '#A47A63', .5, 1.5)
            + _ciocche(('M338 86C394 86 430 138 427 224C424 304 420 356 438 428C452 488 450 544 440 586', 'M340 98C386 106 420 150 418 230C418 306 410 360 424 432C436 490 434 540 426 578', 'M340 110C374 126 402 166 411 226', 'M412 396C402 440 398 484 406 540'), '#A47A63', .42, 1.5))

# Livia (27/12, zinco): caschetto d'argento con la riga di lato e le punte che girano verso il viso
CHIOME['livia'] = dict(
    defs='<linearGradient id="liH" gradientUnits="userSpaceOnUse" x1="320" y1="74" x2="176" y2="400"><stop stop-color="#F6F0E8"/><stop offset=".42" stop-color="#D3C8BC"/><stop offset="1" stop-color="#A09185"/></linearGradient>'
         '<linearGradient id="liK" gradientUnits="userSpaceOnUse" x1="350" y1="80" x2="432" y2="400"><stop stop-color="#E6DDD2"/><stop offset=".4" stop-color="#BFB2A5"/><stop offset="1" stop-color="#85766B"/></linearGradient>'
         '<linearGradient id="liD" gradientUnits="userSpaceOnUse" x1="300" y1="100" x2="300" y2="410"><stop stop-color="#A89A8E"/><stop offset="1" stop-color="#6F6158"/></linearGradient>',
    dietro='<path d="M300 72C214 68 160 124 158 226C156 300 160 346 174 388C192 402 224 400 240 386H360C376 400 408 402 426 388C440 346 444 300 442 226C440 124 386 68 300 72Z" fill="url(#liD)"/>',
    davanti='<path d="M356 84C262 48 162 104 153 218C147 290 150 350 164 398C172 420 206 420 226 396C204 372 194 330 196 282C200 244 232 226 272 204C318 178 352 140 356 84Z" fill="url(#liH)"/>'
            '<path d="M356 84C414 82 450 138 446 222C450 294 446 350 434 398C426 418 394 418 376 396C396 372 406 330 405 282C404 236 396 196 382 168C370 146 354 124 340 118Z" fill="url(#liK)"/>'
            + _ciocche(('M350 88C264 64 180 116 170 222C164 292 166 350 180 402', 'M350 94C274 78 198 128 184 226C177 292 178 346 192 400', 'M349 102C290 98 220 142 200 232C188 278 188 330 206 392', 'M346 116C312 146 254 172 220 206C204 222 198 246 196 262'), '#FFFBF5', .72, 1.6)
            + _ciocche(('M351 91C268 70 188 122 177 224C171 292 172 348 186 402', 'M348 109C304 116 238 156 208 222', 'M342 126C312 156 268 178 236 200'), '#8E7F74', .5, 1.3)
            + _ciocche(('M360 90C410 94 440 144 436 224C440 292 436 348 424 400', 'M358 100C398 108 426 154 424 228C428 292 424 344 410 398', 'M352 112C382 128 408 172 412 240C416 292 412 336 398 388'), '#F6F0E8', .5, 1.5)
            + _ciocche(('M359 95C404 100 433 148 430 226C434 292 430 346 417 400', 'M350 118C376 138 398 178 406 236'), '#75675D', .45, 1.3))

def persona(nome):
    d = {l: volto(lato='r', **{**CHI[nome], 'chignon': False}, pezzi=nome) for l in 'r'}['r']; c = CHIOME.get(nome)
    d['chioma'] = c and dict(dietro=c['dietro'], davanti=c['davanti'])
    if c: d['defs'] += c['defs']; d['davanti'] = d['dietro'] = ''
    if nome == 'chiara': d['busto'] = d['busto'].replace('M0 482C30 482 56 474 72 462', 'M0 480C26 480 48 474 60 467').replace('M0 468C28 468 50 462 64 450', 'M0 466C26 466 46 460 58 452').replace('stroke="#FFFFFF"', 'stroke="#CDB8A4"')   # le pieghe del collo alto restano dentro il collo
    if nome == 'livia': d['busto'] = d['busto'].replace('M0 482C30 482 56 474 72 462', 'M0 480C26 480 48 474 61 466').replace('M0 468C28 468 50 462 64 450', 'M0 466C26 466 46 460 59 452')
    return d

if __name__ == '__main__':   # python3 volti.py elisa [karim …] > assets/volti-dati.js
    import sys, json
    print('window.PERSONE=' + json.dumps({n: persona(n) for n in (sys.argv[1:] or CHI)}, ensure_ascii=False) + ';')
