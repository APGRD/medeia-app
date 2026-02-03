# MedEIA Express Server

Express middleware server that sits between the Vue.js frontend and eXist-db backend.

## Installation

```bash
cd server
npm install
```

## Configuration

Copy `.env` file and configure your settings:

```bash
# Server
PORT=3000
NODE_ENV=development

# ExistDB
EXISTDB_BASE_URL=http://localhost:8088/exist/apps/medeia
EXISTDB_USERNAME=admin
EXISTDB_PASSWORD=your-password

# CORS
CORS_ORIGIN=http://localhost:5174
```

## Running the Server

### Development Mode (with auto-reload)
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

## API Endpoints

### Health Check
- `GET /health` - Server health status

### Recordings
- `GET /api/recordings` - Get all recordings
- `GET /api/recordings/:id` - Get specific recording
- `GET /api/recordings/:id/metadata` - Get recording metadata
- `GET /api/recordings/search?q=<query>` - Search recordings

### Transcriptions
- `GET /api/transcriptions` - Get all transcriptions
- `GET /api/transcriptions/:id` - Get specific transcription
- `GET /api/transcriptions/:id/tei` - Get raw TEI XML
- `GET /api/transcriptions/recording/:recordingId` - Get transcriptions by recording
- `GET /api/transcriptions/search?q=<query>` - Search transcriptions

### Search
- `GET /api/search?q=<query>` - Search across all content

## Error Handling

All errors return a consistent JSON format:

```json
{
  "error": "Error Type",
  "message": "Human-readable error message",
  "timestamp": "2026-02-03T10:30:00.000Z"
}
```

## Development

### Adding New Routes

1. Create a new route file in `routes/`
2. Import and use in `index.js`

### Logging

Set `LOG_LEVEL=debug` in `.env` for detailed logging.

## Deployment

For production deployment:

1. Set `NODE_ENV=production`
2. Use a process manager (e.g. PM2)
3. Set up reverse proxy (nginx, Apache)
4. Configure proper CORS origins

### Example PM2 Setup

```bash
npm install -g pm2
pm2 start index.js --name medeia-server
pm2 save
pm2 startup
```

## Troubleshooting

### Connection Issues

Test eXist-db connection:
```bash
curl http://localhost:8088/exist/apps/medeia/
```

### CORS Errors

Make sure `CORS_ORIGIN` matches your Vue dev server URL (default: `http://localhost:5174`)

### Port Already in Use

Change the `PORT` in `.env` file
