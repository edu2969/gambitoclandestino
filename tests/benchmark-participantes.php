<?php
declare(strict_types=1);

putenv('APP_ENV=local');
$db = require __DIR__ . '/../config/database.php';
$db->exec('CREATE TEMPORARY TABLE benchmark_gambito (actividad_id BIGINT UNSIGNED NOT NULL, miembro_id BIGINT UNSIGNED NOT NULL, PRIMARY KEY (actividad_id, miembro_id)) ENGINE=InnoDB');
$times = array('individual' => array(), 'lote' => array());

for ($run = 0; $run < 30; $run++) {
    foreach (($run % 2 ? array('lote', 'individual') : array('individual', 'lote')) as $method) {
        $db->exec('DELETE FROM benchmark_gambito');
        $db->beginTransaction();
        try {
            $start = hrtime(true);
            if ($method === 'individual') {
                $query = $db->prepare('INSERT INTO benchmark_gambito VALUES (?, ?)');
                for ($i = 1; $i <= 200; $i++) {
                    $query->execute(array(1, $i));
                }
            } else {
                $query = $db->prepare('INSERT INTO benchmark_gambito VALUES ' . implode(',', array_fill(0, 200, '(?, ?)')));
                $values = array();
                for ($i = 1; $i <= 200; $i++) {
                    $values[] = 1;
                    $values[] = $i;
                }
                $query->execute($values);
            }
            $times[$method][] = (hrtime(true) - $start) / 1000000;
            if ((int) $db->query('SELECT COUNT(*) FROM benchmark_gambito')->fetchColumn() !== 200) {
                throw new RuntimeException('La cantidad de participantes insertados no coincide.');
            }
        } finally {
            $db->rollBack();
        }
    }
}
foreach ($times as $method => $samples) {
    sort($samples);
    printf("%s: mediana %.3f ms (30 rondas, 200 participantes)\n", $method, ($samples[14] + $samples[15]) / 2);
}
