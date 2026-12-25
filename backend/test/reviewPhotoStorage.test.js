const test = require('node:test');
const assert = require('node:assert/strict');
const { detectReviewPhotoExtension } = require('../utils/reviewPhotoStorage');

test('detects supported review photo formats from their signatures', () => {
    assert.equal(detectReviewPhotoExtension({
        mimetype: 'image/jpeg',
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00])
    }), 'jpg');
    assert.equal(detectReviewPhotoExtension({
        mimetype: 'image/png',
        buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    }), 'png');
    assert.equal(detectReviewPhotoExtension({
        mimetype: 'image/webp',
        buffer: Buffer.from('RIFF0000WEBP')
    }), 'webp');
});

test('rejects review photos whose content does not match their claimed MIME type', () => {
    assert.equal(detectReviewPhotoExtension({
        mimetype: 'image/png',
        buffer: Buffer.from('<script>alert(1)</script>')
    }), null);
});
