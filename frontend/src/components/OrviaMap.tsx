import React, { useEffect, useRef } from 'react';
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

export default function OrviaMap({
  userLocation,
  markers,
  route,
  selectedMarkerId = null,
  heading = 0,
}: OrviaMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const center = userLocation || { latitude: 48.8566, longitude: 2.3522 };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    
    // Load Leaflet CSS
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    // Load Leaflet JS
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => {
      if (mapRef.current && !mapInstanceRef.current) {
        const L = (window as any).L;
        const map = L.map(mapRef.current, {
          zoomControl: true,
          attributionControl: false,
        }).setView([center.latitude, center.longitude], 13);

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
        }).addTo(map);

        mapInstanceRef.current = map;
      }
    };
    document.head.appendChild(script);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update map when props change
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const L = (window as any).L;
    const map = mapInstanceRef.current;

    // Clear existing layers except tile layer
    map.eachLayer((layer: any) => {
      if (!layer._url) map.removeLayer(layer);
    });

    // Add user marker
    if (userLocation) {
      const arrowIcon = L.divIcon({
        className: '',
        html: `<div style="width:40px;height:40px;position:relative;">
          <svg viewBox="0 0 40 40" style="width:40px;height:40px;transform:rotate(${heading}deg);filter:drop-shadow(0 2px 4px rgba(0,0,0,0.4))">
            <polygon points="20,4 28,32 20,26 12,32" fill="#3B82F6" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
          </svg>
          <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:8px;height:8px;background:#fff;border-radius:50%;"></div>
        </div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      });
      L.marker([userLocation.latitude, userLocation.longitude], { icon: arrowIcon }).addTo(map);
    }

    // Add markers
    markers.forEach((m) => {
      const isSelected = m.id === selectedMarkerId;
      L.circleMarker([m.latitude, m.longitude], {
        radius: isSelected ? 12 : 8,
        fillColor: m.color || '#8B5CF6',
        color: isSelected ? '#fff' : m.color || '#8B5CF6',
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: 0.8,
      }).addTo(map).bindPopup(`<b>${m.title}</b>`);
    });

    // Add route
    if (route && route.coordinates.length > 0) {
      const coords = route.coordinates.map((c) => [c[1], c[0]]);
      const polyline = L.polyline(coords, {
        color: '#8B5CF6',
        weight: 5,
        opacity: 0.8,
      }).addTo(map);
      map.fitBounds(polyline.getBounds(), { padding: [40, 40] });
    } else if (markers.length > 0) {
      const allPoints = [
        ...(userLocation ? [[userLocation.latitude, userLocation.longitude]] : []),
        ...markers.map((m) => [m.latitude, m.longitude]),
      ];
      if (allPoints.length > 1) {
        map.fitBounds(L.latLngBounds(allPoints as any), { padding: [50, 50], maxZoom: 16 });
      }
    }
  }, [userLocation, markers, route, selectedMarkerId, heading]);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        <div
          ref={mapRef}
          style={{
            width: '100%',
            height: '100%',
            position: 'absolute',
            top: 0,
            left: 0,
            zIndex: 0,
          }}
        />
      </View>
    );
  }

  // For native, use WebView with Leaflet
  const { WebView } = require('react-native-webview');
  const html = generateLeafletHTML(userLocation, markers, route, selectedMarkerId, heading);
  
  return (
    <View style={styles.container}>
      <WebView
        source={{ html }}
        style={{ flex: 1 }}
        scrollEnabled={false}
        javaScriptEnabled={true}
      />
    </View>
  );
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

  const markersJS = markers.map((m) => {
    const isSelected = m.id === selectedMarkerId;
    const color = m.color || '#8B5CF6';
    return `L.circleMarker([${m.latitude}, ${m.longitude}], {radius: ${isSelected ? 12 : 8}, fillColor: '${color}', color: '${isSelected ? '#fff' : color}', weight: ${isSelected ? 3 : 2}, opacity: 1, fillOpacity: 0.8}).addTo(map).bindPopup('<b>${m.title.replace(/'/g, "\\'")}</b>');`;
  }).join('\n');

  const routeJS = route ? `var routeCoords = [${route.coordinates.map((c) => `[${c[1]}, ${c[0]}]`).join(',')}]; L.polyline(routeCoords, {color: '#8B5CF6', weight: 5, opacity: 0.8}).addTo(map); map.fitBounds(L.latLngBounds(routeCoords), {padding: [40, 40]});` : '';

  const userMarkerJS = userLocation ? `var arrowIcon = L.divIcon({className: '', html: '<div style="width:40px;height:40px;"><svg viewBox="0 0 40 40" style="width:40px;height:40px;transform:rotate(${heading}deg);"><polygon points="20,4 28,32 20,26 12,32" fill="#3B82F6" stroke="#fff" stroke-width="2"/></svg></div>', iconSize: [40, 40], iconAnchor: [20, 20]}); L.marker([${userLocation.latitude}, ${userLocation.longitude}], {icon: arrowIcon}).addTo(map);` : '';

  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><style>*{margin:0;padding:0}html,body,#map{width:100%;height:100%;background:#0D1117}.leaflet-control-attribution{display:none!important}</style></head><body><div id="map"></div><script>var map=L.map('map',{zoomControl:true,attributionControl:false}).setView([${center.latitude},${center.longitude}],${zoom});L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(map);${userMarkerJS}${markersJS}${routeJS}</script></body></html>`;
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COULEURS.fondPrincipal,
    zIndex: 0,
  },
});
