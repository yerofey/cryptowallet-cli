/**
 * Type declarations for qrcode-terminal module
 */

declare module 'qrcode-terminal' {
  interface QRCodeOptions {
    small?: boolean;
  }

  function generate(
    text: string,
    options?: QRCodeOptions,
    callback?: (qrcodeStr: string) => void
  ): void;
  function generate(text: string, callback?: (qrcodeStr: string) => void): void;

  export { generate };
}