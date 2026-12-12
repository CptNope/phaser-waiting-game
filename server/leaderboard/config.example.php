<?php
// Copy to config.php (never commit config.php) and fill in.
return [
    // MySQL on Cloudways: the application's database credentials (Application
    // Management → Access Details). Or SQLite: 'sqlite:' . __DIR__ . '/scores.sqlite'
    // (then keep the file out of the web root or deny it in .htaccess).
    'dsn' => 'mysql:host=localhost;dbname=YOUR_DB;charset=utf8mb4',
    'user' => 'YOUR_DB_USER',
    'pass' => 'YOUR_DB_PASSWORD',
    // A long random string; it salts the IP hashes used for rate limiting.
    'salt' => 'change-me-to-something-long-and-random',
    // Where the game is played (exact origins, no trailing slash).
    'origins' => [
        'https://cptnope.github.io',
        'https://html-classic.itch.zone',
        'https://jeremyanderson.tech',
    ],
];
