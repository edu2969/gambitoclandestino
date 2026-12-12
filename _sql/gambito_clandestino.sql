-- Esquema para Gambito Clandestino (MariaDB / InnoDB).
-- Importar con: mariadb < gambito_clandestino.sql
-- PHP PDO por socket Unix: mysql:unix_socket=/run/mysqld/mysqld.sock;dbname=gambitoc_mydb;charset=utf8mb4
-- Ajusta la ruta del socket según la instalación. No se crea un usuario SQL del servidor.
--
-- Antes de registrar acciones de inventario desde PHP, establecer por conexión:
--   $pdo->exec('SET @app_usuario_id = ' . (int) $usuarioId);
-- Los hashes de acceso deben generarse en PHP con password_hash(); nunca guardar contraseñas en texto claro.

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS gambitoc_mydb
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE gambitoc_mydb;

CREATE TABLE IF NOT EXISTS usuarios (
  usuario_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(80) NOT NULL,
  email VARCHAR(254) NULL,
  password_hash VARCHAR(255) NULL,
  nombre VARCHAR(100) NOT NULL,
  apellidos VARCHAR(120) NULL,
  nombre_publico VARCHAR(120) NULL,
  url_avatar VARCHAR(1000) NULL,
  rol ENUM('miembro', 'superadmin') NOT NULL DEFAULT 'miembro',
  estado ENUM('pendiente_activacion', 'activo', 'inactivo', 'suspendido') NOT NULL DEFAULT 'pendiente_activacion',
  fecha_alta DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acceso DATETIME NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id),
  UNIQUE KEY uq_usuarios_username (username),
  UNIQUE KEY uq_usuarios_email (email),
  KEY idx_usuarios_rol_estado (rol, estado),
  KEY idx_usuarios_nombre (apellidos, nombre)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS acceso_intentos (
  clave CHAR(64) NOT NULL,
  intentos INT UNSIGNED NOT NULL DEFAULT 0,
  ventana_inicio DATETIME NOT NULL,
  PRIMARY KEY (clave)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contadores_visitas (
  clave VARCHAR(64) NOT NULL,
  total BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (clave)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventario_stock (
  stock_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  categoria ENUM('tablero', 'pieza', 'bolsa', 'mantel', 'otro') NOT NULL,
  unidad VARCHAR(30) NOT NULL DEFAULT 'unidad',
  cantidad_minima INT UNSIGNED NOT NULL DEFAULT 0,
  cantidad_maxima INT UNSIGNED NOT NULL DEFAULT 0,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (stock_id),
  UNIQUE KEY uq_inventario_stock_categoria (categoria),
  CONSTRAINT chk_stock_min_max CHECK (cantidad_maxima >= cantidad_minima)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventario_activos (
  activo_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  codigo VARCHAR(60) NOT NULL,
  categoria ENUM('tablero', 'pieza', 'bolsa', 'mantel', 'otro') NOT NULL,
  nombre VARCHAR(150) NOT NULL,
  descripcion TEXT NULL,
  estado ENUM('disponible', 'prestado', 'mantenimiento', 'baja') NOT NULL DEFAULT 'disponible',
  condicion ENUM('nuevo', 'bueno', 'regular', 'danado') NOT NULL DEFAULT 'bueno',
  fecha_adquisicion DATE NULL,
  valor_inicial DECIMAL(12,2) UNSIGNED NULL,
  valor_depreciado DECIMAL(12,2) UNSIGNED NULL,
  creado_por BIGINT UNSIGNED NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (activo_id),
  UNIQUE KEY uq_inventario_activos_codigo (codigo),
  KEY idx_inventario_categoria_estado (categoria, estado),
  KEY idx_inventario_estado_actualizado (estado, actualizado_en),
  KEY idx_inventario_fecha_adquisicion (fecha_adquisicion),
  KEY idx_inventario_creado_por (creado_por),
  CONSTRAINT chk_inventario_valor_depreciado CHECK (
    valor_inicial IS NULL OR valor_depreciado IS NULL OR valor_depreciado <= valor_inicial
  ),
  CONSTRAINT fk_inventario_creado_por FOREIGN KEY (creado_por)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventario_prestamos (
  prestamo_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  activo_id BIGINT UNSIGNED NOT NULL,
  miembro_id BIGINT UNSIGNED NOT NULL,
  prestado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  devolucion_prevista DATE NULL,
  devuelto_en DATETIME NULL,
  condicion_salida ENUM('nuevo', 'bueno', 'regular', 'danado') NULL,
  condicion_devolucion ENUM('nuevo', 'bueno', 'regular', 'danado') NULL,
  notas TEXT NULL,
  registrado_por BIGINT UNSIGNED NULL,
  PRIMARY KEY (prestamo_id),
  KEY idx_prestamos_miembro_fecha (miembro_id, prestado_en),
  KEY idx_prestamos_devolucion (devuelto_en, devolucion_prevista),
  KEY idx_prestamos_registrado_por (registrado_por),
  CONSTRAINT fk_prestamos_activo FOREIGN KEY (activo_id)
    REFERENCES inventario_activos (activo_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_prestamos_miembro FOREIGN KEY (miembro_id)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_prestamos_registrado_por FOREIGN KEY (registrado_por)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventario_traza (
  traza_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  activo_id BIGINT UNSIGNED NULL,
  prestamo_id BIGINT UNSIGNED NULL,
  actor_usuario_id BIGINT UNSIGNED NULL,
  evento VARCHAR(50) NOT NULL,
  detalle JSON NULL,
  ocurrido_en DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (traza_id),
  KEY idx_traza_activo_fecha (activo_id, ocurrido_en),
  KEY idx_traza_prestamo_fecha (prestamo_id, ocurrido_en),
  KEY idx_traza_actor_fecha (actor_usuario_id, ocurrido_en),
  KEY idx_traza_evento_fecha (evento, ocurrido_en),
  CONSTRAINT fk_traza_activo FOREIGN KEY (activo_id)
    REFERENCES inventario_activos (activo_id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_traza_prestamo FOREIGN KEY (prestamo_id)
    REFERENCES inventario_prestamos (prestamo_id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_traza_actor FOREIGN KEY (actor_usuario_id)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cuotas_miembro (
  cuota_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  miembro_id BIGINT UNSIGNED NOT NULL,
  periodo DATE NOT NULL COMMENT 'Usar el primer día del mes, por ejemplo 2026-11-01',
  monto DECIMAL(12,2) UNSIGNED NOT NULL,
  vence_el DATE NULL,
  observacion VARCHAR(500) NULL,
  creada_por BIGINT UNSIGNED NULL,
  creada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (cuota_id),
  UNIQUE KEY uq_cuota_miembro_periodo (miembro_id, periodo),
  KEY idx_cuotas_periodo (periodo),
  KEY idx_cuotas_vencimiento (vence_el),
  KEY idx_cuotas_creada_por (creada_por),
  CONSTRAINT chk_cuota_periodo_mes CHECK (DAY(periodo) = 1),
  CONSTRAINT fk_cuotas_miembro FOREIGN KEY (miembro_id)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_cuotas_creada_por FOREIGN KEY (creada_por)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pagos_cuota (
  pago_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  cuota_id BIGINT UNSIGNED NOT NULL,
  monto DECIMAL(12,2) UNSIGNED NOT NULL,
  pagado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  medio_pago ENUM('efectivo', 'transferencia', 'tarjeta', 'otro') NOT NULL DEFAULT 'otro',
  referencia VARCHAR(150) NULL,
  registrado_por BIGINT UNSIGNED NULL,
  PRIMARY KEY (pago_id),
  KEY idx_pagos_cuota_fecha (cuota_id, pagado_en),
  KEY idx_pagos_fecha (pagado_en),
  KEY idx_pagos_registrado_por (registrado_por),
  CONSTRAINT chk_pago_monto CHECK (monto > 0),
  CONSTRAINT fk_pagos_cuota FOREIGN KEY (cuota_id)
    REFERENCES cuotas_miembro (cuota_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_pagos_registrado_por FOREIGN KEY (registrado_por)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS actividades (
  actividad_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tipo ENUM('torneo', 'junta', 'partida_analizada', 'clase', 'otro') NOT NULL DEFAULT 'otro',
  titulo VARCHAR(180) NOT NULL,
  descripcion TEXT NULL,
  ubicacion_referencial VARCHAR(255) NULL,
  fecha_inicio DATETIME NOT NULL,
  fecha_termino DATETIME NULL,
  url_referencia VARCHAR(1000) NULL,
  creado_por BIGINT UNSIGNED NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (actividad_id),
  KEY idx_actividades_fecha (fecha_inicio),
  KEY idx_actividades_tipo_fecha (tipo, fecha_inicio),
  KEY idx_actividades_titulo (titulo),
  KEY idx_actividades_creado_por (creado_por),
  CONSTRAINT chk_actividad_fechas CHECK (
    fecha_termino IS NULL OR fecha_termino >= fecha_inicio
  ),
  CONSTRAINT fk_actividades_creado_por FOREIGN KEY (creado_por)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS actividad_participantes (
  actividad_id BIGINT UNSIGNED NOT NULL,
  miembro_id BIGINT UNSIGNED NOT NULL,
  estado ENUM('inscrito', 'confirmado', 'asistio', 'ausente', 'cancelado') NOT NULL DEFAULT 'inscrito',
  inscrito_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (actividad_id, miembro_id),
  KEY idx_actividad_participante_miembro (miembro_id, actividad_id),
  KEY idx_actividad_participante_estado (actividad_id, estado),
  CONSTRAINT fk_actividad_participante_actividad FOREIGN KEY (actividad_id)
    REFERENCES actividades (actividad_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_actividad_participante_miembro FOREIGN KEY (miembro_id)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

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

CREATE TABLE IF NOT EXISTS escalerillas (
  escalerilla_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(120) NOT NULL,
  descripcion VARCHAR(500) NULL,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  creada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (escalerilla_id),
  UNIQUE KEY uq_escalerilla_nombre (nombre),
  KEY idx_escalerilla_activa (activa, nombre)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS escalerilla_miembros (
  escalerilla_miembro_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  escalerilla_id BIGINT UNSIGNED NOT NULL,
  miembro_id BIGINT UNSIGNED NOT NULL,
  elo_actual INT UNSIGNED NOT NULL DEFAULT 1200,
  elo_inicial INT UNSIGNED NOT NULL DEFAULT 1200,
  partidas_jugadas INT UNSIGNED NOT NULL DEFAULT 0,
  victorias INT UNSIGNED NOT NULL DEFAULT 0,
  tablas INT UNSIGNED NOT NULL DEFAULT 0,
  derrotas INT UNSIGNED NOT NULL DEFAULT 0,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (escalerilla_miembro_id),
  UNIQUE KEY uq_escalerilla_miembro (escalerilla_id, miembro_id),
  KEY idx_escalerilla_ranking (escalerilla_id, elo_actual, miembro_id),
  KEY idx_escalerilla_miembro_usuario (miembro_id, escalerilla_id),
  CONSTRAINT fk_escalerilla_miembro_lista FOREIGN KEY (escalerilla_id)
    REFERENCES escalerillas (escalerilla_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_escalerilla_miembro_usuario FOREIGN KEY (miembro_id)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS partidas (
  partida_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actividad_id BIGINT UNSIGNED NULL,
  escalerilla_id BIGINT UNSIGNED NULL,
  fecha DATETIME NOT NULL,
  titulo VARCHAR(180) NULL,
  grupo_version VARCHAR(120) NULL COMMENT 'Agrupa versiones del análisis de una misma partida',
  nombre_version VARCHAR(120) NULL,
  url_audio VARCHAR(1000) NULL,
  pgn LONGTEXT NOT NULL,
  creado_por BIGINT UNSIGNED NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (partida_id),
  KEY idx_partidas_actividad_fecha (actividad_id, fecha),
  KEY idx_partidas_escalerilla_fecha (escalerilla_id, fecha),
  KEY idx_partidas_fecha (fecha),
  KEY idx_partidas_grupo_version (grupo_version, nombre_version),
  KEY idx_partidas_creado_por (creado_por),
  CONSTRAINT fk_partidas_actividad FOREIGN KEY (actividad_id)
    REFERENCES actividades (actividad_id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_partidas_escalerilla FOREIGN KEY (escalerilla_id)
    REFERENCES escalerillas (escalerilla_id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_partidas_creado_por FOREIGN KEY (creado_por)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS partida_jugadores (
  partida_id BIGINT UNSIGNED NOT NULL,
  miembro_id BIGINT UNSIGNED NOT NULL,
  color ENUM('blancas', 'negras') NOT NULL,
  resultado ENUM('victoria', 'tablas', 'derrota', 'desconocido') NOT NULL DEFAULT 'desconocido',
  elo_antes INT UNSIGNED NULL,
  elo_despues INT UNSIGNED NULL,
  PRIMARY KEY (partida_id, miembro_id),
  UNIQUE KEY uq_partida_color (partida_id, color),
  KEY idx_partida_jugador_miembro (miembro_id, partida_id),
  CONSTRAINT fk_partida_jugador_partida FOREIGN KEY (partida_id)
    REFERENCES partidas (partida_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_partida_jugador_miembro FOREIGN KEY (miembro_id)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS escalerilla_historial (
  historial_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  escalerilla_miembro_id BIGINT UNSIGNED NOT NULL,
  partida_id BIGINT UNSIGNED NULL,
  elo_antes INT UNSIGNED NOT NULL,
  elo_despues INT UNSIGNED NOT NULL,
  cambio INT NOT NULL,
  calculado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (historial_id),
  KEY idx_elo_historial_miembro_fecha (escalerilla_miembro_id, calculado_en),
  KEY idx_elo_historial_partida (partida_id),
  CONSTRAINT fk_elo_historial_miembro FOREIGN KEY (escalerilla_miembro_id)
    REFERENCES escalerilla_miembros (escalerilla_miembro_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_elo_historial_partida FOREIGN KEY (partida_id)
    REFERENCES partidas (partida_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cursos (
  curso_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  titulo VARCHAR(180) NOT NULL,
  descripcion TEXT NULL,
  abierto BOOLEAN NOT NULL DEFAULT FALSE,
  valor_inscripcion DECIMAL(12,2) UNSIGNED NOT NULL DEFAULT 0,
  cantidad_sesiones SMALLINT UNSIGNED NOT NULL,
  fecha_inicio DATE NOT NULL,
  fecha_termino DATE NOT NULL,
  instructor_id BIGINT UNSIGNED NOT NULL,
  url_live VARCHAR(1000) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (curso_id),
  KEY idx_cursos_abierto_fechas (abierto, fecha_inicio, fecha_termino),
  KEY idx_cursos_instructor (instructor_id, fecha_inicio),
  KEY idx_cursos_titulo (titulo),
  CONSTRAINT chk_curso_fechas CHECK (fecha_termino >= fecha_inicio),
  CONSTRAINT chk_curso_sesiones CHECK (cantidad_sesiones > 0),
  CONSTRAINT fk_cursos_instructor FOREIGN KEY (instructor_id)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS curso_asistentes (
  curso_id BIGINT UNSIGNED NOT NULL,
  miembro_id BIGINT UNSIGNED NOT NULL,
  estado ENUM('inscrito', 'confirmado', 'finalizado', 'retirado') NOT NULL DEFAULT 'inscrito',
  inscrito_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (curso_id, miembro_id),
  KEY idx_curso_asistente_miembro (miembro_id, curso_id),
  KEY idx_curso_asistente_estado (curso_id, estado),
  CONSTRAINT fk_curso_asistente_curso FOREIGN KEY (curso_id)
    REFERENCES cursos (curso_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_curso_asistente_miembro FOREIGN KEY (miembro_id)
    REFERENCES usuarios (usuario_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE OR REPLACE VIEW v_inventario_stock_actual AS
SELECT
  s.categoria,
  s.unidad,
  s.cantidad_minima,
  s.cantidad_maxima,
  COUNT(a.activo_id) AS stock_actual,
  CASE WHEN COUNT(a.activo_id) < s.cantidad_minima THEN TRUE ELSE FALSE END AS bajo_minimo,
  CASE WHEN COUNT(a.activo_id) > s.cantidad_maxima THEN TRUE ELSE FALSE END AS sobre_maximo
FROM inventario_stock AS s
LEFT JOIN inventario_activos AS a
  ON a.categoria = s.categoria AND a.estado <> 'baja'
GROUP BY s.stock_id, s.categoria, s.unidad, s.cantidad_minima, s.cantidad_maxima;

CREATE OR REPLACE VIEW v_inventario_activos AS
SELECT
  a.activo_id,
  a.codigo,
  a.categoria,
  a.nombre,
  a.descripcion,
  a.estado,
  a.condicion,
  a.fecha_adquisicion,
  a.valor_inicial,
  a.valor_depreciado,
  p.prestamo_id,
  p.miembro_id AS prestado_a_id,
  COALESCE(u.nombre_publico, CONCAT_WS(' ', u.nombre, u.apellidos)) AS prestado_a,
  p.prestado_en,
  p.devolucion_prevista
FROM inventario_activos AS a
LEFT JOIN inventario_prestamos AS p
  ON p.activo_id = a.activo_id AND p.devuelto_en IS NULL
LEFT JOIN usuarios AS u ON u.usuario_id = p.miembro_id;

CREATE OR REPLACE VIEW v_cuotas_recaudacion AS
SELECT
  c.cuota_id,
  c.miembro_id,
  c.periodo,
  c.monto,
  c.vence_el,
  COALESCE(p.recaudado, 0.00) AS recaudado,
  GREATEST(c.monto - COALESCE(p.recaudado, 0.00), 0.00) AS saldo,
  CASE
    WHEN COALESCE(p.recaudado, 0.00) >= c.monto THEN 'pagada'
    WHEN COALESCE(p.recaudado, 0.00) > 0 THEN 'parcial'
    ELSE 'pendiente'
  END AS estado_pago
FROM cuotas_miembro AS c
LEFT JOIN (
  SELECT cuota_id, SUM(monto) AS recaudado
  FROM pagos_cuota
  GROUP BY cuota_id
) AS p ON p.cuota_id = c.cuota_id;

DROP TRIGGER IF EXISTS trg_inventario_activos_ai;
DROP TRIGGER IF EXISTS trg_inventario_activos_au;
DROP TRIGGER IF EXISTS trg_prestamos_ai;
DROP TRIGGER IF EXISTS trg_prestamos_bu;
DROP TRIGGER IF EXISTS trg_prestamos_au;

DELIMITER //

CREATE TRIGGER trg_inventario_activos_ai
AFTER INSERT ON inventario_activos
FOR EACH ROW
BEGIN
  INSERT INTO inventario_traza (activo_id, actor_usuario_id, evento, detalle)
  VALUES (
    NEW.activo_id,
    @app_usuario_id,
    'activo_creado',
    JSON_OBJECT(
      'codigo', NEW.codigo,
      'nombre', NEW.nombre,
      'categoria', NEW.categoria,
      'estado', NEW.estado
    )
  );
END//

CREATE TRIGGER trg_inventario_activos_au
AFTER UPDATE ON inventario_activos
FOR EACH ROW
BEGIN
  INSERT INTO inventario_traza (activo_id, actor_usuario_id, evento, detalle)
  VALUES (
    NEW.activo_id,
    @app_usuario_id,
    'activo_actualizado',
    JSON_OBJECT(
      'estado_anterior', OLD.estado,
      'estado_nuevo', NEW.estado,
      'condicion_anterior', OLD.condicion,
      'condicion_nueva', NEW.condicion,
      'valor_depreciado_anterior', OLD.valor_depreciado,
      'valor_depreciado_nuevo', NEW.valor_depreciado
    )
  );
END//

CREATE TRIGGER trg_prestamos_ai
AFTER INSERT ON inventario_prestamos
FOR EACH ROW
BEGIN
  UPDATE inventario_activos
  SET estado = 'prestado'
  WHERE activo_id = NEW.activo_id AND estado = 'disponible';

  IF ROW_COUNT() <> 1 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'El activo ya no esta disponible para prestamo';
  END IF;

  INSERT INTO inventario_traza (activo_id, prestamo_id, actor_usuario_id, evento, detalle)
  VALUES (
    NEW.activo_id,
    NEW.prestamo_id,
    @app_usuario_id,
    'prestamo_registrado',
    JSON_OBJECT('miembro_id', NEW.miembro_id, 'prestado_en', NEW.prestado_en)
  );
END//

CREATE TRIGGER trg_prestamos_bu
BEFORE UPDATE ON inventario_prestamos
FOR EACH ROW
BEGIN
  IF OLD.activo_id <> NEW.activo_id
     OR OLD.miembro_id <> NEW.miembro_id
     OR OLD.prestado_en <> NEW.prestado_en THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'No se puede alterar el activo, miembro o fecha de un prestamo';
  END IF;

  IF OLD.devuelto_en IS NOT NULL AND NEW.devuelto_en IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'No se puede reabrir un prestamo cerrado';
  END IF;
END//

CREATE TRIGGER trg_prestamos_au
AFTER UPDATE ON inventario_prestamos
FOR EACH ROW
BEGIN
  IF OLD.devuelto_en IS NULL AND NEW.devuelto_en IS NOT NULL THEN
    UPDATE inventario_activos
    SET estado = 'disponible'
    WHERE activo_id = NEW.activo_id AND estado = 'prestado';

    INSERT INTO inventario_traza (activo_id, prestamo_id, actor_usuario_id, evento, detalle)
    VALUES (
      NEW.activo_id,
      NEW.prestamo_id,
      @app_usuario_id,
      'prestamo_devuelto',
      JSON_OBJECT(
        'miembro_id', NEW.miembro_id,
        'devuelto_en', NEW.devuelto_en,
        'condicion_devolucion', NEW.condicion_devolucion
      )
    );
  END IF;
END//

DELIMITER ;

-- Cuenta superadmin creada, pero sin contraseña para evitar credenciales por defecto.
-- Activarla desde PHP: asignar password_hash(password, PASSWORD_DEFAULT), email y estado='activo'.
INSERT IGNORE INTO usuarios (username, nombre, nombre_publico, rol, estado)
VALUES ('superadmin', 'Administrador', 'Superadmin', 'superadmin', 'pendiente_activacion');

INSERT IGNORE INTO escalerillas (nombre, descripcion, activa)
VALUES ('Escalerilla general', 'Listado interno del club para emparejamientos por ELO.', TRUE);
