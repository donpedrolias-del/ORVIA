// Ce fichier re-exporte le composant approprié selon la plateforme
// Metro résout automatiquement .web.tsx pour le web et .native.tsx pour mobile

import { Platform } from 'react-native';

// Types partagés
export interface MapLocation {
  latitude: number;
  longitude: number;
}

export interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  color?: string;
}

export interface MapRoute {
  coordinates: number[][];
}

export interface OrviaMapProps {
  userLocation: MapLocation | null;
  markers: MapMarker[];
  route: MapRoute | null;
  selectedMarkerId?: string | null;
  heading?: number;
  onMarkerPress?: (id: string) => void;
}

// Re-export conditionnel
let OrviaMap: React.ComponentType<OrviaMapProps>;

if (Platform.OS === 'web') {
  OrviaMap = require('./OrviaMap.web').default;
} else {
  OrviaMap = require('./OrviaMap.native').default;
}

export default OrviaMap;
