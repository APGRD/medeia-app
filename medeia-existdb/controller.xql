xquery version "3.1";

(:~
 : Controller for the APGRD MedEIA application
 : This file handles URL routing and request processing
 :)

declare namespace exist = "http://exist.sourceforge.net/NS/exist";
declare namespace response = "http://exist-db.org/xquery/response";
declare namespace request = "http://exist-db.org/xquery/request";

declare variable $exist:path external;
declare variable $exist:resource external;
declare variable $exist:controller external;
declare variable $exist:prefix external;
declare variable $exist:root external;

(:~
 : Set CORS headers for all responses
 :)
let $cors := (
    response:set-header("Access-Control-Allow-Origin", "*"),
    response:set-header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS"),
    response:set-header("Access-Control-Allow-Headers", "Content-Type, Authorization")
)

return

(: Handle OPTIONS preflight requests :)
if (request:get-method() = "OPTIONS") then
    <response status="200"/>

(: API routes :)
else if (starts-with($exist:path, "/api/")) then
    <dispatch xmlns="http://exist.sourceforge.net/NS/exist">
        <forward url="{$exist:controller}/modules/api.xql">
            <add-parameter name="exist.path" value="{$exist:path}"/>
        </forward>
    </dispatch>

(: Root path - welcome message :)
else if ($exist:path = "" or $exist:path = "/") then
    <dispatch xmlns="http://exist.sourceforge.net/NS/exist">
        <forward url="{$exist:controller}/modules/api.xql">
            <add-parameter name="exist.path" value="/"/>
        </forward>
    </dispatch>

(: Static resources :)
else if (contains($exist:path, ".")) then
    <dispatch xmlns="http://exist.sourceforge.net/NS/exist">
        <cache-control cache="yes"/>
    </dispatch>

(: Everything else - return 404 :)
else
    <dispatch xmlns="http://exist.sourceforge.net/NS/exist">
        <forward url="{$exist:controller}/modules/api.xql">
            <add-parameter name="exist.path" value="{$exist:path}"/>
        </forward>
    </dispatch>
