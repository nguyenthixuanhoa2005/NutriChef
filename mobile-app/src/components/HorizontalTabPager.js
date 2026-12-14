import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

const PagerSlot = React.memo(function PagerSlot({ page, isActive, index, width, mounted }) {
  return (
    <View style={[styles.pageSlot, { width }]}>
      {mounted ? page.render({ isActive, index }) : null}
    </View>
  );
});

/**
 * Horizontal swipeable tab pager backed by native paging ScrollView.
 * Mounts tabs lazily on visit or drag start so startup stays light and stable
 * while keeping swipe transitions smooth and 1:1 synced with tab taps.
 */
export default function HorizontalTabPager({
  pages = [],
  activeKey,
  onChangeKey,
  onPreviewKeyChange,
  scrollEnabled = true,
  resetKey = 'default',
}) {
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const pageWidth = measuredWidth > 0 ? measuredWidth : Math.round(windowWidth) || 375;
  const activeIndex = useMemo(() => {
    const idx = pages.findIndex((page) => page.key === activeKey);
    return idx >= 0 ? idx : 0;
  }, [activeKey, pages]);

  const [mountedIndices, setMountedIndices] = useState(() => [activeIndex]);

  const scrollViewRef = useRef(null);
  const isFingerDraggingRef = useRef(false);
  const skipNextProgrammaticScrollRef = useRef(false);
  const dragFallbackTimerRef = useRef(null);
  const hasAlignedRef = useRef(false);
  const prevResetKeyRef = useRef(resetKey);
  const lastPreviewKeyRef = useRef(activeKey);

  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      hasAlignedRef.current = false;
      setMountedIndices([activeIndex]);
    }
  }, [activeIndex, resetKey]);

  useEffect(() => {
    setMountedIndices((prev) => (prev.includes(activeIndex) ? prev : [...prev, activeIndex]));
  }, [activeIndex]);

  useEffect(() => {
    lastPreviewKeyRef.current = activeKey;
    if (!pageWidth || !scrollViewRef.current) {
      return;
    }

    if (skipNextProgrammaticScrollRef.current) {
      skipNextProgrammaticScrollRef.current = false;
      return;
    }

    const shouldAnimate = hasAlignedRef.current;
    hasAlignedRef.current = true;
    scrollViewRef.current.scrollTo({
      x: activeIndex * pageWidth,
      y: 0,
      animated: shouldAnimate,
    });
  }, [activeIndex, pageWidth, resetKey]);

  useEffect(() => () => {
    if (dragFallbackTimerRef.current) {
      clearTimeout(dragFallbackTimerRef.current);
    }
  }, []);

  const warmNeighborsImmediately = useCallback(() => {
    setMountedIndices((prev) => {
      const nextSet = new Set(prev);
      nextSet.add(activeIndex);
      if (activeIndex - 1 >= 0) nextSet.add(activeIndex - 1);
      if (activeIndex + 1 < pages.length) nextSet.add(activeIndex + 1);
      if (nextSet.size === prev.length) return prev;
      return Array.from(nextSet);
    });
  }, [activeIndex, pages.length]);

  const commitOffsetX = useCallback(
    (offsetX) => {
      if (!pageWidth || !pages.length) return;
      const settledIndex = Math.max(0, Math.min(pages.length - 1, Math.round(offsetX / pageWidth)));
      const nextKey = pages[settledIndex]?.key;
      if (!nextKey) return;

      lastPreviewKeyRef.current = nextKey;
      if (nextKey !== activeKey) {
        skipNextProgrammaticScrollRef.current = true;
        onChangeKey?.(nextKey, settledIndex);
      } else {
        onPreviewKeyChange?.(nextKey);
      }
    },
    [activeKey, onChangeKey, onPreviewKeyChange, pageWidth, pages]
  );

  const handleLayout = useCallback(
    (event) => {
      const nextWidth = Math.round(event.nativeEvent.layout.width);
      if (nextWidth > 0 && nextWidth !== measuredWidth) {
        setMeasuredWidth(nextWidth);
        requestAnimationFrame(() => {
          scrollViewRef.current?.scrollTo({
            x: activeIndex * nextWidth,
            y: 0,
            animated: false,
          });
        });
      }
    },
    [activeIndex, measuredWidth]
  );

  const handleScrollBeginDrag = useCallback(() => {
    if (dragFallbackTimerRef.current) {
      clearTimeout(dragFallbackTimerRef.current);
      dragFallbackTimerRef.current = null;
    }
    isFingerDraggingRef.current = true;
    warmNeighborsImmediately();
  }, [warmNeighborsImmediately]);

  const handleScroll = useCallback(
    (event) => {
      if (!isFingerDraggingRef.current || !pageWidth || !pages.length) {
        return;
      }
      const x = event.nativeEvent.contentOffset?.x || 0;
      const hoveredIndex = Math.max(0, Math.min(pages.length - 1, Math.round(x / pageWidth)));
      const previewKey = pages[hoveredIndex]?.key;
      if (previewKey && previewKey !== lastPreviewKeyRef.current) {
        lastPreviewKeyRef.current = previewKey;
        onPreviewKeyChange?.(previewKey);
      }
    },
    [onPreviewKeyChange, pageWidth, pages]
  );

  const handleMomentumScrollBegin = useCallback(() => {
    if (dragFallbackTimerRef.current) {
      clearTimeout(dragFallbackTimerRef.current);
      dragFallbackTimerRef.current = null;
    }
  }, []);

  const handleMomentumScrollEnd = useCallback(
    (event) => {
      if (dragFallbackTimerRef.current) {
        clearTimeout(dragFallbackTimerRef.current);
        dragFallbackTimerRef.current = null;
      }
      isFingerDraggingRef.current = false;
      const x = event.nativeEvent.contentOffset?.x ?? activeIndex * pageWidth;
      commitOffsetX(x);
    },
    [activeIndex, commitOffsetX, pageWidth]
  );

  const handleScrollEndDrag = useCallback(
    (event) => {
      const targetX = event.nativeEvent.targetContentOffset?.x;
      const velocityX = Math.abs(event.nativeEvent.velocity?.x || 0);
      const currentX = event.nativeEvent.contentOffset?.x ?? activeIndex * pageWidth;

      if (dragFallbackTimerRef.current) {
        clearTimeout(dragFallbackTimerRef.current);
      }

      // On platforms/cases where no momentum event fires (e.g., slow finger stop or web), commit cleanly.
      dragFallbackTimerRef.current = setTimeout(() => {
        isFingerDraggingRef.current = false;
        commitOffsetX(typeof targetX === 'number' ? targetX : currentX);
      }, velocityX < 0.05 && Platform.OS !== 'ios' ? 40 : 180);
    },
    [activeIndex, commitOffsetX, pageWidth]
  );

  const mountedSet = useMemo(() => new Set([...mountedIndices, activeIndex]), [activeIndex, mountedIndices]);

  return (
    <View style={styles.container} onLayout={handleLayout}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled
        bounces={false}
        directionalLockEnabled
        nestedScrollEnabled
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        scrollEnabled={scrollEnabled && pages.length > 1 && pageWidth > 0}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScroll={handleScroll}
        onMomentumScrollBegin={handleMomentumScrollBegin}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        onScrollEndDrag={handleScrollEndDrag}
        style={styles.pager}
        contentContainerStyle={styles.pagerContent}
      >
        {pages.map((page, index) => (
          <PagerSlot
            key={page.key}
            page={page}
            isActive={index === activeIndex}
            index={index}
            width={pageWidth}
            mounted={mountedSet.has(index)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  pager: {
    flex: 1,
  },
  pagerContent: {
    flexGrow: 1,
  },
  pageSlot: {
    height: '100%',
    flexShrink: 0,
    overflow: 'hidden',
  },
});
