import { type IndexOptions, type UniqueOptions, type EntityCtor } from '@mikro-orm/core';
import { addMetadataItem } from '../utils.js';

function createDecorator<T extends object>(options: IndexOptions<T> | UniqueOptions<T>, unique: boolean) {
  return function (
    value: unknown,
    context: ClassDecoratorContext<T & EntityCtor> | ClassFieldDecoratorContext<T>,
  ): any {
    if (context.kind === 'field') {
      options.properties ??= context.name as any;
    }

    addMetadataItem(value, context, unique ? 'uniques' : 'indexes', options as any);
  };
}

/** Defines a database index on a property or entity class (TC39 decorator). */
export function Index<T extends object, H extends string>(
  options: IndexOptions<T, H> = {},
): (value: unknown, context: ClassDecoratorContext<T & EntityCtor> | ClassFieldDecoratorContext<T>) => any {
  return createDecorator(options, false);
}

/** Defines a unique constraint on a property or entity class (TC39 decorator). */
export function Unique<T extends object, H extends string>(
  options: UniqueOptions<T, H> = {},
): (value: unknown, context: ClassDecoratorContext<T & EntityCtor> | ClassFieldDecoratorContext<T>) => any {
  return createDecorator(options, true);
}
