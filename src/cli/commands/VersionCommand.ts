/**
 * Version Command
 * Displays version information and system details
 */

import type { 
  ParsedCliOptions, 
  CommandResult, 
  CliValidationResult 
} from '../../types/cli.js';
import type { VersionInfo } from '../../types/index.js';

import { BaseCommand } from './BaseCommand.js';
import { PACKAGE_VERSION } from '../../version.js';

/**
 * Command for displaying version information
 */
export class VersionCommand extends BaseCommand {
  private versionInfo: VersionInfo | null = null;

  getCommandName(): string {
    return 'version';
  }

  getDescription(): string {
    return 'Display version information';
  }

  protected async validate(_options: ParsedCliOptions): Promise<CliValidationResult> {
    // Version command doesn't require specific validation
    return {
      isValid: true,
      options: _options,
    };
  }

  protected async executeCommand(
    options: ParsedCliOptions,
  ): Promise<Partial<CommandResult>> {
    try {
      const versionInfo = this.getVersionInfo();

      if (options.geek) {
        // Detailed version information
        return {
          success: true,
          message: this.formatDetailedVersion(versionInfo),
          data: {
            version: versionInfo,
            system: {
              platform: process.platform,
              arch: process.arch,
              nodeVersion: process.version,
              memory: {
                total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
                used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
              },
            },
          },
        };
      } else {
        // Simple version output
        return {
          success: true,
          message: `cryptowallet-cli v${versionInfo.version}`,
          data: { version: versionInfo.version },
        };
      }
    } catch (error) {
      return {
        success: false,
        error: `Failed to get version information: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  /**
   * Get version information from package.json
   */
  private getVersionInfo(): VersionInfo {
    this.versionInfo ??= {
      version: PACKAGE_VERSION,
      buildTime: this.getBuildTime(),
      nodeVersion: process.version,
      commit: this.getCommitHash(),
    };
    return this.versionInfo;
  }

  /**
   * Get build timestamp
   */
  private getBuildTime(): string {
    // In a real build process, this would be injected during compilation
    // For now, we'll use the current time or try to get it from environment
    return process.env['BUILD_TIME'] ?? new Date().toISOString();
  }

  /**
   * Get git commit hash
   */
  private getCommitHash(): string | undefined {
    // In a real build process, this would be injected during compilation
    // For now, we'll try to get it from environment
    return process.env['GIT_COMMIT'] ?? process.env['COMMIT_SHA'];
  }

  /**
   * Format detailed version information
   */
  private formatDetailedVersion(versionInfo: VersionInfo): string {
    let output = `cryptowallet-cli v${versionInfo.version}\n`;
    output += '='.repeat(40) + '\n\n';

    output += `Version: ${versionInfo.version}\n`;
    output += `Build Time: ${versionInfo.buildTime}\n`;
    
    if (versionInfo.commit) {
      output += `Commit: ${versionInfo.commit}\n`;
    }

    output += `Node.js: ${versionInfo.nodeVersion}\n`;
    output += `Platform: ${process.platform} ${process.arch}\n`;

    const memUsage = process.memoryUsage();
    output += `Memory: ${Math.round(memUsage.heapUsed / 1024 / 1024)}MB / ${Math.round(memUsage.heapTotal / 1024 / 1024)}MB\n`;

    output += '\nFeatures:\n';
    output += '  ✅ Offline wallet generation\n';
    output += '  ✅ 30+ blockchain networks\n';
    output += '  ✅ Multiple address formats\n';
    output += '  ✅ Vanity address generation\n';
    output += '  ✅ Multi-threaded processing\n';
    output += '  ✅ CSV export\n';
    output += '  ✅ QR code display\n';
    output += '  ✅ TypeScript implementation\n';

    return output;
  }

  /**
   * Get usage examples for this command
   */
  getUsageExamples(): string[] {
    return [
      'cw -v                        # Show version',
      'cw --version                 # Show version',
      'cw -v --geek                 # Show detailed version information',
    ];
  }

  /**
   * Get supported options for this command
   */
  getSupportedOptions(): string[] {
    return [
      '-v, --version                Display version information',
      '--geek                       Show detailed system information',
    ];
  }

  /**
   * Check if this is a development build
   */
  isDevelopmentBuild(): boolean {
    return !this.versionInfo?.commit || /dev|alpha|beta/.test(this.versionInfo.version);
  }

  /**
   * Get short version string
   */
  getShortVersion(): string {
    return this.versionInfo?.version ?? 'unknown';
  }

  /**
   * Get full version string with build info
   */
  getFullVersion(): string {
    if (!this.versionInfo) {
      return 'unknown';
    }

    let version = `v${this.versionInfo.version}`;
    
    if (this.versionInfo.commit) {
      version += ` (${this.versionInfo.commit.substring(0, 8)})`;
    }

    return version;
  }
}
