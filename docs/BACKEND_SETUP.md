# Backend Setup Guide: eXist-db Integration

This document provides detailed instructions for setting up the eXist-db backend for the APGRD MedEIA application. eXist-db is an XML database, used here for storing transcriptions of performance recordings.

## Table of Contents

1. [Installation](#installation)
2. [Creating the Application Package](#creating-the-application-package)
3. [Data Schema](#data-schema-for-testing-purposes)
4. [XQuery API Implementation](#xquery-api-implementation)
5. [Testing the API](#testing-the-api)
6. [CORS Configuration](#cors-configuration)
7. [Resources](#resources)
8. [Troubleshooting](#troubleshooting)


## Installation

### macOS

```bash
# Using Homebrew
brew install exist-db

# Or download from website
# https://exist-db.org/exist/apps/homepage/index.html
```

### Linux

```bash
# Download the latest release
wget https://github.com/eXist-db/exist/releases/download/eXist-6.2.0/eXist-db-6.2.0.jar

# Run the installer
java -jar eXist-db-6.2.0.jar
```

### Windows

Download the installer from the official website and follow the installation wizard.

### Starting eXist-db

```bash
# Navigate to eXist-db installation directory
cd /path/to/exist

# Start the server
./bin/startup.sh  # Unix/Linux/macOS
# or
bin\startup.bat   # Windows

# Access web interface at: http://localhost:8080
```

## Creating the Application Package

The source files for a working package are provided in `/medeia-existdb`

### Deploy provided package to eXist-db

1. Create a `.xar` package:
   ```bash
   cd medeia-existdb
   zip -r medeia-1.0.0.xar *
   ```

2. Upload via eXist-db Dashboard (adjust port to your installation):
   - Go to http://localhost:8080/exist/apps/dashboard
   - Navigate to Package Manager
   - Upload your `.xar` file



## Data Schema for testing purposes

### Recording Metadata XML Schema (abbreviated)
**N.B.** The Recording XML example is for future reference only. In the current app iteration, recordings are browsed via the WISE multimodal search tool. 

```xml
<?xml version="1.0" encoding="UTF-8"?>
<recording xml:id="rec001">
    <title>Medea 2014</title>
    <date>2014-10-15</date>
    <duration>02:15:30</duration>
    <description>
        A performance of Euripides' Medea at the Royal National Theatre.
    </description>
    <videoUrl>/videos/medea-rnt-2014.mp4</videoUrl>
    <transcriptionId>trans001</transcriptionId>
    <metadata>
        <venue>Royal National Theatre</venue>
        <director>Carrie Cracknell</director>
        <performers>
            <performer role="Medea">Helen McCrory</performer>
            <performer role="Jason">Danny Sapani</performer>
        </performers>
        <language>en</language>
        <production-company>National Theatre</production-company>
    </metadata>
</recording>
```

### TEI XML Schema for Transcriptions (abbreviated)

```xml
<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.tei-c.org/ns/1.0" xml:id="t1">
    <teiHeader>
        <fileDesc>
            <titleStmt>
                <title>Medea - Royal National Theatre 2014 - Transcription</title>
                <author>Euripides</author>
                <respStmt xml:id="resp_actor_person_31430">
                    <resp>actor</resp>
                    <name ref="#resp_actor_person_31430">McCrory, Helen</name>
                </respStmt>
                <respStmt>
                    <resp>Transcriber</resp>
                    <name>Your Name</name>
                </respStmt>
            </titleStmt>
            <publicationStmt>
                <publisher>APGRD</publisher>
                <date>2026</date>
            </publicationStmt>
            <sourceDesc>
                <recordingStmt corresp="rec001">
                    <media mimeType="video/mp4"
                           url="medea-rnt-2014.mp4" dur="PT45M">
                        <desc>Associated video file</desc>
                    </media>
                    <recording type="video" dur-iso="PT2H15M30S">
                        <date>2014-10-15</date>
                        <broadcast>
                            <ab>Royal National Theatre</ab>
                        </broadcast>
                    </recording>
                </recordingStmt>
            </sourceDesc>
        </fileDesc>
    </teiHeader>
    <text>
        <front>
            <castList>
                <castItem>
                    <role xml:id="role_medea">Medea</role>
                    <actor ref="#person_31430">Helen McCrory</actor>
                </castItem>
                <castItem>
                    <role xml:id="role_unknown">Unknown</role>
                </castItem>
            </castList>
        </front>
        <body>
            <div type="transcript">
                <timeline xml:id="TL01" unit="s">
                    <!-- Start of transcription -->
                    <when xml:id="T0"/>
                    <when xml:id="T1" interval="1.361" since="#T0"/>
                    <when xml:id="T12" interval="3.234" since="#T0"/>
                    <when xml:id="T13" interval="9.882" since="#T0"/>
                    <when xml:id="T14" interval="10.523" since="#T0"/>
                </timeline>
                <stage setting="indoor" type="blackBoxOrStudio" venueRef="3992" start="#T1" end="#T1602"/>

                <!-- Utterances organized by structural elements -->
                <div type="act" n="1" xml:id="act_60625" synch="#T1 #T2">
                    <head>Part I: Ismene</head>
                    <bodyCount n="1" personType="actor" start="#T1" end="#T14"/>
                    <div type="dialogue">
                        <u who="#role_medea" resp="#resp_actor_person_3075" start="#T12" end="#T13"> Oh, how I wish that the Argo had never sailed...</u>
                    </div>
                </div>
            </div>
        </body>
    </text>
</TEI>
```

## XQuery API Implementation

See files in `medeia-existdb/modules`

## Testing the API

### Using curl

```bash
# Get all recordings
curl http://localhost:8080/exist/apps/medeia/api/recordings

# Get specific recording
curl http://localhost:8080/exist/apps/medeia/api/recordings/rec001

# Get all transcriptions
curl http://localhost:8080/exist/apps/medeia/api/transcriptions

# Search transcriptions
curl "http://localhost:8080/exist/apps/medeia/api/transcriptions/search?q=Medea"
```

### Using JavaScript (from browser console)

```javascript
// Test API from Vue app
fetch('http://localhost:8080/exist/apps/medeia/api/recordings')
  .then(res => res.json())
  .then(data => console.log(data))
```

## CORS Configuration

If your Vue app and eXist-db are on different ports, configure CORS in eXist-db:

### Method 1: In controller.xql

```xquery
xquery version "3.1";

(: Set CORS headers for all requests :)
response:set-header("Access-Control-Allow-Origin", "*"),
response:set-header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS"),
response:set-header("Access-Control-Allow-Headers", "Content-Type"),

(: Handle preflight OPTIONS requests :)
if (request:get-method() = "OPTIONS") then
    <response status="200"/>
else
    (: Your regular routing logic here :)
    ...
```

### Method 2: In jetty/webapps/exist-webapp/WEB-INF/web.xml

Add CORS filter:

```xml
<filter>
    <filter-name>CorsFilter</filter-name>
    <filter-class>org.eclipse.jetty.servlets.CrossOriginFilter</filter-class>
    <init-param>
        <param-name>allowedOrigins</param-name>
        <param-value>*</param-value>
    </init-param>
    <init-param>
        <param-name>allowedMethods</param-name>
        <param-value>GET,POST,PUT,DELETE,OPTIONS</param-value>
    </init-param>
</filter>
<filter-mapping>
    <filter-name>CorsFilter</filter-name>
    <url-pattern>/*</url-pattern>
</filter-mapping>
```

## Resources

- [eXist-db Documentation](https://exist-db.org/exist/apps/doc/)
- [XQuery 3.1 Specification](https://www.w3.org/TR/xquery-31/)
- [TEI Guidelines](https://tei-c.org/guidelines/)

## Troubleshooting

### Issue: CORS errors

**Solution:** Ensure CORS headers are set in controller.xql or web.xml

### Issue: Cannot connect to eXist-db

**Solution:** Check that eXist-db is running and accessible at the correct port. Check that the configured user has the correct permissions for the medeia app.

### Issue: XQuery syntax errors

**Solution:** Use eXide to test queries directly before integrating with API

### Issue: Slow queries

**Solution:** Add proper indexes in collection.xconf
