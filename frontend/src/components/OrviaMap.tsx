import React, { useEffect, useRef, useMemo } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { COULEURS } from '../constants/colors';

interface MapLocation {
  latitude: number;
  longitude: number;
}

interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  color?: string;
}

interface MapRoute {
  coordinates: number[][];
}

interface OrviaMapProps {
  userLocation: MapLocation | null;
  markers: MapMarker[];
  route: MapRoute | null;
  selectedMarkerId?: string | null;
  onMarkerPress?: (id: string) => void;
}

// Générer le HTML pour la carte Leaflet (web)
function generateLeafletHTML(
  userLocation: MapLocation | null,
  markers: MapMarker[],
  route: MapRoute | null,
  selectedMarkerId: string | null
): string {
  const center = userLocation || { latitude: 48.8566, longitude: 2.3522 };
  const zoom = markers.length > 0 ? 14 : 13;

  const markersJS = markers
    .map((m) => {
      const isSelected = m.id === selectedMarkerId;
      const color = m.color || '#8B5CF6';
      return `
        L.circleMarker([${m.latitude}, ${m.longitude}], {
          radius: ${isSelected ? 12 : 8},
          fillColor: '${color}',
          color: '${isSelected ? '#fff' : color}',
          weight: ${isSelected ? 3 : 2},
          opacity: 1,
          fillOpacity: 0.8
        }).addTo(map).bindPopup('<b>${m.title.replace(/'/g, "\\'")}</b>');
      `;
    })
    .join('\n');

  const routeJS = route
    ? `
      var routeCoords = [${route.coordinates.map((c) => `[${c[1]}, ${c[0]}]`).join(',')}];
      L.polyline(routeCoords, {
        color: '#8B5CF6',
        weight: 5,
        opacity: 0.8,
        smoothFactor: 1
      }).addTo(map);
    `
    : '';

  const userMarkerJS = userLocation
    ? `
      L.circleMarker([${userLocation.latitude}, ${userLocation.longitude}], {
        radius: 10,
        fillColor: '#3B82F6',
        color: '#fff',
        weight: 3,
        opacity: 1,
        fillOpacity: 1
      }).addTo(map).bindPopup('<b>📍 Ma position</b>');
      
      L.circleMarker([${userLocation.latitude}, ${userLocation.longitude}], {
        radius: 25,
        fillColor: '#3B82F6',
        color: '#3B82F6',
        weight: 0,
        opacity: 0.2,
        fillOpacity: 0.15
      }).addTo(map);
    `
    : '';

  // Calculer les bounds si on a des markers
  const fitBoundsJS =
    markers.length > 0
      ? `
      var bounds = L.latLngBounds([
        ${userLocation ? `[${userLocation.latitude}, ${userLocation.longitude}],` : ''}
        ${markers.map((m) => `[${m.latitude}, ${m.longitude}]`).join(',')}
      ]);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    `
      : '';

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <style>
        * { margin: 0; padding: 0; }
        html, body, #map { width: 100%; height: 100%; }
        .leaflet-control-attribution { display: none !important; }
        .leaflet-control-zoom { 
          border: none !important;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3) !important;
        }
        .leaflet-control-zoom a {
          background: ${COULEURS.fondSecondaire} !important;
          color: ${COULEURS.textePrincipal} !important;
          border: none !important;
          width: 36px !important;
          height: 36px !important;
          line-height: 36px !important;
          font-size: 18px !important;
        }
        .leaflet-control-zoom a:hover {
          background: ${COULEURS.fondCarte} !important;
        }
        .leaflet-popup-content-wrapper {
          background: ${COULEURS.fondSecondaire};
          color: ${COULEURS.textePrincipal};
          border-radius: 12px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        }
        .leaflet-popup-tip {
          background: ${COULEURS.fondSecondaire};
        }
        .leaflet-popup-close-button {
          color: ${COULEURS.texteSecondaire} !important;
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var map = L.map('map', {
          zoomControl: true,
          attributionControl: false
        }).setView([${center.latitude}, ${center.longitude}], ${zoom});
        
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          maxZoom: 19
        }).addTo(map);
        
        ${userMarkerJS}
        ${markersJS}
        ${routeJS}
        ${fitBoundsJS}
      </script>
    </body>
    </html>
  `;
}

export default function OrviaMap({
  userLocation,
  markers,
  route,
  selectedMarkerId = null,
  onMarkerPress,
}: OrviaMapProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const html = useMemo(
    () => generateLeafletHTML(userLocation, markers, route, selectedMarkerId),
    [userLocation, markers, route, selectedMarkerId]
  );

  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        <iframe
          ref={iframeRef as any}
          srcDoc={html}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            position: 'absolute',
            top: 0,
            left: 0,
          } as any}
          title="ORVIA Map"
        />
      </View>
    );
  }

  // Native fallback - placeholder (react-native-maps)
  return (
    <View style={[styles.container, styles.nativeMap]}>
      {/* Sur mobile, utiliser react-native-maps */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COULEURS.fondPrincipal,
  },
  nativeMap: {
    backgroundColor: '#1a1a2e',
  },
});
