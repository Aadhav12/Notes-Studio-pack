/**
 * Every canvas that shows or exports the video draws the same way. Without this, one could be drawn by
 * the graphics card and another in software, whose edges differ slightly.
 */
export const drawing: CanvasRenderingContext2DSettings = { willReadFrequently: true };
