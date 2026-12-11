import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, THEME } from '../constants/theme';

export const extractYouTubeVideoId = (rawUrl) => {
  const input = String(rawUrl || '').trim();
  if (!input) return null;

  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
  ];

  for (const regex of patterns) {
    const match = input.match(regex);
    if (match?.[1]) {
      return match[1];
    }
  }

  return null;
};

const buildPlayerHtml = (videoId, loopEnabled) => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #0f172a; overflow: hidden; }
    #player { width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="player"></div>
  <script src="https://www.youtube.com/iframe_api"></script>
  <script>
    var player = null;
    var loopOn = ${loopEnabled ? 'true' : 'false'};
    var isPlaying = true;

    function notifyRN(payload) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }

    function onYouTubeIframeAPIReady() {
      player = new YT.Player('player', {
        videoId: '${videoId}',
        playerVars: {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          controls: 1,
          fs: 1,
          enablejsapi: 1,
          origin: 'https://www.youtube.com'
        },
        events: {
          onReady: function(e) {
            notifyRN({ type: 'ready' });
            e.target.playVideo();
          },
          onStateChange: function(e) {
            if (e.data === YT.PlayerState.PLAYING) {
              isPlaying = true;
              notifyRN({ type: 'state', playing: true });
            } else if (e.data === YT.PlayerState.PAUSED) {
              isPlaying = false;
              notifyRN({ type: 'state', playing: false });
            } else if (e.data === YT.PlayerState.ENDED) {
              if (loopOn && player) {
                player.seekTo(0, true);
                player.playVideo();
              } else {
                isPlaying = false;
                notifyRN({ type: 'state', playing: false });
              }
            }
          },
          onError: function(e) {
            notifyRN({ type: 'error', code: e.data });
          }
        }
      });
    }

    window.__ncSeekBy = function(delta) {
      if (!player || typeof player.getCurrentTime !== 'function') return;
      var dur = typeof player.getDuration === 'function' ? player.getDuration() : 9999;
      var next = Math.max(0, Math.min(dur || 9999, player.getCurrentTime() + delta));
      player.seekTo(next, true);
    };

    window.__ncTogglePlay = function() {
      if (!player) return;
      if (isPlaying) {
        player.pauseVideo();
      } else {
        player.playVideo();
      }
    };

    window.__ncReplay = function() {
      if (!player) return;
      player.seekTo(0, true);
      player.playVideo();
    };

    window.__ncSetLoop = function(enabled) {
      loopOn = Boolean(enabled);
    };
  </script>
