/* ============================================================
   Partida analizada — blitz en casa de Pedro (24 abr 2026)
   Cómo editar:
   · pgn      → pega el PGN tal cual (comentarios, variantes, $1 $2…).
                 También acepta flechas estilo Lichess/ChessBase dentro
                 de un comentario: {[%cal Ge2e4,Rd7d5,Yf1c4]}  G=verde R=rojo Y=amarilla
   · audio    → ruta del MP3 del comentario, ej. 'audio/blitz-pedro-2026-04-24.mp3'.
                 Mientras sea null el reproductor corre con un reloj simulado.
   · tiempos  → [segundo, 'jugada'] : en qué segundo del audio se muestra
                 cada jugada. La jugada se escribe como en el PGN: '14.Bd3',
                 '14...Nxd3', '7.O-O'. Sirve también para variantes ('41.Kf1').
                 'inicio' = posición inicial. Repetir una jugada = volver a ella.
                 Deben ir en orden creciente de tiempo.
   · marcas   → por jugada: icono y flechas.
                 icono: 'brillante' | 'buena' | 'interesante' | 'dudosa' | 'mala' | 'blunder'
                 (si no se indica, se toma de los $1..$6 del PGN)
                 flechas: [desde, hasta, color]  color: 'verde' | 'rojo' | 'amarillo' | 'azul'
   ============================================================ */
