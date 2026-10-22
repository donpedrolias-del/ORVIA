import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, Platform, Text } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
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

// Style sombre pour Google Maps (Android)
const darkMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#1a1a2e' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1a1a2e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8B5CF6' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2d2d44' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#9ca5b3' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0e1626' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

export default function OrviaMap({
  userLocation,
  markers,
  route,
  selectedMarkerId,
  heading = 0,
  onMarkerPress,
}: OrviaMapProps) {
  const mapRef = useRef<MapView>(null);
  const center = userLocation || { latitude: 48.8566, longitude: 2.3522 };

  // Fit to route or markers when they change
  useEffect(() => {
    if (mapRef.current && route && route.coordinates.length > 0) {
      const coords = route.coordinates.map(c => ({ latitude: c[1], longitude: c[0] }));
      setTimeout(() => {
        mapRef.current?.fitToCoordinates(coords, {
          edgePadding: { top: 100, right: 50, bottom: 200, left: 50 },
          animated: true,
        });
      }, 500);
    } else if (mapRef.current && markers.length > 0) {
      const allCoords = [
        ...(userLocation ? [userLocation] : []),
        ...markers.map(m => ({ latitude: m.latitude, longitude: m.longitude })),
      ];
      if (allCoords.length > 1) {
        setTimeout(() => {
          mapRef.current?.fitToCoordinates(allCoords, {
            edgePadding: { top: 100, right: 50, bottom: 200, left: 50 },
            animated: true,
          });
        }, 500);
      }
    }
  }, [route, markers, userLocation]);

  const routeCoords = route 
    ? route.coordinates.map(c => ({ latitude: c[1], longitude: c[0] })) 
    : [];

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={{
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        customMapStyle={Platform.OS === 'android' ? darkMapStyle : undefined}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        rotateEnabled={true}
        pitchEnabled={false}
        mapType="standard"
      >
        {/* User location marker with direction arrow */}
        {userLocation && (
          <Marker
            coordinate={userLocation}
            anchor={{ x: 0.5, y: 0.5 }}
            rotation={heading}
            flat={true}
          >
            <View style={styles.userMarker}>
              <View style={styles.userArrow} />
              <View style={styles.userDot} />
            </View>
          </Marker>
        )}

        {/* Place markers */}
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
            title={marker.title}
            pinColor={marker.color || '#8B5CF6'}
            onPress={() => onMarkerPress?.(marker.id)}
          />
        ))}

        {/* Route polyline */}
        {routeCoords.length > 0 && (
          <Polyline
            coordinates={routeCoords}
            strokeColor="#8B5CF6"
            strokeWidth={5}
            lineCap="round"
            lineJoin="round"
          />
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COULEURS.fondPrincipal,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  userMarker: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderBottomWidth: 25,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#3B82F6',
    position: 'absolute',
    top: 2,
  },
  userDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
});
