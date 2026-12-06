# Configuración de Base de Datos

## Descripción

El sistema detecta automáticamente si está en entorno local o producción y carga las credenciales correspondientes.

## Entorno Local (XAMPP)

Cuando se ejecuta en local (hostname=localhost o 127.0.0.1), el sistema usa el archivo `config/database.local.php` que contiene las credenciales de XAMPP:

- **Host**: localhost
- **Usuario**: root
- **Contraseña**: (vacío)
- **Base de datos**: gambitoc_mydb

**Ubicación**: `config/database.local.php`

La contraseña puede estar vacía en el entorno local; en producción debe ser no vacía.

## Entorno de Producción

En producción, el sistema busca la configuración en `../../private/database.php`,
fuera del directorio público del sitio.

La estructura esperada es `public_html/config/database.php` para el conector
del proyecto y `private/database.php` al mismo nivel que `public_html` para
las credenciales. Son archivos distintos; no sobrescribas el archivo privado
al desplegar el sitio.

La configuración de producción debe devolver un arreglo con las siguientes claves:
```php
<?php
return array(
    'host' => 'hostname',
    'database' => 'nombre_base_datos',
    'username' => 'usuario',
    'password' => 'contraseña',
    'charset' => 'utf8mb4',
);
```

**Requerimientos en Producción**:
- PHP 7.3 o posterior, con PDO MySQL, mbstring y fileinfo; usa una versión
  de PHP con soporte vigente.
- El archivo debe tener permisos `0600` (Unix/Linux)
- El archivo debe contener solo código PHP válido
- Debe devolver un arreglo con todas las claves requeridas

## Detección de Entorno

El sistema detecta el entorno local cuando:
- El hostname coincide con `gethostname()` Y el HTTP_HOST contiene "localhost" o "127.0.0.1"
- O la variable de entorno `APP_ENV` está establecida a "local"

## Seguridad

- Los archivos de configuración están protegidos por `.htaccess` para evitar acceso directo
- En producción, se valida que el archivo tenga permisos 0600 (solo lectura/escritura del propietario)
- Las contraseñas no se almacenan en el repositorio Git
- Mantén el archivo de credenciales de producción fuera del directorio público.

## Administración

Para habilitar el acceso de superadministradores y conocer los permisos SQL,
la migración y los requisitos de subida, consulta la sección «Administración»
de `LEEME.txt`. No se crea una contraseña inicial automáticamente.
