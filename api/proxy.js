export default async function handler(req, res) {
    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        return res.status(200).end();
    }

    res.setHeader('Access-Control-Allow-Origin', '*');

    try {
        const authHeader = req.headers['authorization'] || '';
        const contentType = req.headers['content-type'] || 'application/json';

        let targetBase = req.headers['x-target-url'] || '';

        if (!targetBase) {
            const key = authHeader.replace('Bearer ', '');
            if (key.startsWith('sk-ant')) {
                targetBase = 'https://api.anthropic.com';
            } else if (key.startsWith('sk-')) {
                targetBase = 'https://api.openai.com';
            } else {
                targetBase = 'https://api.deepseek.com';
            }
        }

        const targetUrl = targetBase.replace(/\/+$/, '') + '/v1/chat/completions';

        const headers = {
            'Content-Type': contentType,
            'Authorization': authHeader
        };

        if (targetBase.includes('anthropic')) {
            const apiKey = authHeader.replace('Bearer ', '');
            delete headers['Authorization'];
            headers['x-api-key'] = apiKey;
            headers['anthropic-version'] = '2023-06-01';

            const anthropicUrl = 'https://api.anthropic.com/v1/messages';
            const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
            const anthropicBody = {
                model: body.model || 'claude-sonnet-4-20250514',
                max_tokens: body.max_tokens || 4000,
                messages: body.messages.filter(m => m.role !== 'system'),
                system: (body.messages.find(m => m.role === 'system') || {}).content || '',
                temperature: body.temperature || 0.3
            };

            const response = await fetch(anthropicUrl, {
                method: 'POST',
                headers: headers,
                body: JSON.stringify(anthropicBody)
            });

            const data = await response.json();

            if (data.content && data.content[0]) {
                return res.status(200).json({
                    choices: [{
                        message: {
                            role: 'assistant',
                            content: data.content[0].text
                        }
                    }]
                });
            }
            return res.status(response.status).json(data);
        }

        const response = await fetch(targetUrl, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(typeof req.body === 'string' ? JSON.parse(req.body) : req.body)
        });

        const data = await response.json();
        return res.status(response.status).json(data);

    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
}
