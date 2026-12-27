import {
  type Configuration,
  DecimalType,
  type DeferMode,
  type Dictionary,
  type EntityMetadata,
  type EntityProperty,
  EntitySchema,
  type IndexCallback,
  type IndexOptions,
  isRaw,
  MetadataError,
  type NamingStrategy,
  ReferenceKind,
  t,
  Type,
  type UniqueOptions,
  UnknownType,
  Utils,
} from '@mikro-orm/core';
import type { SchemaHelper } from './SchemaHelper.js';
import type {
  CheckDef,
  Column,
  ForeignKey,
  IndexDef,
  TablePartitioning,
  SqlPolicyDef,
  SqlTriggerDef,
} from '../typings.js';
import type { AbstractSqlPlatform } from '../AbstractSqlPlatform.js';
import type { AbstractSqlDriver } from '../AbstractSqlDriver.js';
import { toEntityPartitionBy } from './partitioning.js';

/**
 * @internal
 */
export class DatabaseTable {
  #columns: Dictionary<Column> = {};
  #indexes: IndexDef[] = [];
  #checks: CheckDef[] = [];
  #triggers: SqlTriggerDef[] = [];
  #policies: SqlPolicyDef[] = [];
  #foreignKeys: Dictionary<ForeignKey> = {};
  readonly #platform: AbstractSqlPlatform;
  public nativeEnums: Dictionary<{ name: string; schema?: string; items: string[] }> = {}; // for postgres
  public comment?: string;
  /** Whether row level security is enabled on the table (postgres only). */
  public rlsEnabled = false;
  /** Whether row level security is also enforced for the table owner (postgres `force`). */
  public rlsForced = false;
  public partitioning?: TablePartitioning;
  /**
   * Effective collation the column defaults to when no explicit `COLLATE` is set on a column.
   * For MySQL/MariaDB this is the table collation; for PostgreSQL and MSSQL this is the database default;
   * SQLite has no configurable default. Used by `SchemaComparator.diffCollation` to avoid flapping
   * when a property explicitly names the default collation.
   */
  public collation?: string;

  constructor(
    platform: AbstractSqlPlatform,
    readonly name: string,
    readonly schema?: string,
  ) {
    this.#platform = platform;
  }

  getQuotedName(): string {
    // a dot in the name can be a `database.schema.table` qualifier, it is kept inside the identifier in the default schema only
    if (this.schema && this.schema !== this.#platform.getDefaultSchemaName()) {
      return this.#platform.quoteIdentifier(this.getShortestName()).replaceAll('\\?', '?');
    }

    return this.#platform.quoteQualifiedName(this.name);
  }

  getColumns(): Column[] {
    return Object.values(this.#columns);
  }

  getColumn(name: string): Column | undefined {
    return this.#columns[name];
  }

  removeColumn(name: string): void {
    delete this.#columns[name];
  }

  getIndexes(): IndexDef[] {
    return Utils.removeDuplicates(this.#indexes);
  }

  getChecks(): CheckDef[] {
    return this.#checks;
  }

  getPartitioning(): TablePartitioning | undefined {
    return this.partitioning;
  }

  /** @internal */
  setPartitioning(partitioning?: TablePartitioning): void {
    this.partitioning = partitioning;
  }

  getTriggers(): SqlTriggerDef[] {
    return this.#triggers;
  }

  getPolicies(): SqlPolicyDef[] {
    return this.#policies;
  }

  /** `[]` and `['public']` both mean PUBLIC — a single predicate so metadata, introspection and codegen agree. */
  static isDefaultPolicyRoles(roles: string[]): boolean {
    return roles.length === 0 || (roles.length === 1 && roles[0] === 'public');
  }

  /** @internal */
  setPolicies(policies: SqlPolicyDef[]): void {
    this.#policies = policies;
  }

  /** @internal */
  setIndexes(indexes: IndexDef[]): void {
    this.#indexes = indexes;
  }

  /** @internal */
  setChecks(checks: CheckDef[]): void {
    this.#checks = checks;
  }

  /** @internal */
  setTriggers(triggers: SqlTriggerDef[]): void {
    this.#triggers = triggers;
  }

  /** @internal */
  setForeignKeys(fks: Dictionary<ForeignKey>): void {
    this.#foreignKeys = fks;
  }

  init(
    cols: Column[],
    indexes: IndexDef[] = [],
    checks: CheckDef[] = [],
    pks: string[],
    fks: Dictionary<ForeignKey> = {},
    enums: Dictionary<string[]> = {},
  ): void {
    this.#indexes = indexes;
    this.#checks = checks;
    this.#foreignKeys = fks;

    const helper = this.#platform.getSchemaHelper();

    this.#columns = cols.reduce((o, v) => {
      const index = indexes.filter(i => i.columnNames[0] === v.name);
      v.primary = v.primary || pks.includes(v.name);
      v.unique = index.some(i => i.unique && !i.primary);
      const type = v.name in enums ? 'enum' : v.type;
      v.mappedType = this.#platform.getMappedType(type);
      v.default = v.default?.toString().startsWith('nextval(') ? null : v.default;
      v.enumItems ??= enums[v.name] || [];
      // recover length from the declared type so introspection matches `addColumnFromProperty`;
      // scoped to types with `getDefaultLength` to skip mysql's `tinyint(1)` boolean width
      if (v.length == null && v.type && helper && typeof v.mappedType.getDefaultLength !== 'undefined') {
        v.length = helper.inferLengthFromColumnType(v.type);
      }
      o[v.name] = v;

      return o;
    }, {} as Dictionary<Column>);
  }

  addColumn(column: Column) {
    this.#columns[column.name] = column;
  }

