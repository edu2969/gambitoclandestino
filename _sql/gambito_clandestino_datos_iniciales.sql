-- Datos iniciales extraidos de la pagina de Gambito Clandestino.
-- Requiere haber ejecutado gambito_clandestino.sql antes.
-- Se puede ejecutar mas de una vez: usuarios y actividades existentes no se duplican.
-- La pagina no publica emails, contrasenas, cuotas, inventario, ELO ni cursos;
-- por ello no se inventan esos datos. Los miembros quedan pendientes de activacion.
-- Las horas de actividad se dejan en 00:00:00 porque la pagina solo indica el dia.

SET NAMES utf8mb4;
USE gambitoc_mydb;
START TRANSACTION;

INSERT IGNORE INTO usuarios
  (username, nombre, nombre_publico, rol, estado)
VALUES
  ('fundador-maestro-chu', 'Maestro Chu', 'Maestro Chu', 'miembro', 'pendiente_activacion'),
  ('fundador-mi-ganzo', 'MI Ganzo', 'MI Ganzo', 'miembro', 'pendiente_activacion'),
  ('fundador-alvaro-t', 'Alvaro T', 'Alvaro T', 'miembro', 'pendiente_activacion'),
  ('fundador-m-julio', 'M Julio', 'M Julio', 'miembro', 'pendiente_activacion'),
  ('fundador-jc', 'JC', 'JC', 'miembro', 'pendiente_activacion'),
  ('fundador-sergenevich', 'Sergenevich', 'Sergenevich', 'miembro', 'pendiente_activacion'),
  ('fundador-pedro', 'Pedro', 'Pedro', 'miembro', 'pendiente_activacion'),
  ('fundador-master-ivan', 'Master Iván', 'Master Iván', 'miembro', 'pendiente_activacion'),
  ('fundador-alejandro', 'Alejandro', 'Alejandro', 'miembro', 'pendiente_activacion'),
  ('fundador-paolo', 'Paolo', 'Paolo', 'miembro', 'pendiente_activacion'),
  ('fundador-godoy', 'Godoy', 'Godoy', 'miembro', 'pendiente_activacion'),
  ('fundador-claudio-g', 'Claudio G', 'Claudio G', 'miembro', 'pendiente_activacion'),
  ('fundador-claudio-m', 'Claudio M', 'Claudio M', 'miembro', 'pendiente_activacion'),
  ('fundador-malu', 'Malú', 'Malú', 'miembro', 'pendiente_activacion'),
  ('fundador-gino', 'Gino', 'Gino', 'miembro', 'pendiente_activacion'),
  ('fundador-hector', 'Héctor', 'Héctor', 'miembro', 'pendiente_activacion'),
  ('fundador-miguel', 'Miguel', 'Miguel', 'miembro', 'pendiente_activacion'),
  ('fundador-pataldo', 'Pataldo', 'Pataldo', 'miembro', 'pendiente_activacion'),
  ('fundador-edutron', 'EdUTroN', 'EdUTroN', 'miembro', 'pendiente_activacion'),
  ('fundador-patorzun', 'Patorzún', 'Patorzún', 'miembro', 'pendiente_activacion'),
  ('fundador-elias', 'Elías', 'Elías', 'miembro', 'pendiente_activacion'),
  ('fundador-nicolas', 'Nicolás', 'Nicolás', 'miembro', 'pendiente_activacion'),
  ('fundador-gabo', 'Gabo', 'Gabo', 'miembro', 'pendiente_activacion'),
  ('fundador-salva', 'Salva', 'Salva', 'miembro', 'pendiente_activacion'),
  ('fundador-maxi', 'Maxi', 'Maxi', 'miembro', 'pendiente_activacion');

INSERT IGNORE INTO escalerillas (nombre, descripcion, activa)
VALUES ('Escalerilla general', 'Listado interno del club para emparejamientos por ELO.', TRUE);

INSERT INTO actividades
  (tipo, titulo, descripcion, ubicacion_referencial, fecha_inicio, fecha_termino, url_referencia)
SELECT 'junta', 'Junta seria',
       'Definimos en una grata reunión, quienes somos y qué seremos.',
       NULL, '2026-11-14 00:00:00', NULL, NULL
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM actividades
  WHERE titulo = 'Junta seria' AND fecha_inicio = '2026-11-14 00:00:00'
);

INSERT INTO actividades
  (tipo, titulo, descripcion, ubicacion_referencial, fecha_inicio, fecha_termino, url_referencia)
