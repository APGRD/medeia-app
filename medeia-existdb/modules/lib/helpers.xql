xquery version "3.1";

module namespace helpers = "http://medeia.apgrd.ox.ac.uk/helpers";

declare namespace response = "http://exist-db.org/xquery/response";

(:~
 : Set CORS headers for cross-origin requests
 :)
declare function helpers:set-cors-headers() {
    response:set-header("Access-Control-Allow-Origin", "*"),
    response:set-header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS"),
    response:set-header("Access-Control-Allow-Headers", "Content-Type, Authorization")
};

(:~
 : Send JSON response
 :)
declare function helpers:json-response($data) {
    response:set-header("Content-Type", "application/json"),
    helpers:set-cors-headers(),
    serialize($data, map { "method": "json" })
};

(:~
 : Send XML response
 :)
declare function helpers:xml-response($data) {
    response:set-header("Content-Type", "application/xml"),
    helpers:set-cors-headers(),
    serialize($data, map { "method": "xml" })
};

(:~
 : Handle errors
 :)
declare function helpers:error-response($code as xs:integer, $message as xs:string) {
    response:set-status-code($code),
    helpers:json-response(map {
        "error": $message,
        "code": $code
    })
};