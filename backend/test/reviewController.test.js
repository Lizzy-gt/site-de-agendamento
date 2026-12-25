const test = require('node:test');
const assert = require('node:assert/strict');
const reviewModel = require('../models/reviewModel');
const {
    createReview,
    getAdminReviewPhoto,
    getApprovedReviewPhoto,
    listAdminReviews,
    updateReviewApproval
} = require('../controllers/reviewController');

function response() {
    return {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
        sendFile(filePath, callback) {
            this.filePath = filePath;
            callback(null);
            return this;
        }
    };
}

test('lists all reviews for the administrator, including pending ones', async () => {
    const originalListForAdmin = reviewModel.listForAdmin;
    const reviews = [{
        id: 12,
        customer_name: 'Cliente Exemplo',
        rating: 5,
        comment: 'Atendimento ótimo!',
        approved: false
    }];
    reviewModel.listForAdmin = async () => reviews;

    try {
        const res = response();
        await listAdminReviews({}, res);

        assert.deepEqual(res.body, reviews);
    } finally {
        reviewModel.listForAdmin = originalListForAdmin;
    }
});

test('does not expose a pending review photo through the public route', async () => {
    const originalGetPhotoPath = reviewModel.getPhotoPath;
    let approvedOnly;
    reviewModel.getPhotoPath = async (id, requireApproval) => {
        approvedOnly = requireApproval;
        return null;
    };

    try {
        const res = response();
        await getApprovedReviewPhoto({ params: { id: '12' } }, res, error => {
            throw error;
        });

        assert.equal(approvedOnly, true);
        assert.equal(res.statusCode, 404);
    } finally {
        reviewModel.getPhotoPath = originalGetPhotoPath;
    }
});

test('allows an authenticated administrator to load a pending review photo', async () => {
    const originalGetPhotoPath = reviewModel.getPhotoPath;
    let approvedOnly;
    reviewModel.getPhotoPath = async (id, requireApproval) => {
        approvedOnly = requireApproval;
        return 'review-photo.png';
    };

    try {
        const res = response();
        await getAdminReviewPhoto({ params: { id: '12' } }, res, error => {
            throw error;
        });

        assert.equal(approvedOnly, false);
        assert.match(res.filePath, /uploads[\\/]reviews[\\/]review-photo\.png$/);
    } finally {
        reviewModel.getPhotoPath = originalGetPhotoPath;
    }
});

test('accepts a review without an appointment or phone and leaves it pending', async () => {
    const originalCreate = reviewModel.create;
    let savedReview;
    reviewModel.create = async review => {
        savedReview = review;
        return { insertId: 12 };
    };

    try {
        const res = response();
        await createReview({
            body: {
                name: ' Cliente Exemplo ',
                rating: '5',
                comment: '  Atendimento ótimo!  ',
                approved: true
            }
        }, res);

        assert.deepEqual(savedReview, {
            customerName: 'Cliente Exemplo',
            photoPath: null,
            rating: 5,
            comment: 'Atendimento ótimo!'
        });
        assert.equal(res.statusCode, 201);
        assert.deepEqual(res.body, { id: 12, approved: false });
    } finally {
        reviewModel.create = originalCreate;
    }
});

test('rejects invalid review content', async () => {
    const invalidBodies = [
        { rating: 5, comment: 'Comentário válido.' },
        { name: 'Cliente Exemplo', rating: 6, comment: 'Comentário válido.' },
        { name: 'Cliente Exemplo', rating: 5, comment: '   ' }
    ];

    for (const body of invalidBodies) {
        const res = response();
        await createReview({ body }, res);

        assert.equal(res.statusCode, 400);
        assert.deepEqual(res.body, { error: 'Dados da avaliação inválidos.' });
    }
});

test('updates review approval through the administrator handler', async () => {
    const originalUpdateApproval = reviewModel.updateApproval;
    let updated;
    reviewModel.updateApproval = async (id, approved) => {
        updated = { id, approved };
        return true;
    };

    try {
        const res = response();
        await updateReviewApproval({
            params: { id: '12' },
            body: { approved: true }
        }, res);

        assert.deepEqual(updated, { id: 12, approved: true });
        assert.deepEqual(res.body, { id: 12, approved: true });
    } finally {
        reviewModel.updateApproval = originalUpdateApproval;
    }
});
