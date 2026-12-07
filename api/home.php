<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond($status, $data)
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    respond(405, array('error' => 'Método no permitido.'));
}

try {
    $pdo = require __DIR__ . '/../config/database.php';

    $members = $pdo->query(
        "SELECT usuario_id AS id, username,
                COALESCE(NULLIF(nombre_publico, ''), CONCAT_WS(' ', nombre, apellidos)) AS nombre
         FROM usuarios
         WHERE rol = 'miembro'
           AND estado IN ('activo', 'pendiente_activacion')
         ORDER BY usuario_id"
    )->fetchAll();

    $activities = $pdo->query(
        "SELECT actividad_id AS id, tipo, titulo, descripcion,
                ubicacion_referencial, DATE_FORMAT(fecha_inicio, '%Y-%m-%d') AS fecha,
                url_referencia
         FROM actividades
         ORDER BY fecha_inicio DESC, actividad_id DESC"
    )->fetchAll();

    $participants = $pdo->query(
        "SELECT ap.actividad_id, ap.estado, u.username,
                COALESCE(NULLIF(u.nombre_publico, ''), CONCAT_WS(' ', u.nombre, u.apellidos)) AS nombre
         FROM actividad_participantes AS ap
         JOIN usuarios AS u ON u.usuario_id = ap.miembro_id
         ORDER BY ap.actividad_id, nombre, u.usuario_id"
    )->fetchAll();

    $games = $pdo->query(
        "SELECT partida_id AS id, actividad_id, fecha, titulo,
                grupo_version, nombre_version, url_audio, pgn
         FROM partidas
         ORDER BY fecha DESC, partida_id ASC"
    )->fetchAll();

    $resources = $pdo->query(
        'SELECT actividad_id, titulo, tipo, url FROM actividad_recursos ORDER BY actividad_id, recurso_id'
    )->fetchAll();
} catch (PDOException $error) {
    error_log('[gambito] Consulta de inicio: ' . $error->getMessage());
    respond(503, array('error' => 'No fue posible consultar los datos del club.'));
} catch (RuntimeException $error) {
    error_log('[gambito] Configuración de base de datos: ' . $error->getMessage());
    respond(500, array('error' => 'La conexión de base de datos no está configurada.'));
} catch (Throwable $error) {
    error_log('[gambito] Error inesperado en inicio: ' . get_class($error) . ': ' . $error->getMessage());
    respond(500, array('error' => 'No fue posible consultar los datos del club.'));
}

respond(200, array(
    'members' => $members,
    'activities' => $activities,
    'participants' => $participants,
    'games' => $games,
    'resources' => $resources,
));
