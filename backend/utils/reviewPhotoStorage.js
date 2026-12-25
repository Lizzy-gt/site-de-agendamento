const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const reviewPhotoDirectory = path.resolve(__dirname, '..', 'uploads', 'reviews');

function detectReviewPhotoExtension(file) {
    const { buffer, mimetype } = file;
    if (!Buffer.isBuffer(buffer)) return null;

    if (mimetype === 'image/jpeg'
        && buffer.length >= 3
        && buffer[0] === 0xff
        && buffer[1] === 0xd8
        && buffer[2] === 0xff) {
        return 'jpg';
    }
    if (mimetype === 'image/png'
        && buffer.length >= 8
        && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
        return 'png';
    }
    if (mimetype === 'image/webp'
        && buffer.length >= 12
        && buffer.toString('ascii', 0, 4) === 'RIFF'
        && buffer.toString('ascii', 8, 12) === 'WEBP') {
        return 'webp';
    }
    return null;
}

async function saveReviewPhoto(buffer, extension) {
    await fs.mkdir(reviewPhotoDirectory, { recursive: true });
    const fileName = `${randomUUID()}.${extension}`;
    await fs.writeFile(path.join(reviewPhotoDirectory, fileName), buffer, { flag: 'wx' });
    return fileName;
}

async function deleteReviewPhoto(fileName) {
    await fs.unlink(resolveReviewPhotoPath(fileName));
}

function resolveReviewPhotoPath(fileName) {
    if (typeof fileName !== 'string' || path.basename(fileName) !== fileName) {
        throw new Error('O caminho da foto da avaliação armazenado é inválido.');
    }
    if (!['.jpg', '.png', '.webp'].includes(path.extname(fileName).toLowerCase())) {
        throw new Error('O formato da foto da avaliação armazenada é inválido.');
    }
    return path.join(reviewPhotoDirectory, fileName);
}

module.exports = {
    deleteReviewPhoto,
    detectReviewPhotoExtension,
    resolveReviewPhotoPath,
    saveReviewPhoto
};
