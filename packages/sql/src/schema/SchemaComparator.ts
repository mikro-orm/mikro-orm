import {
  ArrayType,
  BigIntType,
  BooleanType,
  DateTimeType,
  DecimalType,
  type Dictionary,
  DoubleType,
  type EntityProperty,
  FloatType,
  inspect,
  IntegerType,
  JsonType,
  type Logger,
  parseJsonSafe,
  SmallIntType,
  StringType,
  TextType,
  TinyIntType,
  Utils,
} from '@mikro-orm/core';
import type {
  Column,
  ForeignKey,
  IndexDef,
  SchemaDifference,
  TableDifference,
  SqlPolicyDef,
  SqlTriggerDef,
  SqlRoutineDef,
} from '../typings.js';
import type { DatabaseSchema } from './DatabaseSchema.js';
import { DatabaseTable } from './DatabaseTable.js';
import type { AbstractSqlPlatform } from '../AbstractSqlPlatform.js';
import type { SchemaHelper } from './SchemaHelper.js';
import { diffPartitioning } from './partitioning.js';

/**
 * Compares two Schemas and return an instance of SchemaDifference.
 */
export class SchemaComparator {
  readonly #helper: SchemaHelper;
  readonly #logger: Logger;
  readonly #platform: AbstractSqlPlatform;

  constructor(platform: AbstractSqlPlatform) {
    this.#platform = platform;
    this.#helper = this.#platform.getSchemaHelper()!;
    this.#logger = this.#platform.getConfig().getLogger();
  }

