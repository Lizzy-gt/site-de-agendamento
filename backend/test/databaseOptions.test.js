const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const tls = require('node:tls');
const test = require('node:test');

const createDatabaseOptions = require('../config/databaseOptions');

function createFixture() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'heloisa-db-tls-'));
    const certDirectory = path.join(root, 'certs');
    fs.mkdirSync(certDirectory);
    fs.writeFileSync(path.join(certDirectory, 'ca.pem'), tls.rootCertificates[0]);
    return root;
}

function validEnvironment() {
    return {
        DB_HOST: 'localhost',
        DB_PORT: '3306',
        DB_NAME: 'heloisa_beauty_studio',
        DB_USER: 'test_user',
        DB_PASSWORD: 'test_password',
        DB_SSL: 'true',
        DB_SSL_CA: './certs/ca.pem'
    };
}

test('loads a relative CA and enables certificate and hostname validation', () => {
    const root = createFixture();

    try {
        const options = createDatabaseOptions(validEnvironment(), root);
        assert.deepEqual(options.ssl.ca, fs.readFileSync(path.join(root, 'certs', 'ca.pem')));
        assert.equal(options.ssl.rejectUnauthorized, true);
        assert.equal(options.ssl.verifyIdentity, true);
        assert.equal(options.host, 'localhost');
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test('uses the Node.js public root certificates when DB_SSL_CA=system', () => {
    const env = validEnvironment();
    env.DB_HOST = 'gateway01.ap-northeast-1.prod.aws.tidbcloud.com';
    env.DB_SSL_CA = 'system';

    const options = createDatabaseOptions(env);
    assert.equal(options.ssl.ca.toString('utf8'), tls.rootCertificates.join('\n'));
    assert.equal(options.ssl.rejectUnauthorized, true);
    assert.equal(options.ssl.verifyIdentity, true);
});

test('rejects disabled TLS and missing CA configuration', () => {
    const root = createFixture();

    try {
        const env = validEnvironment();
        env.DB_SSL = 'false';
        assert.throws(() => createDatabaseOptions(env, root), /DB_SSL=true/);

        env.DB_SSL = 'true';
        env.DB_SSL_CA = '';
        assert.throws(() => createDatabaseOptions(env, root), /DB_SSL_CA/);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test('rejects IP addresses so hostname verification cannot be bypassed', () => {
    const root = createFixture();

    try {
        const env = validEnvironment();
        env.DB_HOST = '127.0.0.1';
        assert.throws(() => createDatabaseOptions(env, root), /hostname presente no certificado/);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test('allows CA-only verification on loopback while still requiring a trusted CA', () => {
    const root = createFixture();

    try {
        const env = validEnvironment();
        env.DB_SSL_MODE = 'VERIFY_CA';
        env.DB_HOST = '127.0.0.1';
        const options = createDatabaseOptions(env, root);

        assert.equal(options.ssl.rejectUnauthorized, true);
        assert.equal(options.ssl.verifyIdentity, false);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test('rejects CA-only verification for remote hosts', () => {
    const root = createFixture();

    try {
        const env = validEnvironment();
        env.DB_SSL_MODE = 'VERIFY_CA';
        env.DB_HOST = 'db.example.com';
        assert.throws(() => createDatabaseOptions(env, root), /só pode ser usado com um host local/);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test('rejects missing and invalid CA files', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'heloisa-db-tls-'));

    try {
        assert.throws(() => createDatabaseOptions(validEnvironment(), root), /CA PEM/);

        fs.mkdirSync(path.join(root, 'certs'));
        fs.writeFileSync(path.join(root, 'certs', 'ca.pem'), 'not a certificate');
        assert.throws(() => createDatabaseOptions(validEnvironment(), root), /CA PEM/);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});
