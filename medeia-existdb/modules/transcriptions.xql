xquery version "3.1";

(:~
 : Transcriptions module for APGRD MedEIA
 : Handles TEI transcription data retrieval and search
 :)

module namespace transcriptions = "http://medeia.apgrd.ox.ac.uk/transcriptions";

declare namespace tei = "http://www.tei-c.org/ns/1.0";
declare namespace output = "http://www.w3.org/2010/xslt-xquery-serialization";

(:~
 : Get all transcriptions from the database
 : @return sequence of TEI elements
 :)
declare function transcriptions:get-all() {
    collection("/db/apps/medeia/data/transcriptions")//tei:TEI
};

(:~
 : Get a specific transcription by ID
 : @param $id the transcription ID
 : @return TEI element or empty sequence
 :)
declare function transcriptions:get-by-id($id as xs:string) {
    collection("/db/apps/medeia/data/transcriptions")//tei:TEI[@xml:id = $id]
};

(:~
 : Get transcription by recording ID
 : Matches against recordingStmt/@corresp or recording/@xml:id
 : @param $recording-id the recording ID
 : @return TEI element or empty sequence
 :)
declare function transcriptions:get-by-recording($recording-id as xs:string) {
    collection("/db/apps/medeia/data/transcriptions")//tei:TEI[
        .//tei:recordingStmt/@corresp = $recording-id
        or .//tei:recording/@xml:id = $recording-id
    ]
};

(:~
 : Full-text search in transcriptions
 : Searches utterance text content (via Lucene full-text index) and also
 : matches against role/actor names in the cast list, returning all
 : utterances by matching roles.
 : @param $query the search query string
 : @return array of matching transcriptions with utterance-level matches
 :)
