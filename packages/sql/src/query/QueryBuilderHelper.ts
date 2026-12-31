import {
  ALIAS_REPLACEMENT,
  ALIAS_REPLACEMENT_RE,
  ArrayType,
  type Dictionary,
  JsonType,
  type EntityData,
  type EntityKey,
  type EntityMetadata,
  type EntityName,
  type EntityProperty,
  type FilterQuery,
  type FlatQueryOrderMap,
  type FormulaTable,
  inspect,
  isRaw,
  isSubquery,
  LockMode,
  type MetadataStorage,
  OptimisticLockError,
  QueryOperator,
  type QueryOrderMap,
  QueryOrderNumeric,
  raw,
  Raw,
  type RawQueryFragment,
  type RawQueryFragmentSymbol,
  QueryHelper,
  ReferenceKind,
  Utils,
  ValidationError,
} from '@mikro-orm/core';
import { EMBEDDABLE_ARRAY_OPS, JoinType, QueryType } from './enums.js';
import type { InternalField, JoinOptions } from '../typings.js';
import type { AbstractSqlDriver } from '../AbstractSqlDriver.js';
import type { AbstractSqlPlatform } from '../AbstractSqlPlatform.js';
import type { NativeQueryBuilder } from './NativeQueryBuilder.js';

/** Captures the column name that follows the alias placeholder. */
const QUALIFYING_ALIAS_RE = new RegExp(ALIAS_REPLACEMENT_RE + '(?=["\'`\\]]*\\.["\'`\\[]?([\\w$]+))', 'g');

/** Maps regexp tokens to LIKE pattern tokens, escaping LIKE wildcards with `!`. */
const LIKE_REPLACEMENTS: Record<string, string> = {
  '\\.': '.',
  '\\/': '/',
  '.*': '%',
  '.': '_',
  '!': '!!',
  '%': '!%',
  _: '!_',
};

/**
 * @internal
 */
export class QueryBuilderHelper {
  readonly #platform: AbstractSqlPlatform;
  readonly #metadata: MetadataStorage;
  readonly #entityName: EntityName;
  #alias: string;
  readonly #aliasMap: Dictionary<Alias<any>>;
  readonly #subQueries: Dictionary<string>;
  readonly #driver: AbstractSqlDriver;
  readonly #tptAliasMap: Dictionary<string>;
  /** Monotonically increasing counter for unique JSON array iteration aliases within a single query. */
  #jsonAliasCounter = 0;

  constructor(
    entityName: EntityName,
    alias: string,
    aliasMap: Dictionary<Alias<any>>,
    subQueries: Dictionary<string>,
    driver: AbstractSqlDriver,
    tptAliasMap: Dictionary<string> = {},
  ) {
    this.#entityName = entityName;
    this.#alias = alias;
    this.#aliasMap = aliasMap;
    this.#subQueries = subQueries;
    this.#driver = driver;
    this.#tptAliasMap = tptAliasMap;
    this.#platform = this.#driver.getPlatform();
    this.#metadata = this.#driver.getMetadata();
  }

  /**
   * For TPT inheritance, finds the correct alias for a property based on which entity owns it.
   * Returns the main alias if not a TPT property or if the property belongs to the main entity.
   */
  getTPTAliasForProperty(propName: string, defaultAlias: string): string {
    const meta = this.#aliasMap[defaultAlias]?.meta ?? this.#metadata.get(this.#entityName);

    if (meta?.inheritanceType !== 'tpt' || !meta.tptParent) {
      return defaultAlias;
    }

    // Check if property is in the main entity's ownProps, the PK is part of every table in the hierarchy
    if (
      meta.ownProps?.concat(meta.getPrimaryProps()).some(p => p.name === propName || p.fieldNames?.includes(propName))
    ) {
      return defaultAlias;
    }

    // Walk up the TPT hierarchy to find which parent owns this property
    let parentMeta: EntityMetadata | undefined = meta.tptParent;

    while (parentMeta) {
      const parentAlias =
        this.#tptAliasMap[`${defaultAlias}:${parentMeta.className}`] ?? this.#tptAliasMap[parentMeta.className];

      if (parentAlias && parentMeta.ownProps?.some(p => p.name === propName || p.fieldNames?.includes(propName))) {
        return parentAlias;
      }

      parentMeta = parentMeta.tptParent;
    }

    // Property not found in hierarchy, return default alias
    return defaultAlias;
  }

  /**
   * Replaces `ALIAS_REPLACEMENT` placeholders, resolving column-qualified ones via
   * `getTPTAliasForProperty()` so TPT inherited columns map to their owning table.
   */
  replaceAliases(sql: string, alias: string = this.#alias): string {
    return sql
      .replace(QUALIFYING_ALIAS_RE, (_, column: string) => this.getTPTAliasForProperty(column, alias))
      .replaceAll(ALIAS_REPLACEMENT, alias);
  }

