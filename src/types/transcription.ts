export interface Utterance {
  role: string
  who: string
  resp: string
  text: string
  start: string
  end: string
}

export interface Scene {
  number: string
  id: string
  heading: string
  synch: string
  utterances: Utterance[]
}

export interface Act {
  number: string
  id: string
  heading: string
  synch: string
  bodyCount?: {
    count: string
    personType: string
    start: string
    end: string
  }
  utterances: Utterance[]
  scenes: Scene[]
}

export interface CastMember {
  roleId: string
  role: string
  actor?: string
}

export interface TimelineEntry {
  id: string
  interval: string
  since: string
}

export interface Transcription {
  acts: Act[]
  scenes: Scene[]
  orphanUtterances: Utterance[]
  cast: CastMember[]
  timeline: TimelineEntry[]
  [key: string]: any
}
