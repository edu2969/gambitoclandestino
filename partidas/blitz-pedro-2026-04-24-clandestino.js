/* ============================================================
   Partida analizada — blitz en casa de Pedro (24 abr 2026)
   Versión «Modo clandestino»: análisis liviano, contado como
   sobremesa. Mismo formato que blitz-pedro-2026-04-24.js
   (ver instrucciones de edición en ese archivo).
   ============================================================ */
(function (G) {
  'use strict';
  G.Partidas = G.Partidas || {};

  G.Partidas['blitz-pedro-2026-04-24-clandestino'] = {
    grupo: 'blitz-pedro-2026-04-24',          // mismas partidas → se ofrecen como versiones
    version: 'Modo clandestino',
    versionNota: 'Liviano, para disfrutar',
    orden: 2,

    titulo: 'Sacrificar o no, es India de Rey',
    subtitulo: 'Sergenevich vs. Pedro · Blitz en casa de Pedro, ronda 8',
    blancas: 'Sergio Z',                      // el PGN trae el título en el campo White
    negras: 'Bendeck Cattan, Pedro',
    resumen: 'La versión de sobremesa. Pedro tiró todo por la borda en su India de Rey: entregó un caballo en e4 "para el público", ' +
             'Sergio lo fue estrangulando a lo Karpov y, cuando ya parecía terminado, los peones negros se lanzaron contra el rey ' +
             'blanco hasta llegar a la genialidad de 40...f2+. Pedro pudo conformarse con el empate, pero eso no estaba en su cabeza.',
    comentarista: 'MI Cristian Vásquez Toledo',
    audio: null,

    pgn: `[Event "Analisis Clandestino"]
[Site "Lomas San Andres"]
[Date "2026.04.24"]
[Round "8"]
[White "Sacrificar o no es India de Rey"]
[Black "?"]
[Result "1-0"]
[Annotator "Vasquez Toledo,Cristian"]
[ECO "E91"]
[PlyCount "91"]
[GameId "565003654681"]
[EventDate "2026.04.24"]
[EventType "blitz"]
[EventCountry "CHI"]

{Clasico Match entre Sergenevich y Pedro, donde se tomaran muy a pecho el lema de tirar todo por la borda en la India de Rey. Jugaron todo lo estandar hasta que llego la creatividad} 1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Be2 Nbd7 6. Nf3 O-O 7. O-O Re8 8. h3 e5 9. d5 Nc5 10. Qc2 a5 11. b3 Bd7 12. a3 {Jugar a4 para luego ubicar el caballo en "b3" hubiera sido muy correcto pero no tenia emocion y con las copas de vino en el cuerpo esto era inadmisible} Nfxe4 $1 {Lo mejor para la posicion? claro que no, pero sin duda alguna lo mejor para el publico} 13. Nxe4 Bf5 {Pedro con pieza de menos hara todo lo posible para dinamizar la posicion} 14. Bd3 Nxd3 15. Qxd3 Bxe4 16. Qxe4 f5 17. Qb1 e4 {Logrando su objetivo, pero a que costo?} 18. Ng5 Bxa1 19. Qxa1 Qd7 20. Ne6 {Momento triste para la tribuna, se acabo la magia} c6 21. Bh6 cxd5 22. cxd5 Re7 23. Rc1 {Sergio astutamente consolidando su posición y estrangulandolo de a poco, tantas lecturas de Karpov estan pagando el dia de hoy} Rc8 24. Bg5 Rxc1+ 25. Qxc1 Rxe6 {Toco reconocer que era demasiado fuerte y se quedo con pieza de menos pero no sin las ganas de seguir luchando} 26. dxe6 Qxe6 27. Qc3 d5 28. Qxa5 Qd7 29. Qc3 d4 30. Qc4+ Kg7 31. Bf4 d3 32. Bd2 h6 33. Qc3+ Kh7 34. a4 g5 {Pedro avanzando todo lo que puede para llegar al rey blanco} 35. a5 {Y lo mejor de todo es que Sergio se lo permite cuando pudo haber evitado cualquier mayor peligro} f4 36. b4 e3 {Parece un intento desesperado pero en realidad es el principio de una brillantez oculta} 37. fxe3 f3 {Pedro buscar abrir como si no hubiera mañana y sacrifica otro peón más} 38. g4 Qd6 39. Be1 Kg6 40. Qd4 {Cuando por fin Sergio respeta la delicada situacion de su rey intenta buscar el cambio de damas, obviamente no pasara} f2+ $3 {Una genialidad, otro sacrificio más para sacar a pasear al rey} 41. Kxf2 Qh2+ 42. Kf3 {Y Pedro aca podria haber repetido.. conformarse con un empate pero esa opcion no estaba en su cabeza mientras jugaba} Qxh3+ 43. Ke4 Qxg4+ 44. Kd5 Qf5+ 45. Kc4 Qe6+ 46. Kxd3 {Aposto un todo o nada y con el rey blanco ya seguro no tuvo mas remedio que aceptar la derrota, la malaya ya no tiene el mismo sabor de antes} 1-0`,

    tiempos: [
    [    0, 'inicio'], [   13, '1.d4'], [ 15.6, '1...Nf6'], [ 18.2, '2.c4'],
    [ 20.8, '2...g6'], [ 23.4, '3.Nc3'], [   26, '3...Bg7'], [ 28.6, '4.e4'],
    [ 31.2, '4...d6'], [ 33.8, '5.Be2'], [ 36.4, '5...Nbd7'], [   39, '6.Nf3'],
    [ 41.6, '6...O-O'], [ 44.2, '7.O-O'], [ 46.8, '7...Re8'], [ 49.4, '8.h3'],
    [   52, '8...e5'], [ 54.6, '9.d5'], [ 57.2, '9...Nc5'], [ 59.8, '10.Qc2'],
    [ 62.4, '10...a5'], [   65, '11.b3'], [ 67.6, '11...Bd7'], [ 70.2, '12.a3'],
    [ 81.8, '12...Nfxe4'], [ 90.1, '13.Nxe4'], [ 92.7, '13...Bf5'], [100.1, '14.Bd3'],
    [102.7, '14...Nxd3'], [105.3, '15.Qxd3'], [107.9, '15...Bxe4'], [110.5, '16.Qxe4'],
    [113.1, '16...f5'], [115.7, '17.Qb1'], [118.3, '17...e4'], [123.5, '18.Ng5'],
    [126.1, '18...Bxa1'], [128.7, '19.Qxa1'], [131.3, '19...Qd7'], [133.9, '20.Ne6'],
    [139.8, '20...c6'], [142.4, '21.Bh6'], [  145, '21...cxd5'], [147.6, '22.cxd5'],
    [150.2, '22...Re7'], [152.8, '23.Rc1'], [163.8, '23...Rc8'], [166.4, '24.Bg5'],
    [  169, '24...Rxc1+'], [171.6, '25.Qxc1'], [174.2, '25...Rxe6'], [184.1, '26.dxe6'],
    [186.7, '26...Qxe6'], [189.3, '27.Qc3'], [191.9, '27...d5'], [194.5, '28.Qxa5'],
    [197.1, '28...Qd7'], [199.7, '29.Qc3'], [202.3, '29...d4'], [204.9, '30.Qc4+'],
    [207.5, '30...Kg7'], [210.1, '31.Bf4'], [212.7, '31...d3'], [215.3, '32.Bd2'],
    [217.9, '32...h6'], [220.5, '33.Qc3+'], [223.1, '33...Kh7'], [225.7, '34.a4'],
    [228.3, '34...g5'], [234.9, '35.a5'], [243.9, '35...f4'], [246.5, '36.b4'],
    [249.1, '36...e3'], [257.5, '37.fxe3'], [260.1, '37...f3'], [267.3, '38.g4'],
    [269.9, '38...Qd6'], [272.5, '39.Be1'], [275.1, '39...Kg6'], [277.7, '40.Qd4'],
    [288.1, '40...f2+'], [294.9, '41.Kxf2'], [297.5, '41...Qh2+'], [300.1, '42.Kf3'],
    [310.4, '42...Qxh3+'], [  313, '43.Ke4'], [315.6, '43...Qxg4+'], [318.2, '44.Kd5'],
    [320.8, '44...Qf5+'], [323.4, '45.Kc4'], [  326, '45...Qe6+'], [328.6, '46.Kxd3']
    ],

    marcas: {
      '12.a3':      { flechas: [['a5', 'a4', 'verde'], ['c5', 'b3', 'verde']] },
      '12...Nfxe4': { flechas: [['f6', 'e4', 'amarillo']] },
      '17...e4':    { flechas: [['e5', 'e4', 'verde']] },
      '20.Ne6':     { flechas: [['g5', 'e6', 'verde']] },
      '35.a5':      { icono: 'dudosa', flechas: [['a4', 'a5', 'amarillo'], ['h3', 'h4', 'verde']] },
      '36...e3':    { flechas: [['e4', 'e3', 'verde']] },
      '37...f3':    { flechas: [['f4', 'f3', 'verde']] },
      '40...f2+':   { flechas: [['f3', 'f2', 'verde']] },
      '42.Kf3':     { flechas: [['h2', 'h1', 'verde']] },
      '42...Qxh3+': { icono: 'dudosa', flechas: [['h2', 'h3', 'rojo'], ['h2', 'h1', 'verde']] }
    }
  };
})(window.GC = window.GC || {});
