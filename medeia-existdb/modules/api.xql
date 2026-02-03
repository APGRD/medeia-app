xquery version "3.1";

(:~
 : Main API module for APGRD Medeia
 : Routes API requests to appropriate handlers
 :)

import module namespace helpers = "http://medeia.apgrd.ox.ac.uk/helpers" at "lib/helpers.xql";
import module namespace transcriptions = "http://medeia.apgrd.ox.ac.uk/transcriptions" at "transcriptions.xql";

declare namespace tei = "http://www.tei-c.org/ns/1.0";

(:~
 : Get all recordings
 :)
declare function local:get-recordings() {
    try {
        let $recordings := 
            for $rec in collection("/db/apps/medeia/data/recordings")//recording
            return
                map {
                    "id": $rec/@xml:id/string(),
                    "title": $rec/title/string(),
                    "date": $rec/date/string(),
                    "duration": $rec/duration/string(),
                    "description": $rec/description/string(),
                    "videoUrl": $rec/videoUrl/string(),
                    "transcriptionId": $rec/transcriptionId/string(),
                    "metadata": map {
                        "venue": $rec/metadata/venue/string(),
                        "director": $rec/metadata/director/string(),
                        "language": $rec/metadata/language/string()
                    }
                }
        return
            helpers:json-response(map {
                "recordings": array { $recordings }
            })
    } catch * {
        helpers:error-response(500, "Error retrieving recordings: " || $err:description)
    }
};

(:~
 : Get a specific recording by ID
 :)
declare function local:get-recording($id as xs:string) {
    try {
        let $rec := collection("/db/apps/medeia/data/recordings")//recording[@xml:id = $id]
        return
            if (exists($rec)) then
                helpers:json-response(map {
                    "id": $rec/@xml:id/string(),
                    "title": $rec/title/string(),
                    "date": $rec/date/string(),
                    "duration": $rec/duration/string(),
                    "description": $rec/description/string(),
                    "videoUrl": $rec/videoUrl/string(),
                    "transcriptionId": $rec/transcriptionId/string(),
                    "metadata": map {
                        "venue": $rec/metadata/venue/string(),
                        "director": $rec/metadata/director/string(),
                        "language": $rec/metadata/language/string(),
                        "performers": array {
                            for $performer in $rec/metadata/performers/performer
                            return map {
                                "role": $performer/@role/string(),
                                "name": $performer/string()
                            }
                        }
                    }
                })
            else
                helpers:error-response(404, "Recording not found")
    } catch * {
        helpers:error-response(500, "Error retrieving recording: " || $err:description)
    }
};

(:~
 : Get all transcriptions
 :)
declare function local:get-transcriptions() {
    try {
        let $all := transcriptions:get-all()
        let $summaries :=
            for $tei in $all
            return transcriptions:to-summary-map($tei)
        return
            helpers:json-response(map {
                "transcriptions": array { $summaries }
            })
    } catch * {
        helpers:error-response(500, "Error retrieving transcriptions: " || $err:description)
    }
};

(:~
 : Get a specific transcription by ID
 :)
declare function local:get-transcription($id as xs:string) {
    try {
        let $tei := transcriptions:get-by-id($id)
        return
            if (exists($tei)) then
                helpers:json-response(transcriptions:to-full-map($tei))
            else
                helpers:error-response(404, "Transcription not found")
    } catch * {
        helpers:error-response(500, "Error retrieving transcription: " || $err:description)
    }
};

(:~
 : Get raw TEI XML for a transcription
 :)
declare function local:get-tei($id as xs:string) {
    try {
        let $tei := collection("/db/apps/medeia/data/transcriptions")//tei:TEI[@xml:id = $id]
        return
            if (exists($tei)) then
                (
                    response:set-header("Content-Type", "application/xml"),
                    $tei
                )
            else
                helpers:error-response(404, "Transcription not found")
    } catch * {
        helpers:error-response(500, "Error retrieving TEI: " || $err:description)
    }
};

(:~
 : Search transcriptions
 :)
declare function local:search-transcriptions($query as xs:string) {
    try {
        let $results := transcriptions:search($query)
        return
            helpers:json-response(map {
                "results": $results
            })
    } catch * {
        helpers:error-response(500, "Error searching transcriptions: " || $err:description)
    }
};

(:~
 : Welcome/info endpoint
 :)
declare function local:get-info() {
    helpers:json-response(map {
        "name": "APGRD MedEIA API",
        "version": "1.0.0",
        "endpoints": array {
            map { "path": "/api/recordings", "method": "GET", "description": "Get all recordings" },
            map { "path": "/api/recordings/{id}", "method": "GET", "description": "Get specific recording" },
            map { "path": "/api/transcriptions", "method": "GET", "description": "Get all transcriptions" },
            map { "path": "/api/transcriptions/{id}", "method": "GET", "description": "Get specific transcription" },
            map { "path": "/api/transcriptions/{id}/tei", "method": "GET", "description": "Get raw TEI XML for transcription" },
            map { "path": "/api/search?q={query}", "method": "GET", "description": "Search transcriptions" }
        }
    })
};

(:~
 : Main request router
 :)
let $path := request:get-parameter("exist.path", request:get-uri())
let $clean-path := 
    if (contains($path, "/exist/apps/medeia")) then
        substring-after($path, "/exist/apps/medeia")
    else
        $path
let $method := request:get-method()

return
    (: Route based on path :)
    if ($clean-path = "" or $clean-path = "/") then
        local:get-info()
    
    (: Recordings endpoints :)
    else if ($clean-path = "/api/recordings") then
        local:get-recordings()
    else if (matches($clean-path, "^/api/recordings/[^/]+$")) then
        let $id := substring-after($clean-path, "/api/recordings/")
        return local:get-recording($id)
    
    (: Transcriptions endpoints :)
    else if ($clean-path = "/api/transcriptions") then
        local:get-transcriptions()
    else if (matches($clean-path, "^/api/transcriptions/[^/]+/tei$")) then
        let $id := substring-before(substring-after($clean-path, "/api/transcriptions/"), "/tei")
        return local:get-tei($id)
    else if (matches($clean-path, "^/api/transcriptions/[^/]+$")) then
        let $id := substring-after($clean-path, "/api/transcriptions/")
        return local:get-transcription($id)
    
    (: Search endpoint :)
    else if ($clean-path = "/api/search") then
        let $query := request:get-parameter("q", "")
        return
            if ($query != "") then
                local:search-transcriptions($query)
            else
                helpers:error-response(400, "Missing search query parameter 'q'")
    
    (: 404 for unknown routes :)
    else
        helpers:error-response(404, "Endpoint not found: " || $clean-path)
