<?php
/**
 * Waiting Game: Daily Challenge leaderboard.
 *
 * One small PHP file for any PHP host (built for a Cloudways PHP app).
 *
 *   GET  ?date=YYYY-MM-DD            → { date, count, top: [{ rank, name, score, served, angry, combo }] }
 *   POST { date, name, score, served, angry, combo }
 *                                    → { ok, rank, best, count, top }
 *
 * Each name keeps its best score per day. Scores are checked for plausible
 * ranges, names are cleaned, and each IP (stored only as a salted hash) can
 * post at most RATE_LIMIT times a day. The game runs in the browser, so a
 * determined player could still post a made-up score: this is a friendly
 * board, not a tournament.
 *
 * Settings come from config.php (copy config.example.php).
 */
declare(strict_types=1);

$config = require __DIR__ . '/config.php';
const RATE_LIMIT = 30;     // posts per IP per day
const TOP = 10;

// ---- CORS: only the game's own origins may call this.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, $config['origins'], true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Max-Age: 86400');
}
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') { http_response_code(204); exit; }

function out(int $code, array $body): void {
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function db(array $config): PDO {
    $pdo = new PDO($config['dsn'], $config['user'] ?? null, $config['pass'] ?? null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('CREATE TABLE IF NOT EXISTS daily_scores (
        day CHAR(10) NOT NULL,
        name VARCHAR(16) NOT NULL,
        score INTEGER NOT NULL,
        served INTEGER NOT NULL,
        angry INTEGER NOT NULL,
        combo INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (day, name)
    )');
    $pdo->exec('CREATE TABLE IF NOT EXISTS daily_posts (
        day CHAR(10) NOT NULL,
        ip_hash CHAR(64) NOT NULL,
        posts INTEGER NOT NULL,
        PRIMARY KEY (day, ip_hash)
    )');
    return $pdo;
}

/** A Daily Challenge date: today, yesterday or tomorrow in UTC (time zones). */
function validDate(string $d): bool {
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d)) return false;
    $t = strtotime($d . ' 00:00:00 UTC');
    return $t !== false && abs($t - strtotime(gmdate('Y-m-d') . ' 00:00:00 UTC')) <= 86400;
}

/** Letters, digits, spaces, _ and -; 2-16 of them. */
function cleanName(string $n): ?string {
    $n = trim(preg_replace('/\s+/u', ' ', $n) ?? '');
    $n = preg_replace('/[^\p{L}\p{N} _\-]/u', '', $n) ?? '';
    $n = mb_substr($n, 0, 16);
    return mb_strlen($n) >= 2 ? $n : null;
}

function top(PDO $pdo, string $day): array {
    $q = $pdo->prepare('SELECT name, score, served, angry, combo FROM daily_scores WHERE day = ? ORDER BY score DESC, updated_at ASC LIMIT ' . TOP);
    $q->execute([$day]);
    $rows = $q->fetchAll();
    foreach ($rows as $i => &$r) { $r = ['rank' => $i + 1] + array_map(fn($v) => is_numeric($v) ? (int)$v : $v, $r); }
    return $rows;
}

function count_for(PDO $pdo, string $day): int {
    $q = $pdo->prepare('SELECT COUNT(*) FROM daily_scores WHERE day = ?');
    $q->execute([$day]);
    return (int)$q->fetchColumn();
}

try {
    $pdo = db($config);

    if ($method === 'GET') {
        $day = (string)($_GET['date'] ?? gmdate('Y-m-d'));
        if (!validDate($day)) out(400, ['error' => 'bad date']);
        out(200, ['date' => $day, 'count' => count_for($pdo, $day), 'top' => top($pdo, $day)]);
    }

    if ($method !== 'POST') out(405, ['error' => 'method']);
    $raw = file_get_contents('php://input', false, null, 0, 2048);
    $in = json_decode($raw ?: '', true);
    if (!is_array($in)) out(400, ['error' => 'bad json']);

    $day = (string)($in['date'] ?? '');
    $name = cleanName((string)($in['name'] ?? ''));
    $score = filter_var($in['score'] ?? null, FILTER_VALIDATE_INT);
    $served = filter_var($in['served'] ?? null, FILTER_VALIDATE_INT);
    $angry = filter_var($in['angry'] ?? 0, FILTER_VALIDATE_INT);
    $combo = filter_var($in['combo'] ?? 0, FILTER_VALIDATE_INT);
    if (!validDate($day)) out(400, ['error' => 'bad date']);
    if ($name === null) out(400, ['error' => 'bad name']);
    // Plausible for one Daily Challenge shift.
    if ($score === false || $served === false || $angry === false || $combo === false
        || $score < 0 || $score > 20000 || $served < 0 || $served > 300 || $angry < 0 || $angry > 300
        || $combo < 0 || $combo > 500 || $score > 120 * max(1, $served)) {
        out(400, ['error' => 'implausible score']);
    }

    // Rate limit by a salted hash of the IP (the IP itself is never stored).
    $ipHash = hash('sha256', $config['salt'] . '|' . ($_SERVER['REMOTE_ADDR'] ?? ''));
    $pdo->beginTransaction();
    $q = $pdo->prepare('SELECT posts FROM daily_posts WHERE day = ? AND ip_hash = ?');
    $q->execute([$day, $ipHash]);
    $posts = (int)($q->fetchColumn() ?: 0);
    if ($posts >= RATE_LIMIT) { $pdo->rollBack(); out(429, ['error' => 'too many posts today']); }
    $pdo->prepare($posts ? 'UPDATE daily_posts SET posts = posts + 1 WHERE day = ? AND ip_hash = ?'
                         : 'INSERT INTO daily_posts (day, ip_hash, posts) VALUES (?, ?, 1)')->execute([$day, $ipHash]);

    // Keep each name's best score for the day.
    $q = $pdo->prepare('SELECT score FROM daily_scores WHERE day = ? AND name = ?');
    $q->execute([$day, $name]);
    $prev = $q->fetchColumn();
    if ($prev === false) {
        $pdo->prepare('INSERT INTO daily_scores (day, name, score, served, angry, combo, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([$day, $name, $score, $served, $angry, $combo, time()]);
    } elseif ($score > (int)$prev) {
        $pdo->prepare('UPDATE daily_scores SET score = ?, served = ?, angry = ?, combo = ?, updated_at = ? WHERE day = ? AND name = ?')
            ->execute([$score, $served, $angry, $combo, time(), $day, $name]);
    }
    $pdo->commit();

    $best = max($score, $prev === false ? 0 : (int)$prev);
    $q = $pdo->prepare('SELECT COUNT(*) FROM daily_scores WHERE day = ? AND score > ?');
    $q->execute([$day, $best]);
    $rank = (int)$q->fetchColumn() + 1;
    out(200, ['ok' => true, 'rank' => $rank, 'best' => $best, 'count' => count_for($pdo, $day), 'top' => top($pdo, $day)]);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    error_log('leaderboard: ' . $e->getMessage());
    out(500, ['error' => 'server']);
}
