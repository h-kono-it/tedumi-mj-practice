import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function getHash() {
  return window.location.hash
}

/**
 * `#/1-2` の `1-2` を返す。ハッシュを使うのは、静的ホスティングで
 * サーバー側のフォールバック設定なしにページを分けられるため。
 */
export function useRoute(): string {
  const hash = useSyncExternalStore(subscribe, getHash, getHash)
  return hash.replace(/^#\/?/, '')
}
