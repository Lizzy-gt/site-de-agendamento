const pool = require('../config/database');

async function listApproved() {
    const [reviews] = await pool.execute(
        `SELECT r.id, r.rating, r.comment, r.created_at, r.customer_name,
                (r.photo_path IS NOT NULL) AS has_photo
         FROM reviews r
         WHERE r.approved = TRUE
         ORDER BY r.created_at DESC
         LIMIT 100`
    );
    const [summary] = await pool.execute(
        'SELECT COUNT(*) AS total, COALESCE(AVG(rating), 0) AS average FROM reviews WHERE approved = TRUE'
    );
    return {
        reviews,
        total: summary[0].total,
        average: Number(summary[0].average)
    };
}

async function listForAdmin() {
    const [reviews] = await pool.execute(
        `SELECT r.id, r.rating, r.comment, r.created_at, r.approved, r.customer_name,
                (r.photo_path IS NOT NULL) AS has_photo
         FROM reviews r
         ORDER BY r.created_at DESC`
    );
    return reviews;
}

async function create({ customerName, rating, comment, photoPath }) {
    const [result] = await pool.execute(
        'INSERT INTO reviews (appointment_id, customer_name, photo_path, rating, comment, approved) VALUES (NULL, ?, ?, ?, ?, FALSE)',
        [customerName, photoPath, rating, comment]
    );
    return result;
}

async function getPhotoPath(id, approvedOnly) {
    const [rows] = await pool.execute(
        `SELECT photo_path
         FROM reviews
         WHERE id = ? AND photo_path IS NOT NULL
           AND (? = FALSE OR approved = TRUE)`,
        [id, approvedOnly]
    );
    return rows.length ? rows[0].photo_path : null;
}

async function updateApproval(id, approved) {
    const [result] = await pool.execute('UPDATE reviews SET approved = ? WHERE id = ?', [approved, id]);
    if (result.affectedRows) return true;
    const [rows] = await pool.execute('SELECT id FROM reviews WHERE id = ?', [id]);
    return rows.length > 0;
}

module.exports = { create, getPhotoPath, listApproved, listForAdmin, updateApproval };