  /**
   * Returns a SchemaDifference object containing the differences between the schemas fromSchema and toSchema.
   *
   * The returned differences are returned in such a way that they contain the
   * operations to change the schema stored in fromSchema to the schema that is
   * stored in toSchema.
   */
  compare(fromSchema: DatabaseSchema, toSchema: DatabaseSchema, inverseDiff?: SchemaDifference): SchemaDifference {
    const diff: SchemaDifference = {
      newTables: {},
      removedTables: {},
      changedTables: {},
      newViews: {},
      changedViews: {},
      removedViews: {},
      newRoutines: {},
      changedRoutines: {},
      removedRoutines: {},
      orphanedForeignKeys: [],
      newNativeEnums: [],
      removedNativeEnums: [],
      newNamespaces: new Set(),
      removedNamespaces: new Set(),
      fromSchema,
    };
    const foreignKeysToTable: Dictionary<ForeignKey[]> = {};

    for (const namespace of toSchema.getNamespaces()) {
      if (fromSchema.hasNamespace(namespace) || namespace === this.#platform.getDefaultSchemaName()) {
        continue;
      }

      diff.newNamespaces.add(namespace);
    }

    for (const namespace of fromSchema.getNamespaces()) {
      if (toSchema.hasNamespace(namespace) || namespace === this.#platform.getDefaultSchemaName()) {
        continue;
      }

      diff.removedNamespaces.add(namespace);
    }

    for (const [key, nativeEnum] of Object.entries(toSchema.getNativeEnums())) {
      if (fromSchema.hasNativeEnum(key)) {
        continue;
      }

      if (nativeEnum.schema === '*' && fromSchema.hasNativeEnum(`${toSchema.name}.${key}`)) {
        continue;
      }

      diff.newNativeEnums.push(nativeEnum);
    }

    for (const [key, nativeEnum] of Object.entries(fromSchema.getNativeEnums())) {
      if (toSchema.hasNativeEnum(key)) {
        continue;
      }

      if (
        key.startsWith(`${fromSchema.name}.`) &&
        (fromSchema.name !== toSchema.name ||
          toSchema.getNativeEnum(key.substring(fromSchema.name.length + 1))?.schema === '*')
      ) {
        continue;
      }

      diff.removedNativeEnums.push(nativeEnum);
    }

    for (const table of toSchema.getTables()) {
      const tableName = table.getShortestName(false);

      if (!fromSchema.hasTable(tableName)) {
        diff.newTables[tableName] = toSchema.getTable(tableName)!;
      } else {
        const tableDifferences = this.diffTable(
          fromSchema.getTable(tableName)!,
          toSchema.getTable(tableName)!,
          inverseDiff?.changedTables[tableName],
          !!inverseDiff,
        );

        if (tableDifferences !== false) {
          diff.changedTables[tableName] = tableDifferences;
        }
      }
    }

    // Check if there are tables removed
    for (let table of fromSchema.getTables()) {
      const tableName = table.getShortestName();
      table = fromSchema.getTable(tableName)!;

      if (!toSchema.hasTable(tableName)) {
        diff.removedTables[tableName] = table;
      }

      // also remember all foreign keys that point to a specific table
      for (const foreignKey of Object.values(table.getForeignKeys())) {
        if (!foreignKeysToTable[foreignKey.referencedTableName]) {
          foreignKeysToTable[foreignKey.referencedTableName] = [];
        }

        foreignKeysToTable[foreignKey.referencedTableName].push(foreignKey);
      }
    }

    for (const table of Object.values(diff.removedTables)) {
      const tableName = (table.schema ? table.schema + '.' : '') + table.name;

      if (!foreignKeysToTable[tableName]) {
        continue;
      }

      diff.orphanedForeignKeys.push(...foreignKeysToTable[tableName]);

      // Deleting duplicated foreign keys present both on the orphanedForeignKey and the removedForeignKeys from changedTables.
      for (const foreignKey of foreignKeysToTable[tableName]) {
        const localTableName = foreignKey.localTableName;

        if (!diff.changedTables[localTableName]) {
          continue;
        }

        for (const [key, fk] of Object.entries(diff.changedTables[localTableName].removedForeignKeys)) {
          // We check if the key is from the removed table, if not we skip.
          if (tableName !== fk.referencedTableName) {
            continue;
          }

          delete diff.changedTables[localTableName].removedForeignKeys[key];
        }
      }
    }

    // Compare views — prefer schema-qualified lookup to avoid matching
    // views with the same name in different schemas
    for (const toView of toSchema.getViews()) {
      const viewName = toView.schema ? `${toView.schema}.${toView.name}` : toView.name;

      if (!fromSchema.hasView(viewName) && !fromSchema.hasView(toView.name)) {
        diff.newViews[viewName] = toView;
        this.log(`view ${viewName} added`);
      } else {
        const fromView = fromSchema.getView(viewName) ?? fromSchema.getView(toView.name);

        if (fromView && this.diffViewExpression(fromView.definition, toView.definition)) {
          diff.changedViews[viewName] = { from: fromView, to: toView };
          this.log(`view ${viewName} changed`);
        }
      }
    }

    // Check for removed views
    for (const fromView of fromSchema.getViews()) {
      const viewName = fromView.schema ? `${fromView.schema}.${fromView.name}` : fromView.name;

      if (!toSchema.hasView(viewName) && !toSchema.hasView(fromView.name)) {
        diff.removedViews[viewName] = fromView;
        this.log(`view ${viewName} removed`);
      }
    }

    // Diff materialized view indexes using the existing table diff infrastructure.
    // Build transient DatabaseTable objects from view indexes so diffTable handles
    // added/removed/changed/renamed index detection and alterTable emits correct DDL.
    for (const toView of toSchema.getViews()) {
      if (!toView.materialized || toView.withData === false) {
        continue;
      }

      const viewName = toView.schema ? `${toView.schema}.${toView.name}` : toView.name;

      // New or definition-changed views have indexes handled during create/recreate
      if (diff.newViews[viewName] || diff.changedViews[viewName]) {
        continue;
      }

      // If we get here, the view exists in fromSchema (otherwise it would be in diff.newViews)
      const fromView = fromSchema.getView(viewName) ?? fromSchema.getView(toView.name);
      const fromTable = new DatabaseTable(this.#platform, fromView!.name, fromView!.schema);
      fromTable.init([], fromView!.indexes ?? [], [], []);
      const toTable = new DatabaseTable(this.#platform, toView.name, toView.schema);
      toTable.init([], toView.indexes ?? [], [], []);

      const tableDiff = this.diffTable(fromTable, toTable);
      if (tableDiff) {
        diff.changedTables[viewName] = tableDiff;
      }
    }

    this.compareRoutines(fromSchema, toSchema, diff, !!inverseDiff);

    return diff;
  }

  private compareRoutines(
    fromSchema: DatabaseSchema,
    toSchema: DatabaseSchema,
    diff: SchemaDifference,
    inverse: boolean,
  ): void {
    // `ignoreRoutines` makes routines create-only: new ones are still added, but existing routines are never diffed for drop/alter.
    // The down diff (`inverse`) mirrors that: it drops what `up` created and never recreates routines unknown to the metadata.
    const ignoreRoutines = this.#platform.getConfig().get('schemaGenerator').ignoreRoutines;
    // Case-fold so user-written `'sql_hash'` matches Oracle's introspected `'SQL_HASH'`.
    const routineKey = (r: SqlRoutineDef): string => ((r.schema ? `${r.schema}.` : '') + r.name).toLowerCase();
    // Overloads share a name: the one matching the other side keeps the plain key, the rest get a signature-qualified one.
    const indexRoutines = (routines: SqlRoutineDef[], others: SqlRoutineDef[]): Map<string, SqlRoutineDef> => {
      const map = new Map<string, SqlRoutineDef>();

      for (const routine of routines) {
        const key = routineKey(routine);
        const prev = map.get(key);

        if (!prev) {
          map.set(key, routine);
          continue;
        }

        const other = others.find(o => routineKey(o) === key);
        const keep = other && !this.diffRoutineParams(routine.params, other.params) ? routine : prev;
        const extra = keep === routine ? prev : routine;
        map.set(key, keep);
        map.set(`${key}(${extra.params.map(p => `${p.direction} ${p.type}`).join(', ')})`, extra);
      }

      return map;
    };
    const fromByKey = indexRoutines(fromSchema.getRoutines(), toSchema.getRoutines());
    const toByKey = indexRoutines(toSchema.getRoutines(), fromSchema.getRoutines());

    for (const [key, toRoutine] of toByKey) {
      const fromRoutine = fromByKey.get(key);

      if (!fromRoutine) {
        if (ignoreRoutines && inverse) {
          continue;
        }

        diff.newRoutines[key] = toRoutine;
        this.log(`routine ${key} added`);
        continue;
      }

      if (!ignoreRoutines && this.diffRoutine(fromRoutine, toRoutine)) {
        diff.changedRoutines[key] = { from: fromRoutine, to: toRoutine };
        this.log(`routine ${key} changed`, { fromRoutine, toRoutine });
      }
    }

    if (!ignoreRoutines || inverse) {
      for (const [key, fromRoutine] of fromByKey) {
        if (!toByKey.has(key)) {
          diff.removedRoutines[key] = fromRoutine;
          this.log(`routine ${key} removed`);
        }
      }
    }
  }

  private diffRoutine(from: SqlRoutineDef, to: SqlRoutineDef): boolean {
    const ignore = new Set(to.ignoreSchemaChanges ?? []);

    if (from.type !== to.type) {
      this.log(`routine ${from.name}: type ${from.type} -> ${to.type}`);
      return true;
    }

    if (!ignore.has('body') && from.expression == null && to.expression == null) {
      const a = this.normaliseBody(from.body);
      const b = this.normaliseBody(to.body);
      if (a !== b) {
        this.log(`routine ${from.name}: body differs`, { from: a, to: b });
        return true;
      }
    }

    if (!ignore.has('comment') && (from.comment ?? '') !== (to.comment ?? '')) {
      return true;
    }

    // For security/deterministic/definer, unset on the metadata side means "don't care": the
    // DB always has some server default, comparing it would force a drop+create on every run.
    if (!ignore.has('security') && to.security != null && from.security !== to.security) {
      return true;
    }

    if (
      !ignore.has('deterministic') &&
      to.deterministic != null &&
      (from.deterministic ?? false) !== to.deterministic
    ) {
      return true;
    }

    if (!ignore.has('definer') && to.definer != null && from.definer !== to.definer) {
      return true;
    }

    // `language` (PG) / `dataAccess` (MySQL) follow the same to-side-wins policy: only diff when
    // the metadata explicitly declares them, otherwise the create DDL's defaults will line up with
    // whatever the engine introspected.
    if (to.language != null && (from.language ?? '').toLowerCase() !== to.language.toLowerCase()) {
      this.log(`routine ${from.name}: language ${from.language} -> ${to.language}`);
      return true;
    }

    if (to.dataAccess != null && from.dataAccess !== to.dataAccess) {
      this.log(`routine ${from.name}: dataAccess ${from.dataAccess} -> ${to.dataAccess}`);
      return true;
    }

    if (this.diffRoutineParams(from.params, to.params)) {
      this.log(`routine ${from.name}: params differ`, { from: from.params, to: to.params });
      return true;
    }

    if (this.diffRoutineReturns(from.returns, to.returns)) {
      this.log(`routine ${from.name}: returns differ`, { from: from.returns, to: to.returns });
      return true;
    }

    return false;
  }

  /** Strips outer `BEGIN ... END` and trailing semicolons so the comparator doesn't churn on cosmetic round-trip differences. */
  private normaliseBody(body?: string): string {
    let result = (body ?? '').replace(/\s+/g, ' ').trim();
    const beginEnd = /^begin\s+([\s\S]*?)\s*end\s*;?\s*$/i.exec(result);

    if (beginEnd) {
      result = beginEnd[1].trim();
    }

    return result.replace(/;+\s*$/, '').trim();
  }

  private diffRoutineParams(from: SqlRoutineDef['params'], to: SqlRoutineDef['params']): boolean {
    if (from.length !== to.length) {
      return true;
    }

    for (let i = 0; i < from.length; i++) {
      const a = from[i];
      const b = to[i];

      if (
        a.name.toLowerCase() !== b.name.toLowerCase() ||
        this.normaliseParamType(a.type) !== this.normaliseParamType(b.type) ||
        a.direction !== b.direction
      ) {
        return true;
      }

      // Asymmetric: drivers don't currently introspect param nullability, so the from side is
      // always undefined; comparing eagerly would churn metadata-declared `nullable: true`.
      if (a.nullable != null && !!a.nullable !== !!b.nullable) {
        return true;
      }
    }

    return false;
  }

  /** Engines drop length/precision modifiers and use different aliases for the same logical type — canonicalise both sides. */
  private normaliseParamType(type: string): string {
    const lower = type.trim().toLowerCase();
    const array = /\[\d*\]$/.test(lower);
    const element = array ? lower.slice(0, lower.indexOf('[')) : lower;
    const open = element.indexOf('(');
    const close = element.indexOf(')', open);
    const stripped = open < 0 || close < 0 ? element : element.slice(0, open) + element.slice(close + 1);
    const base = stripped.replace(/\s+/g, ' ').trim();
    const aliased = SchemaComparator.PARAM_TYPE_ALIASES[base] ?? base;
    return this.#platform.normalizeColumnType(aliased, {}).toLowerCase() + (array ? '[]' : '');
  }

  private static readonly PARAM_TYPE_ALIASES: Record<string, string> = {
    int: 'integer',
    int4: 'integer',
    int8: 'bigint',
    int2: 'smallint',
    bool: 'boolean',
    'character varying': 'varchar',
    character: 'char',
    bpchar: 'char',
    'bit varying': 'varbit',
    'time without time zone': 'time',
    'timestamp without time zone': 'timestamp',
    float8: 'double precision',
    float4: 'real',
    // Oracle's USER_ARGUMENTS reports `REF CURSOR`; users declare `sys_refcursor`.
    'ref cursor': 'sys_refcursor',
  };

  private diffRoutineReturns(from: SqlRoutineDef['returns'], to: SqlRoutineDef['returns']): boolean {
    if (from == null && to == null) {
      return false;
    }

    if (from == null || to == null) {
      return true;
    }

    if (this.normaliseParamType(from.type) !== this.normaliseParamType(to.type)) {
      return true;
    }

    // Engines report function returns as nullable; only diff when metadata explicitly declares it.
    if (to.nullable != null && (from.nullable ?? false) !== to.nullable) {
      return true;
    }

    return false;
  }

  /**
   * Returns the difference between the tables fromTable and toTable.
   * If there are no differences this method returns the boolean false.
   */
  diffTable(
    fromTable: DatabaseTable,
    toTable: DatabaseTable,
    inverseTableDiff?: TableDifference,
    inverse = false,
  ): TableDifference | false {
    let changes = 0;
    const tableDifferences: TableDifference = {
      name: fromTable.getShortestName(),
      addedColumns: {},
      addedForeignKeys: {},
      addedIndexes: {},
      addedChecks: {},
      addedTriggers: {},
      addedPolicies: {},
      changedColumns: {},
      changedForeignKeys: {},
      changedIndexes: {},
      changedChecks: {},
      changedTriggers: {},
      removedColumns: {},
      removedForeignKeys: {},
      removedIndexes: {},
      removedChecks: {},
      removedTriggers: {},
      removedPolicies: {},
      renamedColumns: {},
      renamedIndexes: {},
      fromTable,
      toTable,
    };

    if (this.#platform.supportsComments() && this.diffComment(fromTable.comment, toTable.comment)) {
      tableDifferences.changedComment = toTable.comment;
      this.log(`table comment changed for ${tableDifferences.name}`, {
        fromTableComment: fromTable.comment,
        toTableComment: toTable.comment,
      });
      changes++;
    }

    // partitioning is diffed one way (declared vs. existing), so the down diff has to compare it like the up one did
    const [existingTable, declaredTable] = inverse ? [toTable, fromTable] : [fromTable, toTable];

    if (
      diffPartitioning(
        existingTable.getPartitioning(),
        declaredTable.getPartitioning(),
        this.#platform.getDefaultSchemaName(),
      )
    ) {
      tableDifferences.changedPartitioning = {
        from: fromTable.getPartitioning(),
        to: toTable.getPartitioning(),
      };
      this.log(`table partitioning changed for ${tableDifferences.name}`, {
        fromPartitioning: fromTable.getPartitioning(),
        toPartitioning: toTable.getPartitioning(),
      });
      changes++;
    }

    const fromTableColumns = fromTable.getColumns();
    const toTableColumns = toTable.getColumns();

    // See if all the columns in "from" table exist in "to" table
    for (const column of toTableColumns) {
      if (fromTable.hasColumn(column.name)) {
        continue;
      }

      tableDifferences.addedColumns[column.name] = column;
      this.log(`column ${tableDifferences.name}.${column.name} of type ${column.type} added`);
      changes++;
    }

    /* See if there are any removed columns in "to" table */
    for (const column of fromTableColumns) {
      // See if column is removed in "to" table.
      if (!toTable.hasColumn(column.name)) {
        tableDifferences.removedColumns[column.name] = column;
        this.log(`column ${tableDifferences.name}.${column.name} removed`);
        changes++;
        continue;
      }

      // See if column has changed properties in "to" table.
      const changedProperties = this.diffColumn(column, toTable.getColumn(column.name)!, fromTable, true);

      if (changedProperties.size === 0) {
        continue;
      }

      // identity columns can be altered in place, recreating them would renumber the existing values
      const identityOnly = [column, toTable.getColumn(column.name)!].every(
        c => !c.generated || /^(by default as )?identity\b/i.test(c.generated),
      );

      if (changedProperties.has('generated') && !identityOnly) {
        tableDifferences.addedColumns[column.name] = toTable.getColumn(column.name)!;
        tableDifferences.removedColumns[column.name] = column;
        changes++;
        continue;
      }

      tableDifferences.changedColumns[column.name] = {
        oldColumnName: column.name,
        fromColumn: column,
        column: toTable.getColumn(column.name)!,
        changedProperties,
      };
      this.log(`column ${tableDifferences.name}.${column.name} changed`, { changedProperties });
      changes++;
    }

    this.detectColumnRenamings(tableDifferences, inverseTableDiff);
    // dropping a recreated column drops the indexes and checks referencing it too
    const recreatedColumns = Object.keys(tableDifferences.removedColumns).filter(
      col => col in tableDifferences.addedColumns,
    );
    const usesRecreatedColumn = (...expressions: (string | undefined)[]) => {
      return recreatedColumns.some(col => {
        const re = new RegExp(`\\b${col.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
        return expressions.some(expression => expression && re.test(expression));
      });
    };
    const fromTableIndexes = fromTable.getIndexes();
    const toTableIndexes = toTable.getIndexes();

    // See if all the indexes in "from" table exist in "to" table
    for (const index of Object.values(toTableIndexes)) {
      if ((index.primary && fromTableIndexes.find(i => i.primary)) || fromTable.hasIndex(index.keyName)) {
        continue;
      }

      tableDifferences.addedIndexes[index.keyName] = index;
      this.log(`index ${index.keyName} added to table ${tableDifferences.name}`, { index });
      changes++;
    }

    // See if there are any removed indexes in "to" table
    for (const index of fromTableIndexes) {
      // See if index is removed in "to" table.
      if ((index.primary && !toTable.hasPrimaryKey()) || (!index.primary && !toTable.hasIndex(index.keyName))) {
        tableDifferences.removedIndexes[index.keyName] = index;
        this.log(`index ${index.keyName} removed from table ${tableDifferences.name}`);
        changes++;
        continue;
      }

      // See if index has changed in "to" table.
      const toTableIndex = index.primary ? toTable.getPrimaryKey()! : toTable.getIndex(index.keyName)!;

      const recreated =
        !index.primary &&
        (index.columnNames.some(col => recreatedColumns.includes(col)) ||
          usesRecreatedColumn(index.where, index.expression, toTableIndex.where, toTableIndex.expression));

      if (!this.diffIndex(index, toTableIndex) && !recreated) {
        continue;
      }

      // Constraint-vs-index form mismatch needs drop+create with the OLD form's drop SQL,
      // which `changedIndexes` (uses new form only) can't do. Primary keys stay on the
      // changed path which emits `add primary key`.
      if (!index.primary && !!index.constraint !== !!toTableIndex!.constraint) {
        tableDifferences.removedIndexes[index.keyName] = index;
        tableDifferences.addedIndexes[index.keyName] = toTableIndex!;
        this.log(`index ${index.keyName} changed form in table ${tableDifferences.name}`, {
          fromTableIndex: index,
          toTableIndex,
        });
        changes += 2;
        continue;
      }

      tableDifferences.changedIndexes[index.keyName] = toTableIndex!;
      this.log(`index ${index.keyName} changed in table ${tableDifferences.name}`, {
        fromTableIndex: index,
        toTableIndex,
      });
      changes++;
    }

    this.detectIndexRenamings(tableDifferences);

    const fromTableChecks = fromTable.getChecks();
    const toTableChecks = toTable.getChecks();

    // See if all the checks in "from" table exist in "to" table
    for (const check of toTableChecks) {
      if (fromTable.hasCheck(check.name)) {
        continue;
      }

      tableDifferences.addedChecks[check.name] = check;
      this.log(`check constraint ${check.name} added to table ${tableDifferences.name}`, { check });
      changes++;
    }

    // See if there are any removed checks in "to" table
    for (const check of fromTableChecks) {
      if (!toTable.hasCheck(check.name)) {
        tableDifferences.removedChecks[check.name] = check;
        this.log(`check constraint ${check.name} removed from table ${tableDifferences.name}`);
        changes++;
        continue;
      }

      // See if check has changed in "to" table
      const toTableCheck = toTable.getCheck(check.name)!;
      const toColumn = toTable.getColumn(check.columnName!);
      const fromColumn = fromTable.getColumn(check.columnName!);

      if (recreatedColumns.includes(check.columnName!) || usesRecreatedColumn(check.expression as string)) {
        tableDifferences.changedChecks[check.name] = toTableCheck;
        changes++;
        continue;
      }

      if (!this.diffExpression(check.expression as string, toTableCheck.expression as string)) {
        continue;
      }

      // a check read as the one of an enum can be a plain check of the same values, e.g. `kind = 'manual'`
      const introspected = check.introspectedExpression ?? toTableCheck.introspectedExpression;
      const declared = check.introspectedExpression ? toTableCheck.expression : check.expression;

      if (introspected && !this.diffExpression(introspected, declared as string)) {
        continue;
      }

      // only auto-generated enum checks, a user check tagged with an enum column must be diffed by expression
      if (
        fromColumn?.enumItems &&
        toColumn?.enumItems &&
        check.name === this.#platform.getIndexName(fromTable.name, [fromColumn.name], 'check') &&
        !this.diffEnumItems(fromColumn.enumItems, toColumn.enumItems)
      ) {
        continue;
      }

      this.log(`check constraint ${check.name} changed in table ${tableDifferences.name}`, {
        fromTableCheck: check,
        toTableCheck,
      });
      tableDifferences.changedChecks[check.name] = toTableCheck;
      changes++;
    }

    const ignoreTriggers = this.#platform.getConfig().get('schemaGenerator').ignoreTriggers;
    const fromTableTriggers = fromTable.getTriggers();
    const toTableTriggers = toTable.getTriggers();

    for (const trigger of toTableTriggers) {
      // see `compareRoutines` for how `ignoreTriggers` applies to the down diff
      if (fromTable.hasTrigger(trigger.name) || (ignoreTriggers && inverse)) {
        continue;
      }

      tableDifferences.addedTriggers[trigger.name] = trigger;
      this.log(`trigger ${trigger.name} added to table ${tableDifferences.name}`, { trigger });
      changes++;
    }

    // `ignoreTriggers` makes triggers create-only: declared ones are still added above, but existing triggers are never diffed for drop/alter.
    if (!ignoreTriggers || inverse) {
      for (const trigger of fromTableTriggers) {
        if (!toTable.hasTrigger(trigger.name)) {
          tableDifferences.removedTriggers[trigger.name] = trigger;
          this.log(`trigger ${trigger.name} removed from table ${tableDifferences.name}`);
          changes++;
          continue;
        }

        const toTableTrigger = toTable.getTrigger(trigger.name)!;

        if (!ignoreTriggers && this.diffTrigger(trigger, toTableTrigger)) {
          this.log(`trigger ${trigger.name} changed in table ${tableDifferences.name}`, {
            fromTableTrigger: trigger,
            toTableTrigger,
          });
          tableDifferences.changedTriggers[trigger.name] = toTableTrigger;
          changes++;
        }
      }
    }

    if (this.#platform.supportsRowLevelSecurity()) {
      changes += this.diffPolicies(fromTable, toTable, tableDifferences);
    }

    const fromForeignKeys = { ...fromTable.getForeignKeys() };
    const toForeignKeys = { ...toTable.getForeignKeys() };

    for (const fromConstraint of Object.values(fromForeignKeys)) {
      for (const toConstraint of Object.values(toForeignKeys)) {
        if (!this.diffForeignKey(fromConstraint, toConstraint, tableDifferences)) {
          delete fromForeignKeys[fromConstraint.constraintName];
          delete toForeignKeys[toConstraint.constraintName];
        } else if (fromConstraint.constraintName.toLowerCase() === toConstraint.constraintName.toLowerCase()) {
          this.log(`FK constraint ${fromConstraint.constraintName} changed in table ${tableDifferences.name}`, {
            fromConstraint,
            toConstraint,
          });
          tableDifferences.changedForeignKeys[toConstraint.constraintName] = toConstraint;
          changes++;
          delete fromForeignKeys[fromConstraint.constraintName];
          delete toForeignKeys[toConstraint.constraintName];
        }
      }
    }

    for (const fromConstraint of Object.values(fromForeignKeys)) {
      tableDifferences.removedForeignKeys[fromConstraint.constraintName] = fromConstraint;
      this.log(`FK constraint ${fromConstraint.constraintName} removed from table ${tableDifferences.name}`);
      changes++;
    }

    for (const toConstraint of Object.values(toForeignKeys)) {
      tableDifferences.addedForeignKeys[toConstraint.constraintName] = toConstraint;
      this.log(`FK constraint ${toConstraint.constraintName} added to table ${tableDifferences.name}`, {
        constraint: toConstraint,
      });
      changes++;
    }

    return changes ? tableDifferences : false;
  }

  /**
   * Try to find columns that only changed their name, rename operations maybe cheaper than add/drop
   * however ambiguities between different possibilities should not lead to renaming at all.
   */
  private detectColumnRenamings(tableDifferences: TableDifference, inverseTableDiff?: TableDifference): void {
    const renameCandidates: Dictionary<[Column, Column][]> = {};
    const oldFKs = Object.values(tableDifferences.fromTable.getForeignKeys());
    const newFKs = Object.values(tableDifferences.toTable.getForeignKeys());

    for (const addedColumn of Object.values(tableDifferences.addedColumns)) {
      for (const removedColumn of Object.values(tableDifferences.removedColumns)) {
        const diff = this.diffColumn(addedColumn, removedColumn, tableDifferences.fromTable);

        if (diff.size !== 0) {
          continue;
        }

        const wasFK = oldFKs.some(fk => fk.columnNames.includes(removedColumn.name));
        const isFK = newFKs.some(fk => fk.columnNames.includes(addedColumn.name));

        if (wasFK !== isFK) {
          continue;
        }

        const renamedColumn = inverseTableDiff?.renamedColumns[addedColumn.name];

        if (renamedColumn && renamedColumn?.name !== removedColumn.name) {
          continue;
        }

        renameCandidates[addedColumn.name] = renameCandidates[addedColumn.name] ?? [];
        renameCandidates[addedColumn.name].push([removedColumn, addedColumn]);
      }
    }

    for (const candidateColumns of Object.values(renameCandidates)) {
      if (candidateColumns.length !== 1) {
        continue;
      }

      const [removedColumn, addedColumn] = candidateColumns[0];
      const removedColumnName = removedColumn.name;
      const addedColumnName = addedColumn.name;

      /* v8 ignore next */
      if (tableDifferences.renamedColumns[removedColumnName]) {
        continue;
      }

      tableDifferences.renamedColumns[removedColumnName] = addedColumn;
      delete tableDifferences.addedColumns[addedColumnName];
      delete tableDifferences.removedColumns[removedColumnName];
      this.log(`renamed column detected in table ${tableDifferences.name}`, {
        old: removedColumnName,
        new: addedColumnName,
      });
    }
  }

  /**
   * Try to find indexes that only changed their name, rename operations maybe cheaper than add/drop
   * however ambiguities between different possibilities should not lead to renaming at all.
   */
  private detectIndexRenamings(tableDifferences: TableDifference): void {
    const renameCandidates: Dictionary<[IndexDef, IndexDef][]> = {};

    // Gather possible rename candidates by comparing each added and removed index based on semantics.
    for (const addedIndex of Object.values(tableDifferences.addedIndexes)) {
      for (const removedIndex of Object.values(tableDifferences.removedIndexes)) {
        if (this.diffIndex(addedIndex, removedIndex)) {
          continue;
        }

        renameCandidates[addedIndex.keyName] = renameCandidates[addedIndex.keyName] ?? [];
        renameCandidates[addedIndex.keyName].push([removedIndex, addedIndex]);
      }
    }

    for (const candidateIndexes of Object.values(renameCandidates)) {
      // If the current rename candidate contains exactly one semantically equal index, we can safely rename it.
      // Otherwise it is unclear if a rename action is really intended, therefore we let those ambiguous indexes be added/dropped.
      if (candidateIndexes.length !== 1) {
        continue;
      }

      const [removedIndex, addedIndex] = candidateIndexes[0];
      const removedIndexName = removedIndex.keyName;
      const addedIndexName = addedIndex.keyName;

      if (tableDifferences.renamedIndexes[removedIndexName]) {
        continue;
      }

      tableDifferences.renamedIndexes[removedIndexName] = addedIndex;
      delete tableDifferences.addedIndexes[addedIndexName];
      delete tableDifferences.removedIndexes[removedIndexName];
      this.log(`renamed index detected in table ${tableDifferences.name}`, {
        old: removedIndexName,
        new: addedIndexName,
      });
    }
  }

  diffForeignKey(key1: ForeignKey, key2: ForeignKey, tableDifferences: TableDifference): boolean {
    if (key1.columnNames.join('~').toLowerCase() !== key2.columnNames.join('~').toLowerCase()) {
      return true;
    }

    if (key1.referencedColumnNames.join('~').toLowerCase() !== key2.referencedColumnNames.join('~').toLowerCase()) {
      return true;
    }

    if (key1.constraintName !== key2.constraintName) {
      return true;
    }

    if (key1.referencedTableName !== key2.referencedTableName) {
      return true;
    }

    if (key1.deferMode !== key2.deferMode) {
      return true;
    }

    if (key1.localTableName === key1.referencedTableName && !this.#platform.supportsMultipleCascadePaths()) {
      return false;
    }

    if (key1.columnNames.some(col => tableDifferences.changedColumns[col]?.changedProperties.has('type'))) {
      return true;
    }

    const defaultRule = ['restrict', 'no action'];
    const rule = (key: ForeignKey, method: 'updateRule' | 'deleteRule') => {
      return (key[method] ?? defaultRule[0]).toLowerCase().replace(defaultRule[1], defaultRule[0]).replace(/"/g, '');
    };
    const compare = (method: 'updateRule' | 'deleteRule') => rule(key1, method) === rule(key2, method);

    // Skip updateRule comparison for platforms that don't support ON UPDATE (e.g., Oracle)
    const updateRuleDiffers = this.#platform.supportsOnUpdate() && !compare('updateRule');

    return updateRuleDiffers || !compare('deleteRule');
  }

  /**
   * Returns the difference between the columns
   */
  diffColumn(fromColumn: Column, toColumn: Column, fromTable: DatabaseTable, logging?: boolean): Set<string> {
    const changedProperties = new Set<string>();
    const fromProp = this.mapColumnToProperty({ ...fromColumn, autoincrement: false });
    const toProp = this.mapColumnToProperty({ ...toColumn, autoincrement: false });
    const fromColumnType = this.#platform.normalizeColumnType(
      fromColumn.mappedType.getColumnType(fromProp, this.#platform).toLowerCase(),
      fromProp,
    );
    const fromNativeEnum =
      fromTable.nativeEnums[fromColumnType] ??
      Object.values(fromTable.nativeEnums).find(e => e.name === fromColumnType && e.schema !== '*');
    let toColumnType = this.#platform.normalizeColumnType(
      toColumn.mappedType.getColumnType(toProp, this.#platform).toLowerCase(),
      toProp,
    );

    const log = (msg: string, params: Dictionary) => {
      if (logging) {
        const copy = Utils.copy(params);
        Utils.dropUndefinedProperties(copy);
        this.log(msg, copy);
      }
    };

    // snapshots from older versions stored postgres array columns without the `[]` and a bare `char` as unbounded
    const legacySnapshotType =
      toColumnType === `${fromColumnType}[]` ||
      (fromColumnType === 'bpchar' && toColumnType === 'char(1)') ||
      (!fromColumn.type.endsWith(']') &&
        toColumn.type.endsWith(']') &&
        [fromColumn, toColumn].every(column => column.mappedType instanceof ArrayType));

    if (
      fromColumnType !== toColumnType &&
      !legacySnapshotType &&
      (!fromNativeEnum || `${fromNativeEnum.schema}.${fromNativeEnum.name}` !== toColumnType) &&
      !(fromColumn.ignoreSchemaChanges?.includes('type') || toColumn.ignoreSchemaChanges?.includes('type')) &&
      !fromColumn.generated &&
      !toColumn.generated
    ) {
      if (
        !toColumnType.includes('.') &&
        fromTable.schema &&
        fromTable.schema !== this.#platform.getDefaultSchemaName()
      ) {
        toColumnType = `${fromTable.schema}.${toColumnType}`;
      }

      if (fromColumnType !== toColumnType) {
        log(`'type' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumnType, toColumnType });
        changedProperties.add('type');
      }
    }

    if (!!fromColumn.nullable !== !!toColumn.nullable && !fromColumn.generated && !toColumn.generated) {
      log(`'nullable' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumn, toColumn });
      changedProperties.add('nullable');
    }

    if (this.diffExpression(fromColumn.generated as string, toColumn.generated as string)) {
      log(`'generated' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumn, toColumn });
      changedProperties.add('generated');
    }

    if (!!fromColumn.autoincrement !== !!toColumn.autoincrement) {
      log(`'autoincrement' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumn, toColumn });
      changedProperties.add('autoincrement');
    }

    if (!!fromColumn.unsigned !== !!toColumn.unsigned && this.#platform.supportsUnsigned()) {
      log(`'unsigned' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumn, toColumn });
      changedProperties.add('unsigned');
    }

    if (
      !(fromColumn.ignoreSchemaChanges?.includes('default') || toColumn.ignoreSchemaChanges?.includes('default')) &&
      !this.hasSameDefaultValue(fromColumn, toColumn)
    ) {
      log(`'default' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumn, toColumn });
      changedProperties.add('default');
    }

    if (this.#platform.supportsComments() && this.diffComment(fromColumn.comment, toColumn.comment)) {
      log(`'comment' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumn, toColumn });
      changedProperties.add('comment');
    }

