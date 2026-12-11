import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../theme';

const BRAND_LOGO = require('../../../assets/splash-icon.png');

/**
 * Reusable NutriChef brand logo with instant vector fallback if the PNG asset
 * fails to decode or is still loading in Expo Go.
 */
export function BrandLogo({ size = 40, borderRadius, style }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const radius = borderRadius ?? Math.round(size * 0.25);
  const showImage = loaded && !failed;

  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: radius }, style]}>
      {!showImage ? (
        <View style={[styles.fallbackBadge, { borderRadius: radius }]}>
          <MaterialCommunityIcons name="chef-hat" size={Math.round(size * 0.56)} color={COLORS.white} />
        </View>
      ) : null}

      {!failed ? (
        <Image
          source={BRAND_LOGO}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={[
            styles.image,
            { borderRadius: radius, opacity: showImage ? 1 : 0 },
          ]}
          resizeMode="contain"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fallbackBadge: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
