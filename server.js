
        const express = require('express');
const app = express();

// Middleware to parse JSON body
app.use(express.json());

// ======================
// ROOT ROUTE
// ======================
app.get("/", (req, res) => {
    res.send("IndiaMART Backend Running 🚀");
});

// ======================
// MAIN API ROUTE - IndiaMART Message Send
// ======================
app.post("/send-message", async (req, res) => {
    try {
        const { im_contact_id, message } = req.body;

        // Basic validation
        if (!im_contact_id) {
            return res.status(400).json({ 
                error: "im_contact_id is required" 
            });
        }

        // Your ngify call
        const response = await ngify({
            im_contact_id,
            message: message || "Thank you for your inquiry."
        });

        const text = await response.text();

        let data;
        try {
            data = JSON.parse(text);
        } catch {
            console.log("⚠️ HTML response (blocked)");
            return res.status(500).json({ 
                error: "Blocked / Not JSON response" 
            });
        }

        if (data.code === 200 || response.ok) {
            console.log(`✅ Accepted: ${im_contact_id}`);
            return res.json({ success: true });
        } else {
            return res.status(400).json({ 
                error: 'Failed', 
                details: data 
            });
        }

    } catch (err) {
        console.error("❌ ERROR:", err.message);
        res.status(500).json({ 
            error: err.message 
        });
    }
});

// ======================
// START SERVER
// ======================
const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
