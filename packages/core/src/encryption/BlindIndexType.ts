import type { Platform } from '../platforms/Platform.js';
import type { EntityProperty } from '../typings.js';
import { Type } from '../types/Type.js';
import type { EncryptedType } from './EncryptedType.js';

/**
 * Maps the column holding a blind index of an encrypted property, a keyed hash of its value that allows querying
 * for equality without decrypting. Used automatically for properties marked as `encrypted` with the `blindIndex` option.
 */
export class BlindIndexType extends Type<string | null | undefined> {
  /** The type of the encrypted property this blind index belongs to. */
  get source(): EncryptedType {
    return this.meta!.properties[this.prop!.blindIndexOf!].customType as EncryptedType;
  }

  override compareAsType(): string {
    return 'string';
  }

  override ensureComparable(): boolean {
    return false;
  }

  override getColumnType(prop: EntityProperty, platform: Platform): string {
    return platform.getVarcharTypeDeclarationSQL({ length: 64 });
  }
}
