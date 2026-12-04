import "@testing-library/jest-dom/vitest";

// jsdom doesn't implement HTMLCanvasElement.getContext, which axe-core's
// color-contrast rules need. Override it so those rules are skipped gracefully.
HTMLCanvasElement.prototype.getContext = () => null as any;