import React, { useMemo } from 'react';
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
  heading?: number;
  onMarkerPress?: (id: string) => void;
}

function generateLeafletHTML(
  userLocation: MapLocation | null,
  markers: MapMarker[],
  route: MapRoute | null,
  selectedMarkerId: string | null,
  heading: number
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
      map.fitBounds(L.latLngBounds(routeCoords), { padding: [40, 40] });
    `
    : '';

  const userMarkerJS = userLocation
    ? `
      // Flèche directionnelle bleue (heading = ${heading}°)
      var arrowIcon = L.divIcon({
        className: '',
        html: '<div style="width:40px;height:40px;position:relative;"><svg viewBox="0 0 40 40" style="width:40px;height:40px;transform:rotate(${heading}deg);filter:drop-shadow(0 2px 4px rgba(0,0,0,0.4))"><polygon points="20,4 28,32 20,26 12,32" fill="#3B82F6" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg><div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:8px;height:8px;background:#fff;border-radius:50%;"></div></div>',
        iconSize: [40, 40],
        iconAnchor: [20, 20]
      });
      L.marker([${userLocation.latitude}, ${userLocation.longitude}], {icon: arrowIcon}).addTo(map);
      
      // Cercle de précision GPS
      L.circleMarker([${userLocation.latitude}, ${userLocation.longitude}], {
        radius: 30,
        fillColor: '#3B82F6',
        color: '#3B82F6',
        weight: 0,
        opacity: 0.12,
        fillOpacity: 0.12
      }).addTo(map);
    `
    : '';

  const fitBoundsJS =
    markers.length > 0 && !route
      ? `
      var allPoints = [
        ${userLocation ? `[${userLocation.latitude}, ${userLocation.longitude}],` : ''}
        ${markers.map((m) => `[${m.latitude}, ${m.longitude}]`).join(',')}
      ];
      if (allPoints.length > 1) {
        map.fitBounds(L.latLngBounds(allPoints), { padding: [50, 50], maxZoom: 16 });
      } else if (allPoints.length === 1) {
        map.setView(allPoints[0], 15);
      }
    `
      : '';

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"><\/script>
<style>
*{margin:0;padding:0}
html,body,#map{width:100%;height:100%;background:#0D1117}
.leaflet-control-attribution{display:none!important}
.leaflet-control-zoom{border:none!important;box-shadow:0 2px 8px rgba(0,0,0,0.3)!important}
.leaflet-control-zoom a{background:#161B22!important;color:#fff!important;border:none!important;width:36px!important;height:36px!important;line-height:36px!important;font-size:18px!important}
.leaflet-popup-content-wrapper{background:#161B22;color:#fff;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,0.3)}
.leaflet-popup-tip{background:#161B22}
.leaflet-popup-close-button{color:#8B949E!important}
</style>
</head>
<body>
<div id="map"></div>
<script>
var map=L.map('map',{zoomControl:true,attributionControl:false}).setView([${center.latitude},${center.longitude}],${zoom});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(map);
${userMarkerJS}
${markersJS}
${routeJS}
${fitBoundsJS}
<\/script>
</body>
</html>`;
}

export default function OrviaMap({
  userLocation,
  markers,
  route,
  selectedMarkerId = null,
  heading = 0,
}: OrviaMapProps) {
  const html = useMemo(
    () => generateLeafletHTML(userLocation, markers, route, selectedMarkerId, heading),
    [userLocation, markers, route, selectedMarkerId, heading]
  );

  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        <iframe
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

  // Sur mobile : utiliser react-native-webview
  let WebView: any = null;
  try {
    WebView = require('react-native-webview').default;
  } catch (e) {
    // WebView not available
  }

  if (WebView) {
    return (
      <View style={styles.container}>
        <WebView
          source={{ html }}
          style={styles.webview}
          scrollEnabled={false}
          bounces={false}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          originWhitelist={['*']}
        />
      </View>
    );
  }

  // Fallback si pas de WebView
  return <View style={[styles.container, { backgroundColor: '#0D1117' }]} />;
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COULEURS.fondPrincipal,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
