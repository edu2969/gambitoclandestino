<?php

// Detectar si es entorno local o producción
$isLocal = (
    php_uname('n') === gethostname() && 
    (strpos($_SERVER['HTTP_HOST'] ?? '', 'localhost') === 0 || 
     strpos($_SERVER['HTTP_HOST'] ?? '', '127.0.0.1') === 0)
) || getenv('APP_ENV') === 'local';

// Determinar ruta del archivo de configuración
if ($isLocal) {
    // Entorno local: usar archivo de configuración local
    $privateConfigPath = __DIR__ . '/database.local.php';
} else {
    // Producción: usar variable de entorno o ruta por defecto
    $privateConfigPath = __DIR__ . '/../../config/database.php';
}

if (!is_file($privateConfigPath) || !is_readable($privateConfigPath)) {
    throw new RuntimeException('No se puede leer el archivo privado de configuración de base de datos: ' . $privateConfigPath);
}

// Validar permisos solo en producción en sistemas Unix
if (!$isLocal && DIRECTORY_SEPARATOR !== '\\') {
    $permissions = fileperms($privateConfigPath);
    if ($permissions === false || ($permissions & 0077) !== 0) {
        throw new RuntimeException('El archivo privado de configuración debe tener permisos 0600.');
    }
}

$config = require $privateConfigPath;
$requiredKeys = array('host', 'database', 'username', 'password', 'charset');

if (!is_array($config)) {
    throw new RuntimeException('El archivo privado de configuración debe devolver un arreglo.');
}

foreach ($requiredKeys as $key) {
    if (!isset($config[$key]) || !is_string($config[$key]) ||
        ($config[$key] === '' && !($isLocal && $key === 'password'))) {
        throw new RuntimeException('Falta el valor requerido "' . $key . '" en la configuración privada.');
    }
}

$dsn = 'mysql:host=' . $config['host']
    . ';dbname=' . $config['database']
    . ';charset=' . $config['charset'];

return new PDO($dsn, $config['username'], $config['password'], array(
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
));
