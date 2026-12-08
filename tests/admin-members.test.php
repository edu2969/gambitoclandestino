<?php
declare(strict_types=1);

putenv('APP_ENV=local');
$db = require __DIR__ . '/../config/database.php';
$name = 'gambito_test_' . bin2hex(random_bytes(6));
$root = sys_get_temp_dir() . DIRECTORY_SEPARATOR . $name;
$server = null;
$createdDatabase = false;
$avatar = null;
$resource = null;

function expect(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function request(string $url, string &$cookie, ?array $form = null, ?string $body = null, ?string $contentType = null): array
{
    $headers = array('Cookie: ' . $cookie);
    if ($form !== null) {
        $body = http_build_query($form);
        $contentType = 'application/x-www-form-urlencoded';
    }
    if ($contentType !== null) {
        $headers[] = 'Content-Type: ' . $contentType;
    }
    $options = array('method' => $body === null ? 'GET' : 'POST', 'header' => implode("\r\n", $headers),
        'ignore_errors' => true, 'follow_location' => 0, 'timeout' => 5);
    if ($body !== null) {
        $options['content'] = $body;
    }
    $response = file_get_contents($url, false, stream_context_create(array('http' => $options)));
    if ($response === false) {
        throw new RuntimeException('Falló la solicitud de prueba.');
    }
    foreach ($http_response_header as $header) {
        if (preg_match('/^Set-Cookie:\s*(PHPSESSID=[^;]*)/i', $header, $match)) {
            $cookie = $match[1];
        }
    }
    preg_match('/^HTTP\/\S+ (\d+)/', $http_response_header[0], $status);
    return array((int) $status[1], $response, $http_response_header);
}

function token(string $html): string
{
    expect((bool) preg_match('/name="csrf" value="([^"]+)"/', $html, $match), 'Falta el token CSRF.');
    return $match[1];
}

try {
    $db->exec('CREATE DATABASE `' . $name . '` CHARACTER SET utf8mb4');
    $createdDatabase = true;
    $db->exec('USE `' . $name . '`');
    $db->exec("CREATE TABLE usuarios (
        usuario_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(80) NOT NULL UNIQUE, email VARCHAR(254) NULL UNIQUE,
        password_hash VARCHAR(255) NULL, nombre VARCHAR(100) NOT NULL, apellidos VARCHAR(120) NULL,
        nombre_publico VARCHAR(120) NULL, url_avatar VARCHAR(1000) NULL,
        rol ENUM('miembro','superadmin') NOT NULL,
        estado ENUM('pendiente_activacion','activo','inactivo','suspendido') NOT NULL,
        ultimo_acceso DATETIME NULL
    ) ENGINE=InnoDB");
    $db->exec('CREATE TABLE acceso_intentos (clave CHAR(64) PRIMARY KEY, intentos INT NOT NULL, ventana_inicio DATETIME NOT NULL)');
    $migration = file_get_contents(__DIR__ . '/../migracion_problemas_dia.sql');
    expect($migration !== false, 'No se pudo leer la migración de problemas.');
    $db->exec($migration);
    $db->exec($migration);
    expect((int) $db->query("SELECT COUNT(*) FROM problemas_dia WHERE fecha='2026-12-07'")->fetchColumn() === 1, 'La migración debe crear un único problema inicial.');
    $db->exec('CREATE TABLE actividades (actividad_id BIGINT UNSIGNED PRIMARY KEY, titulo VARCHAR(180), tipo VARCHAR(30), descripcion TEXT NULL, ubicacion_referencial VARCHAR(255) NULL, fecha_inicio DATETIME, fecha_termino DATETIME NULL, url_referencia VARCHAR(1000) NULL, creado_por BIGINT UNSIGNED NULL)');
    $db->exec('CREATE TABLE partidas (partida_id BIGINT UNSIGNED PRIMARY KEY, actividad_id BIGINT UNSIGNED, titulo VARCHAR(180), nombre_version VARCHAR(120), fecha DATETIME)');
    $db->exec("CREATE TABLE actividad_participantes (actividad_id BIGINT UNSIGNED, miembro_id BIGINT UNSIGNED, estado VARCHAR(30) NOT NULL DEFAULT 'inscrito', PRIMARY KEY (actividad_id, miembro_id))");
    $db->exec('CREATE TABLE actividad_recursos (recurso_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, actividad_id BIGINT UNSIGNED NOT NULL, titulo VARCHAR(180) NOT NULL, tipo VARCHAR(20) NOT NULL, url VARCHAR(1000) NOT NULL)');
    $db->exec("INSERT INTO actividades (actividad_id, titulo, tipo, fecha_inicio) VALUES (1, 'Actividad de prueba', 'otro', '2026-01-01 10:00:00')");
    $password = bin2hex(random_bytes(16));
    $query = $db->prepare("INSERT INTO usuarios (username, password_hash, nombre, rol, estado) VALUES ('admin', ?, 'Admin', 'superadmin', 'activo')");
    $query->execute(array(password_hash($password, PASSWORD_DEFAULT)));

    expect(mkdir($root, 0700), 'No se pudo crear el directorio de prueba.');
    expect(mkdir($root . '/config', 0700), 'No se pudo crear config.');
    expect(mkdir($root . '/api', 0700), 'No se pudo crear api.');
    expect(mkdir($root . '/uploads', 0700), 'No se pudo crear uploads.');
    expect(mkdir($root . '/uploads/avatars', 0700), 'No se pudo crear avatars.');
    expect(mkdir($root . '/uploads/recursos', 0700), 'No se pudo crear recursos.');
    expect(copy(__DIR__ . '/../admin.php', $root . '/admin.php'), 'No se pudo copiar admin.php.');
    expect(copy(__DIR__ . '/../api/problema.php', $root . '/api/problema.php'), 'No se pudo copiar el endpoint de problemas.');
    $connector = "<?php\n\$db = require " . var_export(realpath(__DIR__ . '/../config/database.php'), true) .
        ";\n\$db->exec('USE `" . $name . "`');\nreturn \$db;\n";
    expect(file_put_contents($root . '/config/database.php', $connector) !== false, 'No se pudo crear el conector.');
    $socket = stream_socket_server('tcp://127.0.0.1:0', $errno, $errstr);
    expect($socket !== false, 'No se pudo reservar un puerto local.');
    $address = stream_socket_get_name($socket, false);
    fclose($socket);
    $server = proc_open(array(PHP_BINARY, '-S', $address, '-t', $root),
        array(0 => array('pipe', 'r'), 1 => array('file', $root . '/server.log', 'a'), 2 => array('file', $root . '/server.log', 'a')),
        $pipes);
    expect(is_resource($server), 'No se pudo iniciar el servidor de prueba.');
    fclose($pipes[0]);
    $base = 'http://' . $address . '/admin.php';
    $ready = false;
    for ($i = 0; $i < 50; $i++) {
        $probe = @fsockopen('127.0.0.1', (int) substr(strrchr($address, ':'), 1), $errno, $errstr, .1);
        if ($probe) {
            fclose($probe);
            $ready = true;
            break;
        }
        usleep(100000);
    }
    expect($ready, 'El servidor de prueba no inició.');

    $cookie = '';
    list($status, $html) = request($base, $cookie);
    expect($status === 200, 'No se pudo abrir el acceso.');
    list($status) = request($base, $cookie, array('csrf' => token($html), 'action' => 'login', 'usuario' => 'admin', 'contrasena' => $password));
    expect($status === 303, 'No se pudo iniciar sesión.');
    list($status, $html) = request($base . '?nuevo_miembro=1', $cookie);
    expect($status === 200 && strpos($html, 'Nuevo miembro') !== false, 'Falta el formulario de miembros.');
    $csrf = token($html);
    list($status, $html) = request($base . '?nuevo_problema=1', $cookie);
    expect($status === 200 && strpos($html, 'Nuevo problema') !== false, 'Falta el creador de problemas.');
    $problemForm = array('csrf' => $csrf, 'action' => 'save_problem', 'fecha_problema' => '2040-01-03',
        'titulo_problema' => 'Problema futuro', 'pista' => 'Pista', 'pgn' => '1. e4! *');
    list($status) = request($base . '?nuevo_problema=1', $cookie, $problemForm);
    expect($status === 303, 'No se pudo crear el problema.');
    $problemId = (int) $db->query("SELECT problema_id FROM problemas_dia WHERE fecha='2040-01-03'")->fetchColumn();
    expect($problemId > 0, 'No se guardó el problema.');
    $problemForm['fecha_problema'] = '2026-12-07';
    list($status, $html) = request($base . '?nuevo_problema=1', $cookie, $problemForm);
    expect(strpos($html, 'Ya existe un problema para esa fecha') !== false, 'Se permitió duplicar una fecha.');
    $problemForm['problema_id'] = $problemId;
    $problemForm['fecha_problema'] = '2040-01-04';
    $problemForm['titulo_problema'] = 'Problema actualizado';
    list($status) = request($base . '?problema=' . $problemId, $cookie, $problemForm);
    expect($status === 303 && $db->query('SELECT titulo FROM problemas_dia WHERE problema_id=' . $problemId)->fetchColumn() === 'Problema actualizado', 'No se pudo editar el problema.');
    $today = (new DateTimeImmutable('now', new DateTimeZone('America/Santiago')))->format('Y-m-d');
    if ($today !== '2026-12-07') {
        $query = $db->prepare("INSERT INTO problemas_dia (fecha, titulo, pgn) VALUES (?, 'Hoy', '1. e4! *')");
        $query->execute(array($today));
    }
    $publicCookie = '';
    list($status, $body) = request('http://' . $address . '/api/problema.php', $publicCookie);
    $published = json_decode($body, true);
    expect($status === 200 && $published['problem']['fecha'] === $today &&
        strlen($published['problem']['revision']) === 64, 'El endpoint no devolvió el problema del día en Chile.');
    $db->prepare('DELETE FROM problemas_dia WHERE fecha = ?')->execute(array($today));
    $fallback = $db->query('SELECT problema_id, fecha FROM problemas_dia ORDER BY fecha DESC, problema_id DESC LIMIT 1')->fetch();
    list($status, $body) = request('http://' . $address . '/api/problema.php', $publicCookie);
    $published = json_decode($body, true);
    expect($status === 200 && (int) $published['problem']['problema_id'] === (int) $fallback['problema_id'] &&
        $published['problem']['fecha'] === $fallback['fecha'] && strlen($published['problem']['revision']) === 64,
        'El endpoint no usó el último problema cuando no había uno para hoy.');
    list($status) = request($base . '?problema=' . $problemId, $cookie, array('csrf' => $csrf,
        'action' => 'delete_problem', 'problema_id' => $problemId, 'confirmar' => '1'));
    expect($status === 303 && !(int) $db->query('SELECT COUNT(*) FROM problemas_dia WHERE problema_id=' . $problemId)->fetchColumn(), 'No se pudo eliminar el problema.');

    $form = array('csrf' => $csrf, 'action' => 'save_member', 'username' => 'miembro-prueba',
        'nombre' => 'Nombre', 'apellidos' => 'Prueba', 'nombre_publico' => '', 'email' => '', 'estado' => 'activo');
    list($status) = request($base . '?nuevo_miembro=1', $cookie, $form);
    expect($status === 303, 'No se pudo crear el miembro.');
    $memberId = (int) $db->query("SELECT usuario_id FROM usuarios WHERE username='miembro-prueba'")->fetchColumn();
    expect($memberId > 0, 'No se guardó el miembro.');
    $form['miembro_id'] = $memberId;
    $form['estado'] = 'inactivo';
    list($status) = request($base . '?miembro=' . $memberId, $cookie, $form);
    expect($status === 303 && $db->query('SELECT estado FROM usuarios WHERE usuario_id=' . $memberId)->fetchColumn() === 'inactivo', 'No se actualizó el miembro.');
    $form['miembro_id'] = 1;
    list($status, $html) = request($base . '?miembro=' . $memberId, $cookie, $form);
    expect($status === 200 && strpos($html, 'ya no está disponible') !== false, 'Se permitió editar un superadministrador como miembro.');
    $form['miembro_id'] = $memberId;
    $form['csrf'] = 'incorrecto';
    list($status, $html) = request($base . '?miembro=' . $memberId, $cookie, $form);
    expect(strpos($html, 'sesión del formulario expiró') !== false, 'Se aceptó un token CSRF incorrecto.');

    list($status, $html) = request($base . '?perfil=1', $cookie);
    expect($status === 200 && strpos($html, 'Preferencias') !== false, 'No se pudo abrir preferencias.');
    $csrf = token($html);
    $boundary = 'gambito' . bin2hex(random_bytes(8));
    $fields = array('csrf' => $csrf, 'action' => 'save_profile', 'username' => 'admin', 'nombre' => 'Nuevo nombre', 'apellidos' => '', 'nombre_publico' => '', 'email' => '');
    $body = '';
    foreach ($fields as $key => $value) {
        $body .= "--$boundary\r\nContent-Disposition: form-data; name=\"$key\"\r\n\r\n$value\r\n";
    }
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', true);
    $body .= "--$boundary\r\nContent-Disposition: form-data; name=\"avatar\"; filename=\"avatar.png\"\r\nContent-Type: image/png\r\n\r\n" . $png . "\r\n--$boundary--\r\n";
    list($status) = request($base . '?perfil=1', $cookie, null, $body, 'multipart/form-data; boundary=' . $boundary);
    expect($status === 303, 'No se pudo subir el avatar.');
    $row = $db->query('SELECT nombre, url_avatar FROM usuarios WHERE usuario_id=1')->fetch();
    expect($row['nombre'] === 'Nuevo nombre' && preg_match('~^uploads/avatars/[a-f0-9]{32}\.png$~', $row['url_avatar']) === 1, 'No se guardó el perfil y avatar.');
    $avatar = $root . '/' . $row['url_avatar'];
    expect(is_file($avatar), 'El archivo del avatar no existe.');

    $db->exec("INSERT INTO usuarios (username, nombre, rol, estado) VALUES ('nuevo-participante', 'Nuevo', 'miembro', 'activo'), ('retirado', 'Retirado', 'miembro', 'activo')");
    $newId = (int) $db->query("SELECT usuario_id FROM usuarios WHERE username='nuevo-participante'")->fetchColumn();
    $removedId = (int) $db->query("SELECT usuario_id FROM usuarios WHERE username='retirado'")->fetchColumn();
    $query = $db->prepare("INSERT INTO actividad_participantes VALUES (1, ?, 'confirmado'), (1, ?, 'ausente')");
    $query->execute(array($memberId, $removedId));
    list($status) = request($base . '?actividad=1', $cookie, array(
        'csrf' => $csrf, 'action' => 'save_activity', 'id' => '1', 'tipo' => 'otro', 'titulo' => 'Actividad de prueba',
        'fecha_inicio' => '2026-01-01T10:00', 'participantes_presentes' => '1', 'participantes_fin' => '1',
        'participantes' => array($memberId, $newId)
    ));
    expect($status === 303, 'No se pudo guardar la actividad.');
    $participants = $db->query('SELECT miembro_id, estado FROM actividad_participantes ORDER BY miembro_id')->fetchAll(PDO::FETCH_KEY_PAIR);
    expect(count($participants) === 2 && $participants[$memberId] === 'confirmado' &&
        $participants[$newId] === 'inscrito' && !isset($participants[$removedId]), 'Los participantes o sus estados no se conservaron correctamente.');

    list($status, $html) = request($base . '?actividad=1', $cookie);
    expect($status === 200 && strpos($html, 'Recursos públicos') !== false, 'No se pudo abrir la actividad.');
    $csrf = token($html);
    $boundary = 'gambito' . bin2hex(random_bytes(8));
    $body = '';
    foreach (array('csrf' => $csrf, 'action' => 'add_resource', 'actividad_id' => '1', 'titulo_recurso' => 'Guía') as $key => $value) {
        $body .= "--$boundary\r\nContent-Disposition: form-data; name=\"$key\"\r\n\r\n$value\r\n";
    }
    $body .= "--$boundary\r\nContent-Disposition: form-data; name=\"recurso\"; filename=\"guia.txt\"\r\nContent-Type: text/plain\r\n\r\nGuia de ajedrez\r\n--$boundary--\r\n";
    list($status, $html) = request($base . '?actividad=1', $cookie, null, str_replace('guia.txt', 'guia.php', $body), 'multipart/form-data; boundary=' . $boundary);
    expect($status === 200 && strpos($html, 'Formato no admitido') !== false &&
        (int) $db->query('SELECT COUNT(*) FROM actividad_recursos')->fetchColumn() === 0, 'Se aceptó un recurso con extensión ejecutable.');
    list($status) = request($base . '?actividad=1', $cookie, null, $body, 'multipart/form-data; boundary=' . $boundary);
    expect($status === 303, 'No se pudo agregar el recurso.');
    $row = $db->query('SELECT recurso_id, url, tipo FROM actividad_recursos')->fetch();
    expect($row && $row['tipo'] === 'documento' && preg_match('~^uploads/recursos/[a-f0-9]{32}\.txt$~', $row['url']) === 1, 'No se guardó el recurso.');
    $resource = $root . '/' . $row['url'];
    expect(is_file($resource), 'El archivo del recurso no existe.');
    list($status) = request($base . '?actividad=1', $cookie, array('csrf' => $csrf, 'action' => 'delete_resource',
        'actividad_id' => '1', 'recurso_id' => $row['recurso_id'], 'confirmar' => '1'));
    expect($status === 303 && is_file($resource) && (int) $db->query('SELECT COUNT(*) FROM actividad_recursos')->fetchColumn() === 0, 'No se desvinculó el recurso conservando el archivo.');
    echo "OK: problemas, miembros, preferencias, avatar, recursos y CSRF\n";
} finally {
    if (is_resource($server)) {
        proc_terminate($server);
        proc_close($server);
    }
    if ($createdDatabase) {
        $db->exec('DROP DATABASE `' . $name . '`');
    }
    foreach (array($avatar, $resource, $root . '/admin.php', $root . '/api/problema.php', $root . '/config/database.php', $root . '/server.log') as $file) {
        if ($file && is_file($file) && !unlink($file)) {
            throw new RuntimeException('No se pudo retirar un archivo de prueba.');
        }
    }
    foreach (array($root . '/uploads/avatars', $root . '/uploads/recursos', $root . '/uploads', $root . '/api', $root . '/config', $root) as $directory) {
        if (is_dir($directory) && !rmdir($directory)) {
            throw new RuntimeException('No se pudo retirar un directorio de prueba.');
        }
    }
    putenv('APP_ENV');
}
