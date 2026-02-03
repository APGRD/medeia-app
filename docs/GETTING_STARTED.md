# Getting Started

How to get the APGRD MedEIA web application running in a development environment.
For production deployment, see below.

## READ FIRST: Important Security Note
This is a prototype application and is not intended for public use. It was developed for deployment in a secure environment and does NOT currently provide any authentication checks for calls to Express API endpoints.
This will be addressed in a future release.

## Prerequisites

For browsing XML transcriptions:
- Node.js v18+ installed
- Java installed (for eXist-db)
- ffmpeg installed
- eXist-db installed (see BACKEND_SETUP.md)

For browsing recordings using WISE
- separate instance of WISE running with pre-processed audio-visual material 
- WISE API settings configured in `.env`

**N.B.** Setting up of WISE is not covered in this document – see WISE repo for details. The following instructions cover eXist-db and transcriptions only. 

## Step 1: Install NPM Dependencies

```bash
# Install Vue app dependencies
# Start in directory apgrd_medeia (root directory of app)
npm install

# Install Express server dependencies
npm server:install
```
Check:
- Vue dependencies installed (check `node_modules/` exists)
- Server dependencies installed (check `server/node_modules/` exists)

## Step 2: Configure eXist-db

### Start eXist-db
```bash
/path/to/exist-db/bin/startup.sh
```

Check:
- eXist-db started successfully
- Can access http://localhost:8088
- Can log in to dashboard

### Deploy MedEIA eXist-db Package
1. Open http://localhost:8088/exist/apps/dashboard
2. Go to Package Manager
3. Upload `medeia-existdb/medeia-1.0.0.xar` (See BACKEND_SETUP.md for details of `.xar` creation)

Check:
- Package uploaded successfully
- Can access http://localhost:8088/exist/apps/medeia
- API returns JSON response

## Step 3: Configure Express Server

Edit `server/.env`:

```env
PORT=3000
NODE_ENV=development
EXISTDB_BASE_URL=http://localhost:8088/exist/apps/medeia
EXISTDB_USERNAME=<your-existdb-username-here>
EXISTDB_PASSWORD=<your-existdb-password-here>
CORS_ORIGIN=http://localhost:5174
LOG_LEVEL=info
```

## Step 4: Configure Vue App

Configure `.env` (root directory):

```env
# API Configuration - Points to Express middleware server
VITE_API_BASE_URL=http://localhost:3000

# WISE API Configuration
VITE_WISE_API_TARGET=<YOUR WISE SERVER URL>
VITE_WISE_API_PATH_REWRITE=<YOUR WISE SERVER APP PATH>
VITE_WISE_API_USERNAME=<YOUR WISE USERNAME>
VITE_WISE_API_PASSWORD=<YOUR WISE PASSWORD>
```

## Step 5: Start All Services

### Terminal 1: eXist-db
```bash
/path/to/exist-db/bin/startup.sh
```

Check:
- eXist-db running
- No errors in console
- http://localhost:8088 accessible

### Terminal 2: Express Server
```bash
npm run dev:server
```

Expected output:
```
╔════════════════════════════════════════════╗
║   APGRD MedEIA Express Server              ║
╚════════════════════════════════════════════╝

Server running on: http://localhost:3000
```

### Terminal 3: Vue Dev Server
```bash
npm run dev
```

Expected output:
```
VITE v7.2.4  ready in 500 ms

➜  Local:   http://localhost:5174/
```

## Step 6: Verify Setup

### Test 1: Express Health Check
```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "ok",
  "service": "medeia-server",
  "existdb": {
    "url": "http://localhost:8088/exist/apps/medeia",
    "connected": true
  }
}
```

### Test 2: Recordings Endpoint
```bash
curl http://localhost:3000/api/recordings
```
Check:
- Returns JSON response
- No errors
- Array of recordings (or empty array)

### Test 3: Transcriptions Endpoint
```bash
curl http://localhost:3000/api/transcriptions
```
Check:
- Returns JSON response
- No errors
- Array of transcriptions (or empty array)

### Test 4: Vue App in Browser

Open http://localhost:5174 in browser

Check:
- Page loads without errors
- No console errors in browser DevTools
- Can navigate between pages
- Network tab shows requests to `http://localhost:3000`

## Troubleshooting

### Problem: eXist-db won't start

