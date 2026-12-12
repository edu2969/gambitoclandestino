-- Ejecutar antes de desplegar los contadores.
CREATE TABLE IF NOT EXISTS contadores_visitas (
  clave VARCHAR(64) NOT NULL,
  total BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (clave)
) ENGINE=InnoDB;
