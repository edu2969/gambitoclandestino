-- Ejecutar en la base de datos del club antes de desplegar esta versión.
CREATE TABLE IF NOT EXISTS actividad_recursos (
  recurso_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actividad_id BIGINT UNSIGNED NOT NULL,
  titulo VARCHAR(180) NOT NULL,
  tipo ENUM('imagen', 'audio', 'video', 'documento') NOT NULL,
  url VARCHAR(1000) NOT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (recurso_id),
  KEY idx_recursos_actividad (actividad_id, recurso_id),
  CONSTRAINT fk_recurso_actividad FOREIGN KEY (actividad_id)
    REFERENCES actividades (actividad_id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;
