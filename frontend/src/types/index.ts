export interface Lieu {
  id: string;
  name: string;
  display_name: string;
  lat: number;
  lon: number;
  type: string;
  distance?: number;
}

export interface EtapeItineraire {
  instruction: string;
  distance: number;
  duration: number;
  name: string;
}

export interface ReponseItineraire {
  distance: number;
  duration: number;
  steps: EtapeItineraire[];
  geometry: number[][];
}

export interface MessageChat {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export type ModeTransport = 'driving' | 'walking' | 'cycling';
