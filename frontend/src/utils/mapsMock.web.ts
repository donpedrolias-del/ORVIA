// Mock for react-native-maps on web platform
// This prevents import errors when the native module is not available

import React from 'react';
import { View, StyleSheet } from 'react-native';

const MockMapView = ({ children, style, ...props }: any) => (
  <View style={[styles.container, style]}>{children}</View>
);

const MockMarker = ({ children }: any) => <>{children}</>;
const MockPolyline = () => null;
const MockPolygon = () => null;
const MockCircle = () => null;
const MockCallout = ({ children }: any) => <>{children}</>;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
});

export default MockMapView;
export const Marker = MockMarker;
export const Polyline = MockPolyline;
export const Polygon = MockPolygon;
export const Circle = MockCircle;
export const Callout = MockCallout;
export const PROVIDER_GOOGLE = 'google';
export const PROVIDER_DEFAULT = null;
