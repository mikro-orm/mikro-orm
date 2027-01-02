import { type TriggerDef, type Constructor } from '@mikro-orm/core';
import { addMetadataItem } from '../utils.js';

/** Defines a database trigger on an entity class (TC39 decorator). */
export function Trigger<T>(
  options: TriggerDef<T>,
): (value: unknown, context: ClassDecoratorContext<T & Constructor>) => void {
  return function (value: unknown, context: ClassDecoratorContext<T & Constructor>): void {
    addMetadataItem(value, context, 'triggers', options);
  };
}