</body>
</html>
`;

export default function YouTubeStepPlayer({
  videoUrl,
  label = 'Video hướng dẫn bước này',
  compact = false,
  large = false,
}) {
  const videoId = useMemo(() => extractYouTubeVideoId(videoUrl), [videoUrl]);
  const [expanded, setExpanded] = useState(false);
  const [loadingPlayer, setLoadingPlayer] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [embedError, setEmbedError] = useState(false);

  const webViewRef = useRef(null);
  const loopEnabledRef = useRef(loopEnabled);
  loopEnabledRef.current = loopEnabled;

  // Keep WebView source strictly stable per videoId so state updates (loading, play/pause, loop)
  // never reload the WKWebView iframe in a loop or trigger iOS memory pressure crashes.
  // Use inline HTML with baseUrl='https://www.youtube.com' so YouTube iframe API accepts the
  // embed origin — loading from a backend/ngrok URL causes error 150/152 on most videos.
  const webViewSource = useMemo(
    () =>
      videoId
        ? {
            html: buildPlayerHtml(videoId, true),
            baseUrl: 'https://www.youtube.com',
          }
        : null,
    [videoId]
  );

  if (!videoId) {
    return null;
  }

  const thumbnailUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  const canonicalWatchUrl = `https://www.youtube.com/watch?v=${videoId}`;

  const runJs = (code) => {
    webViewRef.current?.injectJavaScript(`${code}; true;`);
  };

  const handleToggleLoop = () => {
    const next = !loopEnabled;
    setLoopEnabled(next);
    runJs(`window.__ncSetLoop && window.__ncSetLoop(${next ? 'true' : 'false'})`);
  };

  const handleOpenExternal = async () => {
    try {
      await WebBrowser.openBrowserAsync(String(videoUrl || canonicalWatchUrl));
    } catch {
      // Ignore browser open failure.
    }
  };

  if (!expanded) {
    if (large) {
      return (
        <Pressable
          style={({ pressed }) => [
            styles.largePreviewCard,
            pressed && styles.previewCardPressed,
          ]}
          onPress={(e) => {
            e.stopPropagation();
            setEmbedError(false);
            setLoadingPlayer(true);
            setIsPlaying(true);
            setExpanded(true);
          }}
        >
          <View style={styles.largeThumbWrap}>
            <Image source={{ uri: thumbnailUrl }} style={styles.thumbImage} resizeMode="cover" />
            <View style={styles.largeThumbOverlay}>
              <View style={styles.largePlayCircle}>
                <MaterialCommunityIcons name="play" size={34} color={COLORS.white} />
              </View>
            </View>
            <View style={styles.largeYoutubeBadge}>
              <MaterialCommunityIcons name="youtube" size={16} color={COLORS.white} />
              <Text style={styles.largeYoutubeBadgeText}>Video hướng dẫn</Text>
            </View>
          </View>

          <View style={styles.largePreviewFooter}>
            <View style={styles.previewInfo}>
              <Text style={styles.largePreviewTitle} numberOfLines={1}>
                {label}
              </Text>
              <Text style={styles.largePreviewSub} numberOfLines={1}>
                Chạm để phát to rõ · Tua ±10s · Tự lặp lại
              </Text>
            </View>
            <View style={styles.largeWatchPill}>
              <MaterialCommunityIcons name="play-circle" size={16} color={COLORS.white} />
              <Text style={styles.largeWatchPillText}>Xem ngay</Text>
            </View>
          </View>
        </Pressable>
      );
    }

    return (
      <Pressable
        style={({ pressed }) => [
          styles.previewCard,
          compact && styles.previewCardCompact,
          pressed && styles.previewCardPressed,
        ]}
        onPress={(e) => {
          e.stopPropagation();
          setEmbedError(false);
          setLoadingPlayer(true);
          setIsPlaying(true);
          setExpanded(true);
        }}
      >
        <View style={[styles.thumbWrap, compact && styles.thumbWrapCompact]}>
          <Image source={{ uri: thumbnailUrl }} style={styles.thumbImage} />
          <View style={styles.thumbOverlay}>
            <View style={styles.playCircle}>
              <MaterialCommunityIcons name="play" size={22} color={COLORS.white} />
            </View>
          </View>
          <View style={styles.youtubeBadge}>
            <MaterialCommunityIcons name="youtube" size={14} color={COLORS.white} />
            <Text style={styles.youtubeBadgeText}>Video</Text>
          </View>
        </View>

        <View style={styles.previewInfo}>
          <Text style={styles.previewTitle} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.previewSub} numberOfLines={1}>
            Chạm để phát trực tiếp · Tua ±10s · Tự lặp lại
          </Text>
        </View>

        <Feather name="play-circle" size={20} color={COLORS.primary} />
      </Pressable>
    );
  }

  return (
    <View style={styles.playerCard} onStartShouldSetResponder={() => true}>
      <View style={styles.playerHeader}>
        <View style={styles.playerHeaderLeft}>
          <MaterialCommunityIcons name="youtube" size={18} color={COLORS.google} />
          <Text style={styles.playerHeaderTitle} numberOfLines={1}>
            {label}
          </Text>
        </View>

        <View style={styles.playerHeaderActions}>
          <Pressable
            style={styles.headerMiniBtn}
            onPress={(e) => {
              e.stopPropagation();
              handleOpenExternal();
            }}
            hitSlop={6}
          >
            <Feather name="external-link" size={14} color={COLORS.textSecondary} />
          </Pressable>

          <Pressable
            style={styles.headerMiniBtn}
            onPress={(e) => {
              e.stopPropagation();
              setExpanded(false);
            }}
            hitSlop={6}
          >
            <MaterialCommunityIcons name="close" size={16} color={COLORS.textSecondary} />
          </Pressable>
        </View>
      </View>

      <View style={[styles.videoFrame, compact && styles.videoFrameCompact, large && styles.videoFrameLarge]}>
        {Platform.OS === 'web' ? (
          <iframe
            title={label}
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1${loopEnabled ? `&loop=1&playlist=${videoId}` : ''}`}
            style={{ width: '100%', height: '100%', border: 0 }}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : embedError ? (
          <View style={styles.errorBox}>
            <MaterialCommunityIcons name="youtube" size={36} color="#FF0000" />
            <Text style={styles.errorTitle}>Không thể phát trong ứng dụng</Text>
            <Text style={styles.errorText}>
              Video này bị giới hạn nhúng bởi chủ sở hữu.{'\n'}Bấm bên dưới để xem trực tiếp trên YouTube.
            </Text>
            <Pressable style={styles.externalFallbackBtn} onPress={handleOpenExternal}>
              <MaterialCommunityIcons name="youtube" size={16} color={COLORS.white} />
              <Text style={styles.externalFallbackText}>Mở YouTube</Text>
              <Feather name="external-link" size={13} color={COLORS.white} />
            </Pressable>
          </View>
        ) : (
          <>
            <WebView
              ref={webViewRef}
              source={webViewSource}
              style={styles.webView}
              javaScriptEnabled
              domStorageEnabled
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              allowsFullscreenVideo
              originWhitelist={['*']}
              onLoadEnd={() => setLoadingPlayer(false)}
              onError={() => {
                setLoadingPlayer(false);
                setEmbedError(true);
              }}
              onHttpError={() => {
                setLoadingPlayer(false);
                setEmbedError(true);
              }}
              onContentProcessDidTerminate={() => {
                setLoadingPlayer(false);
                setEmbedError(true);
              }}
              onMessage={(event) => {
                try {
                  const msg = JSON.parse(event.nativeEvent.data);
                  if (msg.type === 'ready') {
                    setLoadingPlayer(false);
                    runJs(`window.__ncSetLoop && window.__ncSetLoop(${loopEnabledRef.current ? 'true' : 'false'})`);
                  } else if (msg.type === 'state') {
                    setIsPlaying(Boolean(msg.playing));
                  } else if (msg.type === 'error') {
                    setLoadingPlayer(false);
                    if (msg.code === 101 || msg.code === 150 || msg.code === 152 || msg.code === 153) {
                      setEmbedError(true);
                    }
                  }
                } catch {
                  // Ignore malformed player messages.
                }
              }}
            />
            {loadingPlayer ? (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.loadingText}>Đang tải video...</Text>
              </View>
            ) : null}
          </>
        )}
      </View>

      {Platform.OS !== 'web' && !embedError ? (
        <View style={styles.controlsBar}>
          <Pressable
            style={styles.ctrlBtn}
            onPress={(e) => {
              e.stopPropagation();
              runJs('window.__ncSeekBy && window.__ncSeekBy(-10)');
            }}
          >
            <MaterialCommunityIcons name="rewind-10" size={18} color={COLORS.textHeading} />
            <Text style={styles.ctrlBtnText}>-10s</Text>
          </Pressable>

          <Pressable
            style={[styles.ctrlBtn, styles.ctrlBtnPrimary]}
            onPress={(e) => {
              e.stopPropagation();
              runJs('window.__ncTogglePlay && window.__ncTogglePlay()');
            }}
          >
            <MaterialCommunityIcons
              name={isPlaying ? 'pause' : 'play'}
              size={18}
              color={COLORS.white}
            />
            <Text style={styles.ctrlBtnPrimaryText}>{isPlaying ? 'Dừng' : 'Phát'}</Text>
          </Pressable>

          <Pressable
            style={styles.ctrlBtn}
            onPress={(e) => {
              e.stopPropagation();
              runJs('window.__ncSeekBy && window.__ncSeekBy(10)');
            }}
          >
            <MaterialCommunityIcons name="fast-forward-10" size={18} color={COLORS.textHeading} />
            <Text style={styles.ctrlBtnText}>+10s</Text>
          </Pressable>

          <Pressable
            style={styles.ctrlBtn}
            onPress={(e) => {
              e.stopPropagation();
              runJs('window.__ncReplay && window.__ncReplay()');
            }}
          >
            <MaterialCommunityIcons name="replay" size={17} color={COLORS.textHeading} />
          </Pressable>

          <Pressable
            style={[styles.ctrlBtn, loopEnabled && styles.ctrlBtnLoopActive]}
            onPress={(e) => {
              e.stopPropagation();
              handleToggleLoop();
            }}
          >
            <MaterialCommunityIcons
              name={loopEnabled ? 'repeat' : 'repeat-off'}
              size={17}
              color={loopEnabled ? COLORS.primaryDark : COLORS.textMuted}
            />
            <Text style={[styles.ctrlBtnText, loopEnabled && styles.ctrlBtnLoopText]}>Lặp</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  previewCard: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 14,
    padding: 8,
  },
  previewCardCompact: {
    marginTop: 14,
    width: '100%',
  },
  previewCardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  thumbWrap: {
    position: 'relative',
    width: 100,
    height: 62,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: COLORS.text,
  },
  thumbWrapCompact: {
    width: 88,
    height: 54,
  },
  largePreviewCard: {
    marginTop: 14,
    width: '100%',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    overflow: 'hidden',
    ...THEME.shadow.card,
  },
  largeThumbWrap: {
    position: 'relative',
    width: '100%',
    aspectRatio: 16 / 9,
    minHeight: 195,
    backgroundColor: '#0f172a',
  },
  largeThumbOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  largePlayCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadow.elevated,
  },
  largeYoutubeBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  largeYoutubeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.white,
  },
  largePreviewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: COLORS.primarySoft,
  },
  largePreviewTitle: {
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
  },
  largePreviewSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  largeWatchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  largeWatchPillText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  youtubeBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  youtubeBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.white,
  },
  previewInfo: {
    flex: 1,
  },
  previewTitle: {
    fontSize: 13.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.text,
  },
  previewSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  playerCard: {
    marginTop: 12,
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
    ...THEME.shadow.card,
  },
  playerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    gap: 8,
  },
  playerHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  playerHeaderTitle: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textHeading,
  },
  playerHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerMiniBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#0f172a',
    position: 'relative',
  },
  videoFrameCompact: {
    aspectRatio: 16 / 9,
  },
  videoFrameLarge: {
    aspectRatio: 16 / 9,
    minHeight: 220,
  },
  webView: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  loadingText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
  },
  errorBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
  },
  errorTitle: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorText: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 4,
  },
  externalFallbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  externalFallbackText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  controlsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  ctrlBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textHeading,
  },
  ctrlBtnPrimary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
  },
  ctrlBtnPrimaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },
  ctrlBtnLoopActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  ctrlBtnLoopText: {
    color: COLORS.primaryDark,
  },
});