declare function transcriptions:search($query as xs:string) {
    let $lower-query := lower-case($query)
    return array {
        for $tei in collection("/db/apps/medeia/data/transcriptions")//tei:TEI

        (: Full-text matches on utterance content :)
        let $text-matches := $tei//tei:u[ft:query(., $query)]

        (: Role/actor name matches - find cast members whose name contains the query :)
        let $matching-role-ids := (
            for $item in $tei//tei:castList/tei:castItem
            where contains(lower-case($item/tei:role/string()), $lower-query)
               or contains(lower-case($item/tei:actor/string()), $lower-query)
            return $item/tei:role/@xml:id/string()
        )
        let $role-matches := (
            for $role-id in $matching-role-ids
            return $tei//tei:u[@who = concat("#", $role-id)]
        )

        (: Structural matches - acts/scenes with matching headings :)
        let $struct-matches := (
            for $div in $tei//tei:div[@type = ('act', 'scene')]
            where contains(lower-case($div/tei:head/string()), $lower-query)
            return $div
        )

        (: Title match :)
        let $title-match := contains(lower-case($tei//tei:titleStmt/tei:title/string()), $lower-query)

        (: Union deduplicates and preserves document order :)
        let $all-matches := ($text-matches | $role-matches)

        let $utterance-results := (
            for $match in subsequence($all-matches, 1, 200)
            let $role-ref := replace($match/@who/string(), "^#", "")
            let $role := $tei//tei:castList//tei:role[@xml:id = $role-ref]
            return map {
                "matchType": "utterance",
                "speaker": if ($role) then $role/string() else $role-ref,
                "actor": $role/parent::tei:castItem/tei:actor/string(),
                "text": string($match),
                "start": $match/@start/string(),
                "end": $match/@end/string()
            }
        )

        let $struct-results := (
            for $div in $struct-matches
            let $synch := $div/@synch/string()
            let $parts := tokenize($synch, '\s+')
            return map {
                "matchType": $div/@type/string(),
                "heading": $div/tei:head/string(),
                "start": $parts[1],
                "end": if (count($parts) > 1) then $parts[2] else $parts[1],
                "number": $div/@n/string(),
                "divId": $div/@xml:id/string()
            }
        )

        where exists($all-matches) or exists($struct-matches) or $title-match
        return
            map {
                "id": $tei/@xml:id/string(),
                "title": $tei//tei:titleStmt/tei:title/string(),
                "matches": array { $utterance-results, $struct-results }
            }
    }
};

(:~
 : Convert TEI to JSON-friendly map (summary)
 : @param $tei the TEI element
 : @return map representing the transcription summary
 :)
declare function transcriptions:to-summary-map($tei as element(tei:TEI)) {
    map {
        "id": $tei/@xml:id/string(),
        "title": $tei//tei:titleStmt/tei:title/string(),
        "author": $tei//tei:titleStmt/tei:author/string(),
        "date": $tei//tei:publicationStmt/tei:date/string(),
        "recordingId": (
            $tei//tei:recordingStmt/@corresp/string(),
            $tei//tei:recording/@xml:id/string()
        )[1],
        "mediaUrl": $tei//tei:recordingStmt//tei:media/@url/string(),
        "mediaDuration": $tei//tei:recordingStmt//tei:media/@dur/string(),
        "recordingDate": $tei//tei:recordingStmt//tei:recording/tei:date/string()
    }
};

(:~
 : Convert a single utterance element to a map, resolving role references
 : @param $u the utterance element
 : @param $tei the parent TEI element (for cast list lookups)
 : @return map representing the utterance
 :)
declare function transcriptions:utterance-to-map($u as element(tei:u), $tei as element(tei:TEI)) {
    let $role-ref := replace($u/@who/string(), "^#", "")
    let $role := $tei//tei:castList//tei:role[@xml:id = $role-ref]
    return map {
        "role": if ($role) then $role/string() else $role-ref,
        "who": $u/@who/string(),
        "resp": $u/@resp/string(),
        "text": string($u),
        "start": $u/@start/string(),
        "end": $u/@end/string()
    }
};

(:~
 : Convert a scene element to a map
 : @param $scene the scene div element
 : @param $tei the parent TEI element (for cast list lookups)
 : @return map representing the scene
 :)
declare function transcriptions:scene-to-map($scene as element(tei:div), $tei as element(tei:TEI)) {
    map {
        "number": $scene/@n/string(),
        "id": $scene/@xml:id/string(),
        "heading": $scene/tei:head/string(),
        "synch": $scene/@synch/string(),
        "bodyCount": array {
            (: bodyCount may be direct child of scene or inside dialogue div :)
            for $bc in $scene//*[local-name()='bodyCount']
            return map {
                "count": $bc/@n/string(),
                "personType": $bc/@personType/string(),
                "start": $bc/@start/string(),
                "end": $bc/@end/string()
            }
        },
        "utterances": array {
            for $u in $scene/tei:div[@type = "dialogue"]/tei:u
            return transcriptions:utterance-to-map($u, $tei)
        }
    }
};

(:~
 : Convert TEI to JSON-friendly map (full)
 : Handles acts with optional nested scenes, standalone scenes outside acts,
 : and orphan utterances outside any act or scene.
 : @param $tei the TEI element
 : @return map representing the complete transcription
 :)
declare function transcriptions:to-full-map($tei as element(tei:TEI)) {
    let $transcript := $tei//tei:div[@type = "transcript"]
    return map {
        "id": $tei/@xml:id/string(),
        "title": $tei//tei:titleStmt/tei:title/string(),
        "author": $tei//tei:titleStmt/tei:author/string(),
        "date": $tei//tei:publicationStmt/tei:date/string(),
        "recordingId": (
            $tei//tei:recordingStmt/@corresp/string(),
            $tei//tei:recording/@xml:id/string()
        )[1],
        "transcriber": $tei//tei:titleStmt/tei:respStmt[tei:resp = "Transcriber"]/tei:name/string(),
        "mediaUrl": $tei//tei:recordingStmt//tei:media/@url/string(),
        "mediaDuration": $tei//tei:recordingStmt//tei:media/@dur/string(),
        "mediaType": $tei//tei:recordingStmt//tei:media/@mimeType/string(),
        "recordingDate": $tei//tei:recordingStmt//tei:recording/tei:date/string(),
        "cast": array {
            for $item in $tei//tei:castList/tei:castItem
            return map {
                "roleId": $item/tei:role/@xml:id/string(),
                "role": $item/tei:role/string(),
                "actor": if ($item/tei:actor) then $item/tei:actor/string() else ()
            }
        },
        "stage": array {
            for $stage in $transcript/tei:stage
            return map {
                "setting": $stage/@setting/string(),
                "type": $stage/@type/string(),
                "venueRef": $stage/@venueRef/string(),
                "start": $stage/@start/string(),
                "end": $stage/@end/string()
            }
        },
        "set": array {
            for $el in $transcript//*[local-name() = 'set']
            return map {
                "type": $el/@type/string(),
                "stageType": $el/@stageType/string(),
                "venueRef": $el/@venueRef/string(),
                "status": $el/@status/string(),
                "position": $el/@position/string(),
                "interactionType": $el/@interactionType/string(),
                "start": $el/@start/string(),
                "end": $el/@end/string(),
                "text": string($el)
            }
        },
        "action": array {
            for $el in $transcript//*[local-name() = 'action']
            return map {
                "who": $el/@who/string(),
                "type": $el/@type/string(),
                "costume": $el/@costume/string(),
                "position": $el/@position/string(),
                "start": $el/@start/string(),
                "end": $el/@end/string(),
                "text": string($el)
            }
        },
        "entrance": array {
            for $el in $transcript//*[local-name() = 'entrance']
            return map {
                "who": $el/@who/string(),
                "level": $el/@level/string(),
                "speed": $el/@speed/string(),
                "location": $el/@location/string(),
                "costume": $el/@costume/string(),
                "position": $el/@position/string(),
                "start": $el/@start/string(),
                "end": $el/@end/string(),
                "text": string($el)
            }
        },
        "exit": array {
            for $el in $transcript//*[local-name() = 'exit']
            return map {
                "who": $el/@who/string(),
                "level": $el/@level/string(),
                "speed": $el/@speed/string(),
                "location": $el/@location/string(),
                "costume": $el/@costume/string(),
                "position": $el/@position/string(),
                "start": $el/@start/string(),
                "end": $el/@end/string(),
                "text": string($el)
            }
        },
        "timeline": array {
            for $when in $tei//tei:timeline/tei:when
            return map {
                "id": $when/@xml:id/string(),
                "interval": $when/@interval/string(),
                "since": $when/@since/string()
            }
        },
        "acts": array {
            for $act in $transcript//tei:div[@type = "act"]
            return map {
                "number": $act/@n/string(),
                "id": $act/@xml:id/string(),
                "heading": $act/tei:head/string(),
                "synch": $act/@synch/string(),
                "bodyCount": array {
                    (: bodyCount may be direct child of act or inside dialogue div :)
                    for $bc in $act//*[local-name()='bodyCount']
                    return map {
                        "count": $bc/@n/string(),
                        "personType": $bc/@personType/string(),
                        "start": $bc/@start/string(),
                        "end": $bc/@end/string()
                    }
                },
                (: Direct utterances in the act, excluding those inside nested scenes :)
                "utterances": array {
                    for $u in $act/tei:div[@type = "dialogue"]/tei:u
                    return transcriptions:utterance-to-map($u, $tei)
                },
                (: Scenes nested inside the act :)
                "scenes": array {
                    for $scene in $act/tei:div[@type = "scene"]
                    return transcriptions:scene-to-map($scene, $tei)
                }
            }
        },
        (: Scenes directly under the transcript, not nested inside any act :)
        "scenes": array {
            for $scene in $transcript/tei:div[@type = "scene"]
            return transcriptions:scene-to-map($scene, $tei)
        },
        (: Utterances in dialogue divs directly under the transcript, outside any act or scene :)
        "orphanUtterances": array {
            for $u in $transcript/tei:div[@type = "dialogue"]/tei:u
            return transcriptions:utterance-to-map($u, $tei)
        },
        (: BodyCount elements that are direct children of transcript, outside any act or scene :)
        "orphanBodyCount": array {
            for $bc in $transcript/*[local-name()='bodyCount']
            return map {
                "count": $bc/@n/string(),
                "personType": $bc/@personType/string(),
                "start": $bc/@start/string(),
                "end": $bc/@end/string()
            }
        }
    }
};

(:~
 : Get all roles (speakers) in a transcription from the cast list
 : @param $tei the TEI element
 : @return array of role maps with role name, ID, and actor
 :)
declare function transcriptions:get-speakers($tei as element(tei:TEI)) {
    array {
        for $item in $tei//tei:castList/tei:castItem
        return map {
            "roleId": $item/tei:role/@xml:id/string(),
            "role": $item/tei:role/string(),
            "actor": if ($item/tei:actor) then $item/tei:actor/string() else ()
        }
    }
};

(:~
 : Get utterances by role reference (e.g. "#role_medea")
 : @param $tei the TEI element
 : @param $role-ref the role reference (with or without leading #)
 : @return array of utterance maps
 :)
declare function transcriptions:get-by-speaker($tei as element(tei:TEI), $role-ref as xs:string) {
    let $ref := if (starts-with($role-ref, "#")) then $role-ref else concat("#", $role-ref)
    let $role-id := replace($ref, "^#", "")
    let $role := $tei//tei:castList//tei:role[@xml:id = $role-id]
    return
    array {
        for $u in $tei//tei:u[@who = $ref]
        return map {
            "role": if ($role) then $role/string() else $role-id,
            "actor": $role/parent::tei:castItem/tei:actor/string(),
            "who": $u/@who/string(),
            "resp": $u/@resp/string(),
            "text": string($u),
            "start": $u/@start/string(),
            "end": $u/@end/string()
        }
    }
};