  mapper(field: string | Raw | RawQueryFragmentSymbol, type?: QueryType): string;
  mapper(
    field: string | Raw | RawQueryFragmentSymbol,
    type?: QueryType,
    value?: any,
    alias?: string | null,
    schema?: string,
  ): string;
  mapper(
    field: string | Raw | RawQueryFragmentSymbol,
    type = QueryType.SELECT,
    value?: any,
    alias?: string | null,
    schema?: string,
  ): string | Raw {
    if (isRaw(field)) {
      return raw(field.sql, field.params);
    }

    if (Raw.isKnownFragmentSymbol(field)) {
      const fragment = Raw.getKnownFragment(field)!;
      return value === null ? raw(this.#platform.getNullableJsonPropertySQL(fragment.sql), fragment.params) : fragment;
    }

    /* v8 ignore next */
    if (typeof field !== 'string') {
      return field;
    }

    const isTableNameAliasRequired = this.isTableNameAliasRequired(type);
    const fields = Utils.splitPrimaryKeys(field);

    if (fields.length > 1) {
      const parts: string[] = [];

      for (const p of fields) {
        const [a, f] = this.splitField(p);
        const prop = this.getProperty(f, a);
        const fkIdx2 = prop?.fieldNames.findIndex(name => name === f) ?? -1;

        if (fkIdx2 !== -1) {
          parts.push(
            this.mapper(
              a !== this.#alias ? `${a}.${prop!.fieldNames[fkIdx2]}` : prop!.fieldNames[fkIdx2],
              type,
              value,
              alias,
            ),
          );
        } else if (prop) {
          parts.push(...prop.fieldNames.map(f => this.mapper(a !== this.#alias ? `${a}.${f}` : f, type, value, alias)));
        } else {
          parts.push(this.mapper(a !== this.#alias ? `${a}.${f}` : f, type, value, alias));
        }
      }

      // flatten the value if we see we are expanding nested composite key
      // hackish, but cleaner solution would require quite a lot of refactoring
      if (fields.length !== parts.length && Array.isArray(value)) {
        value.forEach(row => {
          if (Array.isArray(row)) {
            const tmp = Utils.flatten(row);
            row.length = 0;
            row.push(...tmp);
          }
        });
      }

      return raw('(' + parts.map(part => this.#platform.quoteIdentifier(part)).join(', ') + ')');
    }

    const [a, f] = this.splitField(field as EntityKey);
    const prop = this.getProperty(f, a);
    // For TPT inheritance, resolve the correct alias for this property
    // Only apply TPT resolution when `a` is an actual table alias (in aliasMap),
    // not when it's an embedded property name like 'profile1.identity.links'
    const isTableAlias = !!this.#aliasMap[a];
    const resolvedAlias = isTableAlias ? this.getTPTAliasForProperty(prop?.name ?? f, a) : this.#alias;
    const aliasPrefix = isTableNameAliasRequired ? resolvedAlias + '.' : '';
    const fkIdx2 = prop?.fieldNames.findIndex(name => name === f) ?? -1;
    const fkIdx = fkIdx2 === -1 ? 0 : fkIdx2;

    if (a === prop?.embedded?.[0] && !prop.formula) {
      return aliasPrefix + prop.fieldNames[fkIdx];
    }

    const noPrefix = prop?.persist === false;

    if (prop?.fieldNameRaw) {
      const sql = this.prefix(field, isTableNameAliasRequired);
      return raw(value === null ? this.#platform.getNullableJsonPropertySQL(sql) : sql);
    }

    if (prop?.formula) {
      const formulaAlias = isTableAlias ? a : this.#alias;
      const alias2 = this.#platform.quoteIdentifier(formulaAlias).toString();
      const aliasName = alias === undefined ? prop.fieldNames[0] : alias;
      const as = aliasName === null ? '' : ` as ${this.#platform.quoteIdentifier(aliasName)}`;
      const meta = this.#aliasMap[a]?.meta ?? this.#metadata.get(this.#entityName);
      const table = this.createFormulaTable(alias2, meta, schema);
      const columns = meta.createColumnMappingObject(p => this.getTPTAliasForProperty(p.name, formulaAlias), alias2);
      let value = this.#driver.evaluateFormula(prop.formula, columns, table);

      if (!this.isTableNameAliasRequired(type)) {
        value = value.replaceAll(alias2 + '.', '');
      }

      return raw(`${value}${as}`);
    }

    const customType = prop?.customTypes?.[fkIdx] ?? prop?.customType;

    if (prop?.hasConvertToJSValueSQL && customType?.convertToJSValueSQL && type !== QueryType.UPSERT) {
      const prefixed = this.prefix(field, isTableNameAliasRequired, true, fkIdx);
      const valueSQL = customType.convertToJSValueSQL(prefixed, this.#platform);

      if (alias === null) {
        return raw(valueSQL);
      }

      return raw(`${valueSQL} as ${this.#platform.quoteIdentifier(alias ?? prop.fieldNames[fkIdx])}`);
    }

    let ret = this.prefix(field, false, false, fkIdx);

    if (alias) {
      ret += ' as ' + alias;
    }

    if (!isTableNameAliasRequired || this.isPrefixed(ret) || noPrefix) {
      return ret;
    }

    return resolvedAlias + '.' + ret;
  }

  processData(data: Dictionary, convertCustomTypes: boolean, multi = false): any {
    if (Array.isArray(data)) {
      return data.map(d => this.processData(d, convertCustomTypes, true));
    }

    const meta = this.#metadata.find(this.#entityName);

    data = this.#driver.mapDataToFieldNames(data, true, meta?.properties, convertCustomTypes);

    if (!Utils.hasObjectKeys(data) && meta && multi) {
      /* v8 ignore next */
      data[meta.getPrimaryProps()[0].fieldNames[0]] = this.#platform.usesDefaultKeyword() ? raw('default') : undefined;
    }

    return data;
  }

  joinOneToReference(
    prop: EntityProperty,
    ownerAlias: string,
    alias: string,
    type: JoinType,
    cond: Dictionary = {},
    schema?: string,
  ): JoinOptions {
    const prop2 = prop.targetMeta!.properties[prop.mappedBy || prop.inversedBy];
    const table = this.getTableName(prop.targetMeta!.class);
    const joinColumns = prop.owner ? prop.referencedColumnNames : prop2.joinColumns;
    const inverseJoinColumns = prop.referencedColumnNames;
    const primaryKeys = prop.owner ? prop.joinColumns : prop2.referencedColumnNames;
    schema ??= prop.targetMeta?.schema === '*' ? '*' : this.#driver.getSchemaName(prop.targetMeta);
    cond = Utils.merge(cond, prop.where);

    // For inverse side of polymorphic relations, add discriminator condition
    if (!prop.owner && prop2.polymorphic && prop2.discriminatorColumn && prop2.discriminatorMap) {
      const ownerMeta = this.#aliasMap[ownerAlias]?.meta ?? this.#metadata.get(this.#entityName);
      const discriminatorValue = QueryHelper.findDiscriminatorValue(prop2.discriminatorMap, ownerMeta.class);
      if (discriminatorValue) {
        cond[`${alias}.${prop2.discriminatorColumn}`] = discriminatorValue;
      }
    }

    return {
      prop,
      type,
      cond,
      ownerAlias,
      alias,
      table,
      schema,
      joinColumns,
      inverseJoinColumns,
      primaryKeys,
    };
  }

  joinManyToOneReference(
    prop: EntityProperty,
    ownerAlias: string,
    alias: string,
    type: JoinType,
    cond: Dictionary = {},
    schema?: string,
  ): JoinOptions {
    return {
      prop,
      type,
      cond,
      ownerAlias,
      alias,
      table: this.getTableName(prop.targetMeta!.class),
      schema: prop.targetMeta?.schema === '*' ? '*' : this.#driver.getSchemaName(prop.targetMeta, { schema }),
      joinColumns: prop.referencedColumnNames,
      // For polymorphic relations, fieldNames includes the discriminator column which is not
      // part of the join condition - use joinColumns (the FK columns only) instead
      primaryKeys: prop.polymorphic ? prop.joinColumns : prop.fieldNames,
    };
  }

  joinManyToManyReference(
    prop: EntityProperty,
    ownerAlias: string,
    alias: string,
    pivotAlias: string,
    type: JoinType,
    cond: Dictionary,
    path: string,
    schema?: string,
  ): Dictionary<JoinOptions> {
    const pivotMeta = this.#metadata.find(prop.pivotEntity)!;
    const ret = {
      [`${ownerAlias}.${prop.name}#${pivotAlias}`]: {
        prop,
        type,
        ownerAlias,
        alias: pivotAlias,
        inverseAlias: alias,
        joinColumns: prop.joinColumns,
        inverseJoinColumns: prop.inverseJoinColumns,
        primaryKeys: prop.referencedColumnNames,
        cond: {},
        table: pivotMeta.tableName,
        schema: pivotMeta.schema === '*' ? '*' : this.#driver.getSchemaName(pivotMeta, { schema }),
        path: path.endsWith('[pivot]') ? path : `${path}[pivot]`,
      } as JoinOptions,
    };

    if (type === JoinType.pivotJoin) {
      return ret;
    }

    const prop2 = pivotMeta.relations[prop.owner ? 1 : 0];
    ret[`${pivotAlias}.${prop2.name}#${alias}`] = this.joinManyToOneReference(
      prop2,
      pivotAlias,
      alias,
      type,
      cond,
      schema,
    );
    ret[`${pivotAlias}.${prop2.name}#${alias}`].path = path;
    const tmp = prop2.referencedTableName.split('.');
    ret[`${pivotAlias}.${prop2.name}#${alias}`].schema ??= tmp.length > 1 ? tmp[0] : undefined;

    return ret;
  }

  processJoins(qb: NativeQueryBuilder, joins: Dictionary<JoinOptions>, schema?: string, schemaOverride?: string): void {
    Object.values(joins).forEach(join => {
      if ([JoinType.nestedInnerJoin, JoinType.nestedLeftJoin].includes(join.type)) {
        return;
      }

      const { sql, params } = this.createJoinExpression(join, joins, schema, schemaOverride);
      qb.join(sql, params);
    });
  }

  createJoinExpression(
    join: JoinOptions,
    joins: Dictionary<JoinOptions>,
    schema?: string,
    schemaOverride?: string,
  ): { sql: string; params: unknown[] } {
    let table = join.table;
    const method =
      {
        [JoinType.nestedInnerJoin as string]: 'inner join',
        [JoinType.nestedLeftJoin as string]: 'left join',
        [JoinType.pivotJoin]: 'left join',
      }[join.type] ?? join.type;
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (join.prop.name === '__subquery__') {
      // bare table/CTE references (`sql.ref()` joins) keep their literal name, only an explicit schema applies
      schema = join.schema === '*' ? undefined : join.schema;
    } else {
      schema = join.schema === '*' ? schema : (join.schema ?? schemaOverride);
    }

    if (schema && schema !== this.#platform.getDefaultSchemaName()) {
      table = `${schema}.${table}`;
    }

    if (join.prop.name !== '__subquery__') {
      join.primaryKeys!.forEach((primaryKey, idx) => {
        const right = `${join.alias}.${join.joinColumns![idx]}`;

        if (join.prop.formula) {
          const quotedAlias = this.#platform.quoteIdentifier(join.ownerAlias).toString();
          const ownerMeta = this.#aliasMap[join.ownerAlias]?.meta ?? this.#metadata.get(this.#entityName);
          const table = this.createFormulaTable(quotedAlias, ownerMeta, schema);
          const columns = ownerMeta.createColumnMappingObject(
            p => this.getTPTAliasForProperty(p.name, join.ownerAlias),
            quotedAlias,
          );
          const left = this.#driver.evaluateFormula(join.prop.formula, columns, table);
          conditions.push(`${left} = ${this.#platform.quoteIdentifier(right)}`);
          return;
        }

        const left =
          join.prop.object && join.prop.fieldNameRaw
            ? join.prop.fieldNameRaw.replaceAll(ALIAS_REPLACEMENT, join.ownerAlias)
            : this.#platform.quoteIdentifier(`${join.ownerAlias}.${primaryKey}`);

        conditions.push(`${left} = ${this.#platform.quoteIdentifier(right)}`);
      });
    }

    if (
      join.prop.targetMeta?.root.inheritanceType === 'sti' &&
      join.prop.targetMeta?.discriminatorValue &&
      !join.path?.endsWith('[pivot]')
    ) {
      const typeProperty = join.prop.targetMeta.root.discriminatorColumn;
      const alias = join.inverseAlias ?? join.alias;
      join.cond[`${alias}.${typeProperty}`] = this.getDiscriminatorCondition(join.prop.targetMeta);
    }

    // For polymorphic relations, add discriminator condition to filter by target entity type
    if (join.prop.polymorphic && join.prop.discriminatorColumn && join.prop.discriminatorMap) {
      const discriminatorValue = QueryHelper.findDiscriminatorValue(
        join.prop.discriminatorMap,
        join.prop.targetMeta!.class,
      );
      if (discriminatorValue) {
        const discriminatorCol = this.#platform.quoteIdentifier(`${join.ownerAlias}.${join.prop.discriminatorColumn}`);
        conditions.push(`${discriminatorCol} = ?`);
        params.push(discriminatorValue);
      }
    }

    let sql = method + ' ';

    if (join.nested) {
      const asKeyword = this.#platform.usesAsKeyword() ? ' as ' : ' ';
      sql += `(${this.#platform.quoteIdentifier(table)}${asKeyword}${this.#platform.quoteIdentifier(join.alias)}`;

      for (const nested of join.nested) {
        const { sql: nestedSql, params: nestedParams } = this.createJoinExpression(
          nested,
          joins,
          schema,
          schemaOverride,
        );
        sql += ' ' + nestedSql;
        params.push(...nestedParams);
      }

      sql += `)`;
    } else if (join.subquery) {
      const asKeyword = this.#platform.usesAsKeyword() ? ' as ' : ' ';
      sql += `(${join.subquery})${asKeyword}${this.#platform.quoteIdentifier(join.alias)}`;
    } else {
      sql +=
        this.#platform.quoteIdentifier(table) +
        (this.#platform.usesAsKeyword() ? ' as ' : ' ') +
        this.#platform.quoteIdentifier(join.alias);
    }

    const oldAlias = this.#alias;
    this.#alias = join.alias;
    const subquery = this._appendQueryCondition(QueryType.SELECT, join.cond);
    this.#alias = oldAlias;

    if (subquery.sql) {
      conditions.push(subquery.sql);
      subquery.params.forEach(p => params.push(p));
    }

    if (conditions.length > 0) {
      sql += ` on ${conditions.join(' and ')}`;
    }

    return { sql, params };
  }

  /** STI discriminator condition matching the entity and all its subclasses. */
  getDiscriminatorCondition(meta: EntityMetadata): unknown {
    const types = Object.values(meta.root.discriminatorMap!).map(cls => this.#metadata.get(cls));
    const children: EntityMetadata[] = [];
    const lookUpChildren = (ret: EntityMetadata[], parent: EntityMetadata) => {
      const children = types.filter(meta2 => meta2.extends && this.#metadata.find(meta2.extends) === parent);
      children.forEach(m => lookUpChildren(ret, m));
      ret.push(...children.filter(c => c.discriminatorValue));

      return children;
    };
    // resolve from storage, `prop.targetMeta` can be a copy that fails the identity check above
    lookUpChildren(children, this.#metadata.get(meta.class));

    return children.length > 0
      ? { $in: [meta.discriminatorValue, ...children.map(c => c.discriminatorValue)] }
      : meta.discriminatorValue;
  }

  mapJoinColumns(type: QueryType, join: JoinOptions): (string | Raw)[] {
    if (join.prop && [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(join.prop.kind)) {
      return join.prop.fieldNames.map((_fieldName, idx) => {
        const columns = join.prop.owner ? join.joinColumns : join.inverseJoinColumns;
        return this.mapper(`${join.alias}.${columns![idx]}`, type, undefined, `${join.alias}__${columns![idx]}`);
      });
    }

    return [
      ...join.joinColumns!.map(col => this.mapper(`${join.alias}.${col}`, type, undefined, `fk__${col}`)),
      ...join.inverseJoinColumns!.map(col => this.mapper(`${join.alias}.${col}`, type, undefined, `fk__${col}`)),
    ];
  }

  isOneToOneInverse(field: string, meta?: EntityMetadata): boolean {
    meta ??= this.#metadata.find(this.#entityName)!;
    const prop = meta.properties[field.replace(/:ref$/, '')];

    return prop?.kind === ReferenceKind.ONE_TO_ONE && !prop.owner;
  }

  getTableName(entityName: EntityName): string {
    const meta = this.#metadata.find(entityName);
    return meta?.tableName ?? Utils.className(entityName);
  }

  /**
   * Checks whether the RE can be rewritten to simple LIKE query
   */
  isSimpleRegExp(re: any): re is RegExp {
    if (!(re instanceof RegExp)) {
      return false;
    }

    if (/[im]/.test(re.flags)) {
      return false;
    }

    // LIKE can only express edge anchors, `.`, `.*` and escaped `.` or `/`, anything else needs the regexp operator
    return /^\^?(?:[^\\^$.*+?|{}[\]()]|\\[./]|\.\*?)*\$?$/.test(re.source);
  }

  getRegExpParam(re: RegExp): string {
    const value = re.source
      .replace(/^\^/, '') // remove ^ from start
      .replace(/\$$/, '') // remove $ from end
      .replace(/\\[./]|\.\*|[.!%_]/g, m => LIKE_REPLACEMENTS[m]);

    if (re.source.startsWith('^') && re.source.endsWith('$')) {
      return value;
    }

    if (re.source.startsWith('^')) {
      return value + '%';
    }

    if (re.source.endsWith('$')) {
      return '%' + value;
    }

    return `%${value}%`;
  }

  appendOnConflictClause<T>(type: QueryType, onConflict: OnConflictClause<T>[], qb: NativeQueryBuilder): void {
    const meta = this.#metadata.find(this.#entityName);

    onConflict.forEach(item => {
      const { fields, ignore } = item;
      const sub = qb.onConflict({ fields, ignore });

      Utils.runIfNotEmpty(() => {
        let mergeParam: Dictionary | string[] = item.merge!;

        if (Utils.isObject(item.merge)) {
          // same mapping as the insert data, so composite FK and polymorphic values are split across their columns
          mergeParam = this.processData(item.merge, false);
        }

        if (Array.isArray(item.merge)) {
          mergeParam = (item.merge as string[]).flatMap(key => {
            const [a, f] = typeof key === 'string' ? this.splitField(key as EntityKey) : [];
            const prop = f ? this.getProperty(f, a) : undefined;
            // a property name merges all columns of a composite FK, a column name merges just that column
            return prop?.targetMeta && prop.fieldNames.length > 1 && !prop.fieldNames.includes(f!)
              ? (prop.ownColumns ?? prop.fieldNames)
              : [this.mapper(key, type)];
          });
        }

        sub.merge = mergeParam ?? [];

        // a merged row is updated, so its version is bumped as `updateVersionProperty()` does
        if (meta?.ownsVersionProperty()) {
          const prop = meta.properties[meta.versionProperty];
          const timestamp =
            prop.runtimeType === 'Date' ? this.#platform.getCurrentTimestampSQL(prop.length) : undefined;
          sub.version = { field: prop.fieldNames[0], timestamp };
        }

        if (item.where) {
          sub.where = this._appendQueryCondition(type, item.where);
        }
      }, 'merge' in item);
    });
  }

  appendQueryCondition(
    type: QueryType,
    cond: any,
    qb: NativeQueryBuilder,
    operator?: '$and' | '$or',
    method: 'where' | 'having' = 'where',
  ): void {
    const { sql, params } = this._appendQueryCondition(type, cond, operator);
    qb[method](sql, params);
  }

  _appendQueryCondition(type: QueryType, cond: any, operator?: '$and' | '$or'): { sql: string; params: unknown[] } {
    const parts: string[] = [];
    const params: unknown[] = [];

    for (const k of Utils.getObjectQueryKeys(cond)) {
      if (k === '$and' || k === '$or') {
        if (operator) {
          this.append(() => this.appendGroupCondition(type, k, cond[k]), parts, params, operator);
          continue;
        }

        this.append(() => this.appendGroupCondition(type, k, cond[k]), parts, params);
        continue;
      }

      if (k === '$not') {
        const res = this._appendQueryCondition(type, cond[k]);
        // negating a vacuously true condition (e.g. an empty `$and`) matches nothing
        parts.push(res.sql ? `not (${res.sql})` : '1 = 0');
        res.params.forEach(p => params.push(p));
        continue;
      }

      this.append(() => this.appendQuerySubCondition(type, cond, k), parts, params);
    }

    return { sql: parts.join(' and '), params };
  }

  private append(
    cb: () => { sql: string; params: unknown[] },
    parts: string[],
    params: unknown[],
    operator?: '$and' | '$or',
  ): void {
    const res = cb();

    if (['', '()'].includes(res.sql)) {
      return;
    }

    parts.push(operator === '$or' ? `(${res.sql})` : res.sql);
    res.params.forEach(p => params.push(p));
  }

  private appendQuerySubCondition(
    type: QueryType,
    cond: any,
    key: string | RawQueryFragmentSymbol,
  ): { sql: string; params: unknown[] } {
    const parts: string[] = [];
    const params: unknown[] = [];

    if (this.isSimpleRegExp(cond[key])) {
      const escape = /[!%_]/.test(cond[key].source) ? ` escape '!'` : '';
      const column = this.#platform.quoteIdentifier(this.mapper(key, type));
      parts.push(`${this.#platform.getJsonPropertyTextSQL(column)} like ?${escape}`);
      params.push(this.getRegExpParam(cond[key]));
      return { sql: parts.join(' and '), params };
    }

    if (Utils.isPlainObject(cond[key]) && !Raw.isKnownFragmentSymbol(key)) {
      const [a, f] = this.splitField(key as EntityKey);
      const prop = this.getProperty(f, a);

      if (prop?.kind === ReferenceKind.EMBEDDED && prop.array) {
        const keys = Object.keys(cond[key]);
        const hasOnlyArrayOps = keys.every((k: string) => EMBEDDABLE_ARRAY_OPS.includes(k));

        if (!hasOnlyArrayOps) {
          return this.processEmbeddedArrayCondition(cond[key], prop, a);
        }
      }

      // $elemMatch on JSON properties — iterate array elements via EXISTS subquery.
      // When combined with other operators (e.g. $contains), processObjectSubCondition
      // splits them first (size > 1), so $elemMatch arrives here alone.
      if (prop && cond[key].$elemMatch != null && Utils.getObjectKeysSize(cond[key]) === 1) {
        if (!(prop.customType instanceof JsonType)) {
          throw new ValidationError(
            `$elemMatch can only be used on JSON array properties, but '${this.#entityName}.${prop.name}' has type '${prop.type}'`,
          );
        }

        return this.processJsonElemMatch(cond[key].$elemMatch, prop, a);
      }
    }

    if (Utils.isPlainObject(cond[key]) || cond[key] instanceof RegExp) {
      return this.processObjectSubCondition(cond, key, type);
    }

    const op = cond[key] === null ? 'is' : '=';

    if (Raw.isKnownFragmentSymbol(key)) {
      const raw = this.mapper(key, type, cond[key]) as unknown as Raw;
      const sql = this.replaceAliases(raw.sql);
      const value = Utils.asArray(cond[key]);
      params.push(...raw.params);

      if (value.length > 0) {
        const k = key as unknown as string;
        const val = this.getValueReplacement([k], value[0], params, k);
        parts.push(`${sql} ${op} ${val}`);
        return { sql: parts.join(' and '), params };
      }

      parts.push(sql);
      return { sql: parts.join(' and '), params };
    }

    const fields = Utils.splitPrimaryKeys(key);

    if (fields.length > 1 && cond[key] === null) {
      return this.processObjectSubCondition({ [key]: { $eq: null } }, key, type);
    }

    if (this.#subQueries[key]) {
      const val = this.getValueReplacement(fields, cond[key], params, key);
      parts.push(`(${this.#subQueries[key]}) ${op} ${val}`);
      return { sql: parts.join(' and '), params };
    }

    const val = this.getValueReplacement(fields, cond[key], params, key);
    parts.push(`${this.#platform.quoteIdentifier(this.mapper(key, type, cond[key], null))} ${op} ${val}`);

    return { sql: parts.join(' and '), params };
  }

  private processObjectSubCondition(
    cond: any,
    key: string | RawQueryFragmentSymbol,
    type: QueryType,
  ): { sql: string; params: unknown[] } {
    const parts: string[] = [];
    const params: unknown[] = [];
    let value = cond[key];
    const size = Utils.getObjectKeysSize(value);

    if (Utils.isPlainObject(value) && size === 0) {
      return { sql: '', params };
    }

    // grouped condition for one field, e.g. `{ age: { $gte: 10, $lt: 50 } }`
    if (size > 1) {
      const subCondition = Object.entries(value).map(([subKey, subValue]) => {
        return { [key]: { [subKey]: subValue } };
      });

      for (const sub of subCondition) {
        this.append(() => this._appendQueryCondition(type, sub, '$and'), parts, params);
      }

      return { sql: parts.join(' and '), params };
    }

    if (value instanceof RegExp) {
      value = this.#platform.getRegExpValue(value);
    }

    // operators
    const op = Object.keys(QueryOperator).find(op => op in value);

    /* v8 ignore next */
    if (!op) {
      throw ValidationError.invalidQueryCondition(cond);
    }

    const replacement = this.getOperatorReplacement(op, value);
    const rawField = Raw.isKnownFragmentSymbol(key);
    const fields = rawField ? [key as unknown as string] : Utils.splitPrimaryKeys(key);

    // `{ name: { $not: { $like: 'a%' } } }` is the same as `{ $not: { name: { $like: 'a%' } } }`
    if (op === '$not') {
      let inner = value[op];

      // a list means `$in`, or `$eq` for one tuple of a composite key, but a raw key keeps
      // an empty list or one for a fragment with params as is, like it does without `$not`
      const keepList =
        rawField && Array.isArray(inner) && (inner.length === 0 || Raw.getKnownFragment(key)!.params.length > 0);

      if (Array.isArray(inner) && !keepList) {
        const tuple = fields.length > 1 && !inner.every(v => Array.isArray(v));
        inner = { [tuple ? '$eq' : '$in']: inner };
      }

      return this._appendQueryCondition(type, { $not: { [key]: inner } });
    }

    // only postgres can compare a tuple with null, so each column gets its own check
    if (fields.length > 1 && ['is', 'is not'].includes(replacement)) {
      const check = { [replacement === 'is' ? '$eq' : '$ne']: null };
      const conds = fields.map(field => {
        const [a, f] = this.splitField(field as EntityKey);
        return { [a === this.#alias ? f : field]: check };
      });

      return this.appendGroupCondition(type, '$and', conds);
    }

    // a raw key's arity is opaque, so the row-value form is detected from the payload instead
    const rowValues =
      rawField &&
      ['$in', '$nin'].includes(op) &&
      Array.isArray(value[op]) &&
      value[op].every((v: unknown) => Array.isArray(v));

    // `in` and `not in` never match null, so a null in the list becomes an explicit null check
    if (fields.length === 1 && ['$in', '$nin'].includes(op) && Array.isArray(value[op]) && value[op].includes(null)) {
      const list = value[op].filter((v: unknown) => v !== null);
      const conds: Dictionary[] = [{ [key]: { [op === '$in' ? '$eq' : '$ne']: null } }];

      if (list.length > 0) {
        conds.unshift({ [key]: { [op]: list } });
      }

      return this.appendGroupCondition(type, op === '$in' ? '$or' : '$and', conds);
    }

    // an empty list falls through to the generic `1 = 0` / `1 = 1` handling below
    if (fields.length > 1 && Array.isArray(value[op]) && value[op].length > 0) {
      const singleTuple = !value[op].every((v: unknown) => Array.isArray(v));

      if (!this.#platform.allowsComparingTuples()) {
        const mapped = fields.map(field => {
          const [a, f] = this.splitField(field as EntityKey);
          return this.mapper(a === this.#alias ? f : field, type);
        });

        if (op === '$in' || op === '$nin') {
          const conds = value[op].map(() => {
            return `(${mapped.map(field => `${this.#platform.quoteIdentifier(field)} = ?`).join(' and ')})`;
          });
          const sql = `(${conds.join(' or ')})`;
          parts.push(op === '$in' ? sql : `not ${sql}`);
          params.push(...Utils.flatten(value[op]));
          return { sql: parts.join(' and '), params };
        }

        const tuple = Utils.flatten(value[op]) as unknown[];
        const columns = mapped.map(field => this.#platform.quoteIdentifier(field));

        // `(a, b) >= (1, 2)` is the same as `(a > 1) or (a = 1 and b >= 2)`
        if (['$gt', '$gte', '$lt', '$lte'].includes(op)) {
          const conds = columns.map((column, idx) => {
            const operator = idx === columns.length - 1 ? replacement : replacement[0];
            params.push(...tuple.slice(0, idx + 1));
            return `(${[...columns.slice(0, idx).map(c => `${c} = ?`), `${column} ${operator} ?`].join(' and ')})`;
          });

          return { sql: `(${conds.join(' or ')})`, params };
        }

        const sql = columns.map(column => `${column} = ?`).join(' and ');
        params.push(...tuple);
        return { sql: op === '$ne' ? `not (${sql})` : sql, params };
      }

      if (singleTuple) {
        const tmp =
          value[op].length === 1 && Utils.isPlainObject(value[op][0]) ? fields.map(f => value[op][0][f]) : value[op];
        const sql = `(${fields.map(() => '?').join(', ')})`;
        value[op] = raw(sql, tmp);
      }
    }

    if (this.#subQueries[key as string]) {
      const val = this.getValueReplacement(fields, value[op], params, op);
      parts.push(`(${this.#subQueries[key as string]}) ${replacement} ${val}`);
      return { sql: parts.join(' and '), params };
    }

    const [a, f] = rawField ? [] : this.splitField(key as EntityKey);
    const prop: EntityProperty = f! && this.getProperty(f, a);

    if (prop && [ReferenceKind.ONE_TO_MANY, ReferenceKind.MANY_TO_MANY].includes(prop.kind)) {
      return { sql: '', params };
    }

    if (op === '$fulltext') {
      /* v8 ignore next */
      if (!prop) {
        throw new Error(`Cannot use $fulltext operator on ${String(key)}, property not found`);
      }

      const { sql, params: params2 } = raw(this.#platform.getFullTextWhereClause(prop), {
        column: this.mapper(key, type, undefined, null),
        query: value[op],
      });
      parts.push(sql);
      params.push(...params2);
    } else if (['$in', '$nin'].includes(op) && Array.isArray(value[op]) && value[op].length === 0) {
      parts.push(`1 = ${op === '$in' ? 0 : 1}`);
    } else if (op === '$re') {
      const column = this.#platform.quoteIdentifier(this.mapper(key, type, value[op], null));
      const processed = this.#platform.mapRegExpCondition(raw(this.#platform.getJsonPropertyTextSQL(column)), value);
      parts.push(processed.sql);
      params.push(...processed.params);
    } else {
      const opValue = value[op];
      const opValueIsRaw = isRaw(opValue);

      if (opValueIsRaw || isSubquery(opValue)) {
        const query: RawQueryFragment = opValueIsRaw ? opValue : (opValue as NativeQueryBuilder).toRaw();
        const mappedKey = this.mapper(key, type, query, null);

        let sql = this.replaceAliases(query.sql);

        if (['$in', '$nin'].includes(op)) {
          sql = `(${sql})`;
        }

        parts.push(`${this.#platform.quoteIdentifier(mappedKey)} ${replacement} ${sql}`);
        params.push(...query.params);
      } else if (
        ['$in', '$nin'].includes(op) &&
        prop?.customType instanceof ArrayType &&
        Array.isArray(opValue) &&
        !opValue.every((v: unknown) => Array.isArray(v))
      ) {
        // a flat list on an array column matches any of its elements, like in mongo
        if (!this.#platform.supportsArrayOverlap()) {
          throw new ValidationError(
            `${op} on array property ${prop.name} expects a list of arrays, use $eq for an exact match`,
          );
        }

        const mappedKey = this.mapper(key, type, opValue, null);
        const sql = `${this.#platform.quoteIdentifier(mappedKey)} && ?`;
        parts.push(op === '$in' ? sql : `not (${sql})`);
        params.push(
          prop.customType.convertToDatabaseValue(opValue, this.#platform, { fromQuery: true, key: op, mode: 'query' }),
        );
      } else {
        const mappedKey = this.mapper(key, type, opValue, null);
        const val = this.getValueReplacement(fields, opValue, params, op, prop, rowValues);

        const column = this.#platform.quoteIdentifier(mappedKey);
        const operand = op === '$like' ? this.#platform.getJsonPropertyTextSQL(column) : column;
        parts.push(`${operand} ${replacement} ${val}`);

        // mysql compares a JSON `null` as the lowest value and mariadb as a text, so it could match these, unlike a SQL one
        if (['$ne', '$nin', '$lt', '$lte', '$gt', '$gte'].includes(op) && opValue !== null) {
          const notNull = this.#platform.getNullableJsonPropertySQL(column, 'true');

          if (notNull !== 'true') {
            parts.push(notNull);
          }
        }
      }
    }

    return { sql: parts.join(' and '), params };
  }

  private getValueReplacement(
    fields: string[],
    value: unknown,
    params: unknown[],
    key?: string,
    prop?: EntityProperty,
    rowValues = false,
  ): string {
    if (Array.isArray(value)) {
      if (fields.length > 1 || rowValues) {
        const tmp = [];

        for (const field of value) {
          tmp.push(`(${field.map(() => '?').join(', ')})`);
          params.push(...field);
        }

        return `(${tmp.join(', ')})`;
      }

      // array custom types convert a whole array into one literal, so each candidate array binds a single parameter
      if (prop?.customType instanceof ArrayType) {
        const list = key === '$in' || key === '$nin';
        const items = list ? value : [value];

        for (const item of items) {
          params.push(
            prop.customType.convertToDatabaseValue(item, this.#platform, { fromQuery: true, key, mode: 'query' }),
          );
        }

        const sql = items.map(() => '?').join(', ');
        return list ? `(${sql})` : sql;
      }

      value.forEach(p => params.push(p));

      return `(${value.map(() => '?').join(', ')})`;
    }

    if (value === null) {
      return 'null';
    }

    params.push(value);

    return '?';
  }

  private getOperatorReplacement(op: string, value: Dictionary): string {
    // collection properties expand `$all` into `$some` sub-queries in `ObjectCriteriaNode`, nothing else has a SQL equivalent
    if (op === '$all') {
      throw new Error(
        'The `$all` operator is supported only on collection properties in SQL drivers, use `$contains` for array columns instead.',
      );
    }

    let replacement: string = QueryOperator[op as keyof typeof QueryOperator];

    if (op === '$exists') {
      replacement = value[op] ? 'is not' : 'is';
      value[op] = null;
    }

    if (value[op] === null && ['$eq', '$ne'].includes(op)) {
      replacement = op === '$eq' ? 'is' : 'is not';
    }

    if (op === '$re') {
      replacement = this.#platform.getRegExpOperator(value[op], value.$flags);
    }

    if (replacement.includes('?')) {
      replacement = replacement.replaceAll('?', '\\?');
    }

    return replacement;
  }

  validateQueryOrder<T>(orderBy: QueryOrderMap<T>): void {
    const strKeys: string[] = [];
    const rawKeys: Raw[] = [];

    for (const key of Utils.getObjectQueryKeys(orderBy)) {
      const raw = Raw.getKnownFragment(key);

      if (raw) {
        rawKeys.push(raw);
      } else {
        strKeys.push(key as string);
      }
    }

    if (strKeys.length > 0 && rawKeys.length > 0) {
      const example = [
        ...strKeys.map(key => ({ [key]: orderBy[key as never] })),
        ...rawKeys.map(rawKey => ({ [`raw('${rawKey.sql}')`]: orderBy[rawKey as never] })),
      ];

      throw new Error(
        [
          `Invalid "orderBy": You are mixing field-based keys and raw SQL fragments inside a single object.`,
          `This is not allowed because object key order cannot reliably preserve evaluation order.`,
          `To fix this, split them into separate objects inside an array:\n`,
          `orderBy: ${inspect(example, { depth: 5 }).replace(/"raw\('(.*)'\)"/g, `[raw('$1')]`)}`,
        ].join('\n'),
      );
    }
  }

  getQueryOrder(
    type: QueryType,
    orderBy: FlatQueryOrderMap | FlatQueryOrderMap[],
    populate: Dictionary<string>,
    collation?: string,
  ): string[] {
    if (Array.isArray(orderBy)) {
      return orderBy.flatMap(o => this.getQueryOrder(type, o, populate, collation));
    }

    return this.getQueryOrderFromObject(type, orderBy, populate, collation);
  }

  getQueryOrderFromObject(
    type: QueryType,
    orderBy: FlatQueryOrderMap,
    populate: Dictionary<string>,
    collation?: string,
  ): string[] {
    const ret: string[] = [];

    for (const key of Utils.getObjectQueryKeys(orderBy)) {
      const direction = orderBy[key as string];
      const order = typeof direction === 'number' ? QueryOrderNumeric[direction] : direction;

      if (Raw.isKnownFragmentSymbol(key)) {
        const column = this.mapper(key, type, /nulls/i.test(order) ? null : undefined);
        ret.push(...this.#platform.getOrderByExpression(this.#platform.quoteIdentifier(column), order, collation));
        continue;
      }

      for (const f of Utils.splitPrimaryKeys(key)) {
        // eslint-disable-next-line prefer-const
        let [alias, field] = this.splitField(f, true);
        alias = populate[alias] || alias;

        const prop = this.getProperty(field, alias);
        const noPrefix = (prop?.persist === false && !prop.formula && !prop.embedded) || Raw.isKnownFragment(f);
        // the `null` value is for nullable JSON properties, so a JSON `null` is ordered together with a missing key
        const value = prop?.nullable ? null : undefined;
        const column = this.mapper(noPrefix ? field : `${alias}.${field}`, type, value, null);
        /* v8 ignore next */
        const rawColumn =
          typeof column === 'string'
            ? column
                .split('.')
                .map(e => this.#platform.quoteIdentifier(e))
                .join('.')
            : column;
        const customOrder = prop?.customOrder;

        let colPart = customOrder ? this.#platform.generateCustomOrder(rawColumn, customOrder) : rawColumn;

        if (isRaw(colPart)) {
          colPart = this.#platform.quoteIdentifier(colPart);
        }

        ret.push(...this.#platform.getOrderByExpression(colPart, order, collation));
      }
    }

    return ret;
  }

  splitField<T>(field: EntityKey<T>, greedyAlias = false): [string, EntityKey<T>, string | undefined] {
    const lastDot = field.lastIndexOf('.');
    const colon = field.indexOf(':', lastDot + 1);
    let end = field.length;
    let ref: string | undefined;

    // only the segment between the first and second colon of the last path part is the ref
    if (colon !== -1) {
      const nextColon = field.indexOf(':', colon + 1);
      ref = field.substring(colon + 1, nextColon === -1 ? end : nextColon);

      if (ref) {
        end = colon;
      }
    }

    if (lastDot === -1) {
      return [this.#alias, field.substring(0, end) as EntityKey<T>, ref];
    }

    const aliasEnd = greedyAlias ? lastDot : field.indexOf('.');

    return [field.substring(0, aliasEnd), field.substring(aliasEnd + 1, end) as EntityKey<T>, ref];
  }

  getLockSQL(
    qb: NativeQueryBuilder,
    lockMode: LockMode,
    lockTables: string[] = [],
    joinsMap?: Dictionary<JoinOptions>,
  ): void {
    const meta = this.#metadata.find(this.#entityName);

    if (lockMode === LockMode.OPTIMISTIC && meta && !meta.versionProperty) {
      throw OptimisticLockError.lockFailed(Utils.className(this.#entityName));
    }

    if (lockMode !== LockMode.OPTIMISTIC && lockTables.length === 0 && joinsMap) {
      const joins = Object.values(joinsMap);
      const innerJoins = joins.filter(join =>
        [JoinType.innerJoin, JoinType.innerJoinLateral, JoinType.nestedInnerJoin].includes(join.type),
      );

      if (joins.length > innerJoins.length) {
        lockTables.push(this.#alias, ...innerJoins.map(join => join.alias));
      }
    }

    qb.lockMode(lockMode, lockTables);
  }

  updateVersionProperty(qb: NativeQueryBuilder, data: Dictionary): void {
    const meta = this.#metadata.find(this.#entityName);

    if (!meta?.ownsVersionProperty() || meta.versionProperty in data) {
      return;
    }

    const versionProperty = meta.properties[meta.versionProperty];
    let sql = this.#platform.quoteIdentifier(versionProperty.fieldNames[0]) + ' + 1';

    if (versionProperty.runtimeType === 'Date') {
      sql = this.#platform.getCurrentTimestampSQL(versionProperty.length);
    }

    qb.update({ [versionProperty.fieldNames[0]]: raw(sql) });
  }

  private prefix(field: string, always = false, quote = false, idx?: number): string {
    let ret: string;

    if (!this.isPrefixed(field)) {
      // For TPT inheritance, resolve the correct alias for this property
      const tptAlias = this.getTPTAliasForProperty(field, this.#alias);
      const alias = always ? (quote ? tptAlias : this.#platform.quoteIdentifier(tptAlias)) + '.' : '';
      const fieldName = this.fieldName(field, tptAlias, always, idx);

      if (isRaw(fieldName)) {
        return fieldName.sql;
      }

      ret = alias + fieldName;
    } else {
      const [a, ...rest] = field.split('.');
      const f = rest.join('.');
      // For TPT inheritance, resolve the correct alias for this property
      // Only apply TPT resolution when `a` is an actual table alias (in aliasMap),
      // not when it's an embedded property name like 'profile1.identity.links'
      const isTableAlias = !!this.#aliasMap[a];
      const resolvedAlias = isTableAlias ? this.getTPTAliasForProperty(f, a) : a;
      const fieldName = this.fieldName(f, resolvedAlias, always, idx);

      if (isRaw(fieldName)) {
        return fieldName.sql;
      }

      ret = resolvedAlias + '.' + fieldName;
    }

    if (quote) {
      return this.#platform.quoteIdentifier(ret);
    }

    return ret;
  }

  private appendGroupCondition(
    type: QueryType,
    operator: '$and' | '$or',
    subCondition: any[],
  ): { sql: string; params: unknown[] } {
    const parts: string[] = [];
    const params: unknown[] = [];

    // an empty disjunction is false, same as `$in: []`, while an empty conjunction is vacuously true
    if (operator === '$or' && subCondition.length === 0) {
      return { sql: '1 = 0', params };
    }

    // single sub-condition can be ignored to reduce nesting of parens
    if (subCondition.length === 1 || operator === '$and') {
      for (const sub of subCondition) {
        this.append(() => this._appendQueryCondition(type, sub), parts, params);
      }

      return { sql: parts.join(' and '), params };
    }

    for (const sub of subCondition) {
      // skip nesting parens if the value is simple = scalar or object without operators or with only single key, being the operator
      const keys = Utils.getObjectQueryKeys(sub);
      const val = sub[keys[0]];
      const simple =
        !Utils.isPlainObject(val) ||
        Utils.getObjectKeysSize(val) === 1 ||
        Object.keys(val).every(k => !Utils.isOperator(k));

      if (keys.length === 1 && simple) {
        this.append(() => this._appendQueryCondition(type, sub, operator), parts, params);
        continue;
      }

      this.append(() => this._appendQueryCondition(type, sub), parts, params, operator);
    }

    return { sql: `(${parts.join(' or ')})`, params };
  }

  private isPrefixed(field: string): boolean {
    return !!/[\w`"[\]]+\./.exec(field);
  }

  private fieldName(field: string, alias?: string, always?: boolean, idx = 0): string | Raw {
    const prop = this.getProperty(field, alias);

    if (!prop) {
      return field;
    }

    if (prop.fieldNameRaw) {
      if (!always) {
        return raw(
          prop.fieldNameRaw
            .replace(new RegExp(ALIAS_REPLACEMENT_RE + '\\.?', 'g'), '')
            .replace(this.#platform.quoteIdentifier('') + '.', ''),
        );
      }

      if (alias) {
        return raw(prop.fieldNameRaw.replace(new RegExp(ALIAS_REPLACEMENT_RE, 'g'), alias));
      }

      /* v8 ignore next */
      return raw(prop.fieldNameRaw);
    }

    /* v8 ignore next */
    return prop.fieldNames?.[idx] ?? field;
  }

  getProperty(field: string, alias?: string): EntityProperty | undefined {
    const entityName = this.#aliasMap[alias!]?.entityName || this.#entityName;
    const meta = this.#metadata.find(entityName);

    // raw table name (e.g. CTE) — no metadata available
    if (!meta) {
      return undefined;
    }

    // check if `alias` is not matching an embedded property name instead of alias, e.g. `address.city`
    if (alias) {
      const prop = meta.properties[alias];

      if (prop?.kind === ReferenceKind.EMBEDDED) {
        const parts = field.split('.');
        const nest = (p: EntityProperty): EntityProperty =>
          parts.length > 0 ? nest(p.embeddedProps[parts.shift()!]) : p;
        return nest(prop);
      }
    }

    if (meta.properties[field]) {
      return meta.properties[field];
    }

    return meta.relations.find(prop => prop.fieldNames?.some(name => field === name));
  }

  isTableNameAliasRequired(type: QueryType): boolean {
    return [QueryType.SELECT, QueryType.COUNT].includes(type);
  }

  private processEmbeddedArrayCondition(
    cond: Dictionary,
    prop: EntityProperty,
    alias: string,
  ): { sql: string; params: unknown[] } {
    const column = this.#platform.quoteIdentifier(`${alias}.${prop.fieldNames[0]}`);
    const resolveProperty = (key: string) => {
      const { embProp, jsonPropName } = this.resolveEmbeddedProp(prop, key);
      return { name: jsonPropName, type: embProp.runtimeType ?? 'string' };
    };
    const invalidObjectError = (key: string) =>
      ValidationError.invalidEmbeddableQuery(this.#entityName, key, prop.type);
    const parts: string[] = [];
    const allParams: unknown[] = [];

    // Top-level $not generates NOT EXISTS (no element matches the inner condition).
    const { $not, ...rest } = cond;

    if (Utils.hasObjectKeys(rest)) {
      const result = this.buildJsonArrayExists(rest, column, false, resolveProperty, invalidObjectError);

      if (result) {
        parts.push(result.sql);
        allParams.push(...result.params);
      }
    }

    if ($not != null) {
      if (!Utils.isPlainObject($not)) {
        throw new ValidationError(`Invalid query: $not in embedded array queries expects an object value`);
      }

      const result = this.buildJsonArrayExists($not, column, true, resolveProperty, invalidObjectError);

      if (result) {
        parts.push(result.sql);
        allParams.push(...result.params);
      }
    }

    if (parts.length === 0) {
      return { sql: '1 = 1', params: [] };
    }

    return { sql: parts.join(' and '), params: allParams };
  }

  private buildJsonArrayExists(
    cond: Dictionary,
    column: string,
    negate: boolean,
    resolveProperty: (key: string, value: unknown) => { name: string; type: string },
    invalidObjectError: (key: string) => Error,
  ): { sql: string; params: unknown[] } | null {
    const jeAlias = `__je${this.#jsonAliasCounter++}`;
    const referencedProps = new Map<string, { name: string; type: string }>();
    const { sql: whereSql, params } = this.buildArrayElementWhere(
      cond,
      jeAlias,
      referencedProps,
      resolveProperty,
      invalidObjectError,
    );

    if (!whereSql) {
      return null;
    }

    const from = this.#platform.getJsonArrayFromSQL(column, jeAlias, [...referencedProps.values()]);
    const exists = this.#platform.getJsonArrayExistsSQL(from, whereSql);

    return { sql: negate ? `not ${exists}` : exists, params };
  }

  private resolveEmbeddedProp(prop: EntityProperty, key: string): { embProp: EntityProperty; jsonPropName: string } {
    const embProp = prop.embeddedProps[key] ?? Object.values(prop.embeddedProps).find(p => p.name === key);

    if (!embProp) {
      throw ValidationError.invalidEmbeddableQuery(this.#entityName, key, prop.type);
    }

    const prefix = `${prop.fieldNames[0]}~`;
    const raw = embProp.fieldNames[0];
    const jsonPropName = raw.startsWith(prefix) ? raw.slice(prefix.length) : raw;

    return { embProp, jsonPropName };
  }

  private buildEmbeddedArrayOperatorCondition(lhs: string, value: Dictionary, params: unknown[]): string {
    const supported = new Set(['$eq', '$ne', '$gt', '$gte', '$lt', '$lte', '$in', '$nin', '$not', '$like', '$exists']);
    const parts: string[] = [];
    // Clone to avoid getOperatorReplacement mutating the original (it sets value[op] = null for $exists).
    value = { ...value };

    for (const op of Object.keys(value)) {
      if (!supported.has(op)) {
        throw new ValidationError(`Operator ${op} is not supported in embedded array queries`);
      }

      const replacement = this.getOperatorReplacement(op, value);
      const val = value[op];

      if (['$in', '$nin'].includes(op)) {
        if (!Array.isArray(val)) {
          throw new ValidationError(`Invalid query: ${op} operator expects an array value`);
        } else if (val.length === 0) {
          parts.push(`1 = ${op === '$in' ? 0 : 1}`);
        } else {
          const list = val.filter((v: unknown) => v !== null);
          const conds = list.length > 0 ? [`${lhs} ${replacement} (${list.map(() => '?').join(', ')})`] : [];
          list.forEach((v: unknown) => params.push(v));

          // `in` and `not in` never match null, so a null in the list becomes an explicit null check
          if (list.length < val.length) {
            conds.push(`${lhs} is ${op === '$in' ? '' : 'not '}null`);
          }

          parts.push(conds.length > 1 ? `(${conds.join(op === '$in' ? ' or ' : ' and ')})` : conds[0]);
        }
      } else if (op === '$exists') {
        parts.push(`${lhs} ${replacement} null`);
      } else if (op === '$not') {
        const sql = this.buildEmbeddedArrayOperatorCondition(
          lhs,
          Utils.isPlainObject(val) ? val : { $eq: val },
          params,
        );
        parts.push(sql ? `not (${sql})` : '1 = 0');
      } else if (val === null) {
        parts.push(`${lhs} ${replacement} null`);
      } else {
        parts.push(`${lhs} ${replacement} ?`);
        params.push(val);
      }
    }

    return parts.join(' and ');
  }

  private processJsonElemMatch(
    cond: Dictionary,
    prop: EntityProperty,
    alias: string,
  ): { sql: string; params: unknown[] } {
    const column = this.#platform.quoteIdentifier(`${alias}.${prop.fieldNames[0]}`);
    const result = this.buildJsonArrayExists(
      cond,
      column,
      false,
      (key, value) => {
        this.#platform.validateJsonPropertyName(key);
        return { name: key, type: this.inferJsonValueType(value) };
      },
      () => ValidationError.invalidQueryCondition(cond),
    );

    return result ?? { sql: '1 = 1', params: [] };
  }

  /**
   * Shared logic for building WHERE conditions inside JSON array EXISTS subqueries.
   * Used by both embedded array queries (metadata-driven) and $elemMatch (type-inferred).
   */
  private buildArrayElementWhere(
    cond: Dictionary,
    jeAlias: string,
    referencedProps: Map<string, { name: string; type: string }>,
    resolveProperty: (key: string, value: unknown) => { name: string; type: string },
    invalidObjectError: (key: string) => Error,
  ): { sql: string; params: unknown[] } {
    const parts: string[] = [];
    const params: unknown[] = [];

    for (const k of Object.keys(cond)) {
      if (k === '$and' || k === '$or') {
        const items = cond[k] as Dictionary[];

        if (items.length === 0) {
          continue;
        }

        const subParts: string[] = [];

        for (const item of items) {
          const sub = this.buildArrayElementWhere(item, jeAlias, referencedProps, resolveProperty, invalidObjectError);

          if (sub.sql) {
            subParts.push(sub.sql);
            params.push(...sub.params);
          }
        }

        if (subParts.length > 0) {
          const joiner = k === '$or' ? ' or ' : ' and ';
          parts.push(`(${subParts.join(joiner)})`);
        }

        continue;
      }

      // Within $or/$and scope, $not provides element-level negation:
      // "this element does not match the condition".
      if (k === '$not') {
        const sub = this.buildArrayElementWhere(cond[k], jeAlias, referencedProps, resolveProperty, invalidObjectError);

        if (sub.sql) {
          parts.push(`not (${sub.sql})`);
          params.push(...sub.params);
        }

        continue;
      }

      const value = cond[k];
      const { name, type } = resolveProperty(k, value);
      referencedProps.set(k, { name, type });

      const lhs = this.#platform.getJsonArrayElementPropertySQL(jeAlias, name, type);

      if (Utils.isPlainObject(value)) {
        const valueKeys = Object.keys(value as Dictionary);

        if (valueKeys.some(vk => !Utils.isOperator(vk))) {
          throw invalidObjectError(k);
        }

        const sub = this.buildEmbeddedArrayOperatorCondition(lhs, value as Dictionary, params);
        parts.push(sub);
      } else if (value === null) {
        parts.push(`${lhs} is null`);
      } else {
        parts.push(`${lhs} = ?`);
        params.push(value);
      }
    }

    return { sql: parts.join(' and '), params };
  }

  private inferJsonValueType(value: unknown): string {
    if (typeof value === 'number') {
      return 'number';
    }

    if (typeof value === 'boolean') {
      return 'boolean';
    }

    if (typeof value === 'bigint') {
      return 'bigint';
    }

    if (Array.isArray(value)) {
      return this.inferJsonValueType(value.find(v => v !== null));
    }

    // the values can be nested, e.g. `{ $not: { $gt: 5 } }`, and the flag of `$exists` does not tell the type
    if (Utils.isPlainObject(value)) {
      const types = Object.entries(value).map(([op, v]) => (op === '$exists' ? 'string' : this.inferJsonValueType(v)));
      return types.find(type => type !== 'string') ?? 'string';
    }

    return 'string';
  }

  processOnConflictCondition(cond: FilterQuery<any>, schema?: string): FilterQuery<any> {
    const meta = this.#metadata.get(this.#entityName);
    const tableName = meta.tableName;

    for (const key of Object.keys(cond)) {
      // operators are kept, only the properties inside them are qualified
      if (key === '$and' || key === '$or' || key === '$not') {
        Utils.asArray(cond[key]).forEach((sub: FilterQuery<any>) => this.processOnConflictCondition(sub, schema));
        continue;
      }

      const mapped = this.mapper(key, QueryType.UPSERT);
      Utils.renameKey(cond, key, tableName + '.' + mapped);
    }

    return cond;
  }

  createFormulaTable(alias: string, meta: EntityMetadata, schema?: string): FormulaTable {
    const effectiveSchema = schema ?? (meta.schema !== '*' ? meta.schema : undefined);
    const qualifiedName = effectiveSchema ? `${effectiveSchema}.${meta.tableName}` : meta.tableName;
    return {
      alias,
      name: meta.tableName,
      schema: effectiveSchema,
      qualifiedName,
      toString: () => alias,
    };
  }
}

export interface Alias<T> {
  aliasName: string;
  entityName: EntityName<T>;
  meta: EntityMetadata<T>;
  subQuery?: NativeQueryBuilder | RawQueryFragment;
  rawTableName?: string;
}

export interface OnConflictClause<T> {
  fields: string[] | Raw;
  ignore?: boolean;
  merge?: EntityData<T> | InternalField<T>[];
  where?: FilterQuery<T>;
}