SELECT 'junta', 'Qué gran deguste',
       'Manoteamos todos esos relojes, algo salió a la parrilla y el dueño de casa puso el color tinto. Misión cumplida.',
       NULL, '2026-11-05 00:00:00', NULL, NULL
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM actividades
  WHERE titulo = 'Qué gran deguste' AND fecha_inicio = '2026-11-05 00:00:00'
);

INSERT INTO actividades
  (tipo, titulo, descripcion, ubicacion_referencial, fecha_inicio, fecha_termino, url_referencia)
SELECT 'torneo', 'Copa Clandestina',
       'Celebramos los 90 años del Club Ajedrez Concepción. Nos presentamos con un equipo y obtuvimos el lugar 11° de entre 22 equipos. Gran torneo.',
       NULL, '2026-10-24 00:00:00', NULL,
       'https://www.facebook.com/100063476413006/posts/1728525779273286/?rdid=2u4RKI9CRyCTl0De#'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM actividades
  WHERE titulo = 'Copa Clandestina' AND fecha_inicio = '2026-10-24 00:00:00'
);

INSERT INTO actividades
  (tipo, titulo, descripcion, ubicacion_referencial, fecha_inicio, fecha_termino, url_referencia)
SELECT 'torneo', 'Relámpago del Puerto',
       'Elias y Patricio, dos de nuestros valientes, partieron a la batalla en donde triunfaron en el podio. ¡Felicitaciones!.',
       NULL, '2026-09-10 00:00:00', NULL, NULL
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM actividades
  WHERE titulo = 'Relámpago del Puerto' AND fecha_inicio = '2026-09-10 00:00:00'
);

INSERT INTO actividades
  (tipo, titulo, descripcion, ubicacion_referencial, fecha_inicio, fecha_termino, url_referencia)
SELECT 'torneo', 'Junta Cerrando Mayo',
       'Otra de esas. Todo bien, todo exquisito, buenas partidas, buenas lecciones, música elixir, qué más pedir.',
       NULL, '2026-05-30 00:00:00', NULL, NULL
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM actividades
  WHERE titulo = 'Junta Cerrando Mayo' AND fecha_inicio = '2026-05-30 00:00:00'
);

INSERT INTO actividades
  (tipo, titulo, descripcion, ubicacion_referencial, fecha_inicio, fecha_termino, url_referencia)
SELECT 'partida_analizada', 'Blitz en casa de Pedro',
       'Sergio contra Pedro, ronda 8, India de Rey. Sacrificio de caballo, peones desbocados y un jaque perpetuo que se escapó por una jugada. Nuestro MI la comentó dos veces: elige cómo quieres revivirla.',
       'Casa de Pedro; PGN indica Lomas San Andres.',
       '2026-04-24 00:00:00', NULL, NULL
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM actividades
  WHERE titulo = 'Blitz en casa de Pedro' AND fecha_inicio = '2026-04-24 00:00:00'
);

-- El sitio identifica a Elias como participante del Relámpago; Patricio no
-- coincide inequívocamente con un alias de miembro, por lo que no se le vincula.
INSERT IGNORE INTO actividad_participantes (actividad_id, miembro_id, estado)
SELECT a.actividad_id, u.usuario_id, 'asistio'
FROM actividades AS a
JOIN usuarios AS u ON u.username = 'fundador-elias'
WHERE a.titulo = 'Relámpago del Puerto'
  AND a.fecha_inicio = '2026-09-10 00:00:00';

-- Las dos versiones de la partida incluyen el PGN publicado por el sitio.
-- Los PGN se codifican en Base64 para conservar tildes, comillas y comentarios.
INSERT INTO partidas
  (actividad_id, escalerilla_id, fecha, titulo, grupo_version, nombre_version, url_audio, pgn)
