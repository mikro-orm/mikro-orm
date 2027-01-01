import { type CheckConstraint, type EntityCtor } from '@mikro-orm/core';
import { addMetadataItem } from '../utils.js';

/** Defines a database check constraint on a property or entity class (TC39 decorator). */
export function Check<T>(
  options: CheckConstraint<T>,
): (value: unknown, context: ClassDecoratorContext<T & EntityCtor> | ClassFieldDecoratorContext<T>) => void {
  return function (
    value: unknown,
    context: ClassDecoratorContext<T & EntityCtor> | ClassFieldDecoratorContext<T>,
  ): void {
    if (context.kind === 'field') {
      options.property ??= context.name as string;
    }

    addMetadataItem(value, context, 'checks', options);
  };
}
