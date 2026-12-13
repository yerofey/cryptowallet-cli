/**
 * Spawn the v2 CLI for e2e tests (Bun, source entry — no dist required).
 */
import { spawn, type ChildProcess } from 'child_process';
import { join } from 'path';

export const CLI_ENTRY = join(import.meta.dir, '../../src/cli/index.ts');
const CLIPBOARD_SHIM = join(import.meta.dir, 'clipboard-shim.ts');

export function cliArgs(args: string[]): string[] {
  return ['--preload', CLIPBOARD_SHIM, CLI_ENTRY, ...args];
}

export const DEFAULT_CLI_TIMEOUT_MS = 30_000;

export type CliRunResult = {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
};

export function runCli(
  args: string[],
  options: {
    timeout?: number;
    input?: string;
    env?: Record<string, string | undefined>;
    cwd?: string;
  } = {}
): Promise<CliRunResult> {
  return new Promise((resolve) => {
    const child: ChildProcess = spawn('bun', cliArgs(args), {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: options.cwd,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        ...options.env,
      },
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timeout = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, options.timeout ?? DEFAULT_CLI_TIMEOUT_MS);

    child.stdout?.on('data', (data: Buffer) => {
      stdout += data.toString();
    });

    child.stderr?.on('data', (data: Buffer) => {
      stderr += data.toString();
    });

    if (options.input) {
      child.stdin?.write(options.input);
    }
    child.stdin?.end();

    child.on('close', (code) => {
      clearTimeout(timeout);
      resolve({
        stdout,
        stderr,
        exitCode: code ?? 1,
        timedOut,
      });
    });

    child.on('error', (error) => {
      clearTimeout(timeout);
      resolve({
        stdout,
        stderr: stderr + error.message,
        exitCode: 1,
        timedOut,
      });
    });
  });
}

/** Strip ANSI escape sequences for stdout comparison. */
export function stripAnsi(text: string): string {
  return text.replace(
    // eslint-disable-next-line no-control-regex
    /\u001b\[[0-9;]*m/g,
    ''
  );
}
