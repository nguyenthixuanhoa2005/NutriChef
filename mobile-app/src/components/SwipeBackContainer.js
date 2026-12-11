import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, PanResponder, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, THEME } from '../constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const EDGE_HIT_WIDTH = 44;
const SWIPE_ACTIVATE_DX = 12;
const COMPLETE_DISTANCE = SCREEN_WIDTH * 0.28;
const COMPLETE_VELOCITY_X = 0.45;

/**
 * Wraps sub-screens to provide an interactive left-edge swipe-right gesture
 * that navigates back to the previous screen cleanly.
 */
export default function SwipeBackContainer({
  enabled = false,
  onSwipeBack,
  resetKey,
  children,
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const enabledRef = useRef(enabled);
  const onSwipeBackRef = useRef(onSwipeBack);

  useEffect(() => {
    enabledRef.current = enabled;
    onSwipeBackRef.current = onSwipeBack;
    if (!enabled) {
      translateX.setValue(0);
    }
  }, [enabled, onSwipeBack, translateX]);

  useEffect(() => {
    translateX.setValue(0);
  }, [resetKey, translateX]);

  const resetPosition = () => {
    Animated.spring(translateX, {
      toValue: 0,
      tension: 85,
      friction: 13,
      useNativeDriver: true,
    }).start();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gestureState) => {
          if (!enabledRef.current || typeof onSwipeBackRef.current !== 'function') {
            return false;
          }
          const startedAtLeftEdge = gestureState.x0 <= EDGE_HIT_WIDTH;
          const isHorizontalRight =
            gestureState.dx > SWIPE_ACTIVATE_DX &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.45;
          return startedAtLeftEdge && isHorizontalRight;
        },
        onPanResponderMove: (_, gestureState) => {
          const clamped = Math.max(0, Math.min(SCREEN_WIDTH, gestureState.dx));
          translateX.setValue(clamped);
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, gestureState) => {
          const shouldNavigateBack =
            gestureState.dx > COMPLETE_DISTANCE ||
            (gestureState.dx > 45 && gestureState.vx > COMPLETE_VELOCITY_X);

          if (shouldNavigateBack) {
            Animated.timing(translateX, {
              toValue: SCREEN_WIDTH,
              duration: 160,
              useNativeDriver: true,
            }).start(() => {
              translateX.setValue(0);
              onSwipeBackRef.current?.();
            });
            return;
          }

          resetPosition();
        },
        onPanResponderTerminate: () => {
          resetPosition();
        },
      }),
    [translateX]
  );

  const backdropOpacity = translateX.interpolate({
    inputRange: [0, SCREEN_WIDTH * 0.35, SCREEN_WIDTH],
    outputRange: [0, 0.12, 0],
    extrapolate: 'clamp',
  });

  const hintOpacity = translateX.interpolate({
    inputRange: [0, 18, 90],
    outputRange: [0, 0.55, 1],
    extrapolate: 'clamp',
  });

  const hintScale = translateX.interpolate({
    inputRange: [0, 30, COMPLETE_DISTANCE],
    outputRange: [0.75, 0.92, 1.05],
    extrapolate: 'clamp',
  });

  const hintTranslateX = translateX.interpolate({
    inputRange: [0, COMPLETE_DISTANCE],
    outputRange: [-18, 14],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.root} {...panResponder.panHandlers}>
      {enabled ? (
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
          enabled ? { transform: [{ translateX }] } : null,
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
