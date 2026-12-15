<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'GET' && $method !== 'POST') {
    header('Allow: GET, POST');
    http_response_code(405);
    echo json_encode(array('error' => 'Método no permitido.'), JSON_UNESCAPED_UNICODE);
    exit;
}

$scope = $method === 'POST' ? ($_POST['scope'] ?? '') : ($_GET['scope'] ?? '');
$cookieOptions = array(
    'path' => '/',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Lax',
);

if ($method === 'POST' && $scope === 'clear') {
    $cookieOptions['expires'] = time() - 3600;
    foreach ($_COOKIE as $name => $value) {
        if ($name === 'gc_visit_site' || preg_match('/^gc_visit_problem_[1-9][0-9]*$/D', $name)) {
            if (!setcookie($name, '', $cookieOptions)) {
                error_log('[gambito] No se pudo eliminar una cookie de visitas.');
                http_response_code(500);
                echo json_encode(array('error' => 'No se pudieron eliminar las cookies de visitas.'), JSON_UNESCAPED_UNICODE);
                exit;
            }
        }
    }
    echo json_encode(array('cleared' => true));
    exit;
}

$id = $method === 'POST' ? ($_POST['id'] ?? '') : ($_GET['id'] ?? '');
if ($scope !== 'site' && ($scope !== 'problem' || !is_string($id) || !preg_match('/^[1-9][0-9]{0,19}$/D', $id))) {
    http_response_code(400);
    echo json_encode(array('error' => 'Contador inválido.'), JSON_UNESCAPED_UNICODE);
    exit;
}

if ($method === 'POST' && ($_COOKIE['gc_cookie_consent_v2'] ?? '') !== 'accepted') {
    http_response_code(403);
    echo json_encode(array('error' => 'Se necesita consentimiento para contar la visita.'), JSON_UNESCAPED_UNICODE);
    exit;
}

try {
    $pdo = require __DIR__ . '/../config/database.php';
    if ($scope === 'problem') {
        $query = $pdo->prepare('SELECT problema_id FROM problemas_dia WHERE problema_id = ?');
        $query->execute(array($id));
        if ((string) $query->fetchColumn() !== $id) {
            http_response_code(404);
            echo json_encode(array('error' => 'El problema no existe.'), JSON_UNESCAPED_UNICODE);
            exit;
        }
    }
    $key = $scope === 'site' ? 'sitio' : 'problema:' . $id;
    $cookie = $scope === 'site' ? 'gc_visit_site' : 'gc_visit_problem_' . $id;
    if ($method === 'POST' && !isset($_COOKIE[$cookie])) {
        $query = $pdo->prepare('INSERT INTO contadores_visitas (clave, total) VALUES (?, 1) ON DUPLICATE KEY UPDATE total = total + 1');
        $query->execute(array($key));
        if (!setcookie($cookie, '1', $cookieOptions)) {
            throw new RuntimeException('No se pudo enviar la cookie de visitas.');
        }
    } elseif ($method === 'POST' && $scope === 'problem') {
        $query = $pdo->prepare('INSERT INTO contadores_visitas (clave, total) VALUES (?, 1) ON DUPLICATE KEY UPDATE total = total');
        $query->execute(array($key));
    }
    $query = $pdo->prepare('SELECT total FROM contadores_visitas WHERE clave = ?');
    $query->execute(array($key));
    $total = $query->fetchColumn();
    echo json_encode(array('total' => $total === false ? '0' : (string) $total));
} catch (Throwable $failure) {
    error_log('[gambito] Contador de visitas: ' . $failure->getMessage());
    http_response_code(503);
    echo json_encode(array('error' => 'No fue posible cargar el contador de visitas.'), JSON_UNESCAPED_UNICODE);
}