SELECT a.actividad_id, NULL, '2026-04-24 00:00:00', 'Sergio Z vs. Pedro Bendeck', 'blitz-pedro-2026-04-24', 'Análisis serio', NULL,
       CONVERT(FROM_BASE64('W0V2ZW50ICJibGl0eiBQZWRybyBob21lIl0KW1NpdGUgIkxvbWFzIFNhbiBBbmRyZXMiXQpbRGF0ZSAiMjAyNi4wNC4yNCJdCltSb3VuZCAiOCJdCltXaGl0ZSAiU2VyZ2lvIFoiXQpbQmxhY2sgIkJlbmRlY2sgQ2F0dGFuLCBQZWRybyJdCltSZXN1bHQgIjEtMCJdCltBbm5vdGF0b3IgIlZhc3F1ZXogVG9sZWRvLENyaXN0aWFuIl0KW0VDTyAiRTkxIl0KW1BseUNvdW50ICI5MSJdCltHYW1lSWQgIjU2NTAwMzY1NDY4MSJdCltFdmVudERhdGUgIjIwMjYuMDQuMjQiXQpbRXZlbnRUeXBlICJibGl0eiJdCltFdmVudENvdW50cnkgIkNISSJdCgoxLiBkNCBOZjYgMi4gYzQgZzYgMy4gTmMzIEJnNyA0LiBlNCBkNiA1LiBCZTIgTmJkNyAkNiB7RW4gbG8gcGVyc29uYWwgbm8gY3JlbyBxdWUgc2VhIGJ1ZW5hIGlkZWEgZGVmaW5pciBwb3IgZG9uZGUgc2FsZSBlbCBjYWJhbGxvIHRhbiByYXBpZG8sIG5hZGEgdGVycmlibGUgZW4gdG9kbyBjYXNvfSAoNS4uLiBPLU8ge0xvIHByaW5jaXBhbCBwb3IgbGVqb3N9KSA2LiBOZjMgTy1PIDcuIE8tTyBSZTggOC4gaDMge1NlcmdpbyBhcXVpIG9taXRlIHVuYSBqdWdhZGEgaW1wb3J0YW50ZX0gKHtDb21vIGJ1ZW5hIEluZGlhIGRlIFJleSBQZWRybyBwcmVwYXJhIGxhIHJ1cHR1cmEgZW4gImU1IiBwZXJvIGVuIHJlYWxpZGFkIGVzdG8gc2UgaGFjZSBhbGdvIGxlbnRvIHlhIHF1ZSBwZXJtaXRlIGxhIGJ1ZW5hfSA4LiBlNSB7QXZlY2VzIGxhIG1lam9yIG1hbmVyYSBkZSBldml0YXIgdW5hIGp1Z2FkYSwgZXMgdW5vIGhhY2llbmRvbGF9IGR4ZTUgOS4gZHhlNSBOZzQgMTAuIGU2IHtZIGxhIHBvc2ljaW9uIG5lZ3JhIGRlamEgYmFzdGFudGUgcXVlIGRlc2VhciwgZXN0cnVjdHVyYWxtZW50ZSBoYWJsYW5kbyBlcyBpbmRlc2VhZG99KSA4Li4uIGU1IHtZIHNlIHRyYXNwb25lIGEgbG8gY29ub2NpZG99IDkuIGQ1IE5jNSAxMC4gUWMyIGE1ICQxIHtTaWVtcHJlIGltcG9ydGFudGUgYWNvcmRhcnNlIGRlIGVzdGEganVnYWRhLCBldml0YSBlbCAiYjQiIHkgZ2FuYSBlc3BhY2lvIGVuIGVsIGZsYW5jbyBkYW1hfSAxMS4gYjMgQmQ3IDEyLiBhMyBOZnhlNCAoe0VzdG8gaHViaWVyYSBzaWRvIG1lam9yfSAxMi4uLiBhNCAxMy4gYjQgTmIzIDE0LiBSYjEgTmg1IHtMdWNoYW5kbyBwb3IgbGFzIGNhc2lsbGFzfSkgMTMuIE54ZTQgQmY1IHtBY2Egc2kgYmllbiBzYWNyaWZpY2EgZGUgbWFuZXJhIGltcHJ1ZGVudGUgbGEgZGVmZW5zYSBubyBlcmEgbGEgIm3DoXMgb2J2aWEifSAxNC4gQmQzICQyIE54ZDMgKDE0Li4uIEJ4ZTQgMTUuIEJ4ZTQgZjUgJDEge0xvZ3JhbmRvIGFsZ28gbXV5IHNpbWlsYXIgYSBsbyBkZSBsYSBwYXJ0aWRhIHBlcm8gcmVjdXBlcmFuZG8gbGEgcGllemEgc2FjcmlmaWNhZGF9KSAxNS4gUXhkMyBCeGU0IDE2LiBReGU0IGY1IDE3LiBRYjEgZTQgMTguIE5nNSBCeGExIDE5LiBReGExIHtTaSBiaWVuIG1hdGVyaWFsbWVudGUgaGFibGFuZG8gZXMgYWxnbyAiZXF1aXZhbGVudGUiIHBvc2ljaW9uYWxtZW50ZSBlbCBuZWdybyBlc3RhIGRlc3Ryb3phZG8sIHNpIHB1ZGllcmEgYWN0aXZhciBzdXMgdG9ycmVzIHkgYXZhbnphciBsb3MgcGVvbmVzIGhhY2llbmRvbG9zIHZhbGVyIHBvZHJpYSBjcmVhciBjb250cmFqdWVnbyBwZXJvIGVzbyBubyBlcyBuYWRhIHNlbmNpbGxvfSBRZDcgMjAuIE5lNiBjNiAyMS4gQmg2IGN4ZDUgMjIuIGN4ZDUgUmU3IDIzLiBSYzEgUmM4IDI0LiBCZzUgUnhjMSsgMjUuIFF4YzEge1kgYXNmaXhpYSBhbCBuZWdybyBsZW50YW1lbnRlLCBsYSBjb29yZGluYWNpb24gZGUgbGFzIHBpZXphcyBtZW5vcmVzIGVzIG11eSBmdWVydGV9IFJ4ZTYgMjYuIGR4ZTYgUXhlNiAyNy4gUWMzIGQ1IDI4LiBReGE1IFFkNyAyOS4gUWMzIGQ0IDMwLiBRYzQrIEtnNyAzMS4gQmY0IGQzIDMyLiBCZDIgaDYgMzMuIFFjMysgKHtFbCBibGFuY28gZ2FuYSBjb24gbXVjaGFzLCBwZXJvIGxhIG1hbmVyYSBkZSBldml0YXIgcGFzYXIgY3VhbHF1aWVyIG1hbCByYXRvIGVzIGp1Z2FyIGVuIGNvbnRyYSBlbCBwbGFuIG5lZ3JvIHkgZXNlIGVzIGp1c3RhbWVudGUgcGFyYXIgZWwgYXZhbmNlIGRlIGxvcyBwZW9uZXMgZW4gZWwgZmxhbmNvIHJleSwgY29tbyBwb3IgZWplbXBsbyBjb24gImg0In0gMzMuIGg0KSAzMy4uLiBLaDcgMzQuIGE0IGc1IDM1LiBhNSBmNCAzNi4gYjQgZTMgMzcuIGZ4ZTMgZjMgMzguIGc0IHtTaWd1ZSBzaWVuZG8gZ2FuYWRvciBwZXJvIGNhZGEgdmV6IHNlIGNvbXBsaWNhIHVuIHBvY28gbcOhc30gUWQ2IDM5LiBCZTEgS2c2IDQwLiBRZDQgZjIrIHtCcmlsbGFudGUganVnYWRhLCBlbiBhcHVyb3MgZGUgdGllbXBvIHVubyBubyBkdWRhcmlhIGVuIGNhcHR1cmFyIGVsIHBlw7NuIHBlcm8ganVzdGFtZW50ZSBlc3RvIHNlcmlhIHVuIGVycm9yIGdyYXZlfSA0MS4gS3hmMiAoNDEuIEtmMSB7VW5pY2EganVnYWRhIHBhcmEgZ2FuYXIgZGVsIGJsYW5jb30pIDQxLi4uIFFoMisgNDIuIEtmMyBReGgzKyAkMiB7TGEgdWx0aW1hIGNoYW5jZSBkZSBzYWx2YXIgbGEgcGFydGlkYSBzZSBsZSBlc2NhcGEgZGUgbGFzIG1hbm9zfSAoe0VyYSBtZWpvcn0gNDIuLi4gUWgxKyA0My4gS2YyIFFoMisgNDQuIEtmMyBRaDErIDQ1LiBLZzMgUWcxKyA0Ni4gS2YzIFFoMSsge0NvbiBwZXJwZXR1byB5IGxsZXZhbmRvc2UgZWwgbWVkaW8gcHVudG99KSA0My4gS2U0IFF4ZzQrIDQ0LiBLZDUgUWY1KyA0NS4gS2M0IFFlNisgNDYuIEt4ZDMgMS0w') USING utf8mb4)
