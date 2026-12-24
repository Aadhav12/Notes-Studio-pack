export const frameCount = (duration: number, fps: number) => Math.max(1, Math.ceil(duration * fps - 1e-6));

/** The moment shown by a frame. The last one shows the finished picture. */
export const frameTime = (index: number, frames: number, duration: number, fps: number) => (index >= frames - 1 ? duration : index / fps);

/** One channel of sound, padded with silence or cut to `length` samples. */
export function fitSound(samples: Float32Array, length: number): Float32Array<ArrayBuffer> {
  const fitted = new Float32Array(length);
  fitted.set(samples.subarray(0, length));
  return fitted;
}
