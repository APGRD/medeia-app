xquery version "3.1";

(:~
 : Recordings module for APGRD MedEIA
 : Handles recording data retrieval and management
 :)

module namespace recordings = "http://medeia.apgrd.ox.ac.uk/recordings";

declare namespace output = "http://www.w3.org/2010/xslt-xquery-serialization";

(:~
 : Get all recordings from the database
 : @return sequence of recording elements
 :)
declare function recordings:get-all() {
    collection("/db/apps/medeia/data/recordings")//recording
};

(:~
 : Get a specific recording by ID
 : @param $id the recording ID
 : @return recording element or empty sequence
 :)
declare function recordings:get-by-id($id as xs:string) {
    collection("/db/apps/medeia/data/recordings")//recording[@xml:id = $id]
};

(:~
 : Get recordings by venue
 : @param $venue the venue name
 : @return sequence of recording elements
 :)
declare function recordings:get-by-venue($venue as xs:string) {
    collection("/db/apps/medeia/data/recordings")//recording[metadata/venue = $venue]
};

(:~
 : Get recordings by date range
 : @param $start-date start date (ISO format)
 : @param $end-date end date (ISO format)
 : @return sequence of recording elements
 :)
declare function recordings:get-by-date-range($start-date as xs:string, $end-date as xs:string) {
    collection("/db/apps/medeia/data/recordings")//recording[
        xs:date(date) >= xs:date($start-date) and 
        xs:date(date) <= xs:date($end-date)
    ]
};

(:~
 : Convert recording to JSON-friendly map
 : @param $recording the recording element
 : @return map representing the recording
 :)
declare function recordings:to-map($recording as element(recording)) {
    map {
        "id": $recording/@xml:id/string(),
        "title": $recording/title/string(),
        "date": $recording/date/string(),
        "duration": $recording/duration/string(),
        "description": $recording/description/string(),
        "videoUrl": $recording/videoUrl/string(),
        "transcriptionId": $recording/transcriptionId/string(),
        "metadata": map {
            "venue": $recording/metadata/venue/string(),
            "director": $recording/metadata/director/string(),
            "language": $recording/metadata/language/string(),
            "productionCompany": $recording/metadata/production-company/string(),
            "performers": array {
                for $performer in $recording/metadata/performers/performer
                return map {
                    "role": $performer/@role/string(),
                    "name": $performer/string()
                }
            }
        }
    }
};