FROM actividades AS a
WHERE a.titulo = 'Blitz en casa de Pedro'
  AND a.fecha_inicio = '2026-04-24 00:00:00'
  AND NOT EXISTS (
    SELECT 1 FROM partidas AS p
    WHERE p.grupo_version = 'blitz-pedro-2026-04-24'
      AND p.nombre_version = 'Análisis serio'
      AND p.fecha = '2026-04-24 00:00:00'
  );

INSERT INTO partidas
  (actividad_id, escalerilla_id, fecha, titulo, grupo_version, nombre_version, url_audio, pgn)
SELECT a.actividad_id, NULL, '2026-04-24 00:00:00', 'Sacrificar o no, es India de Rey', 'blitz-pedro-2026-04-24', 'Modo clandestino', NULL,
       CONVERT(FROM_BASE64('W0V2ZW50ICJBbmFsaXNpcyBDbGFuZGVzdGlubyJdCltTaXRlICJMb21hcyBTYW4gQW5kcmVzIl0KW0RhdGUgIjIwMjYuMDQuMjQiXQpbUm91bmQgIjgiXQpbV2hpdGUgIlNhY3JpZmljYXIgbyBubyBlcyBJbmRpYSBkZSBSZXkiXQpbQmxhY2sgIj8iXQpbUmVzdWx0ICIxLTAiXQpbQW5ub3RhdG9yICJWYXNxdWV6IFRvbGVkbyxDcmlzdGlhbiJdCltFQ08gIkU5MSJdCltQbHlDb3VudCAiOTEiXQpbR2FtZUlkICI1NjUwMDM2NTQ2ODEiXQpbRXZlbnREYXRlICIyMDI2LjA0LjI0Il0KW0V2ZW50VHlwZSAiYmxpdHoiXQpbRXZlbnRDb3VudHJ5ICJDSEkiXQoKe0NsYXNpY28gTWF0Y2ggZW50cmUgU2VyZ2VuZXZpY2ggeSBQZWRybywgZG9uZGUgc2UgdG9tYXJhbiBtdXkgYSBwZWNobyBlbCBsZW1hIGRlIHRpcmFyIHRvZG8gcG9yIGxhIGJvcmRhIGVuIGxhIEluZGlhIGRlIFJleS4gSnVnYXJvbiB0b2RvIGxvIGVzdGFuZGFyIGhhc3RhIHF1ZSBsbGVnbyBsYSBjcmVhdGl2aWRhZH0gMS4gZDQgTmY2IDIuIGM0IGc2IDMuIE5jMyBCZzcgNC4gZTQgZDYgNS4gQmUyIE5iZDcgNi4gTmYzIE8tTyA3LiBPLU8gUmU4IDguIGgzIGU1IDkuIGQ1IE5jNSAxMC4gUWMyIGE1IDExLiBiMyBCZDcgMTIuIGEzIHtKdWdhciBhNCBwYXJhIGx1ZWdvIHViaWNhciBlbCBjYWJhbGxvIGVuICJiMyIgaHViaWVyYSBzaWRvIG11eSBjb3JyZWN0byBwZXJvIG5vIHRlbmlhIGVtb2Npb24geSBjb24gbGFzIGNvcGFzIGRlIHZpbm8gZW4gZWwgY3VlcnBvIGVzdG8gZXJhIGluYWRtaXNpYmxlfSBOZnhlNCAkMSB7TG8gbWVqb3IgcGFyYSBsYSBwb3NpY2lvbj8gY2xhcm8gcXVlIG5vLCBwZXJvIHNpbiBkdWRhIGFsZ3VuYSBsbyBtZWpvciBwYXJhIGVsIHB1YmxpY299IDEzLiBOeGU0IEJmNSB7UGVkcm8gY29uIHBpZXphIGRlIG1lbm9zIGhhcmEgdG9kbyBsbyBwb3NpYmxlIHBhcmEgZGluYW1pemFyIGxhIHBvc2ljaW9ufSAxNC4gQmQzIE54ZDMgMTUuIFF4ZDMgQnhlNCAxNi4gUXhlNCBmNSAxNy4gUWIxIGU0IHtMb2dyYW5kbyBzdSBvYmpldGl2bywgcGVybyBhIHF1ZSBjb3N0bz99IDE4LiBOZzUgQnhhMSAxOS4gUXhhMSBRZDcgMjAuIE5lNiB7TW9tZW50byB0cmlzdGUgcGFyYSBsYSB0cmlidW5hLCBzZSBhY2FibyBsYSBtYWdpYX0gYzYgMjEuIEJoNiBjeGQ1IDIyLiBjeGQ1IFJlNyAyMy4gUmMxIHtTZXJnaW8gYXN0dXRhbWVudGUgY29uc29saWRhbmRvIHN1IHBvc2ljacOzbiB5IGVzdHJhbmd1bGFuZG9sbyBkZSBhIHBvY28sIHRhbnRhcyBsZWN0dXJhcyBkZSBLYXJwb3YgZXN0YW4gcGFnYW5kbyBlbCBkaWEgZGUgaG95fSBSYzggMjQuIEJnNSBSeGMxKyAyNS4gUXhjMSBSeGU2IHtUb2NvIHJlY29ub2NlciBxdWUgZXJhIGRlbWFzaWFkbyBmdWVydGUgeSBzZSBxdWVkbyBjb24gcGllemEgZGUgbWVub3MgcGVybyBubyBzaW4gbGFzIGdhbmFzIGRlIHNlZ3VpciBsdWNoYW5kb30gMjYuIGR4ZTYgUXhlNiAyNy4gUWMzIGQ1IDI4LiBReGE1IFFkNyAyOS4gUWMzIGQ0IDMwLiBRYzQrIEtnNyAzMS4gQmY0IGQzIDMyLiBCZDIgaDYgMzMuIFFjMysgS2g3IDM0LiBhNCBnNSB7UGVkcm8gYXZhbnphbmRvIHRvZG8gbG8gcXVlIHB1ZWRlIHBhcmEgbGxlZ2FyIGFsIHJleSBibGFuY299IDM1LiBhNSB7WSBsbyBtZWpvciBkZSB0b2RvIGVzIHF1ZSBTZXJnaW8gc2UgbG8gcGVybWl0ZSBjdWFuZG8gcHVkbyBoYWJlciBldml0YWRvIGN1YWxxdWllciBtYXlvciBwZWxpZ3JvfSBmNCAzNi4gYjQgZTMge1BhcmVjZSB1biBpbnRlbnRvIGRlc2VzcGVyYWRvIHBlcm8gZW4gcmVhbGlkYWQgZXMgZWwgcHJpbmNpcGlvIGRlIHVuYSBicmlsbGFudGV6IG9jdWx0YX0gMzcuIGZ4ZTMgZjMge1BlZHJvIGJ1c2NhciBhYnJpciBjb21vIHNpIG5vIGh1YmllcmEgbWHDsWFuYSB5IHNhY3JpZmljYSBvdHJvIHBlw7NuIG3DoXN9IDM4LiBnNCBRZDYgMzkuIEJlMSBLZzYgNDAuIFFkNCB7Q3VhbmRvIHBvciBmaW4gU2VyZ2lvIHJlc3BldGEgbGEgZGVsaWNhZGEgc2l0dWFjaW9uIGRlIHN1IHJleSBpbnRlbnRhIGJ1c2NhciBlbCBjYW1iaW8gZGUgZGFtYXMsIG9idmlhbWVudGUgbm8gcGFzYXJhfSBmMisgJDMge1VuYSBnZW5pYWxpZGFkLCBvdHJvIHNhY3JpZmljaW8gbcOhcyBwYXJhIHNhY2FyIGEgcGFzZWFyIGFsIHJleX0gNDEuIEt4ZjIgUWgyKyA0Mi4gS2YzIHtZIFBlZHJvIGFjYSBwb2RyaWEgaGFiZXIgcmVwZXRpZG8uLiBjb25mb3JtYXJzZSBjb24gdW4gZW1wYXRlIHBlcm8gZXNhIG9wY2lvbiBubyBlc3RhYmEgZW4gc3UgY2FiZXphIG1pZW50cmFzIGp1Z2FiYX0gUXhoMysgNDMuIEtlNCBReGc0KyA0NC4gS2Q1IFFmNSsgNDUuIEtjNCBRZTYrIDQ2LiBLeGQzIHtBcG9zdG8gdW4gdG9kbyBvIG5hZGEgeSBjb24gZWwgcmV5IGJsYW5jbyB5YSBzZWd1cm8gbm8gdHV2byBtYXMgcmVtZWRpbyBxdWUgYWNlcHRhciBsYSBkZXJyb3RhLCBsYSBtYWxheWEgeWEgbm8gdGllbmUgZWwgbWlzbW8gc2Fib3IgZGUgYW50ZXN9IDEtMA==') USING utf8mb4)
FROM actividades AS a
WHERE a.titulo = 'Blitz en casa de Pedro'
  AND a.fecha_inicio = '2026-04-24 00:00:00'
  AND NOT EXISTS (
    SELECT 1 FROM partidas AS p
    WHERE p.grupo_version = 'blitz-pedro-2026-04-24'
      AND p.nombre_version = 'Modo clandestino'
      AND p.fecha = '2026-04-24 00:00:00'
  );

COMMIT;
