const pool = require('../config/database');

async function findActiveByUsername(username) {
    const [rows] = await pool.execute(
        'SELECT id, username, password_hash FROM administrators WHERE username = ? AND active = TRUE LIMIT 1',
        [username]
    );
    return rows[0] || null;
}

async function upsert(username, passwordHash) {
    await pool.execute(
        `INSERT INTO administrators (username, password_hash, active)
         VALUES (?, ?, TRUE)
         ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), active = TRUE`,
        [username, passwordHash]
    );
}

module.exports = { findActiveByUsername, upsert };
