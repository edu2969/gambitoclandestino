<?php
declare(strict_types=1);

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header("Content-Security-Policy: default-src 'self'; style-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");

session_set_cookie_params(array(
    'httponly' => true,
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'samesite' => 'Strict',
    'path' => '/',
));
session_start();

function h($value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function redirect(string $query = ''): void
{
    header('Location: admin.php' . $query, true, 303);
    exit;
}

function csrf(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function value(string $key, int $max, bool $required = false): ?string
{
    $input = $_POST[$key] ?? '';
    if (!is_string($input)) {
        throw new InvalidArgumentException('Datos de formulario inválidos.');
    }
    $input = trim($input);
    if (($required && $input === '') || mb_strlen($input, 'UTF-8') > $max) {
        throw new InvalidArgumentException('Revisa el campo ' . $key . ': está vacío o supera el largo permitido.');
    }
    return $input === '' ? null : $input;
}

function dateValue(string $key, bool $required = false): ?string
{
    $input = value($key, 19, $required);
    if ($input === null) {
        return null;
    }
    $format = strlen($input) === 16 ? 'Y-m-d\TH:i' : 'Y-m-d\TH:i:s';
    $date = DateTime::createFromFormat('!' . $format, $input);
    if (!$date || $date->format($format) !== $input) {
        throw new InvalidArgumentException('Fecha inválida: ' . $key . '.');
    }
    return $date->format('Y-m-d H:i:s');
}

function fileInput(string $key, int $max): ?array
{
    if (!isset($_FILES[$key])) {
        return null;
    }
    $file = $_FILES[$key];
    if (!is_array($file) || !isset($file['error']) || is_array($file['error'])) {
        throw new InvalidArgumentException('Archivo inválido.');
    }
    if ($file['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
        throw new InvalidArgumentException('No se pudo subir el archivo. Revisa los límites de PHP y vuelve a intentarlo.');
    }
    if ($file['size'] < 1 || $file['size'] > $max) {
        throw new InvalidArgumentException('El archivo está vacío o supera el tamaño permitido.');
    }
    return $file;
}

function requireActivity(PDO $pdo, int $id): array
{
    $query = $pdo->prepare('SELECT * FROM actividades WHERE actividad_id = ?');
    $query->execute(array($id));
    $row = $query->fetch();
    if (!$row) {
        throw new InvalidArgumentException('La actividad ya no existe.');
    }
    return $row;
}

function requireGame(PDO $pdo, int $activityId, int $gameId): array
{
    $query = $pdo->prepare('SELECT * FROM partidas WHERE actividad_id = ? AND partida_id = ?');
    $query->execute(array($activityId, $gameId));
    $row = $query->fetch();
    if (!$row) {
        throw new InvalidArgumentException('La partida ya no existe en esta actividad.');
    }
    return $row;
}

function requireProblem(PDO $pdo, int $id): array
{
    $query = $pdo->prepare('SELECT * FROM problemas_dia WHERE problema_id = ?');
    $query->execute(array($id));
    $row = $query->fetch();
    if (!$row) {
        throw new InvalidArgumentException('El problema ya no existe.');
    }
    return $row;
}

function idParam($input): int
{
    if (!is_scalar($input) || !preg_match('/^[1-9][0-9]{0,17}$/D', (string) $input)) {
        throw new InvalidArgumentException('Identificador inválido.');
    }
    return (int) $input;
}

function initials(string $name): string
{
    $words = preg_split('/\s+/u', trim($name), -1, PREG_SPLIT_NO_EMPTY);
    $result = '';
    foreach (array_slice($words ?: array(), 0, 2) as $word) {
        $result .= mb_substr($word, 0, 1, 'UTF-8');
    }
    return mb_strtoupper($result, 'UTF-8');
}

function avatarPath($path): ?string
{
    if (!is_string($path) || !preg_match('~^(assets|uploads)/[A-Za-z0-9][A-Za-z0-9._/-]*$~D', $path) ||
        preg_match('~(?:^|/)\.\.(?:/|$)~', $path)) {
        return null;
    }
    return $path;
}

function participantIds(): ?array
{
    if (!isset($_POST['participantes_presentes'])) {
        return null;
    }
    if (($_POST['participantes_fin'] ?? '') !== '1') {
        throw new InvalidArgumentException('La lista de participantes llegó incompleta. Revisa max_input_vars en PHP.');
    }
    $ids = $_POST['participantes'] ?? array();
    if (!is_array($ids) || count($ids) > 1000) {
        throw new InvalidArgumentException('La lista de participantes no es válida.');
    }
    $result = array();
    foreach ($ids as $id) {
        $result[idParam($id)] = true;
    }
    return array_keys($result);
}

$error = '';
$notice = $_SESSION['notice'] ?? '';
unset($_SESSION['notice']);
$pdo = null;
$activity = null;
$game = null;
$games = array();
$activities = array();
$members = array();
$participants = array();
$resources = array();
$member = null;
$profile = null;
$problem = null;
$problems = array();
$page = 'list';
$activityId = 0;

try {
    $pdo = require __DIR__ . '/config/database.php';

    if (!empty($_SESSION['user_id'])) {
        $check = $pdo->prepare("SELECT usuario_id FROM usuarios WHERE usuario_id = ? AND rol = 'superadmin' AND estado = 'activo'");
        $check->execute(array($_SESSION['user_id']));
        if (!$check->fetch()) {
            unset($_SESSION['user_id']);
        }
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if (empty($_POST) && !empty($_SERVER['CONTENT_LENGTH'])) {
            throw new InvalidArgumentException('La solicitud es demasiado grande. Revisa post_max_size en PHP.');
        }
        $token = $_POST['csrf'] ?? '';
        if (!is_string($token) || !hash_equals(csrf(), $token)) {
            throw new InvalidArgumentException('La sesión del formulario expiró. Recarga la página e inténtalo nuevamente.');
        }
        $action = $_POST['action'] ?? '';
        if (!is_string($action)) {
            throw new InvalidArgumentException('Acción inválida.');
        }

        if ($action === 'login') {
            $username = value('usuario', 80, true);
            $password = $_POST['contrasena'] ?? '';
            if (!is_string($password) || $password === '' || strlen($password) > 4096) {
                throw new InvalidArgumentException('Usuario o contraseña incorrectos.');
            }
            $ipKey = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown');
            $attempt = $pdo->prepare(
                'INSERT INTO acceso_intentos (clave, intentos, ventana_inicio) VALUES (?, 1, NOW())
                 ON DUPLICATE KEY UPDATE
                   intentos = IF(ventana_inicio < DATE_SUB(NOW(), INTERVAL 15 MINUTE), 1, intentos + 1),
                   ventana_inicio = IF(ventana_inicio < DATE_SUB(NOW(), INTERVAL 15 MINUTE), NOW(), ventana_inicio)'
            );
            $attempt->execute(array($ipKey));
            $attempt = $pdo->prepare('SELECT intentos FROM acceso_intentos WHERE clave = ?');
            $attempt->execute(array($ipKey));
            if ((int) $attempt->fetchColumn() > 5) {
                throw new InvalidArgumentException('Demasiados intentos. Espera 15 minutos antes de volver a intentarlo.');
            }
            $query = $pdo->prepare("SELECT usuario_id, password_hash FROM usuarios WHERE username = ? AND rol = 'superadmin' AND estado = 'activo'");
            $query->execute(array($username));
            $user = $query->fetch();
            $hash = $user && $user['password_hash'] ? $user['password_hash'] : '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
            if (!password_verify($password, $hash) || !$user || !$user['password_hash']) {
                throw new InvalidArgumentException('Usuario o contraseña incorrectos.');
            }
            $pdo->prepare('DELETE FROM acceso_intentos WHERE clave = ?')->execute(array($ipKey));
            $pdo->prepare('UPDATE usuarios SET ultimo_acceso = NOW() WHERE usuario_id = ?')->execute(array($user['usuario_id']));
            session_regenerate_id(true);
            $_SESSION['user_id'] = $user['usuario_id'];
            unset($_SESSION['csrf']);
            redirect();
        }

        if (empty($_SESSION['user_id'])) {
            http_response_code(403);
            throw new InvalidArgumentException('Debes iniciar sesión para realizar esta acción.');
        }
        if ($action === 'logout') {
            $_SESSION = array();
            session_destroy();
            header('Location: index.html', true, 303);
            exit;
        }
        if ($action === 'save_member' || $action === 'save_profile') {
            $isProfile = $action === 'save_profile';
            $memberId = $isProfile ? (int) $_SESSION['user_id'] : (empty($_POST['miembro_id']) ? 0 : idParam($_POST['miembro_id']));
            $username = value('username', 80, true);
            $name = value('nombre', 100, true);
            $surname = value('apellidos', 120);
            $publicName = value('nombre_publico', 120);
            $email = value('email', 254);
            if ($email !== null && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                throw new InvalidArgumentException('El correo electrónico no es válido.');
            }
            $state = null;
            if (!$isProfile) {
                $state = value('estado', 30, true);
                if (!in_array($state, array('pendiente_activacion', 'activo', 'inactivo', 'suspendido'), true)) {
                    throw new InvalidArgumentException('Estado de miembro inválido.');
                }
            }
            $oldMember = null;
            if ($memberId) {
                $query = $pdo->prepare('SELECT usuario_id, url_avatar FROM usuarios WHERE usuario_id = ? AND rol = ?');
                $query->execute(array($memberId, $isProfile ? 'superadmin' : 'miembro'));
                $oldMember = $query->fetch();
                if (!$oldMember) {
                    throw new InvalidArgumentException('El usuario ya no está disponible.');
                }
            }
            $newAvatar = null;
            $avatar = $oldMember['url_avatar'] ?? null;
            if ($isProfile) {
                $file = fileInput('avatar', 2 * 1024 * 1024);
                if ($file) {
                    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
                    $types = array('image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp');
                    $image = @getimagesize($file['tmp_name']);
                    if (!isset($types[$mime]) || !$image || ($image['mime'] ?? '') !== $mime ||
                        $image[0] > 4096 || $image[1] > 4096) {
                        throw new InvalidArgumentException('El avatar debe ser JPEG, PNG o WebP válido de hasta 4096 × 4096 píxeles.');
                    }
                    $filename = bin2hex(random_bytes(16)) . '.' . $types[$mime];
                    $newAvatar = __DIR__ . '/uploads/avatars/' . $filename;
                    if (!move_uploaded_file($file['tmp_name'], $newAvatar)) {
                        throw new RuntimeException('No se pudo guardar el avatar en uploads/avatars.');
                    }
                    $avatar = 'uploads/avatars/' . $filename;
                } elseif (!empty($_POST['quitar_avatar'])) {
                    $avatar = null;
                }
            }
            try {
                if ($isProfile) {
                    $query = $pdo->prepare("UPDATE usuarios SET username=?, nombre=?, apellidos=?, nombre_publico=?, email=?, url_avatar=? WHERE usuario_id=? AND rol='superadmin' AND estado='activo'");
                    $query->execute(array($username, $name, $surname, $publicName, $email, $avatar, $memberId));
                } elseif ($memberId) {
                    $query = $pdo->prepare("UPDATE usuarios SET username=?, nombre=?, apellidos=?, nombre_publico=?, email=?, estado=? WHERE usuario_id=? AND rol='miembro'");
                    $query->execute(array($username, $name, $surname, $publicName, $email, $state, $memberId));
                } else {
                    $query = $pdo->prepare("INSERT INTO usuarios (username, nombre, apellidos, nombre_publico, email, estado, rol) VALUES (?, ?, ?, ?, ?, ?, 'miembro')");
                    $query->execute(array($username, $name, $surname, $publicName, $email, $state));
                    $memberId = (int) $pdo->lastInsertId();
                }
            } catch (Throwable $failure) {
                if ($newAvatar && !unlink($newAvatar)) {
                    error_log('[gambito] No se pudo retirar el avatar tras un error: ' . $newAvatar);
                }
                if ($failure instanceof PDOException && $failure->getCode() === '23000') {
                    throw new InvalidArgumentException('El usuario o correo ya está registrado.');
                }
                throw $failure;
            }
            $_SESSION['notice'] = $isProfile ? 'Preferencias guardadas.' : 'Miembro guardado.';
            redirect($isProfile ? '?perfil=1' : '?miembro=' . $memberId);
        }
        if ($action === 'save_problem' || $action === 'delete_problem') {
            $problemId = empty($_POST['problema_id']) ? 0 : idParam($_POST['problema_id']);
            if ($problemId) {
                requireProblem($pdo, $problemId);
            }
            if ($action === 'delete_problem') {
                if (!$problemId || ($_POST['confirmar'] ?? '') !== '1') {
                    throw new InvalidArgumentException('Confirma la eliminación del problema.');
                }
                $pdo->prepare('DELETE FROM problemas_dia WHERE problema_id = ?')->execute(array($problemId));
                $_SESSION['notice'] = 'Problema eliminado.';
                redirect('?problemas=1');
            }
            $date = value('fecha_problema', 10, true);
            $parsedDate = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
            if (!$parsedDate || $parsedDate->format('Y-m-d') !== $date) {
                throw new InvalidArgumentException('La fecha del problema no es válida.');
            }
            $title = value('titulo_problema', 180, true);
            $hint = value('pista', 65535);
            $pgn = value('pgn', 2000000);
            $pgnFile = fileInput('archivo_pgn', 2000000);
            if ($pgnFile) {
                if (strtolower(pathinfo($pgnFile['name'], PATHINFO_EXTENSION)) !== 'pgn') {
                    throw new InvalidArgumentException('El archivo debe tener extensión .pgn.');
                }
                $pgn = file_get_contents($pgnFile['tmp_name']);
                if ($pgn === false) {
                    throw new RuntimeException('No se pudo leer el archivo PGN.');
                }
                $pgn = trim($pgn);
            }
            if (!$pgn || !mb_check_encoding($pgn, 'UTF-8') || strpos($pgn, "\0") !== false) {
                throw new InvalidArgumentException('El PGN debe ser texto UTF-8 válido y no estar vacío.');
            }
            try {
                if ($problemId) {
                    $query = $pdo->prepare('UPDATE problemas_dia SET fecha=?, titulo=?, pista=?, pgn=? WHERE problema_id=?');
                    $query->execute(array($date, $title, $hint, $pgn, $problemId));
                } else {
                    $query = $pdo->prepare('INSERT INTO problemas_dia (fecha, titulo, pista, pgn, creado_por) VALUES (?, ?, ?, ?, ?)');
                    $query->execute(array($date, $title, $hint, $pgn, $_SESSION['user_id']));
                    $problemId = (int) $pdo->lastInsertId();
                }
            } catch (PDOException $failure) {
                if ($failure->getCode() === '23000') {
                    throw new InvalidArgumentException('Ya existe un problema para esa fecha.');
                }
                throw $failure;
            }
            $_SESSION['notice'] = 'Problema guardado.';
            redirect('?problema=' . $problemId);
        }
        if ($action === 'save_activity') {
            $activityId = empty($_POST['id']) ? 0 : idParam($_POST['id']);
            $type = value('tipo', 30, true);
            if (!in_array($type, array('torneo', 'junta', 'partida_analizada', 'clase', 'otro'), true)) {
                throw new InvalidArgumentException('Tipo de actividad inválido.');
            }
            $title = value('titulo', 180, true);
            $description = value('descripcion', 65535);
            $location = value('ubicacion_referencial', 255);
            $start = dateValue('fecha_inicio', true);
            $end = dateValue('fecha_termino');
            $url = value('url_referencia', 1000);
            if ($end !== null && $end < $start) {
                throw new InvalidArgumentException('El término no puede ser anterior al inicio.');
            }
            if ($url !== null && (!filter_var($url, FILTER_VALIDATE_URL) || !in_array(strtolower((string) parse_url($url, PHP_URL_SCHEME)), array('http', 'https'), true))) {
                throw new InvalidArgumentException('La URL de referencia debe comenzar con http o https.');
            }
            $selectedParticipants = participantIds();
            $pdo->beginTransaction();
            if ($activityId) {
                $lock = $pdo->prepare('SELECT actividad_id FROM actividades WHERE actividad_id = ? FOR UPDATE');
                $lock->execute(array($activityId));
                if (!$lock->fetch()) {
                    throw new InvalidArgumentException('La actividad ya no existe.');
                }
            }
            $existingParticipants = array();
            if ($activityId && $selectedParticipants !== null) {
                $query = $pdo->prepare('SELECT miembro_id FROM actividad_participantes WHERE actividad_id = ?');
                $query->execute(array($activityId));
                $existingParticipants = array_map('intval', $query->fetchAll(PDO::FETCH_COLUMN));
            }
            if ($selectedParticipants !== null) {
                $newParticipants = array_values(array_diff($selectedParticipants, $existingParticipants));
                if ($newParticipants) {
                    $placeholders = implode(',', array_fill(0, count($newParticipants), '?'));
                    $query = $pdo->prepare("SELECT usuario_id FROM usuarios WHERE rol <> 'superadmin' AND usuario_id IN ($placeholders) FOR UPDATE");
                    $query->execute($newParticipants);
                    if (count($query->fetchAll(PDO::FETCH_COLUMN)) !== count($newParticipants)) {
                        throw new InvalidArgumentException('Uno o más participantes no existen o son superadministradores.');
                    }
                }
            }
            $params = array($type, $title, $description, $location, $start, $end, $url);
            if ($activityId) {
                $params[] = $activityId;
                $query = $pdo->prepare('UPDATE actividades SET tipo=?, titulo=?, descripcion=?, ubicacion_referencial=?, fecha_inicio=?, fecha_termino=?, url_referencia=? WHERE actividad_id=?');
            } else {
                $params[] = $_SESSION['user_id'];
                $query = $pdo->prepare('INSERT INTO actividades (tipo, titulo, descripcion, ubicacion_referencial, fecha_inicio, fecha_termino, url_referencia, creado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            }
            $query->execute($params);
            if (!$activityId) {
                $activityId = (int) $pdo->lastInsertId();
            }
            if ($selectedParticipants !== null) {
                $removedParticipants = array_values(array_diff($existingParticipants, $selectedParticipants));
                if ($removedParticipants) {
                    $placeholders = implode(',', array_fill(0, count($removedParticipants), '?'));
                    $remove = $pdo->prepare("DELETE FROM actividad_participantes WHERE actividad_id = ? AND miembro_id IN ($placeholders)");
                    $remove->execute(array_merge(array($activityId), $removedParticipants));
                }
                if ($newParticipants) {
                    $values = array();
                    foreach ($newParticipants as $memberId) {
                        $values[] = $activityId;
                        $values[] = $memberId;
                    }
                    $placeholders = implode(',', array_fill(0, count($newParticipants), '(?, ?)'));
                    $add = $pdo->prepare("INSERT INTO actividad_participantes (actividad_id, miembro_id) VALUES $placeholders");
                    $add->execute($values);
                }
            }
            $pdo->commit();
            $_SESSION['notice'] = 'Actividad y participantes guardados. Puedes agregar o editar sus partidas.';
            redirect('?actividad=' . $activityId);
        }
        if ($action === 'add_resource' || $action === 'delete_resource') {
            $activityId = idParam($_POST['actividad_id'] ?? '');
            requireActivity($pdo, $activityId);
            if ($action === 'delete_resource') {
                if (($_POST['confirmar'] ?? '') !== '1') {
                    throw new InvalidArgumentException('Confirma que deseas desvincular el recurso.');
                }
                $resourceId = idParam($_POST['recurso_id'] ?? '');
                $query = $pdo->prepare('DELETE FROM actividad_recursos WHERE recurso_id = ? AND actividad_id = ?');
                $query->execute(array($resourceId, $activityId));
                if (!$query->rowCount()) {
                    throw new InvalidArgumentException('El recurso ya no existe en esta actividad.');
                }
                $_SESSION['notice'] = 'Recurso desvinculado. El archivo se conserva en el servidor.';
                redirect('?actividad=' . $activityId);
            }
            $title = value('titulo_recurso', 180, true);
            $file = fileInput('recurso', 100 * 1024 * 1024);
            if (!$file) {
                throw new InvalidArgumentException('Selecciona un archivo para el recurso.');
            }
            $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
            $formats = array(
                'jpg' => array('imagen', array('image/jpeg')), 'jpeg' => array('imagen', array('image/jpeg')),
                'png' => array('imagen', array('image/png')), 'webp' => array('imagen', array('image/webp')),
                'mp3' => array('audio', array('audio/mpeg')), 'ogg' => array('audio', array('audio/ogg', 'application/ogg')),
                'wav' => array('audio', array('audio/wav', 'audio/x-wav', 'audio/vnd.wave')),
                'm4a' => array('audio', array('audio/mp4', 'video/mp4')),
                'mp4' => array('video', array('video/mp4')), 'webm' => array('video', array('video/webm', 'audio/webm')),
                'pdf' => array('documento', array('application/pdf')), 'txt' => array('documento', array('text/plain')),
                'pgn' => array('documento', array('text/plain')),
            );
            $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
            if (!isset($formats[$ext]) || !in_array($mime, $formats[$ext][1], true)) {
                throw new InvalidArgumentException('Formato no admitido o contenido incompatible con la extensión.');
            }
            if ($ext === 'txt' || $ext === 'pgn') {
                if ($file['size'] > 2 * 1024 * 1024) {
                    throw new InvalidArgumentException('Los documentos de texto no pueden superar 2 MiB.');
                }
                $text = file_get_contents($file['tmp_name']);
                if ($text === false) {
                    throw new RuntimeException('No se pudo leer el recurso subido.');
                }
                if (!mb_check_encoding($text, 'UTF-8') || strpos($text, "\0") !== false) {
                    throw new InvalidArgumentException('Los documentos de texto deben ser UTF-8 válido.');
                }
            }
            $filename = bin2hex(random_bytes(16)) . '.' . $ext;
            $path = __DIR__ . '/uploads/recursos/' . $filename;
            if (!move_uploaded_file($file['tmp_name'], $path)) {
                throw new RuntimeException('No se pudo guardar el recurso en uploads/recursos.');
            }
            try {
                $query = $pdo->prepare('INSERT INTO actividad_recursos (actividad_id, titulo, tipo, url) VALUES (?, ?, ?, ?)');
                $query->execute(array($activityId, $title, $formats[$ext][0], 'uploads/recursos/' . $filename));
            } catch (Throwable $failure) {
                if (!unlink($path)) {
                    error_log('[gambito] No se pudo retirar el recurso tras un error: ' . $path);
                }
                throw $failure;
            }
            $_SESSION['notice'] = 'Recurso publicado.';
            redirect('?actividad=' . $activityId);
        }
        if ($action === 'delete_activity') {
            if (($_POST['confirmar'] ?? '') !== '1') {
                throw new InvalidArgumentException('Confirma la eliminación de la actividad.');
            }
            $activityId = idParam($_POST['id'] ?? '');
            requireActivity($pdo, $activityId);
            $pdo->prepare('DELETE FROM actividades WHERE actividad_id = ?')->execute(array($activityId));
            $_SESSION['notice'] = 'Actividad eliminada. Sus partidas se conservaron desvinculadas.';
            redirect();
        }
        if ($action === 'save_game' || $action === 'delete_game') {
            $activityId = idParam($_POST['actividad_id'] ?? '');
            requireActivity($pdo, $activityId);
            $gameId = empty($_POST['partida_id']) ? 0 : idParam($_POST['partida_id']);
            $oldGame = $gameId ? requireGame($pdo, $activityId, $gameId) : null;
            if ($action === 'delete_game') {
                if (($_POST['confirmar'] ?? '') !== '1') {
                    throw new InvalidArgumentException('Confirma la eliminación de la partida.');
                }
                if (!$oldGame) {
                    throw new InvalidArgumentException('Partida inválida.');
                }
                $pdo->prepare('DELETE FROM partidas WHERE partida_id = ? AND actividad_id = ?')->execute(array($gameId, $activityId));
                $_SESSION['notice'] = 'Partida eliminada.';
                redirect('?actividad=' . $activityId);
            }
            $title = value('titulo_partida', 180);
            $group = value('grupo_version', 120);
            $version = value('nombre_version', 120);
            $date = dateValue('fecha_partida', true);
            $pgn = value('pgn', 2000000);
            $pgnFile = fileInput('archivo_pgn', 2000000);
            if ($pgnFile) {
                if (strtolower(pathinfo($pgnFile['name'], PATHINFO_EXTENSION)) !== 'pgn') {
                    throw new InvalidArgumentException('El archivo de partida debe tener extensión .pgn.');
                }
                $pgn = file_get_contents($pgnFile['tmp_name']);
                if ($pgn === false || !mb_check_encoding($pgn, 'UTF-8') || strpos($pgn, "\0") !== false) {
                    throw new InvalidArgumentException('El PGN debe ser texto UTF-8 válido.');
                }
                $pgn = trim($pgn);
            }
            if ($pgn === null || $pgn === '') {
                throw new InvalidArgumentException('Escribe un PGN o sube un archivo .pgn.');
            }
            $audio = fileInput('audio', 100 * 1024 * 1024);
            $audioUrl = $oldGame['url_audio'] ?? null;
            $newAudioPath = null;
            if ($audio) {
                $mime = (new finfo(FILEINFO_MIME_TYPE))->file($audio['tmp_name']);
                $types = array('audio/mpeg' => 'mp3', 'audio/ogg' => 'ogg', 'application/ogg' => 'ogg', 'audio/wav' => 'wav', 'audio/x-wav' => 'wav', 'audio/mp4' => 'm4a', 'video/mp4' => 'm4a', 'audio/webm' => 'webm', 'video/webm' => 'webm');
                if (!isset($types[$mime])) {
                    throw new InvalidArgumentException('Formato de audio no admitido. Usa MP3, OGG, WAV, M4A o WebM.');
                }
                $filename = bin2hex(random_bytes(16)) . '.' . $types[$mime];
                $newAudioPath = __DIR__ . '/uploads/audio/' . $filename;
                if (!move_uploaded_file($audio['tmp_name'], $newAudioPath)) {
                    throw new RuntimeException('No se pudo guardar el audio en uploads/audio.');
                }
                $audioUrl = 'uploads/audio/' . $filename;
            } elseif (!empty($_POST['quitar_audio'])) {
                $audioUrl = null;
            }
            try {
                if ($gameId) {
                    $query = $pdo->prepare('UPDATE partidas SET fecha=?, titulo=?, grupo_version=?, nombre_version=?, url_audio=?, pgn=? WHERE partida_id=? AND actividad_id=?');
                    $query->execute(array($date, $title, $group, $version, $audioUrl, $pgn, $gameId, $activityId));
                } else {
                    $query = $pdo->prepare('INSERT INTO partidas (fecha, titulo, grupo_version, nombre_version, url_audio, pgn, actividad_id, creado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
                    $query->execute(array($date, $title, $group, $version, $audioUrl, $pgn, $activityId, $_SESSION['user_id']));
                }
            } catch (Throwable $failure) {
                if ($newAudioPath && !unlink($newAudioPath)) {
                    error_log('[gambito] No se pudo retirar el audio tras un error: ' . $newAudioPath);
                }
                throw $failure;
            }
            $_SESSION['notice'] = 'Partida guardada.';
            redirect('?actividad=' . $activityId);
        }
        throw new InvalidArgumentException('Acción desconocida.');
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        http_response_code(405);
        header('Allow: GET, POST');
        throw new InvalidArgumentException('Método no permitido.');
    }
} catch (InvalidArgumentException $failure) {
    if ($pdo && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    $error = $failure->getMessage();
} catch (Throwable $failure) {
    if ($pdo && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[gambito] Administración: ' . $failure->getMessage());
    http_response_code(500);
    $error = 'No fue posible completar la operación. Revisa la configuración y los registros del servidor.';
}

if ($pdo && !empty($_SESSION['user_id'])) {
    try {
        if (isset($_GET['problema'])) {
            $page = 'problem';
            $problem = requireProblem($pdo, idParam($_GET['problema']));
        } elseif (isset($_GET['nuevo_problema'])) {
            $page = 'problem';
        } elseif (isset($_GET['problemas'])) {
            $page = 'problems';
            $problems = $pdo->query('SELECT problema_id, fecha, titulo FROM problemas_dia ORDER BY fecha DESC')->fetchAll();
        } elseif (isset($_GET['perfil'])) {
            $page = 'profile';
            $query = $pdo->prepare("SELECT usuario_id, username, nombre, apellidos, nombre_publico, email, url_avatar FROM usuarios WHERE usuario_id = ? AND rol = 'superadmin' AND estado = 'activo'");
            $query->execute(array($_SESSION['user_id']));
            $profile = $query->fetch();
            if (!$profile) {
                throw new InvalidArgumentException('El usuario ya no está disponible.');
            }
        } elseif (isset($_GET['miembro'])) {
            $page = 'member';
            $query = $pdo->prepare("SELECT usuario_id, username, nombre, apellidos, nombre_publico, email, estado FROM usuarios WHERE usuario_id = ? AND rol = 'miembro'");
            $query->execute(array(idParam($_GET['miembro'])));
            $member = $query->fetch();
            if (!$member) {
                throw new InvalidArgumentException('El miembro ya no existe.');
            }
        } elseif (isset($_GET['nuevo_miembro'])) {
            $page = 'member';
        } elseif (isset($_GET['miembros'])) {
            $page = 'members';
            $members = $pdo->query("SELECT usuario_id, username, nombre, apellidos, nombre_publico, estado FROM usuarios WHERE rol = 'miembro' ORDER BY COALESCE(NULLIF(nombre_publico, ''), nombre), usuario_id")->fetchAll();
        } elseif (isset($_GET['actividad'])) {
            $activityId = idParam($_GET['actividad']);
            $activity = requireActivity($pdo, $activityId);
            $page = 'activity';
            $query = $pdo->prepare('SELECT partida_id, titulo, nombre_version FROM partidas WHERE actividad_id = ? ORDER BY fecha, partida_id');
            $query->execute(array($activityId));
            $games = $query->fetchAll();
            $query = $pdo->prepare('SELECT recurso_id, titulo, tipo, url FROM actividad_recursos WHERE actividad_id = ? ORDER BY recurso_id');
            $query->execute(array($activityId));
            $resources = $query->fetchAll();
            if (isset($_GET['partida'])) {
                $game = requireGame($pdo, $activityId, idParam($_GET['partida']));
                $page = 'game';
            } elseif (isset($_GET['nueva_partida'])) {
                $page = 'game';
            }
        } elseif (isset($_GET['nueva'])) {
            $activityId = 0;
            $page = 'activity';
        } else {
            $activities = $pdo->query('SELECT actividad_id, titulo, tipo, fecha_inicio FROM actividades ORDER BY fecha_inicio DESC, actividad_id DESC')->fetchAll();
        }
        if ($page === 'activity') {
            $members = $pdo->query("SELECT usuario_id, username, nombre, apellidos, nombre_publico, url_avatar, rol
                FROM usuarios WHERE rol <> 'superadmin' ORDER BY COALESCE(NULLIF(nombre_publico, ''), nombre), usuario_id")->fetchAll();
            if ($activityId) {
                $query = $pdo->prepare("SELECT u.usuario_id, u.username, u.nombre, u.apellidos, u.nombre_publico, u.url_avatar, u.rol, ap.estado
                    FROM actividad_participantes ap JOIN usuarios u ON u.usuario_id = ap.miembro_id
                    WHERE ap.actividad_id = ? ORDER BY COALESCE(NULLIF(u.nombre_publico, ''), u.nombre), u.usuario_id");
                $query->execute(array($activityId));
                $participants = $query->fetchAll();
            }
        }
    } catch (InvalidArgumentException $failure) {
        $page = 'error';
        $error = $failure->getMessage();
    } catch (Throwable $failure) {
        $page = 'error';
        error_log('[gambito] Administración: ' . $failure->getMessage());
        http_response_code(500);
        $error = 'No fue posible cargar los datos de administración.';
    }
}

if ($error && $_SERVER['REQUEST_METHOD'] === 'POST' && !empty($_SESSION['user_id'])) {
    if (($_POST['action'] ?? '') === 'save_problem' && $page === 'problem') {
        $problem = $problem ?? array();
        foreach (array('fecha_problema' => 'fecha', 'titulo_problema' => 'titulo', 'pista' => 'pista', 'pgn' => 'pgn') as $input => $key) {
            if (isset($_POST[$input]) && is_string($_POST[$input])) {
                $problem[$key] = $_POST[$input];
            }
        }
    } elseif ((($_POST['action'] ?? '') === 'save_member' && $page === 'member') ||
        (($_POST['action'] ?? '') === 'save_profile' && $page === 'profile')) {
        $formData = $page === 'profile' ? $profile : ($member ?? array());
        foreach (array('username', 'nombre', 'apellidos', 'nombre_publico', 'email', 'estado') as $key) {
            if (isset($_POST[$key]) && is_string($_POST[$key])) {
                $formData[$key] = $_POST[$key];
            }
        }
        if ($page === 'profile') {
            $profile = $formData;
        } else {
            $member = $formData;
        }
    } elseif (($_POST['action'] ?? '') === 'save_activity' && $page === 'activity') {
        $activity = $activity ?? array();
        foreach (array('titulo', 'tipo', 'descripcion', 'ubicacion_referencial', 'fecha_inicio', 'fecha_termino', 'url_referencia') as $key) {
            if (isset($_POST[$key]) && is_string($_POST[$key])) {
                $activity[$key] = $_POST[$key];
            }
            if (($_POST['participantes_fin'] ?? '') === '1' && isset($_POST['participantes']) && is_array($_POST['participantes'])) {
                $available = array();
                foreach (array_merge($members, $participants) as $member) {
                    $available[(string) $member['usuario_id']] = $member;
                }
                $participants = array();
                foreach ($_POST['participantes'] as $memberId) {
                    if (is_scalar($memberId) && isset($available[(string) $memberId])) {
                        $participants[(string) $memberId] = $available[(string) $memberId];
                    }
                }
            } elseif (($_POST['participantes_fin'] ?? '') === '1') {
                $participants = array();
            }
        }
    } elseif (($_POST['action'] ?? '') === 'save_game' && $page === 'game') {
        $game = $game ?? array();
        foreach (array('titulo_partida' => 'titulo', 'fecha_partida' => 'fecha', 'grupo_version' => 'grupo_version', 'nombre_version' => 'nombre_version', 'pgn' => 'pgn') as $input => $key) {
            if (isset($_POST[$input]) && is_string($_POST[$input])) {
                $game[$key] = $_POST[$input];
            }
        }
    }
}

function field($row, string $key, string $default = ''): string
{
    return h($row[$key] ?? $default);
}

function dateField($row, string $key, string $default = ''): string
{
    $date = $row[$key] ?? $default;
    return h($date ? str_replace(' ', 'T', substr($date, 0, 19)) : '');
}

function memberName(array $member): string
{
    return trim($member['nombre_publico'] ?? '') ?: trim($member['nombre'] . ' ' . ($member['apellidos'] ?? ''));
}

function memberAvatar(array $member): void
{
    $name = memberName($member);
    $avatar = avatarPath($member['url_avatar'] ?? null);
    echo '<span class="participant__avatar" aria-hidden="true"><span>' . h(initials($name)) . '</span>';
    if ($avatar) {
        echo '<img src="' . h($avatar) . '" alt="">';
    }
    echo '</span>';
}
?>
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Administración — Gambito Clandestino</title>
  <link rel="icon" type="image/x-icon" href="assets/favico.ico">
  <link rel="stylesheet" href="css/style.css">
  <link rel="stylesheet" href="css/admin.css">
</head>
<body class="admin">
  <main class="admin__main">
    <?php if (!empty($_SESSION['user_id'])): ?>
    <nav class="admin__nav" aria-label="Administración">
      <a href="?miembros=1" class="admin__nav-item<?= in_array($page, array('members', 'member'), true) ? ' is-active' : '' ?>"<?= in_array($page, array('members', 'member'), true) ? ' aria-current="page"' : '' ?> title="Miembros">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/></svg><span>Miembros</span>
      </a>
      <a href="admin.php" class="admin__nav-item<?= in_array($page, array('list', 'activity', 'game'), true) ? ' is-active' : '' ?>"<?= in_array($page, array('list', 'activity', 'game'), true) ? ' aria-current="page"' : '' ?> title="Actividades">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg><span>Actividades</span>
      </a>
      <a href="?problemas=1" class="admin__nav-item<?= in_array($page, array('problems', 'problem'), true) ? ' is-active' : '' ?>"<?= in_array($page, array('problems', 'problem'), true) ? ' aria-current="page"' : '' ?> title="Problemas del día">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v5c0 4-2 6-5 6S7 13 7 9zM7 6H3v2c0 3 2 4 5 4M17 6h4v2c0 3-2 4-5 4M12 15v4M8 21h8M9 19h6"/></svg><span>Problemas</span>
      </a>
      <a href="?perfil=1" class="admin__nav-item<?= $page === 'profile' ? ' is-active' : '' ?>"<?= $page === 'profile' ? ' aria-current="page"' : '' ?> title="Preferencias">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3h4l.7 2.4 2 .8 2.2-1.2 2.8 2.8-1.2 2.2.8 2L23 13v3l-2.4.7-.8 2 1.2 2.2-2.8 2.8-2.2-1.2-2 .8L13 25h-2l-.7-2.4-2-.8-2.2 1.2-2.8-2.8 1.2-2.2-.8-2L1 15v-3l2.4-.7.8-2L3 7.1l2.8-2.8L8 5.5l2-.8z" transform="translate(0 -2)"/><circle cx="12" cy="12" r="3"/></svg><span>Preferencias</span>
      </a>
      <form method="post"><input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="logout"><button class="admin__nav-item" title="Cerrar sesión"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H4v16h6M13 8l4 4-4 4M8 12h9"/></svg><span>Salir</span></button></form>
    </nav>
    <?php endif; ?>
    <header class="admin__header">
      <a href="index.html"><img src="assets/logo.webp" alt="Gambito Clandestino" class="admin__logo"></a>
      <div><p class="admin__eyebrow">Gambito Clandestino</p><h1>La sala clandestina</h1></div>
    </header>
    <?php if ($error): ?><p class="admin__message admin__message--error" role="alert"><?= h($error) ?></p><?php endif; ?>
    <?php if ($notice): ?><p class="admin__message" role="status"><?= h($notice) ?></p><?php endif; ?>
    <?php if (empty($_SESSION['user_id'])): ?>
      <section class="admin__panel admin__login">
        <p class="admin__eyebrow">Acceso reservado</p><h2>Iniciar sesión</h2>
        <p>Solo para la administración del club.</p>
        <form method="post" class="admin__form">
          <input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="login">
          <label>Usuario<input name="usuario" maxlength="80" autocomplete="username" required></label>
          <label>Contraseña<input type="password" name="contrasena" autocomplete="current-password" required></label>
          <button class="admin__button">Entrar</button>
        </form>
        <a href="index.html">Volver a la página principal</a>
      </section>
    <?php elseif ($page === 'error'): ?>
      <a href="admin.php">Volver a las actividades</a>
    <?php elseif ($page === 'problems'): ?>
      <section class="admin__panel">
        <div class="admin__section-head"><div><p class="admin__eyebrow">Desafíos del club</p><h2>Problemas del día</h2></div><a class="admin__button" href="?nuevo_problema=1">Nuevo problema</a></div>
        <?php if (!$problems): ?><p>No hay problemas registrados.</p><?php endif; ?>
        <ul class="admin__list">
          <?php foreach ($problems as $item): ?>
          <li><div><h3><?= field($item, 'titulo') ?></h3><span><?= field($item, 'fecha') ?></span></div><a class="admin__button admin__button--quiet" href="?problema=<?= field($item, 'problema_id') ?>">Editar</a></li>
          <?php endforeach; ?>
        </ul>
      </section>
    <?php elseif ($page === 'problem'): ?>
      <section class="admin__panel">
        <a href="?problemas=1">← Todos los problemas</a>
        <h2><?= !empty($problem['problema_id']) ? 'Editar problema' : 'Nuevo problema' ?></h2>
        <form method="post" enctype="multipart/form-data" class="admin__form" data-problem-editor>
          <input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="save_problem"><input type="hidden" name="problema_id" value="<?= field($problem, 'problema_id') ?>">
          <label>Fecha en Chile<input type="date" name="fecha_problema" required value="<?= field($problem, 'fecha') ?>"></label>
          <label>Título<input name="titulo_problema" maxlength="180" required value="<?= field($problem, 'titulo') ?>"></label>
          <label>Pista opcional<textarea name="pista" maxlength="65535" rows="3"><?= field($problem, 'pista') ?></textarea></label>
          <label>PGN<textarea name="pgn" rows="12"><?= field($problem, 'pgn') ?></textarea></label>
          <label>O subir archivo PGN (UTF-8, máximo 2 MB)<input type="file" name="archivo_pgn" accept=".pgn"></label>
          <p>Usa FEN para la posición inicial; marca cada respuesta correcta con ! o !! y las erróneas con ? o ??. Para destacar la mejor con una estrella, añade {[%mejor]} después de ! o !!. La primera respuesta del rival se juega automáticamente. El archivo reemplaza el texto.</p>
          <p data-problem-error role="alert" tabindex="-1"></p>
          <noscript><p>Activa JavaScript para validar el problema antes de guardarlo.</p></noscript>
          <button class="admin__button">Guardar problema</button>
        </form>
        <?php if (!empty($problem['problema_id'])): ?><form method="post" class="admin__danger"><input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="delete_problem"><input type="hidden" name="problema_id" value="<?= field($problem, 'problema_id') ?>"><label><input type="checkbox" name="confirmar" value="1" required> Confirmo la eliminación</label><button class="admin__button admin__button--danger">Eliminar problema</button></form><?php endif; ?>
      </section>
    <?php elseif ($page === 'members'): ?>
      <section class="admin__panel">
        <div class="admin__section-head"><div><p class="admin__eyebrow">El círculo</p><h2>Miembros</h2></div><a class="admin__button" href="?nuevo_miembro=1">Nuevo miembro</a></div>
        <?php if (!$members): ?><p>No hay miembros registrados.</p><?php endif; ?>
        <ul class="admin__list">
          <?php foreach ($members as $item): ?>
          <li><div><h3><?= h(memberName($item)) ?></h3><span>@<?= field($item, 'username') ?> · <?= h(str_replace('_', ' ', $item['estado'])) ?></span></div><a class="admin__button admin__button--quiet" href="?miembro=<?= h($item['usuario_id']) ?>">Editar</a></li>
          <?php endforeach; ?>
        </ul>
      </section>
    <?php elseif ($page === 'member' || $page === 'profile'): ?>
      <?php $isProfile = $page === 'profile'; $person = $isProfile ? $profile : $member; ?>
      <section class="admin__panel">
        <?php if (!$isProfile): ?><a href="?miembros=1">← Todos los miembros</a><?php endif; ?>
        <h2><?= $isProfile ? 'Preferencias' : (!empty($member['usuario_id']) ? 'Editar miembro' : 'Nuevo miembro') ?></h2>
        <form method="post" enctype="multipart/form-data" class="admin__form">
          <input type="hidden" name="csrf" value="<?= h(csrf()) ?>">
          <input type="hidden" name="action" value="<?= $isProfile ? 'save_profile' : 'save_member' ?>">
          <?php if (!$isProfile): ?><input type="hidden" name="miembro_id" value="<?= field($member, 'usuario_id') ?>"><?php endif; ?>
          <label>Usuario<input name="username" maxlength="80" required value="<?= field($person, 'username') ?>"></label>
          <div class="admin__columns"><label>Nombre<input name="nombre" maxlength="100" required value="<?= field($person, 'nombre') ?>"></label><label>Apellidos<input name="apellidos" maxlength="120" value="<?= field($person, 'apellidos') ?>"></label></div>
          <label>Nombre público<input name="nombre_publico" maxlength="120" value="<?= field($person, 'nombre_publico') ?>"></label>
          <label>Correo electrónico<input type="email" name="email" maxlength="254" value="<?= field($person, 'email') ?>"></label>
          <?php if ($isProfile): ?>
            <?php if (avatarPath($person['url_avatar'] ?? null)): ?><p>Avatar actual: <a href="<?= h(avatarPath($person['url_avatar'])) ?>">ver imagen</a></p><label class="admin__check"><input type="checkbox" name="quitar_avatar" value="1"> Desvincular avatar</label><?php endif; ?>
            <label>Avatar (JPEG, PNG o WebP; máximo 2 MiB)<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp"></label>
          <?php else: ?>
            <label>Estado<select name="estado"><?php foreach (array('pendiente_activacion' => 'Pendiente de activación', 'activo' => 'Activo', 'inactivo' => 'Inactivo', 'suspendido' => 'Suspendido') as $key => $label): ?><option value="<?= h($key) ?>" <?= ($person['estado'] ?? 'pendiente_activacion') === $key ? 'selected' : '' ?>><?= h($label) ?></option><?php endforeach; ?></select></label>
          <?php endif; ?>
          <button class="admin__button">Guardar</button>
        </form>
      </section>
    <?php elseif ($page === 'list'): ?>
      <section class="admin__panel">
        <div class="admin__section-head"><div><p class="admin__eyebrow">Bitácora del club</p><h2>Actividades</h2></div><a class="admin__button" href="?nueva=1">Nueva actividad</a></div>
        <?php if (!$activities): ?><p>No hay actividades registradas.</p><?php endif; ?>
        <ul class="admin__list">
          <?php foreach ($activities as $item): ?>
          <li><div><h3><?= field($item, 'titulo') ?></h3><span><?= h(substr($item['fecha_inicio'], 0, 10)) ?> · <?= field($item, 'tipo') ?></span></div><a class="admin__button admin__button--quiet" href="?actividad=<?= h($item['actividad_id']) ?>">Editar</a></li>
          <?php endforeach; ?>
        </ul>
      </section>
    <?php elseif ($page === 'activity'): ?>
      <section class="admin__panel">
        <a href="admin.php">← Todas las actividades</a>
        <h2><?= $activityId ? 'Editar actividad' : 'Nueva actividad' ?></h2>
        <form method="post" class="admin__form">
          <input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="save_activity"><input type="hidden" name="id" value="<?= $activityId ? h($activityId) : '' ?>">
          <label>Título<input name="titulo" maxlength="180" required value="<?= field($activity, 'titulo') ?>"></label>
          <label>Tipo<select name="tipo"><?php foreach (array('torneo' => 'Torneo', 'junta' => 'Junta', 'partida_analizada' => 'Partida analizada', 'clase' => 'Clase', 'otro' => 'Otro') as $key => $label): ?><option value="<?= h($key) ?>" <?= ($activity['tipo'] ?? 'otro') === $key ? 'selected' : '' ?>><?= h($label) ?></option><?php endforeach; ?></select></label>
          <label>Descripción<textarea name="descripcion" rows="4" maxlength="65535"><?= field($activity, 'descripcion') ?></textarea></label>
          <label>Ubicación referencial<input name="ubicacion_referencial" maxlength="255" value="<?= field($activity, 'ubicacion_referencial') ?>"></label>
          <div class="admin__columns"><label>Inicio<input type="datetime-local" name="fecha_inicio" step="1" required value="<?= dateField($activity, 'fecha_inicio') ?>"></label><label>Término (opcional)<input type="datetime-local" name="fecha_termino" step="1" value="<?= dateField($activity, 'fecha_termino') ?>"></label></div>
          <label>URL de referencia<input type="url" name="url_referencia" maxlength="1000" value="<?= field($activity, 'url_referencia') ?>"></label>
          <div class="participants" data-participants>
            <h3>Participantes</h3>
            <p>Busca un miembro, selecciónalo y agrégalo. Los cambios se guardan junto con la actividad.</p>
            <input type="hidden" name="participantes_presentes" value="1">
            <div class="participants__search">
              <label for="participant-search">Buscar por nombre o usuario</label>
              <div class="participants__controls">
                <input id="participant-search" type="text" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="participant-options" aria-describedby="participant-help">
                <button type="button" class="admin__button admin__button--quiet" data-participant-add>Agregar</button>
              </div>
              <span id="participant-help">Usa las flechas y Enter para elegir, o selecciona un resultado y pulsa Agregar.</span>
              <ul id="participant-options" class="participants__options" role="listbox" hidden>
                <?php foreach ($members as $member): ?>
                <li role="option" id="participant-option-<?= h($member['usuario_id']) ?>" aria-selected="false"
                    data-id="<?= h($member['usuario_id']) ?>"
                    data-name="<?= h(memberName($member)) ?>"
                    data-search="<?= h(memberName($member) . ' ' . $member['nombre'] . ' ' . ($member['apellidos'] ?? '') . ' ' . $member['username']) ?>">
                  <?php memberAvatar($member); ?><span><?= h(memberName($member)) ?> <small>@<?= h($member['username']) ?></small></span>
                </li>
                <?php endforeach; ?>
              </ul>
              <p class="participants__feedback" data-participant-feedback role="status" aria-live="polite"></p>
            </div>
            <ul class="participants__selected" data-participant-selected>
              <?php foreach ($participants as $member): ?>
              <li class="participant" data-id="<?= h($member['usuario_id']) ?>">
                <input type="hidden" name="participantes[]" value="<?= h($member['usuario_id']) ?>">
                <?php memberAvatar($member); ?><span><?= h(memberName($member)) ?><?php if ($member['rol'] === 'superadmin'): ?> <small>(ya no es miembro)</small><?php endif; ?></span>
                <button type="button" class="participant__remove" aria-label="Quitar a <?= h(memberName($member)) ?>">×</button>
              </li>
              <?php endforeach; ?>
            </ul>
            <input type="hidden" name="participantes_fin" value="1">
            <noscript><p>Activa JavaScript para agregar o quitar participantes.</p></noscript>
          </div>
          <button class="admin__button">Guardar actividad</button>
        </form>
        <?php if ($activityId): ?>
          <div class="admin__section-head"><h3>Partidas y versiones</h3><a class="admin__button admin__button--quiet" href="?actividad=<?= h($activityId) ?>&amp;nueva_partida=1">Agregar partida</a></div>
          <ul class="admin__list"><?php foreach ($games as $item): ?><li><div><?= field($item, 'titulo', 'Partida') ?> · <?= field($item, 'nombre_version', 'Análisis') ?></div><a href="?actividad=<?= h($activityId) ?>&amp;partida=<?= h($item['partida_id']) ?>">Editar</a></li><?php endforeach; ?></ul>
          <?php if (!$games): ?><p>Esta actividad todavía no tiene partidas.</p><?php endif; ?>
          <div class="admin__section-head"><h3>Recursos públicos</h3></div>
          <p>Los recursos pueden descargarse desde la página principal. Al desvincularlos se conserva el archivo en el servidor.</p>
          <ul class="admin__list">
            <?php foreach ($resources as $item): ?>
            <li><div><?php if (avatarPath($item['url'])): ?><a href="<?= h(avatarPath($item['url'])) ?>" download><?= field($item, 'titulo') ?></a><?php else: ?><?= field($item, 'titulo') ?> (ruta inválida)<?php endif; ?> · <?= field($item, 'tipo') ?></div>
              <form method="post"><input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="delete_resource"><input type="hidden" name="actividad_id" value="<?= h($activityId) ?>"><input type="hidden" name="recurso_id" value="<?= field($item, 'recurso_id') ?>"><label><input type="checkbox" name="confirmar" value="1" required> Confirmar</label> <button class="admin__button admin__button--danger">Desvincular</button></form>
            </li>
            <?php endforeach; ?>
          </ul>
          <form method="post" enctype="multipart/form-data" class="admin__form">
            <input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="add_resource"><input type="hidden" name="actividad_id" value="<?= h($activityId) ?>">
            <label>Título del recurso<input name="titulo_recurso" maxlength="180" required></label>
            <label>Archivo (JPEG, PNG, WebP, MP3, OGG, WAV, M4A, MP4, WebM, PDF, TXT o PGN; máximo 100 MiB, texto 2 MiB)<input type="file" name="recurso" accept=".jpg,.jpeg,.png,.webp,.mp3,.ogg,.wav,.m4a,.mp4,.webm,.pdf,.txt,.pgn" required></label>
            <button class="admin__button admin__button--quiet">Agregar recurso</button>
          </form>
          <form method="post" class="admin__danger"><input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="delete_activity"><input type="hidden" name="id" value="<?= h($activityId) ?>"><p>Al eliminar la actividad, se borran sus participantes y sus partidas se conservan desvinculadas.</p><label><input type="checkbox" name="confirmar" value="1" required> Confirmo la eliminación</label><button class="admin__button admin__button--danger">Eliminar actividad</button></form>
        <?php endif; ?>
      </section>
    <?php else: ?>
      <section class="admin__panel">
        <a href="?actividad=<?= h($activityId) ?>">← Volver a la actividad</a>
        <h2><?= !empty($game['partida_id']) ? 'Editar partida' : 'Nueva partida' ?></h2>
        <form method="post" enctype="multipart/form-data" class="admin__form">
          <input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="save_game"><input type="hidden" name="actividad_id" value="<?= h($activityId) ?>"><input type="hidden" name="partida_id" value="<?= field($game, 'partida_id') ?>">
          <label>Título de la partida<input name="titulo_partida" maxlength="180" value="<?= field($game, 'titulo') ?>"></label>
          <label>Fecha<input type="datetime-local" name="fecha_partida" step="1" required value="<?= dateField($game, 'fecha', $activity['fecha_inicio']) ?>"></label>
          <div class="admin__columns"><label>Grupo de versiones<input name="grupo_version" maxlength="120" value="<?= field($game, 'grupo_version') ?>"></label><label>Nombre de versión<input name="nombre_version" maxlength="120" value="<?= field($game, 'nombre_version') ?>"></label></div>
          <label>PGN<textarea name="pgn" rows="12"><?= field($game, 'pgn') ?></textarea></label>
          <label>O subir archivo PGN (UTF-8, máximo 2 MB)<input type="file" name="archivo_pgn" accept=".pgn"></label>
          <p>El archivo PGN reemplaza el texto anterior. Puedes conservar varias versiones en partidas separadas.</p>
          <label>Audio público (MP3, OGG, WAV, M4A o WebM; máximo 100 MiB)<input type="file" name="audio" accept="audio/*,.m4a,.ogg,.webm"></label>
          <?php if (!empty($game['url_audio'])): ?><p>Esta partida ya tiene audio. Una nueva subida lo reemplazará.</p><label class="admin__check"><input type="checkbox" name="quitar_audio" value="1"> Desvincular el audio actual</label><?php endif; ?>
          <button class="admin__button">Guardar partida</button>
        </form>
        <?php if (!empty($game['partida_id'])): ?><form method="post" class="admin__danger"><input type="hidden" name="csrf" value="<?= h(csrf()) ?>"><input type="hidden" name="action" value="delete_game"><input type="hidden" name="actividad_id" value="<?= h($activityId) ?>"><input type="hidden" name="partida_id" value="<?= field($game, 'partida_id') ?>"><label><input type="checkbox" name="confirmar" value="1" required> Confirmo la eliminación</label><button class="admin__button admin__button--danger">Eliminar partida</button></form><?php endif; ?>
      </section>
    <?php endif; ?>
    <footer>Gambito Clandestino · Talcahuano</footer>
  </main>
<?php if ($page === 'activity' && !empty($_SESSION['user_id'])): ?><script src="js/admin-participantes.js" defer></script><?php endif; ?>
<?php if ($page === 'problem' && !empty($_SESSION['user_id'])): ?><script src="js/pgn.js" defer></script><script src="js/problema-reglas.js" defer></script><script src="js/admin-problema.js" defer></script><?php endif; ?>
</body>
</html>
