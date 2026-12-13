import { writeFileSync } from 'node:fs';
import clipboard from 'clipboardy';

function write(text: string): void {
  const capture = process.env['CW_TEST_CLIPBOARD_FILE'];
  if (capture) writeFileSync(capture, text, { mode: 0o600 });
}

clipboard.write = async (text: string) => write(text);
clipboard.writeSync = write;
