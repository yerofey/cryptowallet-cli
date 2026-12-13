/**
 * Tests for CLI commands index and utilities
 */

import { 
  COMMAND_REGISTRY,
  getAllCommandMetadata,
  getCommandMetadata,
  isValidCommand,
  resolveCommandAlias,
  type CommandType
} from '../../../src/cli/commands/index.js';

describe('CLI Commands Index', () => {
  describe('COMMAND_REGISTRY', () => {
    it('should contain all expected commands', () => {
      expect(COMMAND_REGISTRY).toEqual({
        generate: 'GenerateWalletCommand',
        list: 'ListChainsCommand',
        version: 'VersionCommand',
        donate: 'DonateCommand',
        mnemonic: 'MnemonicCommand',
      });
    });

    it('should have consistent command names', () => {
      const commands = Object.keys(COMMAND_REGISTRY);
      expect(commands).toContain('generate');
      expect(commands).toContain('list');
      expect(commands).toContain('version');
      expect(commands).toContain('donate');
      expect(commands).toContain('mnemonic');
    });
  });

  describe('getAllCommandMetadata', () => {
    it('should return metadata for all commands', () => {
      const metadata = getAllCommandMetadata();
      
      expect(Object.keys(metadata)).toEqual(['generate', 'list', 'version', 'donate', 'mnemonic']);
      
      // Check that each command has required metadata
      Object.values(metadata).forEach(meta => {
        expect(meta).toHaveProperty('name');
        expect(meta).toHaveProperty('description');
        expect(meta).toHaveProperty('aliases');
        expect(meta).toHaveProperty('examples');
        expect(meta).toHaveProperty('options');
        expect(Array.isArray(meta.aliases)).toBe(true);
        expect(Array.isArray(meta.examples)).toBe(true);
        expect(Array.isArray(meta.options)).toBe(true);
      });
    });

    it('should have correct metadata for generate command', () => {
      const metadata = getAllCommandMetadata();
      const generateMeta = metadata.generate;
      
      expect(generateMeta.name).toBe('generate');
      expect(generateMeta.description).toBe('Generate cryptocurrency wallet addresses');
      expect(generateMeta.aliases).toEqual(['gen', 'wallet']);
      expect(generateMeta.examples.length).toBeGreaterThan(0);
      expect(generateMeta.options.length).toBeGreaterThan(0);
    });

    it('should have correct metadata for list command', () => {
      const metadata = getAllCommandMetadata();
      const listMeta = metadata.list;
      
      expect(listMeta.name).toBe('list');
      expect(listMeta.description).toBe('List all supported blockchain networks');
      expect(listMeta.aliases).toEqual(['ls', 'chains']);
    });

    it('should have correct metadata for version command', () => {
      const metadata = getAllCommandMetadata();
      const versionMeta = metadata.version;
      
      expect(versionMeta.name).toBe('version');
      expect(versionMeta.description).toBe('Display version information');
      expect(versionMeta.aliases).toEqual(['ver', 'v']);
    });

    it('should have correct metadata for donate command', () => {
      const metadata = getAllCommandMetadata();
      const donateMeta = metadata.donate;
      
      expect(donateMeta.name).toBe('donate');
      expect(donateMeta.description).toBe('Display donation information to support the project');
      expect(donateMeta.aliases).toEqual(['support', 'tip']);
    });

    it('should have correct metadata for mnemonic command', () => {
      const metadata = getAllCommandMetadata();
      const mnemonicMeta = metadata.mnemonic;
      
      expect(mnemonicMeta.name).toBe('mnemonic');
      expect(mnemonicMeta.description).toBe('Generate or validate mnemonic phrases');
      expect(mnemonicMeta.aliases).toEqual(['seed', 'phrase']);
    });
  });

  describe('getCommandMetadata', () => {
    it('should return metadata for valid commands', () => {
      const generateMeta = getCommandMetadata('generate');
      
      expect(generateMeta).toBeDefined();
      expect(generateMeta?.name).toBe('generate');
      expect(generateMeta?.description).toBe('Generate cryptocurrency wallet addresses');
    });

    it('should return undefined for invalid commands', () => {
      const invalidMeta = getCommandMetadata('invalid' as CommandType);
      
      expect(invalidMeta).toBeUndefined();
    });

    it('should return correct metadata for all valid commands', () => {
      const validCommands: CommandType[] = ['generate', 'list', 'version', 'donate', 'mnemonic'];
      
      validCommands.forEach(command => {
        const meta = getCommandMetadata(command);
        expect(meta).toBeDefined();
        expect(meta?.name).toBe(command);
      });
    });
  });

  describe('isValidCommand', () => {
    it('should return true for valid commands', () => {
      expect(isValidCommand('generate')).toBe(true);
      expect(isValidCommand('list')).toBe(true);
      expect(isValidCommand('version')).toBe(true);
      expect(isValidCommand('donate')).toBe(true);
      expect(isValidCommand('mnemonic')).toBe(true);
    });

    it('should return false for invalid commands', () => {
      expect(isValidCommand('invalid')).toBe(false);
      expect(isValidCommand('unknown')).toBe(false);
      expect(isValidCommand('')).toBe(false);
      expect(isValidCommand('gen')).toBe(false); // This is an alias, not a command
    });

    it('should be case sensitive', () => {
      expect(isValidCommand('Generate')).toBe(false);
      expect(isValidCommand('LIST')).toBe(false);
    });
  });

  describe('resolveCommandAlias', () => {
    it('should resolve command names to themselves', () => {
      expect(resolveCommandAlias('generate')).toBe('generate');
      expect(resolveCommandAlias('list')).toBe('list');
      expect(resolveCommandAlias('version')).toBe('version');
      expect(resolveCommandAlias('donate')).toBe('donate');
      expect(resolveCommandAlias('mnemonic')).toBe('mnemonic');
    });

    it('should resolve aliases to command names', () => {
      expect(resolveCommandAlias('gen')).toBe('generate');
      expect(resolveCommandAlias('wallet')).toBe('generate');
      expect(resolveCommandAlias('ls')).toBe('list');
      expect(resolveCommandAlias('chains')).toBe('list');
      expect(resolveCommandAlias('ver')).toBe('version');
      expect(resolveCommandAlias('v')).toBe('version');
      expect(resolveCommandAlias('support')).toBe('donate');
      expect(resolveCommandAlias('tip')).toBe('donate');
      expect(resolveCommandAlias('seed')).toBe('mnemonic');
      expect(resolveCommandAlias('phrase')).toBe('mnemonic');
    });

    it('should return undefined for unknown aliases', () => {
      expect(resolveCommandAlias('unknown')).toBeUndefined();
      expect(resolveCommandAlias('invalid')).toBeUndefined();
      expect(resolveCommandAlias('')).toBeUndefined();
    });

    it('should be case sensitive', () => {
      expect(resolveCommandAlias('Gen')).toBeUndefined();
      expect(resolveCommandAlias('LS')).toBeUndefined();
    });

    it('should handle all defined aliases', () => {
      const metadata = getAllCommandMetadata();
      
      for (const command of Object.keys(metadata).filter(isValidCommand)) {
        const meta = metadata[command];
        meta.aliases.forEach(alias => {
          expect(resolveCommandAlias(alias)).toBe(command);
        });
      }
    });
  });

  describe('type safety', () => {
    it('should have correct TypeScript types', () => {
      // This test ensures TypeScript compilation succeeds with correct types
      const command: CommandType = 'generate';
      const metadata = getCommandMetadata(command);
      
      if (metadata) {
        // These should all be properly typed
        const name: string = metadata.name;
        const description: string = metadata.description;
        const aliases: string[] = metadata.aliases;
        const examples: string[] = metadata.examples;
        const options: string[] = metadata.options;
        
        expect(typeof name).toBe('string');
        expect(typeof description).toBe('string');
        expect(Array.isArray(aliases)).toBe(true);
        expect(Array.isArray(examples)).toBe(true);
        expect(Array.isArray(options)).toBe(true);
      }
    });

    it('should enforce CommandType constraints', () => {
      // This test ensures only valid command types are accepted
      const validCommands: CommandType[] = ['generate', 'list', 'version', 'donate', 'mnemonic'];
      
      validCommands.forEach(command => {
        expect(isValidCommand(command)).toBe(true);
      });
    });
  });
});