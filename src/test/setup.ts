/**
 * Setup global Vitest untuk seluruh test suite React Testing Library & Dexie.js.
 * - `@testing-library/jest-dom/vitest`: matcher DOM tambahan (toBeInTheDocument, dll).
 * - `fake-indexeddb/auto`: emulator IndexedDB resmi di Node/jsdom untuk menguji Dexie.js.
 */
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
