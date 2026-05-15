const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const COOKIE_STORE_PATH = path.join(__dirname, 'cookies.json');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Multi-client support
const clients = new Map();

// ✅ SET COOKIES
app.post('/api/set-cookies', (req, res) => {
    const { clientId, cookies } = req.body;

    if (!clientId || !Array.isArray(cookies)) {
        return res.status(400).json({ error: "clientId and cookies array required" });
    }

    const validCookies = cookies.filter(c => c && c.name && c.value != null);
    if (validCookies.length === 0) {
        return res.status(400).json({ error: "No valid cookies provided" });
    }

    clients.set(clientId, {
        cookies: validCookies,
        isAutoRunning: false,
        intervalId: null,
        settings: { 
            intervalMs: 45000,           
            defaultMessage: "Thank you for your inquiry. We will get back to you shortly.",
            randomDelayMin: 8000,       
            randomDelayMax: 20000
        }
    });

    try {
        fs.writeFileSync(COOKIE_STORE_PATH, JSON.stringify(validCookies, null, 2), 'utf8');
        console.log(`💾 Cookies for ${clientId} saved`);
    } catch (err) {
        console.error(`❌ Failed to save cookies:`, err);
    }

    console.log(`✅ Client ${clientId} - Loaded ${validCookies.length} cookies`);
    res.json({ success: true, message: "Cookies saved successfully" });
});

// Get client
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

// Improved makeRequest
async function makeRequest(url, body, clientId) {
    const client = getClient(clientId);
    if (!client) throw new Error("Client not found");

    const fetch = (await import('node-fetch')).default;

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Cookie': getCookieHeader(client),
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
            'Referer': 'https://seller.indiamart.com/messagecentre/',
            'Origin': 'https://seller.indiamart.com',
            'Accept': 'application/json, text/plain, */*',
            'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify(body)
    });

    const text = await response.text();
    try {
        return JSON.parse(text);
    } catch (e) {
        console.error("Non-JSON Response:", text.substring(0, 400));
        throw new Error("Session expired or request blocked");
    }
}

// ✅ UPDATED - Correct Accept Lead Function
async function acceptSingleLead(clientId, im_contact_id, message = null) {
    const client = getClient(clientId);
    if (!client) throw new Error("Client not found");

    // Random delay to look human
    const delay = Math.floor(Math.random() * 
        (client.settings.randomDelayMax - client.settings.randomDelayMin)) + 
        client.settings.randomDelayMin;

    await new Promise(resolve => setTimeout(resolve, delay));

    try {
        const data = await makeRequest(
            'https://seller.indiamart.com/lmsreact/acceptEnquiry',   // ← Correct Endpoint
            { 
                im_contact_id: im_contact_id,
                action: "accept",
                message: message || client.settings.defaultMessage
            },
            clientId
        );

        if (data.code === 200 || (data.message && data.message.toLowerCase().includes("success"))) {
            console.log(`✅ Lead Accepted: ${im_contact_id}`);
            return true;
        } else {
            console.log(`❌ Accept Failed for ${im_contact_id}:`, data);
            return false;
        }
    } catch (err) {
        console.error(`❌ Accept Error ${im_contact_id}:`, err.message);
        return false;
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

        res.json({ 
            success: true, 
            leads: data.result || [],
            total: data.result ? data.result.length : 0 
        });
    } catch (err) {
        console.error(`Fetch Error:`, err.message);
        res.status(500).json({ error: err.message });
    }
});

// ✅ MANUAL ACCEPT
app.post('/api/accept-lead', async (req, res) => {
    const { clientId, im_contact_id, message } = req.body;

    if (!clientId || !im_contact_id) {
        return res.status(400).json({ error: 'Missing clientId or im_contact_id' });
    }

    const success = await acceptSingleLead(clientId, im_contact_id, message);
    res.json({ success });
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

            if (data.code === 200 && data.result?.length > 0) {
                for (const lead of data.result) {
                    // Skip already replied or accepted leads
                    if (lead.replied || lead.status?.toLowerCase() === "accepted") {
                        continue;
                    }

                    await acceptSingleLead(clientId, lead.im_contact_id);
                }
            }
        } catch (err) {
            console.error(`Auto Error ${clientId}:`, err.message);
        }
    }, client.settings.intervalMs);

    console.log(`🚀 Auto Mode Started for ${clientId}`);
    res.json({ success: true, message: "Auto accept started" });
});

// ⛔ AUTO STOP
app.post('/api/auto-stop', (req, res) => {
    const { clientId } = req.body;
    const client = getClient(clientId);

    if (client?.isAutoRunning) {
        clearInterval(client.intervalId);
        client.isAutoRunning = false;
        console.log(`⛔ Auto Mode Stopped for ${clientId}`);
    }

    res.json({ success: true });
});

// Server Start
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
