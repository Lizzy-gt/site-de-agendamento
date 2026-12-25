const {
    deleteReviewPhoto,
    detectReviewPhotoExtension,
    resolveReviewPhotoPath,
    saveReviewPhoto
} = require('../utils/reviewPhotoStorage');
const reviewModel = require('../models/reviewModel');

async function listReviews(req, res) {
    res.json(await reviewModel.listApproved());
}

async function listAdminReviews(req, res) {
    res.json(await reviewModel.listForAdmin());
}

async function createReview(req, res) {
    const { name: rawName, rating: rawRating, comment: rawComment } = req.body || {};
    const customerName = typeof rawName === 'string' ? rawName.trim() : '';
    const comment = typeof rawComment === 'string' ? rawComment.trim() : '';
    const rating = typeof rawRating === 'number'
        ? rawRating
        : typeof rawRating === 'string' && /^[1-5]$/.test(rawRating)
            ? Number(rawRating)
            : NaN;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5
        || customerName.length < 2 || customerName.length > 160
        || !comment || comment.length > 2000) {
        return res.status(400).json({ error: 'Dados da avaliação inválidos.' });
    }
    let photoPath = null;
    if (req.file) {
        const extension = detectReviewPhotoExtension(req.file);
        if (!extension) {
            return res.status(400).json({ error: 'A foto precisa ser uma imagem JPEG, PNG ou WebP válida.' });
        }
        photoPath = await saveReviewPhoto(req.file.buffer, extension);
    }

    try {
        const result = await reviewModel.create({ customerName, rating, comment, photoPath });
        return res.status(201).json({ id: result.insertId, approved: false });
    } catch (error) {
        if (photoPath) {
            try {
                await deleteReviewPhoto(photoPath);
            } catch (cleanupError) {
                if (cleanupError.code !== 'ENOENT') {
                    console.error('Não foi possível remover a foto de uma avaliação não registrada.', cleanupError.code || cleanupError.message);
                }
            }
        }
        throw error;
    }
}

async function sendReviewPhoto(req, res, next, approvedOnly) {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: 'Avaliação inválida.' });
    }
    const photoPath = await reviewModel.getPhotoPath(id, approvedOnly);
    if (!photoPath) return res.status(404).json({ error: 'Foto da avaliação não encontrada.' });

    return res.sendFile(resolveReviewPhotoPath(photoPath), error => {
        if (!error) return;
        if (error.code === 'ENOENT' && !res.headersSent) {
            return res.status(404).json({ error: 'Foto da avaliação não encontrada.' });
        }
        return next(error);
    });
}

async function getApprovedReviewPhoto(req, res, next) {
    return sendReviewPhoto(req, res, next, true);
}

async function getAdminReviewPhoto(req, res, next) {
    return sendReviewPhoto(req, res, next, false);
}

async function updateReviewApproval(req, res) {
    const id = Number(req.params.id);
    const { approved } = req.body || {};
    if (!Number.isInteger(id) || id < 1 || typeof approved !== 'boolean') {
        return res.status(400).json({ error: 'Avaliação ou estado de aprovação inválido.' });
    }
    if (!await reviewModel.updateApproval(id, approved)) {
        return res.status(404).json({ error: 'Avaliação não encontrada.' });
    }
    res.json({ id, approved });
}

module.exports = {
    createReview,
    getAdminReviewPhoto,
    getApprovedReviewPhoto,
    listAdminReviews,
    listReviews,
    updateReviewApproval
};
