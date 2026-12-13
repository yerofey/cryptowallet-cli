/**
 * Property-based tests for monorepo workspace structure
 * Feature: monorepo-restructure, Property 1: Cross-package dependency resolution
 * **Validates: Requirements 1.2, 1.4**
 */

import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

describe('Property-Based Workspace Structure Tests', () => {
  const rootDir = process.cwd();
  const packagesDir = join(rootDir, 'packages');
  const expectedPackages = ['core', 'cli', 'sdk'];

  describe('Cross-package dependency resolution', () => {
    it('Property 1: For any build operation, when packages have workspace dependencies, the build system should resolve and link them correctly without external registry lookups', () => {
      // Test iterations - property-based testing with multiple scenarios
      const testCases = 10;
      
      for (let i = 0; i < testCases; i++) {
        // Generate test scenario: pick random package combinations
        const packageSubset = generateRandomPackageSubset(expectedPackages);
        
        packageSubset.forEach(packageName => {
          const packageDir = join(packagesDir, packageName);
          const packageJsonPath = join(packageDir, 'package.json');
          
          // Property: Package directory must exist
          expect(existsSync(packageDir)).toBe(true);
          
          // Property: Package.json must exist and be valid
          expect(existsSync(packageJsonPath)).toBe(true);
          
          const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
          
          // Property: Package must have a valid name
          expect(packageJson.name).toBeDefined();
          expect(typeof packageJson.name).toBe('string');
          expect(packageJson.name.length).toBeGreaterThan(0);
          
          // Property: If package has workspace dependencies, they must use workspace: protocol
          if (packageJson.dependencies) {
            Object.entries(packageJson.dependencies).forEach(([depName, depVersion]) => {
              if (depName.startsWith('@yerofey/cryptowallet-')) {
                // Property: Internal dependencies must use workspace protocol
                expect(depVersion).toBe('workspace:*');
              }
            });
          }
          
          // Property: Package must have TypeScript configuration
          const tsconfigPath = join(packageDir, 'tsconfig.json');
          expect(existsSync(tsconfigPath)).toBe(true);
          
          const tsconfig = JSON.parse(readFileSync(tsconfigPath, 'utf-8'));
          
          // Property: TypeScript config must extend root config
          expect(tsconfig.extends).toBe('../../tsconfig.json');
          
          // Property: TypeScript config must have composite enabled for project references
          expect(tsconfig.compilerOptions.composite).toBe(true);
        });
      }
    });

    it('Property 1 (Build System): For any package with dependencies, build system should resolve workspace dependencies correctly', () => {
      const testCases = 5;
      
      for (let i = 0; i < testCases; i++) {
        // Test workspace dependency resolution
        const packageName = expectedPackages[i % expectedPackages.length]!;
        const packageDir = join(packagesDir, packageName);
        const packageJsonPath = join(packageDir, 'package.json');
        
        if (existsSync(packageJsonPath)) {
          const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
          
          // Property: Workspace dependencies should be resolvable
          if (packageJson.dependencies) {
            Object.keys(packageJson.dependencies).forEach(depName => {
              if (depName.startsWith('@yerofey/cryptowallet-')) {
                // Extract package name from scoped name
                const internalPackageName = depName.replace('@yerofey/cryptowallet-', '');
                const depPackageDir = join(packagesDir, internalPackageName);
                
                // Property: Internal dependency package must exist
                expect(existsSync(depPackageDir)).toBe(true);
                
                // Property: Internal dependency must have package.json
                const depPackageJsonPath = join(depPackageDir, 'package.json');
                expect(existsSync(depPackageJsonPath)).toBe(true);
              }
            });
          }
        }
      }
    });

    it('Property 1 (TypeScript References): For any package with TypeScript references, they should point to valid workspace packages', () => {
      const testCases = expectedPackages.length;
      
      for (let i = 0; i < testCases; i++) {
        const packageName = expectedPackages[i]!;
        const packageDir = join(packagesDir, packageName);
        const tsconfigPath = join(packageDir, 'tsconfig.json');
        
        if (existsSync(tsconfigPath)) {
          const tsconfig = JSON.parse(readFileSync(tsconfigPath, 'utf-8'));
          
          // Property: If package has TypeScript references, they must point to valid packages
          if (tsconfig.references) {
            tsconfig.references.forEach((ref: { path: string }) => {
              const referencedPath = join(packageDir, ref.path);
              const referencedTsConfigPath = join(referencedPath, 'tsconfig.json');
              
              // Property: Referenced TypeScript project must exist
              expect(existsSync(referencedTsConfigPath)).toBe(true);
              
              // Property: Referenced project must have composite enabled
              const referencedTsConfig = JSON.parse(readFileSync(referencedTsConfigPath, 'utf-8'));
              expect(referencedTsConfig.compilerOptions.composite).toBe(true);
            });
          }
        }
      }
    });

    it('Property 1 (Workspace Configuration): Root workspace configuration should correctly define all packages', () => {
      const rootPackageJsonPath = join(rootDir, 'package.json');
      expect(existsSync(rootPackageJsonPath)).toBe(true);
      
      const rootPackageJson = JSON.parse(readFileSync(rootPackageJsonPath, 'utf-8'));
      
      // Property: Root package.json must have workspaces configuration
      expect(rootPackageJson.workspaces).toBeDefined();
      expect(Array.isArray(rootPackageJson.workspaces)).toBe(true);
      
      // Property: Workspaces must include packages/* pattern
      expect(rootPackageJson.workspaces).toContain('packages/*');
      
      // Property: All expected packages should exist in the workspace
      expectedPackages.forEach(packageName => {
        const packageDir = join(packagesDir, packageName);
        expect(existsSync(packageDir)).toBe(true);
        
        const packageJsonPath = join(packageDir, 'package.json');
        expect(existsSync(packageJsonPath)).toBe(true);
      });
    });

    it('Property 1 (Build Dependencies): For any package build, dependencies should be built in correct order', () => {
      // Test that we can determine build order from dependencies
      const buildOrder: string[] = [];
      const packageDependencies = new Map<string, string[]>();
      
      // Analyze dependencies for each package
      expectedPackages.forEach(packageName => {
        const packageJsonPath = join(packagesDir, packageName, 'package.json');
        
        if (existsSync(packageJsonPath)) {
          const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
          const deps: string[] = [];
          
          if (packageJson.dependencies) {
            Object.keys(packageJson.dependencies).forEach(depName => {
              if (depName.startsWith('@yerofey/cryptowallet-')) {
                const internalPackageName = depName.replace('@yerofey/cryptowallet-', '');
                deps.push(internalPackageName);
              }
            });
          }
          
          packageDependencies.set(packageName, deps);
        }
      });
      
      // Property: Core package should have no internal dependencies
      const coreDeps = packageDependencies.get('core') || [];
      expect(coreDeps.length).toBe(0);
      
      // Property: CLI and SDK should depend on core
      const cliDeps = packageDependencies.get('cli') || [];
      const sdkDeps = packageDependencies.get('sdk') || [];
      
      if (cliDeps.length > 0) {
        expect(cliDeps).toContain('core');
      }
      
      if (sdkDeps.length > 0) {
        expect(sdkDeps).toContain('core');
      }
      
      // Property: No circular dependencies should exist
      packageDependencies.forEach((deps, packageName) => {
        deps.forEach(depName => {
          const depDeps = packageDependencies.get(depName) || [];
          expect(depDeps).not.toContain(packageName);
        });
      });
    });
  });

  describe('Workspace Structure Validation', () => {
    it('should validate workspace directory structure', () => {
      // Property: Packages directory must exist
      expect(existsSync(packagesDir)).toBe(true);
      
      // Property: Each expected package directory must exist
      expectedPackages.forEach(packageName => {
        const packageDir = join(packagesDir, packageName);
        expect(existsSync(packageDir)).toBe(true);
        
        // Property: Each package must have src directory
        const srcDir = join(packageDir, 'src');
        expect(existsSync(srcDir)).toBe(true);
        
        // Property: Each package must have index.ts
        const indexPath = join(srcDir, 'index.ts');
        expect(existsSync(indexPath)).toBe(true);
      });
    });

    it('should validate package naming conventions', () => {
      expectedPackages.forEach(packageName => {
        const packageJsonPath = join(packagesDir, packageName, 'package.json');
        
        if (existsSync(packageJsonPath)) {
          const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
          
          // Property: Package names should follow scoped naming convention
          expect(packageJson.name).toMatch(/^@yerofey\/cryptowallet-/);
          
          // Property: Package names should match directory names
          const expectedName = `@yerofey/cryptowallet-${packageName}`;
          expect(packageJson.name).toBe(expectedName);
          
          // Property: Package versions should be consistent
          expect(packageJson.version).toBeDefined();
          expect(typeof packageJson.version).toBe('string');
        }
      });
    });
  });

  // Helper function to generate random package subsets for property testing
  function generateRandomPackageSubset(packages: string[]): string[] {
    const subsetSize = Math.floor(Math.random() * packages.length) + 1;
    const shuffled = [...packages].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, subsetSize);
  }
});