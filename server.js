const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

let cookieStore = null;

// ✅ SET COOKIES
app.post('/api/set-cookies', (req, res) => {
    cookieStore = Array.isArray(req.body) ? req.body : req.body.cookies;

    if (!Array.isArray(cookieStore)) {
        return res.status(400).json({ error: "Invalid cookie format" });
    }

    console.log(`✅ Loaded ${cookieStore.length} cookies`);
    res.json({ success: true });
});

// 🔧 COOKIE HEADER
function getCookieHeader() {
    return cookieStore
        .filter(c => c.name && c.value)
        .map(c => `${c.name}=${c.value}`)
        .join('; ');
}

// ✅ FETCH LEADS (ONLY FETCH — NO AUTO ACCEPT)
app.post('/api/fetch-leads', async (req, res) => {
    if (!cookieStore) {
        return res.status(400).json({ error: 'No cookies set' });
    }

    console.log("📋 Fetching leads...");

    try {
        const fetch = (await import('node-fetch')).default;

        const response = await fetch('https://seller.indiamart.com/lmsreact/getContactList', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': getCookieHeader(),
                'User-Agent': 'Mozilla/5.0',
                'Referer': 'https://seller.indiamart.com/messagecentre/',
                'Origin': 'https://seller.indiamart.com',
                'Accept': 'application/json, text/plain, */*'
            },
            body: JSON.stringify({
                start: 1,
                end: 25,
                type: 0,
                last_contact_date: ""
            })
        });

        const text = await response.text();

        let data;
        try {
            data = JSON.parse(text);
        } catch {
            console.error("❌ Not JSON (login expired)");
            return res.status(500).json({ error: "Session expired / blocked" });
        }

        if (data.code === 200 && data.result) {
            console.log(`✅ Got ${data.result.length} leads`);
            res.json({ success: true, leads: data.result });
        } else {
            res.status(400).json({ error: 'Failed', details: data });
        }

    } catch (err) {
        console.error("❌ ERROR:", err.message);
        res.status(500).json({ error: err.message });
    }
});

// ✅ ACCEPT LEAD (ONLY WHEN FRONTEND CALLS)
app.post('/api/accept-lead', async (req, res) => {
    if (!cookieStore) {
        return res.status(400).json({ error: 'No cookies set' });
    }

    const { im_contact_id, message } = req.body;

    if (!im_contact_id) {
        return res.status(400).json({ error: 'Missing contact id' });
    }

    try {
        const fetch = (await import('node-fetch')).default;

        const response = await fetch('https://seller.indiamart.com/lmsreact/sendReply', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': getCookieHeader(),
                'User-Agent': 'Mozilla/5.0',
                'Referer': 'https://seller.indiamart.com/messagecentre/',
                'Origin': 'https://seller.indiamart.com',
                'Accept': 'application/json, text/plain, */*'
            },
            body: JSON.stringify({
                im_contact_id,
                message: message || "Thank you for your inquiry."
            })
        });

        const text = await response.text();

        let data;
        try {
            data = JSON.parse(text);
        } catch {
            console.log("⚠️ HTML response (blocked)");
            return res.status(500).json({ error: "Blocked / Not JSON" });
        }

        if (data.code === 200 || response.ok) {
            console.log(`✅ Accepted: ${im_contact_id}`);
            res.json({ success: true });
        } else {
            res.status(400).json({ error: 'Failed', details: data });
        }

    } catch (err) {
        console.error("❌ ERROR:", err.message);
        res.status(500).json({ error: err.message });
    }
    app.get("/", (req, res) => {
  res.send("IndiaMART Backend Running 🚀");
});
});

// START SERVER
app.listen(3000, '0.0.0.0', () => {
    console.log('🚀 Server running on http://localhost:3000');
});
