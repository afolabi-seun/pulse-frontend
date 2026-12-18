import '@testing-library/jest-dom';

// jsdom has no ResizeObserver — components/ui/table.tsx uses one to recheck scroll-shadow state.
// Not spied on; nothing here currently asserts resize behavior, only that rendering doesn't throw.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as any).ResizeObserver ??= ResizeObserverStub;
