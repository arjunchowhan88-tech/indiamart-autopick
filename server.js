const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Multi-client support: clientId => { cookies, isAutoRunning, intervalId, settings }
const clients = new Map();

// ✅ SET COOKIES (Multi Client)
app.post('/api/set-cookies', (req, res) => {
    const { clientId, cookies } = req.body;

    if (!clientId || !Array.isArray(cookies)) {
        return res.status(400).json({ error: "clientId and cookies array required" });
    }

    clients.set(clientId, {
        cookies: cookies.filter(c => c.name && c.value),
        isAutoRunning: false,
        intervalId: null,
        settings: { 
            intervalMs: 45000,           // default 45 seconds
            defaultMessage: "Thank you for your inquiry. We will get back to you shortly.",
            randomDelayMin: 8000,       // 8-20 sec random delay
            randomDelayMax: 20000
        }
    });

    console.log(`✅ Client ${clientId} - Loaded ${cookies.length} cookies`);
    res.json({ success: true, message: "Cookies saved" });
});

// Get client data
function getClient(clientId) {
    return clients.get(clientId);
}

// Cookie Header
function getCookieHeader(client) {
    if (!client || !client.cookies) return '';
    return client.cookies
        .map(c => `${c.name}=${c.value}`)
        .join('; ');
}

// Reusable Fetch with Proxy support (future mein proxy add kar sakte ho)
async function makeRequest(url, body, clientId) {
    const client = getClient(clientId);
    if (!client) throw new Error("Client not found");

    const fetch = (await import('node-fetch')).default;

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': getCookieHeader(client),
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Referer': 'https://seller.indiamart.com/messagecentre/',
            'Origin': 'https://seller.indiamart.com',
            'Accept': 'application/json, text/plain, */*'
        },
        body: JSON.stringify(body)
    });

    const text = await response.text();
    try {
        return JSON.parse(text);
    } catch {
        throw new Error("Not JSON - Session expired or blocked");
    }
}

// ✅ FETCH LEADS
app.post('/api/fetch-leads', async (req, res) => {
    const { clientId } = req.body;
    const client = getClient(clientId);

    if (!client) return res.status(400).json({ error: 'Client not found' });

    try {
        const data = await makeRequest(
            'https://seller.indiamart.com/lmsreact/getContactList',
            { start: 1, end: 50, type: 0, last_contact_date: "" },
            clientId
        );

        if (data.code === 200 && data.result) {
            console.log(`✅ Client ${clientId} - Got ${data.result.length} leads`);
            res.json({ success: true, leads: data.result });
        } else {
            res.status(400).json({ error: 'Failed', details: data });
        }
    } catch (err) {
        console.error(`❌ Client ${clientId} Fetch Error:`, err.message);
        res.status(500).json({ error: err.message });
    }
});

// Accept Lead Function (reusable)
async function acceptSingleLead(clientId, im_contact_id, message) {
    const client = getClient(clientId);
    if (!client) throw new Error("Client not found");

    // Random human-like delay
    const delay = Math.floor(Math.random() * 
        (client.settings.randomDelayMax - client.settings.randomDelayMin)) + 
        client.settings.randomDelayMin;

    await new Promise(resolve => setTimeout(resolve, delay));

    const data = await makeRequest(
        'https://seller.indiamart.com/lmsreact/sendReply',
        { 
            im_contact_id, 
            message: message || client.settings.defaultMessage 
        },
        clientId
    );

    if (data.code === 200) {
        console.log(`✅ Client ${clientId} - Auto Accepted: ${im_contact_id}`);
        return true;
    }
    return false;
}

// ✅ ACCEPT LEAD (Manual)
app.post('/api/accept-lead', async (req, res) => {
    const { clientId, im_contact_id, message } = req.body;

    if (!clientId || !im_contact_id) {
        return res.status(400).json({ error: 'Missing clientId or contact id' });
    }

    try {
        const success = await acceptSingleLead(clientId, im_contact_id, message);
        res.json({ success });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 🚀 AUTO MODE START
app.post('/api/auto-start', (req, res) => {
    const { clientId, intervalMs, defaultMessage } = req.body;
    const client = getClient(clientId);

    if (!client) return res.status(400).json({ error: 'Client not found' });
    if (client.isAutoRunning) return res.json({ message: "Already running" });

    if (intervalMs) client.settings.intervalMs = intervalMs;
    if (defaultMessage) client.settings.defaultMessage = defaultMessage;

    client.isAutoRunning = true;

    client.intervalId = setInterval(async () => {
        try {
            const data = await makeRequest(
                'https://seller.indiamart.com/lmsreact/getContactList',
                { start: 1, end: 50, type: 0, last_contact_date: "" },
                clientId
            );

            if (data.code === 200 && data.result && data.result.length > 0) {
                for (const lead of data.result) {
                    // Simple filter - sirf new/unreplied leads (apne hisaab se adjust kar lena)
                    if (!lead.replied && lead.status !== 'accepted') {
                        await acceptSingleLead(clientId, lead.im_contact_id);
                    }
                }
            }
        } catch (err) {
            console.error(`Auto Error for ${clientId}:`, err.message);
            // Agar session expired ho to auto stop kar sakte ho
        }
    }, client.settings.intervalMs);

    console.log(`🚀 Auto Mode Started for Client: ${clientId}`);
    res.json({ success: true, message: "Auto accept started" });
});

// ⛔ AUTO MODE STOP
app.post('/api/auto-stop', (req, res) => {
    const { clientId } = req.body;
    const client = getClient(clientId);

    if (client && client.isAutoRunning) {
        clearInterval(client.intervalId);
        client.isAutoRunning = false;
        console.log(`⛔ Auto Mode Stopped for Client: ${clientId}`);
    }

    res.json({ success: true });
});

// Server Start
app.listen(3000, '0.0.0.0', () => {
    console.log('🚀 IndiaMart Auto Service Running on http://localhost:3000');
    console.log('Ready for multiple premium clients!');
});
