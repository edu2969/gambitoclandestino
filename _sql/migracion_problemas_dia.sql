-- Ejecutar en la base de datos del club antes de desplegar esta versión.
CREATE TABLE IF NOT EXISTS problemas_dia (
  problema_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  fecha DATE NOT NULL,
  titulo VARCHAR(180) NOT NULL,
  pista TEXT NULL,
  pgn LONGTEXT NOT NULL,
  creado_por BIGINT UNSIGNED NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (problema_id),
  UNIQUE KEY uq_problema_fecha (fecha),
  CONSTRAINT fk_problema_creado_por FOREIGN KEY (creado_por)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- Problema para el 7 de diciembre de 2026 en Talcahuano. No reemplaza uno existente.
INSERT INTO problemas_dia (fecha, titulo, pista, pgn)
SELECT '2026-12-07', 'Mate en una', 'La dama puede acercarse al rey sin quedar desprotegida.',
'[SetUp "1"]
[FEN "7k/8/5KQ1/8/8/8/8/8 w - - 0 1"]

1. Qg7#! (1. Qh6+? Kg8) *'
WHERE NOT EXISTS (SELECT 1 FROM problemas_dia WHERE fecha = '2026-12-07');
