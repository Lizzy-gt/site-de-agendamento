const multer = require('multer');

const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const invalidFileTypeCode = 'INVALID_REVIEW_PHOTO_TYPE';

const parseReviewPhoto = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 3 },
    fileFilter(req, file, callback) {
        if (!allowedMimeTypes.has(file.mimetype)) {
            const error = new Error('Envie uma foto JPEG, PNG ou WebP.');
            error.code = invalidFileTypeCode;
            return callback(error);
        }
        callback(null, true);
    }
}).single('photo');

function uploadReviewPhoto(req, res, next) {
    parseReviewPhoto(req, res, error => {
        if (!error) return next();
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({ error: 'A foto deve ter no máximo 5 MB.' });
        }
        if (error instanceof multer.MulterError) {
            return res.status(400).json({ error: 'Os dados enviados para a foto são inválidos.' });
        }
        if (error.code === invalidFileTypeCode) {
            return res.status(400).json({ error: error.message });
        }
        return next(error);
    });
}

module.exports = uploadReviewPhoto;
