<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    echo json_encode(array('error' => 'Método no permitido.'), JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $pdo = require __DIR__ . '/../config/database.php';
    if (isset($_GET['fechas'])) {
        $query = $pdo->query('SELECT fecha FROM problemas_dia ORDER BY fecha ASC');
        echo json_encode(array('dates' => $query->fetchAll(PDO::FETCH_COLUMN)), JSON_UNESCAPED_UNICODE);
        exit;
    }

    if (isset($_GET['fecha'])) {
        $date = $_GET['fecha'];
        $parsed = is_string($date) ? DateTimeImmutable::createFromFormat('!Y-m-d', $date) : false;
        if (!$parsed || $parsed->format('Y-m-d') !== $date) {
            http_response_code(400);
            echo json_encode(array('error' => 'Fecha inválida.'), JSON_UNESCAPED_UNICODE);
            exit;
        }
        $query = $pdo->prepare('SELECT problema_id, fecha, titulo, pista, pgn FROM problemas_dia WHERE fecha = ?');
        $query->execute(array($date));
        $problem = $query->fetch();
        if (!$problem) {
            http_response_code(404);
            echo json_encode(array('error' => 'No hay un problema para esa fecha.'), JSON_UNESCAPED_UNICODE);
            exit;
        }
        $problem['revision'] = hash('sha256', $problem['pgn']);
        echo json_encode(array('problem' => $problem), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    $today = (new DateTimeImmutable('now', new DateTimeZone('America/Santiago')))->format('Y-m-d');
    $query = $pdo->prepare('SELECT problema_id, fecha, titulo, pista, pgn FROM problemas_dia WHERE fecha = ?');
    $query->execute(array($today));
    $problem = $query->fetch();
    if (!$problem) {
        $query = $pdo->query('SELECT problema_id, fecha, titulo, pista, pgn FROM problemas_dia ORDER BY fecha DESC, problema_id DESC LIMIT 1');
        $problem = $query->fetch();
    }
    if ($problem) {
        $problem['revision'] = hash('sha256', $problem['pgn']);
    }
    echo json_encode(array('problem' => $problem ?: null), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
} catch (Throwable $failure) {
    error_log('[gambito] Problema del día: ' . $failure->getMessage());
    http_response_code(503);
    echo json_encode(array('error' => 'No fue posible cargar el problema del día.'), JSON_UNESCAPED_UNICODE);
}