**Check:**
- Java is installed: `java -version`
- Port 8088 is not in use: `lsof -i :8088`
- Check eXist-db logs

**Solution:**
```bash
# Kill process on port 8088
lsof -i :8088
kill -9 <PID>

# Restart eXist-db
/path/to/exist-db/bin/startup.sh
```

### Problem: Express server connection error

**Error:** `ECONNREFUSED` connecting to eXist-db

**Check:**
- eXist-db is running
- `EXISTDB_BASE_URL` in `server/.env` is correct
- Credentials in `server/.env` are correct
- eXist-db user has correct privileges to access the `apgrd_medeia` package (configure in eXist-db dashboard) 
- Can access eXist-db directly: `curl http://localhost:8088`

**Solution:**
```bash
# Verify eXist-db is accessible
curl http://localhost:8088/exist/apps/medeia/

# Check server/.env configuration
cat server/.env

# Restart Express server
npm run dev:server
```

### Problem: CORS errors in browser

**Error:** "Access-Control-Allow-Origin" error

**Check:**
- `CORS_ORIGIN` in `server/.env` is `http://localhost:5174`
- Express server restarted after changing `.env`
- Vue dev server port matches CORS_ORIGIN

**Solution:**
```bash
# Update server/.env
echo "CORS_ORIGIN=http://localhost:5174" >> server/.env

# Restart Express server
# Stop with Ctrl+C, then:
npm run dev:server
```

### Problem: Vue app shows "Network Error"

**Check:**
- Express server is running on port 3000
- `.env` (root) has `VITE_API_BASE_URL=http://localhost:3000`
- Vue dev server restarted after changing `.env`

**Solution:**
```bash
# Check .env
cat .env

# Restart Vue dev server
# Stop with Ctrl+C, then:
npm run dev
```

### Problem: Port already in use

**Port 3000 (Express):**
```bash
# Find process
lsof -i :3000

# Kill it
kill -9 <PID>

# Restart
npm run dev:server
```

**Port 5174 (Vue):**
```bash
# Find process
lsof -i :5174

# Kill it
kill -9 <PID>

# Restart
npm run dev
```

**Port 8088 (eXist-db):**
```bash
# Find process
lsof -i :8088

# Kill it (or stop eXist-db properly)
/path/to/exist-db/bin/shutdown.sh

# Restart
/path/to/exist-db/bin/startup.sh
```

## Quick Reference

### Start Commands
```bash
# eXist-db
/path/to/exist-db/bin/startup.sh

# Express Server
npm run dev:server

# Vue Dev Server
npm run dev
```

### Stop Commands
```bash
# eXist-db
/path/to/exist-db/bin/shutdown.sh

# Express & Vue
# Press Ctrl+C in respective terminals
```

### Test URLs
- Vue App: http://localhost:5174
- Express Health: http://localhost:3000/health
- Express API: http://localhost:3000/api/recordings
- eXist-db: http://localhost:8088/exist/apps/medeia


## Production Deployment

**IMPORTANT:** See security note above. This application is NOT currently intended for public use.

### 1. Build Vue App
```bash
npm run build
```

Output directory is configured in `vite.config.js`. Typically `dist/`. Upload to web server folder serving html.

### 2. Configure Production Environment
Upload apgrd_medeia/server folder to web server, **outside** of folder serving html.
Edit `.env` file:

**Express Server:**
```env
NODE_ENV=production
PORT=3000
EXISTDB_BASE_URL=https://your-existdb-domain.com/exist/apps/medeia
EXISTDB_REST_URL=https://your-existdb-domain.com/exist/rest
EXISTDB_USERNAME=<YOUR EXISTDB USERNAME>
EXISTDB_PASSWORD=<YOUR EXISTDB PASSWORD>
CORS_ORIGIN=https://your-frontend-domain.com
```

### 3. Deploy Components

**Single Server**

Configure the web server to serve the Vue app and /api requests:

```
nginx (Port 80/443)
  ├─ /          → Vue static files (dist/)
  └─ /api       → Express server (Port 3000)
       └─         → eXist-db (Port 8088, internal)
```

### 4. Process Manager (PM2)

```bash
# Install PM2
npm install -g pm2

# Start Express server
cd server
pm2 start index.js --name medeia-server
pm2 save
pm2 startup
```