    if (
      !(fromColumn.ignoreSchemaChanges?.includes('collation') || toColumn.ignoreSchemaChanges?.includes('collation')) &&
      this.diffCollation(fromColumn.collation, toColumn.collation, fromTable.collation)
    ) {
      log(`'collation' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumn, toColumn });
      changedProperties.add('collation');
    }

    const isNonNativeEnumArray =
      !(fromColumn.nativeEnumName || toColumn.nativeEnumName) &&
      (fromColumn.mappedType instanceof ArrayType || toColumn.mappedType instanceof ArrayType);

    if (!isNonNativeEnumArray && this.diffEnumItems(fromColumn.enumItems, toColumn.enumItems)) {
      log(`'enumItems' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumn, toColumn });
      changedProperties.add('enumItems');
    }

    if (
      (fromColumn.extra || '').toLowerCase() !== (toColumn.extra || '').toLowerCase() &&
      !(fromColumn.ignoreSchemaChanges?.includes('extra') || toColumn.ignoreSchemaChanges?.includes('extra'))
    ) {
      log(`'extra' changed for column ${fromTable.name}.${fromColumn.name}`, { fromColumn, toColumn });
      changedProperties.add('extra');
    }

    return changedProperties;
  }

  diffEnumItems(items1: string[] = [], items2: string[] = []): boolean {
    return items1.length !== items2.length || items1.some((v, i) => v !== items2[i]);
  }

  diffComment(comment1?: string, comment2?: string): boolean {
    // A null value and an empty string are actually equal for a comment so they should not trigger a change.
    // eslint-disable-next-line eqeqeq
    return comment1 != comment2 && !(comment1 == null && comment2 === '') && !(comment2 == null && comment1 === '');
  }

  /**
   * `from` is the introspected DB state, `to` is the target metadata. A column-level `COLLATE`
   * clause naming the table/database default is just verbose syntax for inheriting that default,
   * so both sides are normalized — anything matching `tableDefault` collapses to `undefined` and
   * compares equal to "no explicit collation". Comparison is case-insensitive on dialects that
   * treat collation identifiers as case-insensitive (MySQL/MSSQL/SQLite); PostgreSQL's
   * `pg_collation.collname` is case-sensitive and is compared verbatim.
   */
  diffCollation(fromCollation?: string, toCollation?: string, tableDefault?: string): boolean {
    const fold = this.#platform.caseInsensitiveCollationNames() ? (s: string) => s.toLowerCase() : (s: string) => s;
    const norm = (c?: string) =>
      c && tableDefault && fold(c) === fold(tableDefault) ? undefined : c == null ? undefined : fold(c);
    return norm(fromCollation) !== norm(toCollation);
  }

  /**
   * Finds the difference between the indexes index1 and index2.
   * Compares index1 with index2 and returns index2 if there are any differences or false in case there are no differences.
   */
  diffIndex(index1: IndexDef, index2: IndexDef): boolean {
    // Opaque raw expressions (`expression` escape hatch) and full-text indexes can't be
    // compared structurally — fall back to name-only matching.
    if (index1.expression || index2.expression || index1.type === 'fulltext' || index2.type === 'fulltext') {
      return index1.keyName !== index2.keyName;
    }

    return !this.isIndexFulfilledBy(index1, index2) || !this.isIndexFulfilledBy(index2, index1);
  }

  /**
   * Checks if the other index already fulfills all the indexing and constraint needs of the current one.
   */
  isIndexFulfilledBy(index1: IndexDef, index2: IndexDef): boolean {
    // allow the other index to be equally large only. It being larger is an option but it creates a problem with scenarios of the kind PRIMARY KEY(foo,bar) UNIQUE(foo)
    if (index1.columnNames.length !== index2.columnNames.length) {
      return false;
    }

    function spansColumns(): boolean {
      for (let i = 0; i < index1.columnNames.length; i++) {
        if (index1.columnNames[i] === index2.columnNames[i]) {
          continue;
        }

        return false;
      }

      return true;
    }

    // Check if columns are the same, and even in the same order
    if (!spansColumns()) {
      return false;
    }

    // Compare advanced column options (sort order, nulls, length, collation)
    if (!this.compareIndexColumns(index1, index2)) {
      return false;
    }

    // Compare INCLUDE columns for covering indexes
    if (!this.compareArrays(index1.include, index2.include)) {
      return false;
    }

    // Compare fill factor
    if (index1.fillFactor !== index2.fillFactor) {
      return false;
    }

    // Compare invisible flag
    if (!!index1.invisible !== !!index2.invisible) {
      return false;
    }

    // Compare disabled flag
    if (!!index1.disabled !== !!index2.disabled) {
      return false;
    }

    // Compare clustered flag
    if (!!index1.clustered !== !!index2.clustered) {
      return false;
    }

    // Compare the index access method (e.g. `using gin` on PostgreSQL); unset means the platform default
    if (this.#helper.getIndexAccessMethod(index1) !== this.#helper.getIndexAccessMethod(index2)) {
      return false;
    }

    // Compare WHERE predicate of partial indexes structurally (whitespace/quoting/casing
    // are normalized via the same helper used for check constraints).
    if (this.diffExpression(index1.where ?? '', index2.where ?? '')) {
      return false;
    }

    if (!index1.unique && !index1.primary) {
      // this is a special case: If the current key is neither primary or unique, any unique or
      // primary key will always have the same effect for the index and there cannot be any constraint
      // overlaps. This means a primary or unique index can always fulfill the requirements of just an
      // index that has no constraints.
      return true;
    }

    if (this.#platform.supportsDeferredUniqueConstraints() && index1.deferMode !== index2.deferMode) {
      return false;
    }

    return index1.primary === index2.primary && index1.unique === index2.unique;
  }

  /**
   * Compare advanced column options between two indexes.
   */
  private compareIndexColumns(index1: IndexDef, index2: IndexDef): boolean {
    const cols1 = index1.columns ?? [];
    const cols2 = index2.columns ?? [];

    // If neither has column options, they match
    if (cols1.length === 0 && cols2.length === 0) {
      return true;
    }

    // introspection may omit entries for columns with default options, so match them by name
    for (const name of index1.columnNames) {
      const c1 = cols1.find(c => c.name === name) ?? { name };
      const c2 = cols2.find(c => c.name === name) ?? { name };

      const sort1 = c1.sort?.toUpperCase() ?? 'ASC';
      const sort2 = c2.sort?.toUpperCase() ?? 'ASC';

      if (sort1 !== sort2) {
        return false;
      }

      const defaultNulls = (s: string) => (s === 'DESC' ? 'FIRST' : 'LAST');
      const nulls1 = c1.nulls?.toUpperCase() ?? defaultNulls(sort1);
      const nulls2 = c2.nulls?.toUpperCase() ?? defaultNulls(sort2);

      if (nulls1 !== nulls2) {
        return false;
      }

      if (c1.length !== c2.length) {
        return false;
      }

      if (c1.collation !== c2.collation) {
        return false;
      }
    }

    return true;
  }

  /**
   * Compare two arrays for equality (order matters).
   */
  private compareArrays(arr1?: string[], arr2?: string[]): boolean {
    if (!arr1 && !arr2) {
      return true;
    }

    if (!arr1 || !arr2 || arr1.length !== arr2.length) {
      return false;
    }

    return arr1.every((val, i) => val === arr2[i]);
  }

  diffExpression(expr1: string, expr2: string): boolean {
    // expressions like check constraints might be normalized by the driver,
    // e.g. quotes might be added (https://github.com/mikro-orm/mikro-orm/issues/3827)
    const simplify = (str?: string) => {
      if (str == null) {
        return str;
      }

      return (
        this.#helper
          .normalizeExpression(str)
          // lookbehind: only strip a real charset introducer, never an underscore inside a literal like 'a_b'
          .replace(/(?<![\w'])_\w+'(.*?)'/g, '$1')
          .replace(/!=/g, '<>')
          // `\b` keeps this from firing inside identifiers like `min(...)`
          .replace(/\bnot\s+in\s*\((.*?)\)/gi, '<> all (array[$1])')
          .replace(/\bin\s*\((.*?)\)/gi, '= any (array[$1])')
          // MySQL normalizes count(*) to count(0)
          .replace(/\bcount\s*\(\s*0\s*\)/gi, 'count(*)')
          // multi word type names in casts, the generic `::\w+` below only covers single word ones
          // the precision is kept, so `timestamptz(3)` and `timestamp(3) with time zone` leave the same residue
          .replace(
            /::\s*(?:character\s+varying|bit\s+varying|double\s+precision|(?:timestamp|time)\b(\s*\(\d+\))?(?:\s+with(?:out)?\s+time\s+zone)?)/gi,
            '$1',
          )
          // Protect dots inside string literals before the quote strip below, or the alias-prefix normalization
          // would mangle literal contents — `current_setting('app.tenant')` and `current_setting('req.tenant')`
          // must not both collapse to `current_settingtenant`
          // numbers are left alone, postgres quotes the negative ones (`'-1.5'::numeric`)
          .replace(/'([^']*)'/g, (m, inner: string) =>
            /^-?\d+(\.\d+)?$/.test(inner) ? m : `'${inner.replaceAll('.', '\u0000')}'`,
          )
          // Remove quotes first so we can process identifiers
          .replace(/['"`]/g, '')
          // MySQL adds table/alias prefixes to columns (e.g., a.name or table_name.column vs just column)
          // Strip these prefixes - match word.word patterns and keep only the last part
          .replace(/\b(?!\d)\w+\.(\w+)/g, '$1')
          // PostgreSQL rewrites `x [not] between a and b` to `x >= a and x <= b` (`x < a or x > b`), cast targets are skipped
          .replace(/(?<!::\s*)\b(?!not\b)(\w+)\s+(not\s+)?between\s+(\S+)\s+and\s+(\S+)/gi, (_, x, not, a, b) =>
            not ? `${x} < ${a} or ${x} > ${b}` : `${x} >= ${a} and ${x} <= ${b}`,
          )
          // Normalize JOIN syntax: inner join -> join (equivalent in SQL)
          .replace(/\binner\s+join\b/gi, 'join')
          // PostgreSQL names an unaliased bare function call after the function itself,
          // so `max(created_at)` comes back as `max(created_at) AS max`
          // the lookahead skips table function column alias lists like `unnest(a) AS unnest(c)`, which are meaningful
          .replace(/\b(\w+)\s*\(((?:[^()]|\([^()]*\))*)\)\s+as\s+\1\b(?!\s*\()/gi, '$1($2)')
          // Remove redundant column aliases like `title AS title` -> `title`
          .replace(/\b(\w+)\s+as\s+\1\b/gi, '$1')
          // Remove AS keyword (optional in SQL, MySQL may add/remove it)
          .replace(/\bas\b/gi, '')
          // Remove remaining special chars, parentheses, type casts, asterisks, and normalize whitespace
          // tabs and CRs included — the schema generator trims every line before executing the DDL,
          // so indentation and CRLF endings can never come back from introspection
          .replace(/[()\n\r\t[\]*]|::\w+| +/g, '')
          .replace(/anyarray\[(.*)]/gi, '$1')
          .toLowerCase()
          // PostgreSQL adds default aliases to aggregate functions (e.g., count(*) AS count)
          // After removing AS and whitespace, this results in duplicate adjacent words
          // Remove these duplicates: "countcount" -> "count", "minmin" -> "min"
          // Use lookahead to match repeated patterns of 3+ chars (avoid false positives on short sequences)
          .replace(/(\w{3,})\1/g, '$1')
          // Remove trailing semicolon (PostgreSQL adds it to view definitions)
          .replace(/;$/, '')
      );
    };
    return simplify(expr1) !== simplify(expr2);
  }

  /**
   * Compares two view expressions, with special handling for SELECT *.
   * Databases like PostgreSQL and MySQL expand `SELECT *` to explicit column names
   * in their stored view definitions, which makes diffExpression always detect changes.
   * When SELECT * is present, we strip the first SELECT...FROM column list from both
   * sides and compare only the structural parts (FROM clause onwards).
   * Note: this means changes *within* subqueries in the SELECT list of a SELECT * view
   * may not be detected — an acceptable tradeoff since SELECT * views are inherently
   * column-list-agnostic.
   * @see https://github.com/mikro-orm/mikro-orm/issues/7308
   */
  private diffViewExpression(fromDef: string, toDef: string): boolean {
    if (!this.diffExpression(fromDef, toDef)) {
      return false;
    }

    // If either expression uses SELECT *, the diff may be due to * expansion
    if (/\bselect\s+\*/i.test(fromDef) || /\bselect\s+\*/i.test(toDef)) {
      const stripColumns = (s: string) => s.replace(/\bselect\b[\s\S]*?\bfrom\b/i, 'select from');
      return this.diffExpression(stripColumns(fromDef), stripColumns(toDef));
    }

    return true;
  }

  private diffTrigger(from: SqlTriggerDef, to: SqlTriggerDef): boolean {
    // Raw DDL expression cannot be meaningfully compared to introspected
    // trigger metadata, so it needs special handling when either side uses it.
    if (from.expression || to.expression) {
      // Both sides have expression — compare the raw DDL directly
      if (from.expression && to.expression) {
        return this.diffExpression(from.expression, to.expression);
      }

      // Only one side has expression — the raw DDL cannot be compared to
      // introspected metadata. Changes to the expression value won't be detected;
      // drop and recreate the trigger manually to apply expression changes.
      return false;
    }

    if (from.timing !== to.timing || from.forEach !== to.forEach) {
      return true;
    }

    if ([...from.events].sort().join(',') !== [...to.events].sort().join(',')) {
      return true;
    }

    if ((from.when ?? '') !== (to.when ?? '')) {
      return true;
    }

    return this.diffExpression(from.body, to.body);
  }

  private diffPolicies(fromTable: DatabaseTable, toTable: DatabaseTable, diff: TableDifference): number {
    let changes = 0;
    // `ignorePolicies` makes RLS create-only: declared policies are still added and RLS is still enabled/forced,
    // but existing policies are never diffed for drop/alter and RLS is never disabled or unforced — this protects
    // hand-written policies on databases that adopted RLS before the ORM managed it
    const ignorePolicies = this.#platform.getConfig().get('schemaGenerator').ignorePolicies;
    // postgres rejects `alter column ... type` on a column referenced by any policy, so a type change forces us to
    // drop every still-present policy around the alter (dropped before via `getRlsDropSQL`, recreated after via
    // `getRlsAlterSQL`) even when the policy itself is otherwise unchanged; a `generated` change is emitted
    // as a drop + re-add of the same column, which a policy's column dependency blocks the same way
    const hasColumnTypeChange =
      Object.values(diff.changedColumns).some(c => c.changedProperties.has('type')) ||
      Object.keys(diff.removedColumns).some(name => name in diff.addedColumns);

    for (const policy of toTable.getPolicies()) {
      if (!fromTable.hasPolicy(policy.name)) {
        diff.addedPolicies[policy.name] = policy;
        this.log(`policy ${policy.name} added to table ${diff.name}`, { policy });
        changes++;
      }
    }

    if (fromTable.rlsEnabled !== toTable.rlsEnabled && (!ignorePolicies || toTable.rlsEnabled)) {
      diff.changedRlsEnabled = toTable.rlsEnabled;
      changes++;
    }

    if (fromTable.rlsForced !== toTable.rlsForced && (!ignorePolicies || toTable.rlsForced)) {
      diff.changedRlsForced = toTable.rlsForced;
      changes++;
    }

    if (ignorePolicies) {
      // existing policies are unmanaged here, but a type change still needs them dropped and recreated for the
      // alter to succeed — recreate each verbatim from introspection so the hand-written definition is preserved
      if (hasColumnTypeChange) {
        for (const policy of fromTable.getPolicies()) {
          diff.removedPolicies[policy.name] = policy;
          diff.addedPolicies[policy.name] = policy;
          changes += 2;
        }
      }

      return changes;
    }

    for (const policy of fromTable.getPolicies()) {
      const toPolicy = toTable.getPolicy(policy.name);

      if (!toPolicy) {
        diff.removedPolicies[policy.name] = policy;
        this.log(`policy ${policy.name} removed from table ${diff.name}`);
        changes++;
        continue;
      }

      // changed policies are always dropped (before column drops, which the old expression can block via its
      // column dependencies) and recreated (after column adds) — postgres could alter some of the changes in
      // place, but not a policy's command or type, nor unset an expression
      if (this.diffPolicy(policy, toPolicy)) {
        diff.removedPolicies[policy.name] = policy;
        diff.addedPolicies[policy.name] = toPolicy;
        this.log(`policy ${policy.name} recreated in table ${diff.name}`, { from: policy, to: toPolicy });
        changes += 2;
        continue;
      }

      // an unchanged policy still blocks a type change on any column, so drop + recreate it around the alter
      if (hasColumnTypeChange) {
        diff.removedPolicies[policy.name] = policy;
        diff.addedPolicies[policy.name] = toPolicy;
        this.log(`policy ${policy.name} recreated around a column type change in table ${diff.name}`);
        changes += 2;
      }
    }

    return changes;
  }

  private diffPolicy(from: SqlPolicyDef, to: SqlPolicyDef): boolean {
    // normalize so an omitted `roles` matches introspected `{public}`
    const normalizeRoles = (roles: string[]) =>
      DatabaseTable.isDefaultPolicyRoles(roles) ? '' : [...roles].sort().join(',');

    if (from.command !== to.command || from.type !== to.type) {
      return true;
    }

    if (normalizeRoles(from.roles) !== normalizeRoles(to.roles)) {
      return true;
    }

    if (this.diffExpression(from.using ?? '', to.using ?? '')) {
      return true;
    }

    return this.diffExpression(from.check ?? '', to.check ?? '');
  }

  parseJsonDefault(defaultValue?: string | null): Dictionary | string | null {
    /* v8 ignore next */
    if (!defaultValue) {
      return null;
    }

    const val = defaultValue.replace(/^(_\w+\\)?'(.*?)\\?'$/, '$2').replace(/^\(?'(.*?)'\)?$/, '$1');

    return parseJsonSafe(val);
  }

  private parseNumericDefault(defaultValue: string | number): number | null {
    const value = +('' + defaultValue).replace(/^'(.+)'$/, '$1');

    return Number.isFinite(value) ? value : null;
  }

  private parseBigIntDefault(defaultValue: string | number): bigint | null {
    const value = ('' + defaultValue).replace(/^'(.+)'$/, '$1');

    return /^-?\d+$/.test(value) ? BigInt(value) : null;
  }

  hasSameDefaultValue(from: Column, to: Column): boolean {
    if (
      from.default == null ||
      from.default.toString().toLowerCase() === 'null' ||
      from.default.toString().startsWith('nextval(')
    ) {
      return to.default == null || to.default.toLowerCase() === 'null';
    }

    if (to.default == null || to.default.toLowerCase() === 'null') {
      return false;
    }

    if (to.mappedType instanceof BooleanType) {
      const defaultValueFrom = !['0', 'false', 'f', 'n', 'no', 'off'].includes('' + from.default);
      const defaultValueTo = !['0', 'false', 'f', 'n', 'no', 'off'].includes('' + to.default!);

      return defaultValueFrom === defaultValueTo;
    }

    if (to.mappedType instanceof JsonType) {
      const defaultValueFrom = this.parseJsonDefault(from.default);
      const defaultValueTo = this.parseJsonDefault(to.default);

      return (
        Utils.equals(defaultValueFrom, defaultValueTo) || this.#helper.isSameDefaultExpression(from.default, to.default)
      );
    }

    if (to.mappedType instanceof DateTimeType && from.default && to.default) {
      // normalize now/current_timestamp defaults, also remove `()` from the end of default expression
      const defaultValueFrom = from.default.toLowerCase().replace('current_timestamp', 'now').replace(/\(\)$/, '');
      const defaultValueTo = to.default.toLowerCase().replace('current_timestamp', 'now').replace(/\(\)$/, '');

      return (
        defaultValueFrom === defaultValueTo ||
        this.#helper.isSameDefaultExpression(from.default, to.default, to.mappedType)
      );
    }

    // mysql pads decimal defaults to scale (`0` → `0.00`) and postgres reports them unquoted
    // while metadata keeps them quoted; compare numerically so neither churns a no-op migration
    if (to.mappedType instanceof DecimalType) {
      const defaultValueFrom = this.parseNumericDefault(from.default);
      const defaultValueTo = this.parseNumericDefault(to.default);

      if (defaultValueFrom != null && defaultValueTo != null) {
        return (
          this.#platform.formatDecimal(defaultValueFrom, to.scale) ===
          this.#platform.formatDecimal(defaultValueTo, to.scale)
        );
      }
    }

    // `1e+21` is reported as `1e21` by mysql and with all the digits by postgres, `1.50` as `1.5`
    if ([IntegerType, SmallIntType, TinyIntType, FloatType, DoubleType].some(t => to.mappedType instanceof t)) {
      const defaultValueFrom = this.parseNumericDefault(from.default);
      const defaultValueTo = this.parseNumericDefault(to.default);

      if (defaultValueFrom != null && defaultValueTo != null) {
        return defaultValueFrom === defaultValueTo;
      }
    }

    // metadata quotes bigint defaults (`'0'`) while mysql reports them bare
    if (to.mappedType instanceof BigIntType) {
      const defaultValueFrom = this.parseBigIntDefault(from.default);
      const defaultValueTo = this.parseBigIntDefault(to.default);

      if (defaultValueFrom != null && defaultValueTo != null) {
        return defaultValueFrom === defaultValueTo;
      }
    }

    if (from.default && to.default) {
      const defaultValueFrom = from.default.toString();
      const defaultValueTo = to.default.toString();
      // functions and keywords can be printed back in a different case, but in a string it makes a different default
      const isString = to.mappedType instanceof StringType || to.mappedType instanceof TextType;
      const normalize = (val: string) =>
        isString
          ? val.replace(/('[^']*')|[^']+/g, (part, literal?: string) => literal ?? part.toLowerCase())
          : val.toLowerCase();

      return (
        normalize(defaultValueFrom) === normalize(defaultValueTo) ||
        this.#helper.isSameDefaultExpression(defaultValueFrom, defaultValueTo, to.mappedType)
      );
    }

    if (['', this.#helper.getDefaultEmptyString()].includes(to.default!) && from.default != null) {
      return ['', this.#helper.getDefaultEmptyString()].includes(from.default.toString());
    }

    // eslint-disable-next-line eqeqeq
    return from.default == to.default; // == intentionally
  }

  private mapColumnToProperty(column: Column): EntityProperty {
    const length = /\w+\((\d+)\)/.exec(column.type);
    const match = /\w+\((\d+), ?(\d+)\)/.exec(column.type);

    return {
      fieldNames: [column.name],
      columnTypes: [column.type],
      items: column.enumItems,
      ...(column as Dictionary),
      length: length ? +length[1] : column.length,
      precision: match ? +match[1] : column.precision,
      scale: match ? +match[2] : column.scale,
    } as EntityProperty;
  }

  private log(message: string, params?: Dictionary): void {
    if (params) {
      message += ' ' + inspect(params);
    }

    this.#logger.log('schema', message);
  }
}
