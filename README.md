# IndiaMART Lead Auto-Accept

Automatically accept leads from IndiaMART based on medicine/product filters and country selection.

## Features

- 💊 Medicine/Product Name Filter (Multiple keywords supported)
- 🌍 Country-based Lead Filtering (USA, UK, Australia, Canada, Germany, France, India, Japan, Singapore, UAE)
- 📊 Real-time Statistics Dashboard
- 🔄 Auto-accept Leads with Configurable Intervals
- 💾 Persistent Configuration Storage
- 🔐 Cookie-based Authentication
- 📱 Responsive Design

## Prerequisites

Before running this application, make sure you have:

- **Node.js** (v14 or higher) - [Download here](https://nodejs.org/)
- **npm** (comes with Node.js)
- A modern web browser (Chrome, Firefox, Edge)

## Installation Steps

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd indiamart-autopick
```

### 2. Install Dependencies

```bash
npm install
```

This will install:
- express
- cors
- node-fetch

### 3. Start the Server

```bash
node server.js
```

You should see:
```
Server running on http://0.0.0.0:3000
Access from Windows browser: http://172.21.136.254:3000
```

### 4. Open in Browser

Open your web browser and go to:
- **http://localhost:3000** (if running natively on Windows/Mac/Linux)
- **http://127.0.0.1:3000** (alternative)

#### If using WSL (Windows Subsystem for Linux):

1. Get your WSL IP address:
   ```bash
   hostname -I
   ```
   
2. Use that IP in your Windows browser:
   ```
   http://<your-wsl-ip>:3000
   ```

## Configuration

### 1. Export IndiaMART Cookies

To use this application, you need to export your IndiaMART session cookies:

1. Open [IndiaMART](https://my.indiamart.com/) and log in
2. Open Browser Developer Tools (F12)
3. Go to **Application** tab → **Cookies** → `indiamart.com`
4. Use a browser extension or manually create a JSON file with this format:

```json
[
  {
    "name": "cookie_name",
    "value": "cookie_value",
    "domain": ".indiamart.com"
  }
]
```

### 2. Upload Cookies in the App

1. Click on **"Upload IndiaMART Cookies (JSON)"**
2. Select your cookie JSON file
3. Add **Medicine/Product Keywords** (e.g., "Paracetamol", "Aspirin") - Add multiple keywords as needed
4. Select **Countries** you want to accept leads from (select multiple)
5. Set the **Check Interval** (minimum: 10 seconds, default: 30 seconds)
6. Enable/disable **"Auto-accept leads automatically"** checkbox
7. Click **"Save Configuration"**

### 3. Start Auto-Accept

Click the green **"Start"** button to begin auto-accepting leads that match your filters.

## Usage

### Medicine Filter
- Add multiple medicine/product keywords (e.g., "Paracetamol", "Aspirin", "Ibuprofen")
- Type keyword and press Enter or click "Add"
- Only leads containing ANY of your specified keywords will be accepted
- Remove keywords by clicking the ✕ button on each tag

### Country Filter
- Select one or more countries from the checkbox list
- Only leads from your selected countries will be accepted
- Supports aliases (e.g., USA = US = United States)

### Both Filters Must Match
A lead will only be auto-accepted if it matches BOTH:
- At least one medicine/product keyword
- One of the selected countries

## Features Guide

### Statistics Dashboard
- **Total Leads**: All leads processed
- **Accepted**: Leads that matched filters and were accepted
- **Failed**: Leads that didn't match filters or failed to accept
- **Last Check**: Timestamp of the last check

### Recent Activity
View all processed leads with:
- Customer name and company
- Product/subject
- Country with flag icon
- Contact details (mobile, email)
- Timestamp
- Status (Accepted/Failed)
- Detailed reason for acceptance or rejection

### Data Management
- **Clear Data**: Removes all stored leads and statistics
- **Settings Toggle**: Click ⚙️ icon to show/hide configuration panel
- Configuration is automatically saved to browser storage

## Troubleshooting

### Server not accessible from browser

**For WSL users:**
1. Make sure the server is running
2. Use your WSL IP address instead of localhost
3. Check Windows Firewall settings

**For Windows users:**
1. Make sure no other application is using port 3000
2. Try `http://127.0.0.1:3000` instead of `localhost`

### Cookies not working
- Make sure your cookies are valid and not expired
- Re-export fresh cookies from IndiaMART
- Ensure the JSON format is correct (array of cookie objects)

### No leads appearing
- The application fetches real leads from IndiaMART using your cookies
- Make sure your cookies are valid and not expired
- Check that you have leads available in your IndiaMART account
- Verify the check interval and wait for the next check cycle
- Review your filters - they might be too restrictive

### Leads not being accepted
- Verify that leads match BOTH medicine keywords AND country filters
- Check the "Recent Activity" section for rejection reasons
- Ensure "Auto-accept leads automatically" is enabled in settings

## Development

### Project Structure

```
indiamart-autopick/
├── public/
│   └── index.html          # Frontend React application
├── server.js               # Express server
├── package.json           # Dependencies
└── README.md             # This file
```

### Technologies Used

- **Frontend**: React 18, TailwindCSS
- **Backend**: Node.js, Express
- **Storage**: LocalStorage (browser)

## Scripts

```bash
# Start the server
node server.js

# Install dependencies
npm install
```

## Port Configuration

The application runs on port **3000** by default. To change:

1. Edit `server.js`
2. Change the port number in `app.listen(3000, ...)`
3. Restart the server

## License

MIT

## Support

For issues or questions, please create an issue in the repository.

## API Integration

The application integrates with IndiaMART's official API:
- **Endpoint**: `https://seller.indiamart.com/lmsreact/getContactList`
- **Authentication**: Cookie-based session authentication
- **Method**: POST with pagination support
- Fetches up to 25 leads per request

---

**Note**: Ensure your IndiaMART cookies are kept secure and not shared publicly. Rotate cookies regularly for security.
