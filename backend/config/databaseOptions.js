const fs = require('node:fs');
const { X509Certificate } = require('node:crypto');
const net = require('node:net');
const path = require('node:path');
const tls = require('node:tls');

// Referência estática para que o empacotamento da função na Vercel inclua a pasta certs.
const bundledCertsDirectory = path.join(__dirname, '..', 'certs');

function createDatabaseOptions(env = process.env, backendRoot = path.resolve(__dirname, '..')) {
    const required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
    const missing = required.filter(name => !env[name] || !env[name].trim());

    if (missing.length) {
        throw new Error(`Configure as variáveis MySQL obrigatórias: ${missing.join(', ')}.`);
    }

    if (env.DB_SSL !== 'true') {
        throw new Error('DB_SSL=true é obrigatório.');
    }

    const sslMode = env.DB_SSL_MODE || 'VERIFY_IDENTITY';
    if (!['VERIFY_IDENTITY', 'VERIFY_CA'].includes(sslMode)) {
        throw new Error('DB_SSL_MODE deve ser VERIFY_IDENTITY ou VERIFY_CA.');
    }

    if (!env.DB_SSL_CA || !env.DB_SSL_CA.trim()) {
        throw new Error('Configure DB_SSL_CA no arquivo .env.');
    }

    const host = env.DB_HOST.trim();
    const isLoopback = host.toLowerCase() === 'localhost'
        || host === '127.0.0.1'
        || host === '::1';

    if (sslMode === 'VERIFY_IDENTITY' && net.isIP(host)) {
        throw new Error('DB_HOST deve ser um hostname presente no certificado TLS, não um endereço IP.');
    }
    if (sslMode === 'VERIFY_CA' && !isLoopback) {
        throw new Error('DB_SSL_MODE=VERIFY_CA só pode ser usado com um host local.');
    }

    const port = Number(env.DB_PORT || 3306);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('DB_PORT deve ser um número entre 1 e 65535.');
    }

    const caValue = env.DB_SSL_CA.trim();
    const isInlinePem = caValue.startsWith('-----BEGIN');
    // Provedores com certificado público (TiDB Cloud, PlanetScale etc.) usam as CAs embutidas no Node.
    const usesSystemCertificates = caValue.toLowerCase() === 'system';

    let ca;
    try {
        if (usesSystemCertificates) {
            ca = Buffer.from(tls.rootCertificates.join('\n'), 'utf8');
        } else if (isInlinePem) {
            ca = Buffer.from(caValue.replace(/\\n/g, '\n'), 'utf8');
        } else {
            const caPath = path.isAbsolute(caValue) ? caValue : path.resolve(backendRoot, caValue);
            if (!fs.existsSync(caPath) || !fs.statSync(caPath).isFile()) {
                throw new Error();
            }
            ca = fs.readFileSync(caPath);
        }
        if (!ca.length) {
            throw new Error();
        }

        const certificates = ca.toString('utf8').match(
            /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g
        ) || [];
        const containsCertificateAuthority = certificates.some(pem => {
            try {
                return new X509Certificate(pem).ca;
            } catch {
                return false;
            }
        });

        if (!containsCertificateAuthority) {
            throw new Error();
        }

        tls.createSecureContext({ ca });
    } catch {
        throw new Error('DB_SSL_CA deve conter um certificado CA PEM válido ou apontar para um arquivo CA PEM existente e legível.');
    }

    return {
        host,
        port,
        database: env.DB_NAME,
        user: env.DB_USER,
        password: env.DB_PASSWORD,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        timezone: 'Z',
        ssl: {
            ca,
            rejectUnauthorized: true,
            verifyIdentity: sslMode === 'VERIFY_IDENTITY'
        }
    };
}

module.exports = createDatabaseOptions;