(function (G) {
  'use strict';
  G.Partidas = G.Partidas || {};

  G.Partidas['blitz-pedro-2026-04-24'] = {
    grupo: 'blitz-pedro-2026-04-24',          // mismas partidas → se ofrecen como versiones
    version: 'Análisis serio',
    versionNota: 'Técnico, con variantes',
    orden: 1,

    titulo: 'Sergio Z vs. Pedro Bendeck',
    subtitulo: 'India de Rey · Blitz en casa de Pedro, ronda 8',
    resumen: 'Pedro planteó su India de Rey de siempre y, con las piezas todavía en desarrollo, entregó un caballo en e4 buscando ' +
             'abrir el juego. La compensación pudo ser real, pero el blanco recuperó el control: cambió piezas, ahogó a las torres ' +
             'negras y dejó a sus piezas menores mandando en el tablero. Cuando parecía todo decidido, los peones negros del flanco ' +
             'de rey se echaron a correr, llegó un brillante 40...f2+ y el empate por jaque perpetuo estuvo a una jugada. ' +
             'Se escapó con 42...Qxh3+ y Sergio se quedó con el punto.',
    comentarista: 'MI Cristian Vásquez Toledo',
    audio: null,

    pgn: `[Event "blitz Pedro home"]
[Site "Lomas San Andres"]
[Date "2026.04.24"]
[Round "8"]
[White "Sergio Z"]
[Black "Bendeck Cattan, Pedro"]
[Result "1-0"]
[Annotator "Vasquez Toledo,Cristian"]
[ECO "E91"]
[PlyCount "91"]
[GameId "565003654681"]
[EventDate "2026.04.24"]
[EventType "blitz"]
[EventCountry "CHI"]

1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Be2 Nbd7 $6 {En lo personal no creo que sea buena idea definir por donde sale el caballo tan rapido, nada terrible en todo caso} (5... O-O {Lo principal por lejos}) 6. Nf3 O-O 7. O-O Re8 8. h3 {Sergio aqui omite una jugada importante} ({Como buena India de Rey Pedro prepara la ruptura en "e5" pero en realidad esto se hace algo lento ya que permite la buena} 8. e5 {Aveces la mejor manera de evitar una jugada, es uno haciendola} dxe5 9. dxe5 Ng4 10. e6 {Y la posicion negra deja bastante que desear, estructuralmente hablando es indeseado}) 8... e5 {Y se traspone a lo conocido} 9. d5 Nc5 10. Qc2 a5 $1 {Siempre importante acordarse de esta jugada, evita el "b4" y gana espacio en el flanco dama} 11. b3 Bd7 12. a3 Nfxe4 ({Esto hubiera sido mejor} 12... a4 13. b4 Nb3 14. Rb1 Nh5 {Luchando por las casillas}) 13. Nxe4 Bf5 {Aca si bien sacrifica de manera imprudente la defensa no era la "más obvia"} 14. Bd3 $2 Nxd3 (14... Bxe4 15. Bxe4 f5 $1 {Logrando algo muy similar a lo de la partida pero recuperando la pieza sacrificada}) 15. Qxd3 Bxe4 16. Qxe4 f5 17. Qb1 e4 18. Ng5 Bxa1 19. Qxa1 {Si bien materialmente hablando es algo "equivalente" posicionalmente el negro esta destrozado, si pudiera activar sus torres y avanzar los peones haciendolos valer podria crear contrajuego pero eso no es nada sencillo} Qd7 20. Ne6 c6 21. Bh6 cxd5 22. cxd5 Re7 23. Rc1 Rc8 24. Bg5 Rxc1+ 25. Qxc1 {Y asfixia al negro lentamente, la coordinacion de las piezas menores es muy fuerte} Rxe6 26. dxe6 Qxe6 27. Qc3 d5 28. Qxa5 Qd7 29. Qc3 d4 30. Qc4+ Kg7 31. Bf4 d3 32. Bd2 h6 33. Qc3+ ({El blanco gana con muchas, pero la manera de evitar pasar cualquier mal rato es jugar en contra el plan negro y ese es justamente parar el avance de los peones en el flanco rey, como por ejemplo con "h4"} 33. h4) 33... Kh7 34. a4 g5 35. a5 f4 36. b4 e3 37. fxe3 f3 38. g4 {Sigue siendo ganador pero cada vez se complica un poco más} Qd6 39. Be1 Kg6 40. Qd4 f2+ {Brillante jugada, en apuros de tiempo uno no dudaria en capturar el peón pero justamente esto seria un error grave} 41. Kxf2 (41. Kf1 {Unica jugada para ganar del blanco}) 41... Qh2+ 42. Kf3 Qxh3+ $2 {La ultima chance de salvar la partida se le escapa de las manos} ({Era mejor} 42... Qh1+ 43. Kf2 Qh2+ 44. Kf3 Qh1+ 45. Kg3 Qg1+ 46. Kf3 Qh1+ {Con perpetuo y llevandose el medio punto}) 43. Ke4 Qxg4+ 44. Kd5 Qf5+ 45. Kc4 Qe6+ 46. Kxd3 1-0`,

    tiempos: [
    [    0, 'inicio'], [    5, '1.d4'], [  7.6, '1...Nf6'], [ 10.2, '2.c4'],
    [ 12.8, '2...g6'], [ 15.4, '3.Nc3'], [   18, '3...Bg7'], [ 20.6, '4.e4'],
    [ 23.2, '4...d6'], [ 25.8, '5.Be2'], [ 28.4, '5...Nbd7'], [ 38.6, '5...O-O'],
    [ 42.7, '5...Nbd7'], [ 44.3, '6.Nf3'], [ 46.9, '6...O-O'], [ 49.5, '7.O-O'],
    [ 52.1, '7...Re8'], [ 54.7, '8.h3'], [ 59.9, '8.e5'], [ 71.5, '8...dxe5'],
    [ 74.1, '9.dxe5'], [ 76.7, '9...Ng4'], [ 79.3, '10.e6'], [ 87.5, '8.h3'],
    [ 89.1, '8...e5'], [ 93.5, '9.d5'], [ 96.1, '9...Nc5'], [ 98.7, '10.Qc2'],
    [101.3, '10...a5'], [109.9, '11.b3'], [112.5, '11...Bd7'], [115.1, '12.a3'],
    [117.7, '12...Nfxe4'], [120.3, '12...a4'], [124.5, '13.b4'], [127.1, '13...Nb3'],
    [129.7, '14.Rb1'], [132.3, '14...Nh5'], [136.5, '12...Nfxe4'], [138.1, '13.Nxe4'],
    [140.7, '13...Bf5'], [148.3, '14.Bd3'], [150.9, '14...Nxd3'], [153.5, '14...Bxe4'],
    [156.1, '15.Bxe4'], [158.7, '15...f5'], [166.8, '14...Nxd3'], [168.4, '15.Qxd3'],
    [  171, '15...Bxe4'], [173.6, '16.Qxe4'], [176.2, '16...f5'], [178.8, '17.Qb1'],
    [181.4, '17...e4'], [  184, '18.Ng5'], [186.6, '18...Bxa1'], [189.2, '19.Qxa1'],
    [200.8, '19...Qd7'], [203.4, '20.Ne6'], [  206, '20...c6'], [208.6, '21.Bh6'],
    [211.2, '21...cxd5'], [213.8, '22.cxd5'], [216.4, '22...Re7'], [  219, '23.Rc1'],
    [221.6, '23...Rc8'], [224.2, '24.Bg5'], [226.8, '24...Rxc1+'], [229.4, '25.Qxc1'],
    [237.5, '25...Rxe6'], [240.1, '26.dxe6'], [242.7, '26...Qxe6'], [245.3, '27.Qc3'],
    [247.9, '27...d5'], [250.5, '28.Qxa5'], [253.1, '28...Qd7'], [255.7, '29.Qc3'],
    [258.3, '29...d4'], [260.9, '30.Qc4+'], [263.5, '30...Kg7'], [266.1, '31.Bf4'],
    [268.7, '31...d3'], [271.3, '32.Bd2'], [273.9, '32...h6'], [276.5, '33.Qc3+'],
    [279.1, '33.h4'], [290.7, '33.Qc3+'], [292.3, '33...Kh7'], [294.9, '34.a4'],
    [297.5, '34...g5'], [300.1, '35.a5'], [302.7, '35...f4'], [305.3, '36.b4'],
    [307.9, '36...e3'], [310.5, '37.fxe3'], [313.1, '37...f3'], [315.7, '38.g4'],
    [322.1, '38...Qd6'], [324.7, '39.Be1'], [327.3, '39...Kg6'], [329.9, '40.Qd4'],
    [332.5, '40...f2+'], [342.7, '41.Kxf2'], [345.3, '41.Kf1'], [350.2, '41.Kxf2'],
    [351.8, '41...Qh2+'], [354.4, '42.Kf3'], [  357, '42...Qxh3+'], [363.8, '42...Qh1+'],
    [  367, '43.Kf2'], [369.6, '43...Qh2+'], [372.2, '44.Kf3'], [374.8, '44...Qh1+'],
    [377.4, '45.Kg3'], [  380, '45...Qg1+'], [382.6, '46.Kf3'], [385.2, '46...Qh1+'],
    [390.5, '42...Qxh3+'], [392.1, '43.Ke4'], [394.7, '43...Qxg4+'], [397.3, '44.Kd5'],
    [399.9, '44...Qf5+'], [402.5, '45.Kc4'], [405.1, '45...Qe6+'], [407.7, '46.Kxd3']
    ],

    marcas: {
      '5...Nbd7':   { flechas: [['b8', 'd7', 'amarillo'], ['e8', 'g8', 'verde']] },
      '8.h3':       { icono: 'dudosa', flechas: [['h2', 'h3', 'amarillo'], ['e4', 'e5', 'verde']] },
      '8.e5':       { icono: 'buena' },
      '10...a5':    { flechas: [['a7', 'a5', 'verde']] },
      '12...Nfxe4': { icono: 'dudosa', flechas: [['f6', 'e4', 'amarillo'], ['a5', 'a4', 'verde']] },
      '14.Bd3':     { flechas: [['e2', 'd3', 'rojo'], ['f5', 'e4', 'verde']] },
      '14...Nxd3':  { icono: 'dudosa', flechas: [['c5', 'd3', 'amarillo'], ['f5', 'e4', 'verde']] },
      '20.Ne6':     { flechas: [['g5', 'e6', 'verde']] },
      '25.Qxc1':    { icono: 'buena' },
      '33.Qc3+':    { flechas: [['c4', 'c3', 'amarillo'], ['h3', 'h4', 'verde']] },
      '33.h4':      { icono: 'buena' },
      '38.g4':      { icono: 'dudosa' },
      '40...f2+':   { icono: 'brillante', flechas: [['f3', 'f2', 'verde']] },
      '41.Kxf2':    { icono: 'blunder', flechas: [['g1', 'f2', 'rojo'], ['g1', 'f1', 'verde']] },
      '41.Kf1':     { icono: 'buena' },
      '42...Qxh3+': { flechas: [['h2', 'h3', 'rojo'], ['h2', 'h1', 'verde']] },
      '42...Qh1+':  { icono: 'buena' }
    }
  };
})(window.GC = window.GC || {});
