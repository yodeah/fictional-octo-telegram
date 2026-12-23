/// <reference types="vite/client" />

declare module 'virtual:changelog' {
  const entries: import('./rules/changelog.ts').ChangelogEntry[];
  export default entries;
}
