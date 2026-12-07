-- Ejecutar en instalaciones existentes antes de usar el editor de participantes.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS url_avatar VARCHAR(1000) NULL AFTER nombre_publico;
