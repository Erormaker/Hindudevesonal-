import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TranslationStrings } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { VideoItem } from '../types/video';
import {
  copyVideoLink,
  detectShareCapabilities,
  openSocialShareTarget,
  shareMp4FileForWhatsAppStatus,
  shareViaNativeWebShare,
  WhatsAppStatusStage,
} from '../utils/share';

interface ShareBottomSheetProps {
  visible: boolean;
  video: VideoItem | null;
  t: TranslationStrings;
  onClose: () => void;
}

export const ShareBottomSheet: React.FC<ShareBottomSheetProps> = ({
  visible,
  video,
  t,
  onClose,
}) => {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [stageLabel, setStageLabel] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [showOpenWhatsappFallback, setShowOpenWhatsappFallback] = useState(false);
  const [showRetry, setShowRetry] = useState(false);
  const [isProcessingStatusShare, setIsProcessingStatusShare] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const capabilities = useMemo(() => detectShareCapabilities(), []);

  useEffect(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStatusMessage(null);
    setStageLabel(null);
    setDownloadProgress(null);
    setShowOpenWhatsappFallback(false);
    setShowRetry(false);
    setIsProcessingStatusShare(false);
  }, [video?.video_id, visible]);

  if (!video) return null;

  const mapStageLabel = (stage: WhatsAppStatusStage): string => {
    switch (stage) {
      case 'preparing':
        return t.share.stagePreparing;
      case 'checking':
        return t.share.stageChecking;
      case 'downloading':
        return t.share.stageDownloading;
      case 'validating':
        return t.share.stageValidating;
      case 'sharing':
        return t.share.stagePreparingWa;
      case 'opened':
        return t.share.stageOpened;
      case 'failed':
        return t.share.stageFailed;
    }
  };

  const handleCancelDownload = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsProcessingStatusShare(false);
    setStageLabel(null);
    setDownloadProgress(null);
    setStatusMessage(t.share.shareCancelled);
    setShowRetry(true);
  };

  const handleWhatsAppStatus = async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStatusMessage(null);
    setStageLabel(t.share.stagePreparing);
    setDownloadProgress(null);
    setShowOpenWhatsappFallback(false);
    setShowRetry(false);
    setIsProcessingStatusShare(true);

    try {
      const result = await shareMp4FileForWhatsAppStatus(video, {
        signal: controller.signal,
        messages: {
          noMp4Error: t.share.noMp4Error,
          fileShareUnsupported: t.share.fileShareUnsupported,
          waStatusSuccess: t.share.waStatusSuccess,
          waStatusDownloaded: t.share.waStatusDownloaded,
          shareCancelled: t.share.shareCancelled,
          invalidMp4File: t.share.invalidMp4File,
        },
        onProgress: (pct) => setDownloadProgress(pct),
        onStage: (stage) => setStageLabel(mapStageLabel(stage)),
      });

      setStatusMessage(result.message);
      if (result.status === 'no_mp4' || result.status === 'unsupported') {
        setShowOpenWhatsappFallback(true);
      } else if (result.status === 'cancelled') {
        setShowRetry(true);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setStatusMessage(t.share.shareCancelled);
        setShowRetry(true);
      } else {
        setStageLabel(t.share.stageFailed);
        setStatusMessage(
          err instanceof Error ? err.message : 'Unable to prepare MP4 file for WhatsApp Status.'
        );
        setShowRetry(true);
        setShowOpenWhatsappFallback(true);
      }
    } finally {
      setIsProcessingStatusShare(false);
      abortControllerRef.current = null;
    }
  };

  const handleSocial = async (
    target: 'whatsapp' | 'whatsapp_business' | 'telegram' | 'facebook' | 'instagram' | 'snapchat'
  ) => {
    setStatusMessage(null);
    setShowOpenWhatsappFallback(false);
    setShowRetry(false);
    const res = await openSocialShareTarget(target, video);
    if (res.message) {
      setStatusMessage(res.message);
    }
  };

  const handleNativeShare = async () => {
    setStatusMessage(null);
    setShowOpenWhatsappFallback(false);
    setShowRetry(false);
    try {
      const shared = await shareViaNativeWebShare(video);
      if (!shared) {
        setStatusMessage(t.share.nativeUnsupported);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setStatusMessage(t.share.shareCancelled);
      }
    }
  };

  const handleCopyLink = async () => {
    setShowOpenWhatsappFallback(false);
    setShowRetry(false);
    const ok = await copyVideoLink(video);
    setStatusMessage(ok ? t.share.copiedMessage : t.share.copyFailed);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handleBar} />

          {/* Header with Video Thumbnail + Title + Source Badge */}
          <View style={styles.headerRow}>
            {video.thumbnail_url ? (
              <Image
                source={{ uri: video.thumbnail_url }}
                style={styles.previewThumb}
                resizeMode="cover"
              />
            ) : null}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.sheetTitle}>{t.share.title}</Text>
              <Text style={styles.sheetSubtitle} numberOfLines={2}>
                {video.title}
              </Text>
              <View
                style={[
                  styles.sourcePill,
                  video.downloadable ? styles.sourcePillMp4 : styles.sourcePillYt,
                ]}
              >
                <Text style={styles.sourcePillText}>
                  {video.downloadable
                    ? t.share.authorizedMp4Badge
                    : t.share.youtubeSourceBadge}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close share sheet"
            >
              <Ionicons name="close" size={22} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <Text style={styles.sectionLabel}>{t.share.whatsappOptions}</Text>
            <View style={styles.optionsGrid}>
              <Pressable
                style={styles.optionTile}
                onPress={() => handleSocial('whatsapp')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#25D366' }]}>
                  <Ionicons name="logo-whatsapp" size={24} color={COLORS.white} />
                </View>
                <Text style={styles.optionText}>{t.share.whatsapp}</Text>
              </Pressable>

              <Pressable
                style={styles.optionTile}
                onPress={() => handleSocial('whatsapp_business')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#128C7E' }]}>
                  <Ionicons name="briefcase-outline" size={22} color={COLORS.white} />
                </View>
                <Text style={styles.optionText}>{t.share.waBusiness}</Text>
              </Pressable>

              <Pressable
                style={styles.optionTile}
                onPress={handleWhatsAppStatus}
                disabled={isProcessingStatusShare}
              >
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor: '#25D366',
                      borderWidth: 1.5,
                      borderColor: COLORS.gold,
                    },
                  ]}
                >
                  {isProcessingStatusShare ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Ionicons name="logo-whatsapp" size={24} color={COLORS.white} />
                  )}
                </View>
                <Text style={styles.optionText}>{t.share.waStatus}</Text>
              </Pressable>
            </View>

            {/* Real Download Progress Bar + Cancel when preparing authorized MP4 */}
            {isProcessingStatusShare ? (
              <View style={styles.progressBox}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>
                    {stageLabel || t.share.downloadingMp4}
                  </Text>
                  <View style={styles.progressRight}>
                    {downloadProgress !== null ? (
                      <Text style={styles.progressPercent}>{downloadProgress}%</Text>
                    ) : null}
                    <Pressable onPress={handleCancelDownload} style={styles.cancelBtn}>
                      <Text style={styles.cancelBtnText}>{t.share.cancelBtn}</Text>
                    </Pressable>
                  </View>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width:
                          downloadProgress !== null ? `${downloadProgress}%` : '40%',
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}

            <View style={styles.statusNoticeBox}>
              <Ionicons
                name={
                  video.downloadable
                    ? 'checkmark-circle-outline'
                    : 'information-circle-outline'
                }
                size={18}
                color={video.downloadable ? COLORS.success : COLORS.goldWarm}
              />
              <Text style={styles.statusNoticeText}>
                {video.downloadable && video.mp4_url
                  ? capabilities.supportsFileShare
                    ? t.share.mp4Ready
                    : t.share.mp4BrowserUnsupported
                  : t.share.youtubeLinkNotice}
              </Text>
            </View>

            <Text style={styles.sectionLabel}>{t.share.morePlatforms}</Text>
            <View style={styles.optionsGrid}>
              <Pressable style={styles.optionTile} onPress={() => handleSocial('instagram')}>
                <View style={[styles.iconBox, { backgroundColor: '#E1306C' }]}>
                  <Ionicons name="logo-instagram" size={22} color={COLORS.white} />
                </View>
                <Text style={styles.optionText}>Instagram</Text>
              </Pressable>

              <Pressable style={styles.optionTile} onPress={() => handleSocial('facebook')}>
                <View style={[styles.iconBox, { backgroundColor: '#1877F2' }]}>
                  <Ionicons name="logo-facebook" size={22} color={COLORS.white} />
                </View>
                <Text style={styles.optionText}>Facebook</Text>
              </Pressable>

              <Pressable style={styles.optionTile} onPress={() => handleSocial('telegram')}>
                <View style={[styles.iconBox, { backgroundColor: '#0088CC' }]}>
                  <Ionicons name="paper-plane" size={21} color={COLORS.white} />
                </View>
                <Text style={styles.optionText}>Telegram</Text>
              </Pressable>

              <Pressable style={styles.optionTile} onPress={() => handleSocial('snapchat')}>
                <View style={[styles.iconBox, { backgroundColor: '#FFFC00' }]}>
                  <Ionicons name="logo-snapchat" size={22} color="#000" />
                </View>
                <Text style={styles.optionText}>Snapchat</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.optionTile,
                  !capabilities.supportsWebShare && { opacity: 0.55 },
                ]}
                onPress={handleNativeShare}
              >
                <View style={[styles.iconBox, { backgroundColor: COLORS.saffron }]}>
                  <Ionicons name="share-outline" size={22} color={COLORS.white} />
                </View>
                <Text style={styles.optionText}>{t.share.nativeShare}</Text>
              </Pressable>

              <Pressable style={styles.optionTile} onPress={handleCopyLink}>
                <View style={[styles.iconBox, { backgroundColor: COLORS.navyElevated }]}>
                  <Ionicons name="link-outline" size={22} color={COLORS.gold} />
                </View>
                <Text style={styles.optionText}>{t.share.copyLink}</Text>
              </Pressable>
            </View>

            {statusMessage ? (
              <View style={styles.feedbackBanner}>
                {stageLabel && !isProcessingStatusShare ? (
                  <Text style={styles.stageBadgeText}>{stageLabel}</Text>
                ) : null}
                <Text style={styles.feedbackText}>{statusMessage}</Text>
                <View style={styles.feedbackActionsRow}>
                  {showRetry ? (
                    <Pressable
                      style={styles.retryBtn}
                      onPress={handleWhatsAppStatus}
                    >
                      <Ionicons name="refresh" size={15} color={COLORS.navyDeep} />
                      <Text style={styles.retryBtnText}>{t.share.retryBtn}</Text>
                    </Pressable>
                  ) : null}
                  {showOpenWhatsappFallback ? (
                    <Pressable
                      style={styles.fallbackWaBtn}
                      onPress={() => handleSocial('whatsapp')}
                    >
                      <Ionicons name="logo-whatsapp" size={16} color={COLORS.white} />
                      <Text style={styles.fallbackWaBtnText}>
                        {t.share.openWhatsappBtn}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  dismissArea: {
    flex: 1,
    width: '100%',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '85%',
    backgroundColor: COLORS.navyPrimary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: COLORS.navyBorder,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  handleBar: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  previewThumb: {
    width: 56,
    height: 72,
    borderRadius: 10,
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: COLORS.navyBorder,
  },
  sheetTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '800',
  },
  sheetSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  sourcePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  sourcePillMp4: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
  },
  sourcePillYt: {
    backgroundColor: 'rgba(255, 107, 0, 0.2)',
  },
  sourcePillText: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.navyCard,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 8,
  },
  sectionLabel: {
    color: COLORS.goldWarm,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  optionTile: {
    width: 84,
    alignItems: 'center',
    gap: 6,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionText: {
    color: COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  progressBox: {
    backgroundColor: COLORS.navyCard,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.goldSoft,
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  progressRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressLabel: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  progressPercent: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '800',
  },
  cancelBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
  },
  cancelBtnText: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.navyElevated,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.saffronBright,
    borderRadius: 3,
  },
  statusNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.navyCard,
    borderWidth: 1,
    borderColor: COLORS.navyBorder,
    borderRadius: 12,
    padding: 12,
  },
  statusNoticeText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  feedbackBanner: {
    backgroundColor: COLORS.saffronSoft,
    borderWidth: 1,
    borderColor: COLORS.saffronBright,
    borderRadius: 12,
    padding: 12,
    gap: 10,
    alignItems: 'center',
  },
  stageBadgeText: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  feedbackText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  feedbackActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  retryBtnText: {
    color: COLORS.navyDeep,
    fontSize: 12,
    fontWeight: '800',
  },
  fallbackWaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#25D366',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  fallbackWaBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
});
