-- Ejecutar una vez en instalaciones existentes antes de habilitar admin.php.
CREATE TABLE IF NOT EXISTS acceso_intentos (
  clave CHAR(64) NOT NULL,
  intentos INT UNSIGNED NOT NULL DEFAULT 0,
  ventana_inicio DATETIME NOT NULL,
  PRIMARY KEY (clave)
) ENGINE=InnoDB;
