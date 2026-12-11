import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, THEME } from '../constants/theme';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const EDGE_HIT_WIDTH = 26;
const SWIPE_ACTIVATE_DX = 16;
const COMPLETE_VELOCITY_X = 0.45;

/**
 * Wraps sub-screens to provide an interactive left-edge swipe-right gesture
 * that navigates back to the previous screen cleanly.
 */
export default function SwipeBackContainer({
  enabled = false,
  onSwipeBack,
  resetKey,
  transparentRoot = false,
  children,
}) {
  const { width: rawWidth } = useWindowDimensions();
  const screenWidth = Math.max(320, Math.round(rawWidth) || 375);
  const completeDistance = screenWidth * 0.28;

  const translateX = useRef(new Animated.Value(0)).current;
  const enabledRef = useRef(enabled);
  const onSwipeBackRef = useRef(onSwipeBack);
  const screenWidthRef = useRef(screenWidth);
  const completingRef = useRef(false);

  useEffect(() => {
    screenWidthRef.current = screenWidth;
  }, [screenWidth]);

  useEffect(() => {
    enabledRef.current = enabled;
    onSwipeBackRef.current = onSwipeBack;
    if (!enabled) {
      completingRef.current = false;
      translateX.setValue(0);
    }
  }, [enabled, onSwipeBack, translateX]);

  useEffect(() => {
    completingRef.current = false;
    translateX.setValue(0);
  }, [resetKey, translateX]);

  const resetPosition = () => {
    Animated.spring(translateX, {
      toValue: 0,
      tension: 85,
      friction: 13,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gestureState) => {
          if (
            completingRef.current ||
            !enabledRef.current ||
            typeof onSwipeBackRef.current !== 'function'
          ) {
            return false;
          }
          const startedAtLeftEdge = gestureState.x0 <= EDGE_HIT_WIDTH;
          const isHorizontalRight =
            gestureState.dx > SWIPE_ACTIVATE_DX &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.45;
          return startedAtLeftEdge && isHorizontalRight;
        },
        onPanResponderMove: (_, gestureState) => {
          const width = screenWidthRef.current;
          const clamped = Math.max(0, Math.min(width, gestureState.dx));
          translateX.setValue(clamped);
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, gestureState) => {
          const width = screenWidthRef.current;
          const shouldNavigateBack =
            gestureState.dx > width * 0.28 ||
            (gestureState.dx > 45 && gestureState.vx > COMPLETE_VELOCITY_X);

          if (shouldNavigateBack && !completingRef.current) {
            completingRef.current = true;
            Animated.timing(translateX, {
              toValue: width,
              duration: 160,
              useNativeDriver: USE_NATIVE_DRIVER,
            }).start(({ finished }) => {
              if (!finished) {
                completingRef.current = false;
                resetPosition();
                return;
              }
              onSwipeBackRef.current?.();
              requestAnimationFrame(() => {
                completingRef.current = false;
                translateX.setValue(0);
              });
            });
            return;
          }

          resetPosition();
        },
        onPanResponderTerminate: () => {
          if (!completingRef.current) {
            resetPosition();
          }
        },
      }),
    [translateX]
  );

  const backdropOpacity = translateX.interpolate({
    inputRange: [0, screenWidth * 0.35, screenWidth],
    outputRange: [0, 0.12, 0],
    extrapolate: 'clamp',
  });

  const hintOpacity = translateX.interpolate({
    inputRange: [0, 18, 90],
    outputRange: [0, 0.55, 1],
    extrapolate: 'clamp',
  });

  const hintScale = translateX.interpolate({
    inputRange: [0, 30, completeDistance],
    outputRange: [0.75, 0.92, 1.05],
    extrapolate: 'clamp',
  });

  const hintTranslateX = translateX.interpolate({
    inputRange: [0, completeDistance],
    outputRange: [-18, 14],
    extrapolate: 'clamp',
  });

  const swipeActive = enabled && Platform.OS !== 'web';

  return (
    <View
      style={[styles.root, transparentRoot && styles.rootTransparent]}
      {...(swipeActive ? panResponder.panHandlers : {})}
    >
      {swipeActive ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.underlayBackdrop, { opacity: backdropOpacity }]}
        >
          <Animated.View
            style={[
              styles.backCuePill,
              {
                opacity: hintOpacity,
                transform: [{ translateX: hintTranslateX }, { scale: hintScale }],
              },
            ]}
          >
            <Feather name="chevron-left" size={20} color={COLORS.white} />
            <Text style={styles.backCueText}>Quay lại</Text>
          </Animated.View>
        </Animated.View>
      ) : null}

      <Animated.View
        style={[
          styles.pageLayer,
          swipeActive ? { transform: [{ translateX }] } : null,
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  rootTransparent: {
    backgroundColor: 'transparent',
  },
  underlayBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.text,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  backCuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    ...THEME.shadow.elevated,
  },
  backCueText: {
    color: COLORS.white,
    fontSize: 13,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
  },
  pageLayer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
