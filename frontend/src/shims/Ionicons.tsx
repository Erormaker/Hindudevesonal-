import React from 'react';
import { StyleProp, TextStyle } from 'react-native';
import {
  IoAlertCircleOutline,
  IoApps,
  IoArrowForward,
  IoBook,
  IoBriefcaseOutline,
  IoBusiness,
  IoCheckmarkCircle,
  IoCheckmarkCircleOutline,
  IoClose,
  IoCloseCircle,
  IoCloudOfflineOutline,
  IoDisc,
  IoEllipseOutline,
  IoFlame,
  IoFlower,
  IoFlowerOutline,
  IoGrid,
  IoGridOutline,
  IoHeadset,
  IoHome,
  IoHomeOutline,
  IoInformationCircleOutline,
  IoLinkOutline,
  IoLogoFacebook,
  IoLogoInstagram,
  IoLogoSnapchat,
  IoLogoWhatsapp,
  IoLogoYoutube,
  IoMic,
  IoMicOutline,
  IoMoon,
  IoPaperPlane,
  IoPartlySunny,
  IoPlay,
  IoRefresh,
  IoRibbon,
  IoSearch,
  IoSearchOutline,
  IoSettings,
  IoSettingsOutline,
  IoShareOutline,
  IoShareSocial,
  IoShieldCheckmark,
  IoSparkles,
  IoStar,
  IoSunny,
  IoTrashOutline,
  IoTriangle,
  IoVideocamOffOutline,
  IoVolumeHigh,
  IoVolumeMute,
} from 'react-icons/io5';

const ICON_COMPONENTS = {
  'alert-circle-outline': IoAlertCircleOutline,
  apps: IoApps,
  'arrow-forward': IoArrowForward,
  book: IoBook,
  'briefcase-outline': IoBriefcaseOutline,
  business: IoBusiness,
  'checkmark-circle': IoCheckmarkCircle,
  'checkmark-circle-outline': IoCheckmarkCircleOutline,
  close: IoClose,
  'close-circle': IoCloseCircle,
  'cloud-offline-outline': IoCloudOfflineOutline,
  disc: IoDisc,
  'ellipse-outline': IoEllipseOutline,
  flame: IoFlame,
  flower: IoFlower,
  'flower-outline': IoFlowerOutline,
  grid: IoGrid,
  'grid-outline': IoGridOutline,
  headset: IoHeadset,
  home: IoHome,
  'home-outline': IoHomeOutline,
  'information-circle-outline': IoInformationCircleOutline,
  'link-outline': IoLinkOutline,
  'logo-facebook': IoLogoFacebook,
  'logo-instagram': IoLogoInstagram,
  'logo-snapchat': IoLogoSnapchat,
  'logo-whatsapp': IoLogoWhatsapp,
  'logo-youtube': IoLogoYoutube,
  mic: IoMic,
  'mic-outline': IoMicOutline,
  moon: IoMoon,
  'musical-notes': IoPaperPlane,
  'paper-plane': IoPaperPlane,
  'partly-sunny': IoPartlySunny,
  play: IoPlay,
  refresh: IoRefresh,
  ribbon: IoRibbon,
  search: IoSearch,
  'search-outline': IoSearchOutline,
  settings: IoSettings,
  'settings-outline': IoSettingsOutline,
  'share-outline': IoShareOutline,
  'share-social': IoShareSocial,
  'shield-checkmark': IoShieldCheckmark,
  sparkles: IoSparkles,
  star: IoStar,
  sunny: IoSunny,
  'trash-outline': IoTrashOutline,
  triangle: IoTriangle,
  'videocam-off-outline': IoVideocamOffOutline,
  'volume-high': IoVolumeHigh,
  'volume-mute': IoVolumeMute,
} as const;

export type IoniconName = keyof typeof ICON_COMPONENTS;

interface IoniconsProps {
  name: IoniconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

export const Ionicons: React.FC<IoniconsProps> & { glyphMap: typeof ICON_COMPONENTS } =
  Object.assign(
    ({ name, size = 20, color = '#FFFFFF', style }: IoniconsProps) => {
      const IconComp = ICON_COMPONENTS[name] || IoSparkles;
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            lineHeight: 1,
            ...(style as React.CSSProperties),
          }}
        >
          <IconComp size={size} color={color} />
        </span>
      );
    },
    { glyphMap: ICON_COMPONENTS }
  );
