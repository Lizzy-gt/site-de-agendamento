(() => {
    const meta = document.querySelector('meta[name="api-base-url"]');
    const apiBase = meta && meta.content.trim().replace(/\/+$/, '');
    if (!apiBase) throw new Error('Configure a URL da API em meta[name="api-base-url"].');

    window.apiUrl = path => `${apiBase}/${path.replace(/^\/+/, '')}`;
    window.apiRequest = async (path, { method = 'GET', body, token } = {}) => {
        const headers = { Accept: 'application/json' };
        const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
        if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';
        if (token) headers.Authorization = `Bearer ${token}`;

        const response = await fetch(window.apiUrl(path), {
            method,
            headers,
            body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body)
        });

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('application/json') && !contentType.includes('+json')) {
            const message = response.status === 404
                ? `Rota da API não encontrada (HTTP ${response.status}).`
                : `A API retornou uma resposta não JSON (HTTP ${response.status}).`;
            const error = new Error(message);
            error.status = response.status;
            throw error;
        }

        const result = await response.json();
        if (!response.ok) {
            const error = new Error(result.error || 'A solicitação à API falhou.');
            error.status = response.status;
            throw error;
        }
        return result;
    };
})();