  addColumnFromProperty(prop: EntityProperty, meta: EntityMetadata, config: Configuration) {
    prop.fieldNames?.forEach((field, idx) => {
      // numeric enums fall through to the underlying numeric type — no platform emits a CHECK we could parse back
      const isStringEnum = !!prop.nativeEnumName || !!prop.items?.every(item => typeof item === 'string');
      const type = prop.enum && isStringEnum ? 'enum' : prop.columnTypes[idx];
      const mappedType = this.#platform.getMappedType(type);

      if (mappedType instanceof DecimalType) {
        const match = /\w+\((\d+), ?(\d+)\)/.exec(prop.columnTypes[idx]);

        /* v8 ignore next */
        if (match) {
          prop.precision ??= +match[1];
          prop.scale ??= +match[2];
          prop.length = undefined;
        }
      }

      if (prop.length == null && prop.columnTypes[idx]) {
        prop.length = this.#platform.getSchemaHelper()!.inferLengthFromColumnType(prop.columnTypes[idx]);

        if (typeof mappedType.getDefaultLength !== 'undefined') {
          prop.length ??= mappedType.getDefaultLength(this.#platform);
        }
      }

      const primary = !meta.compositePK && prop.fieldNames.length === 1 && !!prop.primary;
      this.#columns[field] = {
        name: prop.fieldNames[idx],
        type: prop.columnTypes[idx],
        generated: isRaw(prop.generated)
          ? this.#platform.formatQuery(prop.generated.sql, prop.generated.params)
          : (prop.generated as string),
        mappedType,
        unsigned: prop.unsigned && this.#platform.isNumericColumn(mappedType),
        autoincrement:
          prop.autoincrement ??
          (primary && prop.kind === ReferenceKind.SCALAR && this.#platform.isNumericColumn(mappedType)),
        primary,
        nullable: this.#columns[field]?.nullable ?? !!prop.nullable,
        nativeEnumName: prop.nativeEnumName,
        length: prop.length,
        precision: prop.precision,
        scale: prop.scale,
        default: prop.defaultRaw,
        enumItems:
          prop.nativeEnumName || ((prop.enum || prop.array) && prop.items?.every(i => typeof i === 'string'))
            ? (prop.items as string[])
            : undefined,
        comment: prop.comment,
        collation: prop.collation,
        extra: prop.extra,
        ignoreSchemaChanges: prop.ignoreSchemaChanges,
      };
      this.#columns[field].unsigned ??= this.#columns[field].autoincrement;

      if (this.nativeEnums[type]) {
        this.#columns[field].enumItems ??= this.nativeEnums[type].items;
      }

      const defaultValue = this.#platform.getSchemaHelper()!.normalizeDefaultValue(prop.defaultRaw!, prop.length);
      this.#columns[field].default = defaultValue as string;
    });

    if ([ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) && !prop.polymorphic) {
      const constraintName = this.getIndexName(prop.foreignKeyName ?? true, prop.fieldNames, 'foreign');
      let schema =
        prop.targetMeta!.root.schema === '*'
          ? this.schema
          : (prop.targetMeta!.root.schema ?? config.get('schema', this.#platform.getDefaultSchemaName()));

      if (prop.referencedTableName.includes('.')) {
        schema = undefined;
      }

      // For cross-schema FKs on MySQL/MariaDB (where schema = database), when the referenced
      // table has no explicit schema but the current table does, qualify with dbName so the
      // FK can resolve the referenced table in the correct database
      if (!schema && this.schema && !this.#platform.getDefaultSchemaName()) {
        schema = config.get('dbName');
      }

      if (prop.createForeignKeyConstraint) {
        this.#foreignKeys[constraintName] = {
          constraintName,
          columnNames: prop.fieldNames,
          localTableName: this.getShortestName(false),
          referencedColumnNames: prop.referencedColumnNames,
          referencedTableName: schema ? `${schema}.${prop.referencedTableName}` : prop.referencedTableName,
        };

        const schemaConfig = config.get('schemaGenerator');
        this.#foreignKeys[constraintName].deleteRule = prop.deleteRule ?? schemaConfig.defaultDeleteRule;
        this.#foreignKeys[constraintName].updateRule = prop.updateRule ?? schemaConfig.defaultUpdateRule;

        if (prop.deferMode) {
          this.#foreignKeys[constraintName].deferMode = prop.deferMode;
        }
      }
    }

    if (prop.index) {
      this.#indexes.push({
        columnNames: prop.fieldNames,
        composite: prop.fieldNames.length > 1,
        keyName: this.getIndexName(prop.index, prop.fieldNames, 'index'),
        constraint: false,
        primary: false,
        unique: false,
      });
    }

    if (prop.unique && !(prop.primary && !meta.compositePK)) {
      this.#indexes.push({
        columnNames: prop.fieldNames,
        composite: prop.fieldNames.length > 1,
        keyName: this.getIndexName(prop.unique, prop.fieldNames, 'unique'),
        constraint: !prop.fieldNames.some((d: string) => d.includes('.')),
        primary: false,
        unique: true,
        deferMode: prop.deferMode,
      });
    }
  }

  private getIndexName(
    value: boolean | string,
    columnNames: string[],
    type: 'unique' | 'index' | 'primary' | 'foreign',
  ): string {
    if (typeof value === 'string') {
      return value;
    }

    return this.#platform.getIndexName(this.name, columnNames, type);
  }

  getEntityDeclaration(
    namingStrategy: NamingStrategy,
    schemaHelper: SchemaHelper,
    scalarPropertiesForRelations: 'always' | 'never' | 'smart',
  ): EntityMetadata {
    const { fksOnColumnProps, fksOnStandaloneProps, columnFks, fkIndexes, nullableForeignKeys, skippedColumnNames } =
      this.foreignKeysToProps(namingStrategy, scalarPropertiesForRelations);

    const name = namingStrategy.getEntityName(this.name, this.schema);
    const schema = new EntitySchema({ name, collection: this.name, schema: this.schema, comment: this.comment });
    schema.meta.partitionBy = toEntityPartitionBy(this.partitioning, this.name, this.schema);

    const compositeFkIndexes: Dictionary<Pick<IndexDef, 'keyName'>> = {};
    const compositeFkUniques: Dictionary<Pick<IndexDef, 'keyName'>> = {};

    const potentiallyUnmappedIndexes = this.#indexes.filter(
      index =>
        !index.primary && // Skip primary index. Whether it's in use by scalar column or FK, it's already mapped.
        // Non-trivial non-composite indexes will be declared at the entity's metadata, though later outputted in the property
        (index.columnNames.length > 1 || // All composite indexes are to be mapped to entity decorators or FK props.
          skippedColumnNames.includes(index.columnNames[0]) || // Non-composite indexes for skipped columns are to be mapped as entity decorators.
          index.deferMode ||
          index.expression ||
          index.where ||
          this.hasAdvancedIndexOptions(index) ||
          !(index.columnNames[0] in columnFks)) && // Trivial non-composite indexes for scalar props are to be mapped to the column.
        // ignore indexes that don't have all column names (this can happen in sqlite where there is no way to infer this for expressions)
        !(index.columnNames.some(col => !col) && !index.expression),
    );

    // Helper to map column name to property name
    const columnToPropertyName = (colName: string) => this.getPropertyName(namingStrategy, colName);

    for (const index of potentiallyUnmappedIndexes) {
      // Build the index/unique options object with advanced options
      const ret: IndexOptions<any> & UniqueOptions<any> = {
        name: index.keyName,
        deferMode: index.deferMode,
        expression: index.expression,
        where: index.where,
        // Advanced index options - convert column names to property names
        columns: index.columns?.map(col => ({
          ...col,
          name: columnToPropertyName(col.name),
        })),
        include: index.include?.map(colName => columnToPropertyName(colName)),
        fillFactor: index.fillFactor,
        disabled: index.disabled,
      };

      // Index-only options (not valid for Unique)
      if (!index.unique) {
        if (index.type) {
          // Convert index type - IndexDef.type can be string or object, IndexOptions.type is just string
          ret.type = typeof index.type === 'string' ? index.type : index.type.indexType;
        }
        if (index.invisible) {
          ret.invisible = index.invisible;
        }
        if (index.clustered) {
          ret.clustered = index.clustered;
        }
      }

      // An index is trivial if it has no special options that require entity-level declaration
      const isTrivial = !index.deferMode && !index.expression && !index.where && !this.hasAdvancedIndexOptions(index);

      if (isTrivial) {
        // Index is for FK. Map to the FK prop and move on.
        const fkForIndex = fkIndexes.get(index);

        if (fkForIndex && !fkForIndex.fk.columnNames.some(col => !index.columnNames.includes(col))) {
          ret.properties = [this.getPropertyName(namingStrategy, fkForIndex.baseName, fkForIndex.fk) as never];
          const map = index.unique ? compositeFkUniques : compositeFkIndexes;
          if (typeof map[ret.properties[0]] === 'undefined') {
            map[ret.properties[0]] = index;
            continue;
          }
        }
      }

      const properties =
        ret.properties ??
        this.getIndexProperties(index, columnFks, fksOnColumnProps, fksOnStandaloneProps, namingStrategy);

      // If there is a column that cannot be unambiguously mapped to a prop, render an expression.
      if (typeof properties === 'undefined') {
        ret.expression ??= schemaHelper.getCreateIndexSQL(this.name, index);
      } else {
        ret.properties ??= properties as any;

        // If the index is for one property that is not a FK prop, map to the column prop and move on.
        if (properties.length === 1 && isTrivial && !fksOnStandaloneProps.has(properties[0])) {
          const map = index.unique ? compositeFkUniques : compositeFkIndexes;
          // Only map one trivial index. If the same column is indexed many times over, output
          if (typeof map[properties[0]] === 'undefined') {
            map[properties[0]] = index;
            continue;
          }
        }
      }

      // Composite indexes that aren't exclusively mapped to FK props get an entity decorator.
      if (index.unique) {
        schema.addUnique(ret);
        continue;
      }
      schema.addIndex(ret);
    }

    for (const check of this.getChecks()) {
      // skip checks that were consumed by enum conversion — the enum property recreates an
      // equivalent check under the conventional name during discovery (only on platforms that
      // emulate enums via check constraints; mysql/mariadb enums are native and recreate nothing)
      const enumItems = check.columnName ? this.getColumn(check.columnName)?.enumItems : undefined;
      if (
        this.#platform.usesEnumCheckConstraints() &&
        enumItems?.length &&
        (check.expression === this.#platform.getEnumCheckConstraintExpression(check.columnName!, enumItems) ||
          check.name === this.#platform.getIndexName(this.name, [check.columnName!], 'check'))
      ) {
        continue;
      }

      schema.meta.checks.push({ name: check.name, expression: check.expression as string });
    }

    const addedStandaloneFkPropsBasedOnColumn = new Set<string>();
    const nonSkippedColumns = this.getColumns().filter(column => !skippedColumnNames.includes(column.name));

    for (const column of nonSkippedColumns) {
      const columnName = column.name;
      const standaloneFkPropBasedOnColumn = fksOnStandaloneProps.get(columnName);
      if (standaloneFkPropBasedOnColumn && !fksOnColumnProps.get(columnName)) {
        addedStandaloneFkPropsBasedOnColumn.add(columnName);
        const { fkIndex, currentFk } = standaloneFkPropBasedOnColumn;
        const prop = this.getForeignKeyDeclaration(
          currentFk,
          namingStrategy,
          schemaHelper,
          fkIndex,
          nullableForeignKeys.has(currentFk),
          columnName,
          fksOnColumnProps,
        );
        schema.addProperty(prop.name, prop.type, prop);
      }

      const prop = this.getPropertyDeclaration(
        column,
        namingStrategy,
        schemaHelper,
        compositeFkIndexes,
        compositeFkUniques,
        columnFks,
        fksOnColumnProps.get(columnName),
      );
      schema.addProperty(prop.name, prop.type, prop);
    }

    for (const [propBaseName, { fkIndex, currentFk }] of fksOnStandaloneProps.entries()) {
      if (addedStandaloneFkPropsBasedOnColumn.has(propBaseName)) {
        continue;
      }
      const prop = this.getForeignKeyDeclaration(
        currentFk,
        namingStrategy,
        schemaHelper,
        fkIndex,
        nullableForeignKeys.has(currentFk),
        propBaseName,
        fksOnColumnProps,
      );
      schema.addProperty(prop.name, prop.type, prop);
    }

    const meta = schema.init().meta;
    const oneToOneCandidateProperties = meta.relations.filter(
      prop => prop.primary && prop.kind === ReferenceKind.MANY_TO_ONE,
    );
    if (
      oneToOneCandidateProperties.length === 1 &&
      oneToOneCandidateProperties[0].fieldNames.length ===
        new Set(meta.getPrimaryProps().flatMap(prop => prop.fieldNames)).size
    ) {
      oneToOneCandidateProperties[0].kind = ReferenceKind.ONE_TO_ONE;
    }

    return meta;
  }

  private foreignKeysToProps(
    namingStrategy: NamingStrategy,
    scalarPropertiesForRelations: 'always' | 'never' | 'smart',
  ) {
    const fks = Object.values(this.getForeignKeys());
    const fksOnColumnProps = new Map<string, ForeignKey>();
    const fksOnStandaloneProps = new Map<string, { currentFk: ForeignKey; fkIndex?: IndexDef }>();
    const columnFks: Record<string, ForeignKey[]> = {};
    const fkIndexes = new Map<IndexDef, { fk: ForeignKey; baseName: string }>();
    const nullableForeignKeys = new Set<ForeignKey>();
    const standaloneFksBasedOnColumnNames = new Map<string, ForeignKey>();

    for (const currentFk of fks) {
      const fkIndex = this.findFkIndex(currentFk);

      if (
        currentFk.columnNames.length === 1 &&
        !fks.some(
          fk => fk !== currentFk && fk.columnNames.length === 1 && currentFk.columnNames[0] === fk.columnNames[0],
        )
      ) {
        // Non-composite FK is the only possible one for a column. Render the column with it.
        const columnName = currentFk.columnNames[0];
        columnFks[columnName] ??= [];
        columnFks[columnName].push(currentFk);

        if (this.getColumn(columnName)?.nullable) {
          nullableForeignKeys.add(currentFk);
        }

        if (scalarPropertiesForRelations === 'always') {
          const baseName = this.getSafeBaseNameForFkProp(namingStrategy, currentFk, fks, columnName);
          standaloneFksBasedOnColumnNames.set(baseName, currentFk);
          fksOnStandaloneProps.set(baseName, { fkIndex, currentFk });
          if (fkIndex) {
            fkIndexes.set(fkIndex, { fk: currentFk, baseName });
          }
        } else {
          fksOnColumnProps.set(columnName, currentFk);
          if (fkIndex) {
            fkIndexes.set(fkIndex, { fk: currentFk, baseName: columnName });
          }
        }

        continue;
      }

      const specificColumnNames: string[] = [];
      const nullableColumnsInFk = [];

      for (const columnName of currentFk.columnNames) {
        columnFks[columnName] ??= [];
        columnFks[columnName].push(currentFk);

        if (!fks.some(fk => fk !== currentFk && fk.columnNames.includes(columnName))) {
          specificColumnNames.push(columnName);
        }

        if (this.getColumn(columnName)?.nullable) {
          nullableColumnsInFk.push(columnName);
        }
      }

      if (nullableColumnsInFk.length > 0) {
        nullableForeignKeys.add(currentFk);
      }

      if (
        specificColumnNames.length === 1 &&
        (nullableColumnsInFk.length === currentFk.columnNames.length ||
          nullableColumnsInFk.length === 0 ||
          (nullableColumnsInFk.length === 1 && nullableColumnsInFk[0] === specificColumnNames[0]))
      ) {
        // Composite FK has exactly one column which is not used in any other FK.
        // The FK also doesn't have a mix of nullable and non-nullable columns,
        // or its only nullable column is this very one.
        // It is safe to just render this FK attached to the specific column.
        const columnName = specificColumnNames[0];

        if (scalarPropertiesForRelations === 'always') {
          const baseName = this.getSafeBaseNameForFkProp(namingStrategy, currentFk, fks, columnName);
          standaloneFksBasedOnColumnNames.set(baseName, currentFk);
          fksOnStandaloneProps.set(baseName, { fkIndex, currentFk });
          if (fkIndex) {
            fkIndexes.set(fkIndex, { fk: currentFk, baseName });
          }
        } else {
          fksOnColumnProps.set(columnName, currentFk);
          if (fkIndex) {
            fkIndexes.set(fkIndex, { fk: currentFk, baseName: columnName });
          }
        }

        continue;
      }

      if (specificColumnNames.length === currentFk.columnNames.length) {
        // All columns involved with this FK are only covered by this one FK.
        if (nullableColumnsInFk.length <= 1) {
          // Also, this FK is either not nullable, or has only one nullable column.
          // It is safe to name the FK after the nullable column, or any non-nullable one (the first one is picked).
          const columnName = nullableColumnsInFk.at(0) ?? currentFk.columnNames[0];

          if (scalarPropertiesForRelations === 'always') {
            const baseName = this.getSafeBaseNameForFkProp(namingStrategy, currentFk, fks, columnName);
            standaloneFksBasedOnColumnNames.set(baseName, currentFk);
            fksOnStandaloneProps.set(baseName, { fkIndex, currentFk });
            if (fkIndex) {
              fkIndexes.set(fkIndex, { fk: currentFk, baseName });
            }
          } else {
            fksOnColumnProps.set(columnName, currentFk);
            if (fkIndex) {
              fkIndexes.set(fkIndex, { fk: currentFk, baseName: columnName });
            }
          }

          continue;
        }

        // If the first nullable column's name with FK is different from the name without FK,
        // name a standalone prop after the column, but treat the column prop itself as not having FK.
        const columnName = nullableColumnsInFk[0];
        const baseName = this.getSafeBaseNameForFkProp(namingStrategy, currentFk, fks, columnName);
        standaloneFksBasedOnColumnNames.set(baseName, currentFk);
        fksOnStandaloneProps.set(baseName, { fkIndex, currentFk });
        if (fkIndex) {
          fkIndexes.set(fkIndex, { fk: currentFk, baseName });
        }

        continue;
      }

      // FK is not unambiguously mappable to a column. Pick another name for a standalone FK prop.
      const baseName = this.getSafeBaseNameForFkProp(namingStrategy, currentFk, fks);
      fksOnStandaloneProps.set(baseName, { fkIndex, currentFk });
      if (fkIndex) {
        fkIndexes.set(fkIndex, { fk: currentFk, baseName });
      }
    }

    const columnsInFks = Object.keys(columnFks);
    const skippingHandlers: Record<'always' | 'never' | 'smart', (column: Column) => boolean> = {
      // Never generate scalar props for composite keys,
      // i.e. always skip columns if they are covered by foreign keys.
      never: (column: Column) => columnsInFks.includes(column.name) && !fksOnColumnProps.has(column.name),
      // Always generate scalar props for composite keys,
      // i.e. do not skip columns, even if they are covered by foreign keys.
      always: (column: Column) => false,
      // Smart scalar props generation.
      // Skips columns if they are covered by foreign keys.
      // But also does not skip if the column is not nullable, and yet all involved FKs are nullable,
      // or if one or more FKs involved has multiple nullable columns.
      smart: (column: Column) => {
        return (
          columnsInFks.includes(column.name) &&
          !fksOnColumnProps.has(column.name) &&
          (column.nullable
            ? columnFks[column.name].some(
                fk =>
                  !fk.columnNames.some(
                    fkColumnName => fkColumnName !== column.name && this.getColumn(fkColumnName)?.nullable,
                  ),
              )
            : columnFks[column.name].some(fk => !nullableForeignKeys.has(fk)))
        );
      },
    };

    const skippedColumnNames = this.getColumns()
      .filter(skippingHandlers[scalarPropertiesForRelations])
      .map(column => column.name);

    // Check standalone FKs named after columns for potential conflicts among themselves.
    // This typically happens when two standalone FKs named after a column resolve to the same prop name
    // because the respective columns include the referenced table in the name.
    // Depending on naming strategy and actual names, it may also originate from other scenarios.
    // We do our best to de-duplicate them here.
    const safePropNames = new Set<string>();
    const unsafePropNames: Map<string, { unsafeBaseName: string; currentFk: ForeignKey }[]> = new Map();

    for (const [unsafeBaseName, currentFk] of standaloneFksBasedOnColumnNames) {
      const propName = this.getPropertyName(namingStrategy, unsafeBaseName, currentFk);
      if (safePropNames.has(propName)) {
        if (!unsafePropNames.has(propName)) {
          unsafePropNames.set(propName, []);
        }
        unsafePropNames.get(propName)!.push({ unsafeBaseName, currentFk });
        continue;
      }
      safePropNames.add(propName);
    }
    for (const [unsafePropName, affectedBaseNames] of unsafePropNames) {
      safePropNames.delete(unsafePropName);
      for (const { unsafeBaseName, currentFk } of affectedBaseNames) {
        const newBaseName = this.getSafeBaseNameForFkProp(namingStrategy, currentFk, fks);
        fksOnStandaloneProps.delete(unsafeBaseName);

        let fkIndex: IndexDef | undefined;
        for (const [indexDef, fkIndexDesc] of fkIndexes) {
          if (fkIndexDesc.fk !== currentFk) {
            continue;
          }
          fkIndexDesc.baseName = newBaseName;
          fkIndex = indexDef;
          break;
        }

        fksOnStandaloneProps.set(newBaseName, { fkIndex, currentFk });
      }
    }

    return { fksOnColumnProps, fksOnStandaloneProps, columnFks, fkIndexes, nullableForeignKeys, skippedColumnNames };
  }

  private findFkIndex(currentFk: ForeignKey) {
    const fkColumnsLength = currentFk.columnNames.length;
    const possibleIndexes = this.#indexes.filter(index => {
      return (
        !index.where &&
        !this.hasAdvancedIndexOptions(index) &&
        index.columnNames.length === fkColumnsLength &&
        !currentFk.columnNames.some((columnName, i) => index.columnNames[i] !== columnName)
      );
    });
    possibleIndexes.sort((a, b) => {
      if (a.primary !== b.primary) {
        return a.primary ? -1 : 1;
      }

      if (a.unique !== b.unique) {
        return a.unique ? -1 : 1;
      }

      return a.keyName.localeCompare(b.keyName);
    });

    return possibleIndexes.at(0);
  }

  /** Advanced options require an entity-level declaration, as the property-level `index`/`unique` cannot carry them. */
  private hasAdvancedIndexOptions(index: IndexDef): boolean {
    return !!(
      index.columns?.length ||
      index.include?.length ||
      index.fillFactor ||
      index.type ||
      index.invisible ||
      index.disabled ||
      index.clustered
    );
  }

  private getIndexProperties(
    index: IndexDef,
    columnFks: Record<string, ForeignKey[]>,
    fksOnColumnProps: Map<string, ForeignKey>,
    fksOnStandaloneProps: Map<string, { fkIndex?: IndexDef; currentFk: ForeignKey }>,
    namingStrategy: NamingStrategy,
  ) {
    const propBaseNames = new Map<string, { first: number; last: number }>();
    const columnNames = index.columnNames;
    const l = columnNames.length;

    if (columnNames.some(col => !col)) {
      return;
    }

    const addPropBaseName = (baseName: string, position: number) => {
      const positions = propBaseNames.get(baseName);

      if (positions) {
        positions.last = position;
        return;
      }

      propBaseNames.set(baseName, { first: position, last: position });
    };

    for (let i = 0; i < l; ++i) {
      const columnName = columnNames[i];

      // The column is not involved with FKs.
      if (!(columnName in columnFks)) {
        // If there is no such column, the "name" is actually an expression.
        if (!this.hasColumn(columnName)) {
          return;
        }
        // It has a prop named after it.
        // Add it and move on.
        addPropBaseName(columnName, i);
        continue;
      }

      // If the prop named after the column has a FK and the FK's columns are a subset of this index,
      // include this prop and move on.
      const columnPropFk = fksOnColumnProps.get(columnName);
      if (columnPropFk && !columnPropFk.columnNames.some(fkColumnName => !columnNames.includes(fkColumnName))) {
        addPropBaseName(columnName, i);
        continue;
      }

      // If there is at least one standalone FK featuring this column,
      // and all of its columns are a subset of this index,
      // include that FK, and consider mapping of this column to a prop a success.
      let propAdded = false;
      for (const [propName, { currentFk: fk }] of fksOnStandaloneProps) {
        if (!columnFks[columnName].includes(fk)) {
          continue;
        }

        if (!fk.columnNames.some(fkColumnName => !columnNames.includes(fkColumnName))) {
          addPropBaseName(propName, i);
          propAdded = true;
        }
      }

      if (propAdded) {
        continue;
      }

      // If we have reached this point, it means the column is not mappable to a prop name.
      // Break the whole prop creation.
      return;
    }

    // Props sharing their first column would otherwise follow FK discovery order, so break ties on the last one.
    return Array.from(propBaseNames)
      .sort(([, a], [, b]) => a.first - b.first || a.last - b.last)
      .map(([baseName]) => this.getPropertyName(namingStrategy, baseName, fksOnColumnProps.get(baseName)));
  }

  private getSafeBaseNameForFkProp(
    namingStrategy: NamingStrategy,
    currentFk: ForeignKey,
    fks: ForeignKey[],
    columnName?: string,
  ) {
    if (
      columnName &&
      this.getPropertyName(namingStrategy, columnName, currentFk) !== this.getPropertyName(namingStrategy, columnName)
    ) {
      // The eligible scalar column name is different from the name of the FK prop of the same column.
      // Both can be safely rendered.
      // Use the column name as a base for the FK prop.
      return columnName;
    }
    // Strip schema prefix from referenced table name (e.g., "public.fr_usuario" -> "fr_usuario")
    const getTableName = (fullName: string) => {
      const parts = fullName.split('.');
      return parts[parts.length - 1];
    };
    const referencedTableName = getTableName(currentFk.referencedTableName);

    // Check for conflicts using stripped table names (handles cross-schema FKs to same-named tables)
    const hasConflictingFk = fks.some(
      fk => fk !== currentFk && getTableName(fk.referencedTableName) === referencedTableName,
    );
    if (!hasConflictingFk && !this.getColumn(referencedTableName)) {
      // FK is the only one in this table that references a table with this name.
      // The name of the referenced table is not shared with a column in this table,
      // so it is safe to output prop name based on the referenced entity.
      return referencedTableName;
    }

    // Any ambiguous FK is rendered with a name based on the FK constraint name
    let finalPropBaseName = currentFk.constraintName;
    while (this.getColumn(finalPropBaseName)) {
      // In the unlikely event that the FK constraint name is shared by a column name, generate a name by
      // continuously prefixing with "fk_", until a non-existent column is hit.
      // The worst case scenario is a very long name with several repeated "fk_"
      // that is not really a valid DB identifier but a valid JS variable name.
      finalPropBaseName = `fk_${finalPropBaseName}`;
    }
    return finalPropBaseName;
  }

  /**
   * The shortest name is stripped of the default namespace. All other namespaced elements are returned as full-qualified names.
   */
  getShortestName(skipDefaultSchema = true): string {
    const defaultSchema = this.#platform.getDefaultSchemaName();

    if (
      !this.schema ||
      this.name.startsWith(defaultSchema + '.') ||
      (this.schema === defaultSchema && skipDefaultSchema)
    ) {
      return this.name;
    }

    return `${this.schema}.${this.name}`;
  }

  getForeignKeys(): Dictionary<ForeignKey> {
    return this.#foreignKeys;
  }

  hasColumn(columnName: string): boolean {
    return columnName in this.#columns;
  }

  getIndex(indexName: string): IndexDef | undefined {
    return this.#indexes.find(i => i.keyName === indexName);
  }

  hasIndex(indexName: string): boolean {
    return !!this.getIndex(indexName);
  }

  getCheck(checkName: string): CheckDef | undefined {
    return this.#checks.find(i => i.name === checkName);
  }

  hasCheck(checkName: string): boolean {
    return !!this.getCheck(checkName);
  }

  getTrigger(triggerName: string): SqlTriggerDef | undefined {
    return this.#triggers.find(t => t.name === triggerName);
  }

  hasTrigger(triggerName: string): boolean {
    return !!this.getTrigger(triggerName);
  }

  getPolicy(policyName: string): SqlPolicyDef | undefined {
    return this.#policies.find(p => p.name === policyName);
  }

  hasPolicy(policyName: string): boolean {
    return !!this.getPolicy(policyName);
  }

  getPrimaryKey(): IndexDef | undefined {
    return this.#indexes.find(i => i.primary);
  }

  hasPrimaryKey(): boolean {
    return !!this.getPrimaryKey();
  }

  private getForeignKeyDeclaration(
    fk: ForeignKey,
    namingStrategy: NamingStrategy,
    schemaHelper: SchemaHelper,
    fkIndex: IndexDef | undefined,
    nullable: boolean,
    propNameBase: string,
    fksOnColumnProps: Map<string, ForeignKey>,
  ) {
    const prop = this.getPropertyName(namingStrategy, propNameBase, fk);
    const kind = fkIndex?.unique && !fkIndex.primary ? this.getReferenceKind(fk, fkIndex) : this.getReferenceKind(fk);
    const runtimeType = this.getPropertyTypeForForeignKey(namingStrategy, fk);

    const fkOptions: Partial<EntityProperty> = {};
    fkOptions.fieldNames = fk.columnNames;
    fkOptions.referencedTableName = fk.referencedTableName;
    fkOptions.referencedColumnNames = fk.referencedColumnNames;
    fkOptions.updateRule = fk.updateRule?.toLowerCase();
    fkOptions.deleteRule = fk.deleteRule?.toLowerCase();
    fkOptions.deferMode = fk.deferMode;
    fkOptions.columnTypes = fk.columnNames.map(c => this.getColumn(c)!.type);

    const columnOptions: Partial<EntityProperty> = {};
    if (fk.columnNames.length === 1) {
      const column = this.getColumn(fk.columnNames[0])!;

      const defaultRaw = this.getPropertyDefaultValue(schemaHelper, column, column.type, true);
      const defaultTs = this.getPropertyDefaultValue(schemaHelper, column, column.type);

      columnOptions.default = defaultRaw !== defaultTs || defaultRaw === '' ? defaultTs : undefined;
      columnOptions.defaultRaw = column.nullable && defaultRaw === 'null' ? undefined : defaultRaw;
      columnOptions.optional = typeof column.generated !== 'undefined' || defaultRaw !== 'null';
      columnOptions.generated = column.generated;
      columnOptions.nullable = column.nullable;
      columnOptions.primary = column.primary;
      columnOptions.length = column.length;
      columnOptions.precision = column.precision;
      columnOptions.scale = column.scale;
      columnOptions.extra = column.extra;
      columnOptions.comment = column.comment;
      columnOptions.collation = column.collation;
      columnOptions.enum = !!column.enumItems?.length;
      columnOptions.items = column.enumItems;
    }

    return {
      name: prop,
      type: runtimeType,
      runtimeType,
      kind,
      ...columnOptions,
      nullable,
      primary:
        fkIndex?.primary || !fk.columnNames.some(columnName => !this.getPrimaryKey()?.columnNames.includes(columnName)),
      index: !fkIndex?.unique ? fkIndex?.keyName : undefined,
      unique: fkIndex?.unique && !fkIndex.primary ? fkIndex.keyName : undefined,
      ...fkOptions,
    };
  }

  private getPropertyDeclaration(
    column: Column,
    namingStrategy: NamingStrategy,
    schemaHelper: SchemaHelper,
    compositeFkIndexes: Dictionary<{ keyName: string }>,
    compositeFkUniques: Dictionary<{ keyName: string }>,
    columnFks: Record<string, ForeignKey[]>,
    fk?: ForeignKey,
  ) {
    const prop = this.getPropertyName(namingStrategy, column.name, fk);
    const persist = !(column.name in columnFks && typeof fk === 'undefined');
    const index =
      compositeFkIndexes[prop] ||
      this.#indexes.find(
        idx =>
          idx.columnNames[0] === column.name &&
          !idx.composite &&
          !idx.unique &&
          !idx.primary &&
          !idx.where &&
          !this.hasAdvancedIndexOptions(idx),
      );
    const unique =
      compositeFkUniques[prop] ||
      this.#indexes.find(
        idx =>
          idx.columnNames[0] === column.name &&
          !idx.composite &&
          idx.unique &&
          !idx.primary &&
          !idx.where &&
          !this.hasAdvancedIndexOptions(idx),
      );

    // `getMappedType('timestamptz(3)[]')` resolves to the element type so diffing keeps the modifier, but the property is still an array
    if (column.type?.endsWith('[]') && !column.enumItems?.length) {
      column = { ...column, mappedType: Type.getType(t.array) };
    }

    const kind = this.getReferenceKind(fk, unique);
    const runtimeType = this.getPropertyTypeForColumn(namingStrategy, column, fk);
    const type = fk
      ? runtimeType
      : (Utils.keys(t).find(k => {
          const typeInCoreMap = this.#platform.getMappedType(k);
          return (
            (typeInCoreMap !== Type.getType(UnknownType) || k === 'unknown') && typeInCoreMap === column.mappedType
          );
        }) ?? runtimeType);
    const ignoreSchemaChanges: EntityProperty['ignoreSchemaChanges'] =
      type === 'unknown' && column.length ? (column.extra ? ['type', 'extra'] : ['type']) : undefined;

    const defaultRaw = this.getPropertyDefaultValue(schemaHelper, column, runtimeType, true);
    const defaultParsed = this.getPropertyDefaultValue(schemaHelper, column, runtimeType);
    const defaultTs = defaultRaw !== defaultParsed || defaultParsed === '' ? defaultParsed : undefined;
    const fkOptions: Partial<EntityProperty> = {};

    if (fk) {
      fkOptions.fieldNames = fk.columnNames;
      fkOptions.referencedTableName = fk.referencedTableName;
      fkOptions.referencedColumnNames = fk.referencedColumnNames;
      fkOptions.updateRule = fk.updateRule?.toLowerCase();
      fkOptions.deleteRule = fk.deleteRule?.toLowerCase();
      fkOptions.deferMode = fk.deferMode;
      fkOptions.columnTypes = fk.columnNames.map(col => this.getColumn(col)!.type);
    }

    const ret = {
      name: prop,
      type,
      runtimeType,
      kind,
      ignoreSchemaChanges,
      generated: column.generated,
      optional: defaultRaw !== 'null' || defaultTs != null || typeof column.generated !== 'undefined',
      columnType: column.type,
      default: defaultTs,
      defaultRaw: column.nullable && defaultRaw === 'null' ? undefined : defaultRaw,
      nullable: column.nullable,
      primary: column.primary && persist,
      autoincrement: column.autoincrement,
      fieldName: column.name,
      unsigned: column.unsigned,
      length: column.length,
      precision: column.precision,
      scale: column.scale,
      extra: column.extra,
      comment: column.comment,
      collation: column.collation,
      index: index ? index.keyName : undefined,
      unique: unique ? unique.keyName : undefined,
      enum: !!column.enumItems?.length,
      items: column.enumItems,
      persist,
      ...fkOptions,
    };

    const nativeEnumName = Object.keys(this.nativeEnums).find(name => name === column.type);

    if (nativeEnumName) {
      ret.nativeEnumName = nativeEnumName;
    }

    return ret;
  }

  private getReferenceKind(fk?: ForeignKey, unique?: { keyName: string }): ReferenceKind {
    if (fk && unique) {
      return ReferenceKind.ONE_TO_ONE;
    }

    if (fk) {
      return ReferenceKind.MANY_TO_ONE;
    }

    return ReferenceKind.SCALAR;
  }

  private getPropertyName(namingStrategy: NamingStrategy, baseName: string, fk?: ForeignKey): string {
    let field = baseName;

    if (fk) {
      const idx = fk.columnNames.indexOf(baseName);
      const stripSuffix = (suffix: string) => (field.endsWith(suffix) ? field.slice(0, -suffix.length) : field);
      let replacedFieldName = stripSuffix(`_${fk.referencedColumnNames[idx]}`);

      if (replacedFieldName === field) {
        replacedFieldName = stripSuffix(`_${namingStrategy.referenceColumnName()}`);
      }

      field = replacedFieldName;
    }

    if (field.startsWith('_')) {
      return field;
    }

    return namingStrategy.columnNameToProperty(field);
  }

  private getPropertyTypeForForeignKey(namingStrategy: NamingStrategy, fk: ForeignKey): string {
    const parts = fk.referencedTableName.split('.', 2);
    return namingStrategy.getEntityName(...(parts.reverse() as [string, string]));
  }

  private getPropertyTypeForColumn(namingStrategy: NamingStrategy, column: Column, fk?: ForeignKey): string {
    if (fk) {
      return this.getPropertyTypeForForeignKey(namingStrategy, fk);
    }

    const enumMode = this.#platform.getConfig().get('entityGenerator').enumMode;

    // If this column is using an enum.
    if (column.enumItems?.length) {
      const name = column.nativeEnumName ?? column.name;
      const tableName = column.nativeEnumName ? undefined : this.name;

      if (enumMode === 'ts-enum') {
        // We will create a new enum name for this type and set it as the property type as well.
        return namingStrategy.getEnumClassName(name, tableName, this.schema);
      }

      // With other enum strategies, we need to use the type name.
      return namingStrategy.getEnumTypeName(name, tableName, this.schema);
    }

    return column.mappedType?.runtimeType ?? 'unknown';
  }

  private getPropertyDefaultValue(schemaHelper: SchemaHelper, column: Column, propType: string, raw = false): any {
    const defaultValue = column.default ?? 'null';

    const val = schemaHelper.normalizeDefaultValue(defaultValue, column.length);

    if (val === 'null') {
      return raw ? 'null' : column.nullable ? null : undefined;
    }

    if (propType === 'boolean' && !raw) {
      return !['0', 'false', 'f', 'n', 'no', 'off'].includes('' + column.default);
    }

    // an expression like `(1 + 2)` or a string literal in a `Date` or JSON column has no JS counterpart
    if (raw || ['Date', 'any'].includes(propType) || (propType === 'number' && !Number.isFinite(+defaultValue))) {
      return '' + val;
    }

    if (propType === 'number') {
      return +defaultValue;
    }

    // unquote string defaults
    const match = /^'(.*)'$/s.exec('' + val);

    if (match) {
      return schemaHelper.unescapeDefault(match[1]);
    }

    return '' + val;
  }

  private processIndexExpression(
    indexName: string,
    expression: string | IndexCallback<any> | undefined,
    meta: EntityMetadata,
  ) {
    if (expression instanceof Function) {
      const qualifiedName = this.schema ? `${this.schema}.${this.name}` : this.name;
      const table = {
        name: this.name,
        schema: this.schema,
        qualifiedName,
        toString: () => qualifiedName,
      };
      const columns = meta.createSchemaColumnMappingObject();
      const exp = expression(columns, table, indexName);
      return isRaw(exp) ? this.#platform.formatQuery(exp.sql, exp.params) : exp;
    }

    return expression;
  }

  addIndex(
    meta: EntityMetadata,
    index: {
      properties?: string | string[];
      name?: string;
      type?: string;
      expression?: string | IndexCallback<any>;
      where?: string | Dictionary;
      deferMode?: DeferMode | `${DeferMode}`;
      options?: Dictionary;
      columns?: {
        name: string;
        sort?: 'ASC' | 'DESC' | 'asc' | 'desc';
        nulls?: 'FIRST' | 'LAST' | 'first' | 'last';
        length?: number;
        collation?: string;
      }[];
      include?: string | string[];
      fillFactor?: number;
      invisible?: boolean;
      disabled?: boolean;
      clustered?: boolean;
    },
    type: 'index' | 'unique' | 'primary',
  ) {
    // If columns are specified but properties are not, derive properties from column names
    if (
      index.columns?.length &&
      !index.expression &&
      (!index.properties || Utils.asArray(index.properties).length === 0)
    ) {
      index = { ...index, properties: index.columns.map(c => c.name) };
    }

    const properties = Utils.unique(
      Utils.flatten(
        Utils.asArray(index.properties).map(prop => {
          const parts = prop.split('.');
          const root = parts[0];

          if (meta.properties[prop]) {
            if (meta.properties[prop].embeddedPath) {
              return [meta.properties[prop].embeddedPath.join('.')];
            }

            return meta.properties[prop].fieldNames;
          }

          const rootProp = meta.properties[root];

          // inline embedded property index, we need to find the field name of the child property
          if (rootProp?.embeddable && !rootProp.object && parts.length > 1) {
            const expand = (p: EntityProperty, i: number): string => {
              if (parts.length === i) {
                return p.fieldNames[0];
              }

              return expand(p.embeddedProps[parts[i]], i + 1);
            };

            return [expand(rootProp, 1)];
          }

          // object embedded property index, the JSON keys are the field names of the embedded properties
          if (rootProp?.embeddable && rootProp.object && rootProp.embeddedProps[parts[1]]) {
            let p = rootProp.embeddedProps[parts[1]];
            let i = 2;

            while (i < parts.length && p.embeddedProps?.[parts[i]]) {
              p = p.embeddedProps[parts[i]];
              i++;
            }

            // a path below the last embedded property targets plain JSON keys, kept as they are
            return [[...p.embeddedPath!, ...parts.slice(i)].join('.')];
          }

          // json index, we need to rename the column only
          if (rootProp) {
            return [prop.replace(root, rootProp.fieldNames[0])];
          }

          /* v8 ignore next */
          return [prop];
        }),
      ),
    );

    if (properties.length === 0 && !index.expression) {
      return;
    }

    const name = this.getIndexName(index.name!, properties, type);

    // Process include columns (map property names to field names)
    const includeColumns = index.include
      ? Utils.unique(
          Utils.flatten(
            Utils.asArray(index.include).map(prop => {
              if (meta.properties[prop]) {
                return meta.properties[prop].fieldNames;
              }
              /* v8 ignore next */
              return [prop];
            }),
          ),
        )
      : undefined;

    // Process columns with advanced options (map property names to field names)
    const columns = index.columns?.map(col => {
      const fieldName = meta.properties[col.name]?.fieldNames[0] ?? col.name;
      return {
        name: fieldName,
        sort: col.sort?.toUpperCase() as 'ASC' | 'DESC' | undefined,
        nulls: col.nulls?.toUpperCase() as 'FIRST' | 'LAST' | undefined,
        length: col.length,
        collation: col.collation,
      };
    });

    // Validate that column options reference fields in the index properties
    if (columns?.length && properties.length > 0) {
      for (const col of columns) {
        if (!properties.includes(col.name)) {
          throw new MetadataError(
            `Index '${name}' on entity '${meta.className}': column option references field '${col.name}' which is not in the index properties`,
          );
        }
      }
    }

    // Validate fillFactor range
    if (index.fillFactor != null && (index.fillFactor < 0 || index.fillFactor > 100)) {
      throw new MetadataError(
        `fillFactor must be between 0 and 100, got ${index.fillFactor} for index '${name}' on entity '${meta.className}'`,
      );
    }

    // The `expression` escape hatch takes the full index definition as raw SQL; combining it
    // with `where` is dialect-dependent (PG/Oracle/MySQL drop `where`, MSSQL appends it) so we
    // reject the combination up-front and ask users to inline the predicate into `expression`.
    if (index.expression && index.where != null) {
      throw new MetadataError(
        `Index '${name}' on entity '${meta.className}': cannot combine \`expression\` with \`where\` — inline the WHERE clause into the \`expression\` escape hatch, or drop \`expression\` and use structured \`properties\` + \`where\`.`,
      );
    }

    // `where` forces the `create unique index` form, and no dialect accepts `deferrable` on an index.
    if (index.where != null && index.deferMode) {
      throw new MetadataError(
        `Index '${name}' on entity '${meta.className}': cannot combine \`deferMode\` with \`where\` — partial unique indexes cannot be deferrable. On PostgreSQL, declare an exclusion constraint instead, e.g. \`exclude using btree (col with =) where (...) deferrable initially ${index.deferMode}\`.`,
      );
    }

    const where = this.processIndexWhere(index.where, meta);
    const expression = this.processIndexExpression(name, index.expression, meta);

    this.#indexes.push({
      keyName: name,
      columnNames: properties,
      composite: properties.length > 1,
      // JSON columns can have unique index but not unique constraint, and we need to distinguish those, so we can properly drop them.
      // Partial indexes (`where`) must use CREATE [UNIQUE] INDEX form — constraints can't carry predicates.
      // Raw `create [unique] index` expressions are plain indexes, not constraints.
      constraint:
        type !== 'index' &&
        !properties.some((d: string) => d.includes('.')) &&
        !where &&
        !/^\s*create\s/i.test(expression ?? ''),
      primary: type === 'primary',
      unique: type !== 'index',
      type: index.type,
      expression,
      where,
      options: index.options,
      deferMode: index.deferMode,
      columns,
      include: includeColumns,
      fillFactor: index.fillFactor,
      invisible: index.invisible,
      disabled: index.disabled,
      clustered: index.clustered,
    });
  }

  private processIndexWhere(where: string | Dictionary | undefined, meta: EntityMetadata): string | undefined {
    if (where == null) {
      return undefined;
    }

    // The driver is always an `AbstractSqlDriver` here — `DatabaseTable` is only instantiated
    // by SQL-side schema code, so the platform's config-bound driver is guaranteed to be one.
    const driver = this.#platform.getConfig().getDriver() as AbstractSqlDriver;
    return driver.renderPartialIndexWhere(meta.class, where);
  }

  addCheck(check: CheckDef) {
    this.#checks.push(check);
  }

  addTrigger(trigger: SqlTriggerDef) {
    this.#triggers.push(trigger);
  }

  addPolicy(policy: SqlPolicyDef) {
    this.#policies.push(policy);
  }

  toJSON(): Dictionary {
    const columns = this.#columns;
    // locale-independent comparison so the snapshot is stable across machines
    const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
    const sortedColumnKeys = (Utils.keys(columns) as string[]).sort(byString);

    // mirror `DatabaseTable.init()`: derive `primary`/`unique` from index membership
    // so metadata (which keeps `primary: false` on composite PK columns) and introspection agree
    const primaryColumns = new Set<string>();
    const uniqueColumns = new Set<string>();

    for (const idx of this.#indexes) {
      if (idx.primary) {
        idx.columnNames.forEach(c => primaryColumns.add(c));
      }
      if (idx.unique && !idx.primary && idx.columnNames.length > 0) {
        uniqueColumns.add(idx.columnNames[0]);
      }
    }

    // integer/float widths live in the type name (`int2`/`int4`/`float8`) — drop redundant precision/scale
    const isFixedPrecisionFamily = (mappedType: unknown) =>
      mappedType instanceof t.integer ||
      mappedType instanceof t.smallint ||
      mappedType instanceof t.tinyint ||
      mappedType instanceof t.mediumint ||
      mappedType instanceof t.bigint ||
      mappedType instanceof t.float ||
      mappedType instanceof t.double;

    const supportsUnsigned = this.#platform.supportsUnsigned();
    const supportsComments = this.#platform.supportsComments();

    const columnsMapped = sortedColumnKeys.reduce((o, col) => {
      const c = columns[col];
      // omit `autoincrement` from options so `serial` (metadata) and `int4` (introspection) collapse the same
      const rawType = c.type?.toLowerCase();
      const normOptions = { length: c.length, precision: c.precision, scale: c.scale };
      const type = this.#platform.normalizeColumnType(c.type ?? '', normOptions)?.toLowerCase() || rawType;
      const fixedPrecision = isFixedPrecisionFamily(c.mappedType);
      // only emit `length` for types that actually use one — text/enum/json/etc. don't, but mysql
      // information_schema still reports `character_maximum_length` for them (65535 for text, etc.)
      const hasMeaningfulLength = typeof c.mappedType.getDefaultLength !== 'undefined';
      // mysql stores decimal defaults padded to scale (`0` → `0.00`); collapse to canonical numeric form
      // so the metadata-side (`0`) and introspection-side (`0.00`) snapshots agree
      let defaultValue: string | null = c.default ?? null;
      if (defaultValue != null && c.mappedType instanceof DecimalType) {
        // string defaults like `default: '0.00'` are quoted in metadata, so strip the quotes first
        const unquoted = defaultValue.replace(/^'(.*)'$/, '$1');

        if (Number.isFinite(+unquoted)) {
          defaultValue = this.#platform.formatDecimal(unquoted, c.scale).toString();
        }
      }
      const normalized: Dictionary = {
        name: c.name,
        type,
        unsigned: supportsUnsigned && !!c.unsigned,
        autoincrement: !!c.autoincrement,
        primary: primaryColumns.has(c.name) || !!c.primary,
        nullable: !!c.nullable,
        unique: uniqueColumns.has(c.name) || !!c.unique,
        length: hasMeaningfulLength ? c.length || null : null,
        precision: fixedPrecision ? null : (c.precision ?? null),
        scale: fixedPrecision ? null : (c.scale ?? null),
        default: defaultValue,
        comment: supportsComments ? c.comment || null : null,
        collation: c.collation ?? null,
        enumItems: c.enumItems ?? [],
        mappedType: Utils.keys(t).find(k => t[k] === c.mappedType.constructor),
      };

      for (const field of ['generated', 'nativeEnumName', 'ignoreSchemaChanges', 'defaultConstraint'] as const) {
        if (c[field]) {
          normalized[field] = c[field];
        }
      }

      // `extra` casing varies between metadata (user-supplied, typically uppercase like
      // `ON UPDATE CURRENT_TIMESTAMP`) and mysql introspection (returns it lowercased) — the
      // comparator already lowercases both sides when diffing, mirror that in the snapshot
      if (c.extra) {
        normalized.extra = c.extra.toLowerCase();
      }

      o[col] = normalized;

      return o;
    }, {} as Dictionary);

    const normalizeIndex = (idx: IndexDef): Dictionary => {
      const out: Dictionary = {
        columnNames: idx.columnNames,
        composite: !!idx.composite,
        // PK indexes are always backed by a constraint — force it so postgres introspection matches
        constraint: !!idx.constraint || !!idx.primary,
        keyName: idx.keyName,
        primary: !!idx.primary,
        unique: !!idx.unique,
      };

      const optional = [
        'expression',
        'where',
        'type',
        'deferMode',
        'columns',
        'include',
        'fillFactor',
        'invisible',
        'disabled',
        'clustered',
      ] as const;
      for (const field of optional) {
        if (idx[field] != null && idx[field] !== false) {
          out[field] = idx[field];
        }
      }

      return out;
    };

    const normalizeFk = (fk: ForeignKey): Dictionary => {
      const isNoAction = (rule?: string) => !rule || rule.toLowerCase() === 'no action';
      // JSON.stringify drops undefined properties — let them through instead of guarding
      return {
        columnNames: fk.columnNames,
        constraintName: fk.constraintName,
        localTableName: fk.localTableName,
        referencedColumnNames: fk.referencedColumnNames,
        referencedTableName: fk.referencedTableName,
        updateRule: isNoAction(fk.updateRule) ? undefined : fk.updateRule,
        deleteRule: isNoAction(fk.deleteRule) ? undefined : fk.deleteRule,
        deferMode: fk.deferMode,
      };
    };

    const normalizeCheck = (check: CheckDef): Dictionary => {
      const out: Dictionary = { name: check.name };
      if (typeof check.expression === 'string') {
        out.expression = check.expression;
      }
      for (const field of ['definition', 'columnName'] as const) {
        if (check[field]) {
          out[field] = check[field];
        }
      }
      return out;
    };

    const normalizePolicy = (policy: SqlPolicyDef): Dictionary => {
      const out: Dictionary = { name: policy.name, command: policy.command, type: policy.type };
      if (!DatabaseTable.isDefaultPolicyRoles(policy.roles)) {
        out.roles = [...policy.roles].sort(byString);
      }
      for (const field of ['using', 'check'] as const) {
        if (policy[field]) {
          out[field] = policy[field];
        }
      }
      return out;
    };

    const sortedIndexes = [...this.#indexes].sort((a, b) => byString(a.keyName, b.keyName)).map(normalizeIndex);
    const sortedChecks = [...this.#checks].sort((a, b) => byString(a.name, b.name)).map(normalizeCheck);
    const sortedTriggers = [...this.#triggers].sort((a, b) => byString(a.name, b.name));
    const sortedPolicies = [...this.#policies].sort((a, b) => byString(a.name, b.name)).map(normalizePolicy);
    const sortedForeignKeys = Object.fromEntries(
      Object.entries(this.#foreignKeys)
        .sort(([a], [b]) => byString(a, b))
        .map(([k, v]) => [k, normalizeFk(v)]),
    );
    const ret: Dictionary = {
      name: this.name,
      schema: this.schema,
      columns: columnsMapped,
      indexes: sortedIndexes,
      checks: sortedChecks,
      triggers: sortedTriggers,
      foreignKeys: sortedForeignKeys,
      // emit `comment` even when unset so introspection (which always reads it) matches metadata;
      // collapse mysql's `""` for unset comments to `null` so both sources agree. drop entirely on
      // platforms that can't read comments back (sqlite), where keeping it would flip the snapshot
      comment: supportsComments ? this.comment || null : null,
      // JSON.stringify drops it when unset, so snapshots of unpartitioned tables stay unchanged
      partitioning: this.partitioning,
    };

    // emit RLS state only when set, so snapshots of non-RLS tables stay byte-for-byte unchanged
    if (sortedPolicies.length > 0) {
      ret.policies = sortedPolicies;
    }

    if (this.rlsEnabled) {
      ret.rlsEnabled = true;
    }

    if (this.rlsForced) {
      ret.rlsForced = true;
    }

    return ret;
  }
}
