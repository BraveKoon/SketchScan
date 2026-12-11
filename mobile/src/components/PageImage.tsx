import React from 'react';
import { Image, View } from 'react-native';
import { previewFilterCss } from '../shared/filters';
import type { ScanPage } from '../types';

/**
 * Shows a page with its rotation and a live approximation of its filter.
 * Fits inside a fixed (width x height) box using "contain" semantics.
 */
export function PageImage({ page, width, height }: { page: ScanPage; width: number; height: number }) {
  const swap = page.rotation % 180 !== 0;
  const boxW = swap ? height : width;   // pre-rotation box
  const boxH = swap ? width : height;
  const css = previewFilterCss(page.filter);
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Image
        source={{ uri: page.uri }}
        resizeMode="contain"
        style={{
          width: boxW, height: boxH,
          transform: [{ rotate: `${page.rotation}deg` }],
          ...(css !== 'none' ? { filter: css } : null),
        }}
      />
    </View>
  );
}
