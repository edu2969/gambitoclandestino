<?php
declare(strict_types=1);

$root = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'gambito-config-' . bin2hex(random_bytes(8));
$publicConfig = $root . DIRECTORY_SEPARATOR . 'public_html' . DIRECTORY_SEPARATOR . 'config';
$privateConfig = $root . DIRECTORY_SEPARATOR . 'private';
if (!mkdir($publicConfig, 0700, true) || !mkdir($privateConfig, 0700)) {
    throw new RuntimeException('No se pudo crear el directorio de prueba.');
}

$connector = $publicConfig . DIRECTORY_SEPARATOR . 'database.php';
$local = $publicConfig . DIRECTORY_SEPARATOR . 'database.local.php';
$private = $privateConfig . DIRECTORY_SEPARATOR . 'database.php';

try {
    if (!copy(__DIR__ . '/../config/database.php', $connector) ||
        file_put_contents($local, "<?php return array('host' => 'localhost');") === false ||
        file_put_contents($private, "<?php return 'not-an-array';") === false ||
        !chmod($private, 0600)) {
        throw new RuntimeException('No se pudo preparar la configuración de prueba.');
    }

    $check = function (string $host, string $environment, string $expected) use ($connector): void {
        $_SERVER['HTTP_HOST'] = $host;
        putenv('APP_ENV=' . $environment);
        try {
            require $connector;
        } catch (RuntimeException $error) {
            if (strpos($error->getMessage(), $expected) !== false) {
                return;
            }
            throw $error;
        }
        throw new RuntimeException('La configuración de prueba debió producir un error de validación.');
    };

    $check('gambito.example', 'production', 'devolver un arreglo');
    $check('localhost:8000', 'production', '"database"');
    $check('gambito.example', 'local', '"database"');
    echo "OK: rutas de configuración de producción y local\n";
} finally {
    putenv('APP_ENV');
    foreach (array($connector, $local, $private) as $file) {
        if (is_file($file) && !unlink($file)) {
            throw new RuntimeException('No se pudo retirar el archivo de prueba.');
        }
    }
    foreach (array($publicConfig, dirname($publicConfig), $privateConfig, $root) as $directory) {
        if (!rmdir($directory)) {
            throw new RuntimeException('No se pudo retirar el directorio de prueba.');
        }
    }
}
