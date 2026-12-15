<?php
declare(strict_types=1);

if (($argv[1] ?? '') === '--request') {
    $_SERVER['REQUEST_METHOD'] = $argv[3];
    $_GET = array('scope' => 'problem', 'id' => $argv[4]);
    $_POST = $_GET;
    $_COOKIE = array();
    if ($argv[5] === 'accepted') $_COOKIE['gc_cookie_consent_v2'] = 'accepted';
    if ($argv[6] === 'visited') $_COOKIE['gc_visit_problem_' . $argv[4]] = '1';
    require $argv[2];
    exit;
}

$root = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'gambito-visitas-' . bin2hex(random_bytes(8));
$apiDir = $root . DIRECTORY_SEPARATOR . 'api';
$configDir = $root . DIRECTORY_SEPARATOR . 'config';
$api = $apiDir . DIRECTORY_SEPARATOR . 'visitas.php';
$config = $configDir . DIRECTORY_SEPARATOR . 'database.php';
$database = $root . DIRECTORY_SEPARATOR . 'test.sqlite';
if (!mkdir($apiDir, 0700, true) || !mkdir($configDir, 0700)) {
    throw new RuntimeException('No se pudo preparar el directorio de prueba.');
}

try {
    if (!copy(__DIR__ . '/../api/visitas.php', $api)) {
        throw new RuntimeException('No se pudo copiar la API de prueba.');
    }
    $stub = <<<'PHP'
<?php
class TestDatabase {
    private $pdo;
    public function __construct() {
        $this->pdo = new PDO('sqlite:' . getenv('TEST_VISIT_DATABASE'));
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    }
    public function prepare($sql) {
        $sql = str_replace('ON DUPLICATE KEY UPDATE total = total + 1',
            'ON CONFLICT(clave) DO UPDATE SET total = total + 1', $sql);
        $sql = str_replace('ON DUPLICATE KEY UPDATE total = total',
            'ON CONFLICT(clave) DO NOTHING', $sql);
        return $this->pdo->prepare($sql);
    }
}
return new TestDatabase();
PHP;
    if (file_put_contents($config, $stub) === false) throw new RuntimeException('No se pudo crear la configuración de prueba.');
    $pdo = new PDO('sqlite:' . $database);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->exec('CREATE TABLE problemas_dia (problema_id INTEGER PRIMARY KEY, fecha TEXT NOT NULL)');
    $pdo->exec("INSERT INTO problemas_dia VALUES (1, '2025-01-01'), (2, '2026-01-01')");
    $pdo->exec('CREATE TABLE contadores_visitas (clave TEXT PRIMARY KEY, total INTEGER NOT NULL)');
    $pdo = null;
    putenv('TEST_VISIT_DATABASE=' . $database);

    $request = function (string $method, string $id, string $consent, string $visited) use ($api): array {
        $pipes = array();
        $process = proc_open(array(PHP_BINARY, __FILE__, '--request', $api, $method, $id, $consent, $visited),
            array(0 => array('pipe', 'r'), 1 => array('pipe', 'w'), 2 => array('pipe', 'w')), $pipes);
        if (!is_resource($process)) throw new RuntimeException('No se pudo iniciar la solicitud de prueba.');
        fclose($pipes[0]);
        $output = stream_get_contents($pipes[1]);
        $error = stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        if (proc_close($process) !== 0) throw new RuntimeException('Falló la solicitud de prueba: ' . $error);
        $result = json_decode($output, true);
        if (!is_array($result)) throw new RuntimeException('Respuesta inválida: ' . $output . ' ' . $error);
        return $result;
    };
    $expect = function ($actual, $expected): void {
        if ($actual !== $expected) throw new RuntimeException('Resultado inesperado: ' . json_encode($actual));
    };
    $expect($request('GET', '1', 'none', 'none'), array('total' => '0'));
    $expect($request('POST', '1', 'none', 'none'), array('error' => 'Se necesita consentimiento para contar la visita.'));
    $expect($request('POST', '1', 'accepted', 'none'), array('total' => '1'));
    $expect($request('POST', '1', 'accepted', 'visited'), array('total' => '1'));
    $expect($request('POST', '1', 'accepted', 'none'), array('total' => '2'));
    $expect($request('GET', '2', 'none', 'none'), array('total' => '0'));
    $expect($request('POST', '2', 'accepted', 'visited'), array('total' => '1'));
    $expect($request('POST', '2', 'accepted', 'visited'), array('total' => '1'));
    $expect($request('GET', '999', 'none', 'none'), array('error' => 'El problema no existe.'));
    echo "OK: visitas de problemas anteriores y consentimiento\n";
} finally {
    putenv('TEST_VISIT_DATABASE');
    foreach (array($api, $config, $database) as $file) {
        if (is_file($file) && !unlink($file)) throw new RuntimeException('No se pudo retirar el archivo de prueba.');
    }
    foreach (array($apiDir, $configDir, $root) as $directory) {
        if (!rmdir($directory)) throw new RuntimeException('No se pudo retirar el directorio de prueba.');
    }
}
