/**
 * Test setup for files that opt into jsdom (`// @vitest-environment jsdom`).
 *
 * jsdom has no layout engine, no canvas and an incomplete <dialog>. These
 * stubs supply just enough of those APIs for the components to run. They
 * never fake game behavior: every test drives the real reducer.
 */
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

if (typeof window !== 'undefined') {
  afterEach(() => cleanup())

  // No layout: report a stable size so useElementSize settles once.
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  window.matchMedia ??= (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })

  // jsdom prints "not implemented" for getContext. Returning null exercises
  // the same no-context path a browser without canvas support would take.
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext

  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}
