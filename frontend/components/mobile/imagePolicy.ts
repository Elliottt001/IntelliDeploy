import { createElement, useState, type ReactNode } from 'react';
import { Image, Platform, type ImageProps } from 'react-native';

type Size = { width: number; height: number };

// Target pixel box and ideal uncropped decode. A known source is never upsampled
// for decoding; the view still uses its authored contain/cover behavior.
export function imagePolicy(source: Size | null, display: Size, dpr: number, mode: 'contain' | 'cover') {
  const displayPixels = { width: Math.ceil(display.width * dpr), height: Math.ceil(display.height * dpr) };
  if (!source) return { displayPixels, decodePixels: null };
  const scale = Math.min(1, Math[mode === 'cover' ? 'max' : 'min'](
    displayPixels.width / source.width, displayPixels.height / source.height,
  ));
  return { displayPixels, decodePixels: { width: Math.ceil(source.width * scale), height: Math.ceil(source.height * scale) } };
}

type PreviewProps = Pick<ImageProps, 'style' | 'accessibilityLabel' | 'testID'> & {
  ownerId: string;
  uri: string | null;
  fallback: ReactNode;
};

export function PreviewImage({ ownerId, ...request }: PreviewProps) {
  // Each committed URL/owner obtains its own failure state and native view.
  // This also fences callbacks from an unmounted A after A → B → A.
  return createElement(PreviewRequest, { ...request, key: JSON.stringify([ownerId, request.uri]) });
}

function PreviewRequest({ uri, fallback, ...props }: Omit<PreviewProps, 'ownerId'>) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) return fallback;
  return createElement(Image, {
    ...props,
    source: { uri },
    resizeMode: 'cover',
    // Fresco AUTO only resizes local files, not remote previews. With RESIZE
    // it gets the measured native view bounds in physical pixels, not dp.
    ...(Platform.OS === 'android' ? { resizeMethod: 'resize' as const } : {}),
    onError: () => setFailed(true),
  });
}
