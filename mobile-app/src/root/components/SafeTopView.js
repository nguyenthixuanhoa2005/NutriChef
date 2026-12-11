import React, { useCallback, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Top safe-area container that avoids double top padding when the host
 * container (e.g., Expo Go iOS or non-edge-to-edge Android) already starts
 * below the system status bar.
 */
export function SafeTopView({
  backgroundColor,
  enabled = true,
  style,
  children,
}) {
  const insets = useSafeAreaInsets();
  const frame = useSafeAreaFrame();
  const viewRef = useRef(null);
  const measuredOnceRef = useRef(false);
  const [hostTopOffset, setHostTopOffset] = useState(0);

  const handleLayout = useCallback(() => {
    if (!enabled || Platform.OS === 'web' || measuredOnceRef.current) {
      return;
    }

    viewRef.current?.measureInWindow?.((_, y, width, height) => {
      if (
        typeof y === 'number' &&
        Number.isFinite(y) &&
        width > 0 &&
        height > 0 &&
        y >= 0 &&
        y <= insets.top + 2
      ) {
        measuredOnceRef.current = true;
        setHostTopOffset((prev) => (Math.abs(prev - y) < 1 ? prev : y));
      }
    });
  }, [enabled, insets.top]);

  let topPadding = 0;
  if (enabled) {
    const safeFrameY = Math.max(0, Math.min(insets.top, frame.y || 0));
    const clampedHostOffset = Math.max(0, Math.min(insets.top, Math.max(hostTopOffset, safeFrameY)));
    topPadding = Math.max(0, insets.top - clampedHostOffset);
  }

  return (
    <View
      ref={viewRef}
      onLayout={handleLayout}
      collapsable={false}
      style={[{ backgroundColor, paddingTop: topPadding }, style]}
    >
      {children}
    </View>
  );
}
