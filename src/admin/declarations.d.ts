/**
 * Ambient declarations for non-code imports.
 *
 * `index.tsx` imports the stylesheet for its side effect only -- webpack pulls
 * it into the build through the sass loader, and nothing reads a value back.
 * Without this, `tsc` cannot resolve the module and fails the type gate on a
 * file that has no types to check.
 */

declare module '*.scss';
declare module '*.css';
