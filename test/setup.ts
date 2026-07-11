import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Without this, a component rendered in one test stays mounted in jsdom's
// document for the rest of the file, so later tests' queries can match
// stale nodes from a previous render (duplicate matches, or events firing
// against a defunct component instance).
afterEach(() => {
  cleanup();
});
