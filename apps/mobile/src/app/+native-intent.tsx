export function redirectSystemPath({ path }: { path: string }) {
  // WebBrowser receives the original URL. Expo Router only needs the screen path.
  return path.startsWith('goododo://auth?code=') ? '/auth' : path;
}
