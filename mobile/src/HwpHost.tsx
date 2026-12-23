import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Asset } from 'expo-asset';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { fromByteArray, toByteArray } from 'base64-js';
import type { HwpBuildOptions, HwpPageImage } from './shared/hwp';

export interface RenderedPage { index: number; total: number; width: number; height: number; base64: string }
export interface HwpHandle {
  /** Turns every page of a .hwp/.hwpx file into a JPEG. */
  render(base64: string, onPage: (p: RenderedPage) => Promise<void>): Promise<void>;
  build(pages: HwpPageImage[], options: HwpBuildOptions): Promise<Uint8Array>;
}

type Message =
  | { type: 'ready' }
  | { type: 'page'; index: number; total: number; width: number; height: number; data: string }
  | { type: 'done'; total: number }
  | { type: 'built'; data: string }
  | { type: 'error'; message: string };

interface Job {
  start: (inject: (js: string) => void) => void;
  onPage?: (p: RenderedPage) => Promise<void>;
  finish: (msg: Message) => void;
  fail: (e: Error) => void;
}

const CHUNK = 512 * 1024;
const START_TIMEOUT = 60_000;

function send(inject: (js: string) => void, base64: string) {
  for (let i = 0; i < base64.length; i += CHUNK) inject(`hwp.chunk("${base64.slice(i, i + CHUNK)}");true;`);
}

/**
 * Hosts the HWP engine in an invisible WebView. It only exists while a job is running,
 * so its memory (the WASM is ~30 MB) is released as soon as the job ends.
 */
export const HwpHost = forwardRef<HwpHandle>(function HwpHost(_props, ref) {
  const [uri, setUri] = useState<string | null>(null);
  const web = useRef<WebView<object>>(null);
  const job = useRef<Job | null>(null);
  const writes = useRef<Promise<void>>(Promise.resolve());

  const run = <T,>(make: (ok: (v: T) => void) => Pick<Job, 'start' | 'onPage' | 'finish'>) => new Promise<T>((resolve, reject) => {
    if (job.current) { reject(new Error('다른 한글 문서를 처리하고 있어요. 잠시 후 다시 시도해 주세요')); return; }
    const timer = setTimeout(() => job.current?.fail(new Error('한글 엔진을 시작하지 못했어요')), START_TIMEOUT);
    const end = () => { clearTimeout(timer); job.current = null; setUri(null); };
    const parts = make((v) => { end(); resolve(v); });
    writes.current = Promise.resolve();
    job.current = {
      ...parts,
      start: (inject) => { clearTimeout(timer); parts.start(inject); },
      fail: (e) => { end(); reject(e); },
    };
    const asset = Asset.fromModule(require('../assets/generated/hwp-engine.html'));
    asset.downloadAsync()
      .then(() => setUri(asset.localUri ?? asset.uri))
      .catch(() => job.current?.fail(new Error('한글 엔진을 불러오지 못했어요')));
  });

  useImperativeHandle(ref, () => ({
    render: (base64, onPage) => run<void>((ok) => ({
      onPage,
      start: (inject) => { send(inject, base64); inject('hwp.render();true;'); },
      finish: () => ok(),
    })),
    build: (pages, options) => run<Uint8Array>((ok) => ({
      start: (inject) => {
        for (const p of pages) { send(inject, fromByteArray(p.bytes)); inject(`hwp.addPage(${p.width},${p.height});true;`); }
        inject(`hwp.build(${JSON.stringify(options)});true;`);
      },
      finish: (m) => { if (m.type === 'built') ok(toByteArray(m.data)); },
    })),
  }), []);

  const onMessage = (e: WebViewMessageEvent) => {
    const current = job.current;
    if (!current) return;
    const msg = JSON.parse(e.nativeEvent.data) as Message;
    if (msg.type === 'ready') current.start((js) => web.current?.injectJavaScript(js));
    else if (msg.type === 'error') current.fail(new Error(msg.message));
    else if (msg.type === 'page') {
      const { index, total, width, height, data } = msg;
      writes.current = writes.current.then(() => current.onPage?.({ index, total, width, height, base64: data }));
      writes.current.catch((err) => { if (job.current === current) current.fail(err instanceof Error ? err : new Error(String(err))); });
    } else {
      // pages are saved one after another; finish only once the last one is on disk
      writes.current.then(() => { if (job.current === current) current.finish(msg); }, () => {});
    }
  };

  if (!uri) return null;
  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView<object>
        ref={web}
        source={{ uri }}
        originWhitelist={['*']}
        allowingReadAccessToURL={uri}
        onMessage={onMessage}
        onError={() => job.current?.fail(new Error('한글 엔진을 불러오지 못했어요'))}
        onContentProcessDidTerminate={() => job.current?.fail(new Error('메모리가 부족해 한글 문서를 처리하지 못했어요'))}
      />
    </View>
  );
});

const styles = StyleSheet.create({ hidden: { position: 'absolute', width: 1, height: 1, opacity: 0.01 } });
