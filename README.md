# APGRD MedEIA

A web application for managing and displaying video recordings with custom TEI XML transcriptions. For more information see: 

### [APGRD Exploring Digital Futures project page](https://apgrd.ox.ac.uk/research/exploring-digital-futures-apgrd) 
### [APGRD MedEIA TEI specification](https://github.com/APGRD/medeia)

## READ FIRST: Important Security Note
This is a prototype application and is not intended for public use. It was developed for deployment in a secure environment and does NOT currently provide any authentication checks for calls to Express API endpoints.
This will be addressed in a future release.

## Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- Java (for eXist-db)
- eXist-db (v6.0 or higher) for XML data storage of transcriptions
- ffmpeg for generating thumbnails for transcriptions
- WISE instance (https://gitlab.com/vgg/wise/wise) for multimodal video search

### Quick Start – Development Mode

This assumes prerequisites are in place. For complete setup instructions, see: `docs/GETTING_STARTED.md`

#### 1. Install NPM Dependencies

```bash
# Install Vue app dependencies
npm install

# Install Express server dependencies
npm run server:install
```

#### 2. Configure Environment

The `.env` file should point to the Express middleware:

```env
VITE_API_BASE_URL=http://localhost:3000
```

Configure the Express server in `server/.env`:

```env
PORT=3000
EXISTDB_BASE_URL=http://localhost:8088/exist/apps/medeia
EXISTDB_USERNAME=<your-existdb-username>
EXISTDB_PASSWORD=<your-existdb-password>
CORS_ORIGIN=http://localhost:5174
MEDIA_BASE_DIR=<path-to-video-recordings>
```
Add any video recordings of transcribed videos (e.g. mp4 files) to the `MEDIA_BASE_DIR` folder. If this folder path is not specified, the default path will be `/media` in the root of the project.

#### 3. Add transcriptions of video recordings
XML transcriptions of video recordings can be imported into eXist-db or the eXist-db dashboard or via the eXist-db API.
Transcriptions should conform to the [MedEIA specification](https://github.com/APGRD/medeia) and should be placed in the `data/transcriptions` folder of the eXist-db `medeia` app.  

#### 4. Start Services

You need **two** terminals:

**Terminal 1 - Express Server:**
```bash
npm run dev:server
```

**Terminal 2 - Vue Dev Server:**
```bash
npm run dev
```

#### 5. Access the application in development mode

- Vue App: http://localhost:5174
- Express API: http://localhost:3000
- eXist-db: http://localhost:8088



----

## Technology Stack

### Frontend
- **Vue 3** - JavaScript framework
- **TypeScript** - Static type checking
- **SASS** - CSS preprocessor
- **Vite** - Frontend build tool
- **Pinia** - State management
- **Vue Router** - Router for Vue.js
- **SCSS** - CSS preprocessor

### Backend
- **Express.js** - Node.js middleware server (Port 3000)
- **eXist-db** - Native XML database for storing TEI XML documents (Port 8088)
- **XQuery** - Query language for XML data
- **FFmpeg** - Video processing library
- **WISE** - Multimodal search tool for media collections

## Project Structure

```
apgrd_medeia/
├── src/                 # Vue.js frontend
│   ├── assets/          # Static assets (images, videos)
│   ├── components/      # Reusable Vue components
│   ├── router/          # Vue Router configuration
│   ├── services/        # API service layer
│   ├── stores/          # Pinia stores
│   ├── styles/          # SCSS stylesheets
│   ├── views/           # Page components
│   ├── App.vue          # Root component
│   └── main.ts          # Application entry point
├── server/              # Express middleware
│   ├── config/          # Server configuration
│   ├── routes/          # API route handlers
│   ├── index.js         # Server entry point
│   └── package.json     # Server dependencies
├── medeia-existdb/      # eXist-db application, bundled for convenience
│   ├── modules/         # XQuery API modules
│   ├── data/            # XML data storage
│   └── *.xql            # XQuery files
├── public/              # Public static assets
├── .env                 # Environment variables
├── package.json         # NPM dependencies
└── vite.config.ts       # Vite configuration
```

## Architecture

```
┌─────────────────┐         ┌──────────────────┐         ┌──────────────┐
│  Vue.js         │         │  Express         │         │  eXist-db    │
│  Frontend       │────────▶│  Middleware      │────────▶│  Database    │
│  (Port 5174)    │         │  (Port 3000)     │         │  (Port 8088) │
└─────────────────┘         └──────────────────┘         └──────────────┘
        │                   ┌──────────────────┐
        └──────────────────▶│  WISE multimodal │
                            │  search          │
                            └──────────────────┘
```

###  Vue app
User interface. The Vue app is a single-page application (SPA) that uses the Vue Router for navigation and the Pinia state management library for application state management.

### Express middleware

The Express server sits between the Vue frontend and eXist-db, providing a secure connection to the eXist-db API and abstracting away the XQuery logic required for eXist-db queries.

### WISE multimodal search

This application requires a separate instance of WISE (https://gitlab.com/vgg/wise/wise) for search and browsing of pre-processed video recordings. See the GitLab site for installation instructions.
The WISE API endpoint should be configured in the `.env` file. See `.env.example` for an example.

### eXist-db for XML transcriptions

XML database. For detailed eXist-db setup instructions, see `BACKEND_SETUP.md`

### XQuery REST API Implementation

The medeia eXist-db application package has the following structure:

```
medeia-existdb/
├── modules/
│   ├── api.xql          # Main API endpoint
│   ├── recordings.xql   # Recordings queries
│   └── transcriptions.xql  # Transcriptions queries
├── data/
│   ├── recordings/      # Video metadata XML
│   └── transcriptions/  # TEI XML files
├── expath-pkg.xml       # Package descriptor
├── repo.xml             # Repository configuration
└── controller.xql       # URL routing
```


Example usage in components:

```javascript
import { recordingsService } from '@/services/api'

// In your component
const recordings = await recordingsService.getAll()
const recording = await recordingsService.getById(id)
```

## Deployment

**IMPORTANT:** See security note above. This application is not currently intended for public use.

1. Build the application:
   ```bash
   npm run build
   ```

2. Deploy the `dist/` folder to your web server

3. Ensure eXist-db is accessible from your production environment

4. Configure CORS in eXist-db if frontend and backend are on different domains
5. In the eXist-db dashboard, or via the eXist-db API, import any transcriptions of video recordings to the `data/transcriptions` folder of the `medeia` app.

## Documentation

### Additional Setup Guides
- **`docs/GETTING_STARTED.md`**
- **`docs/BACKEND_SETUP.md`** (eXist-db setup)

## License

GPL v3
