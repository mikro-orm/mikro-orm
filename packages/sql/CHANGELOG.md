# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [7.2.17](https://github.com/mikro-orm/mikro-orm/compare/v7.2.16...v7.2.17) (2026-12-29)

### Bug Fixes

* **core:** apply filters and discriminator condition in `em.clone()` ([#9013](https://github.com/mikro-orm/mikro-orm/issues/9013)) ([2f159cf](https://github.com/mikro-orm/mikro-orm/commit/2f159cf982dac649fca6db6b9ba90ece2337f370))
* **postgres:** do not re-create `like` check constraints on every schema diff ([#9064](https://github.com/mikro-orm/mikro-orm/issues/9064)) ([7bfe175](https://github.com/mikro-orm/mikro-orm/commit/7bfe175ed7c463b767a6c17ae8baf9f7a2553764)), closes [#8971](https://github.com/mikro-orm/mikro-orm/issues/8971)
* **postgres:** drop the old default before changing column type and default together ([#8972](https://github.com/mikro-orm/mikro-orm/issues/8972)) ([4253db9](https://github.com/mikro-orm/mikro-orm/commit/4253db9e194b84f3a4bb290d6996c1c58462b27f)), closes [#7769](https://github.com/mikro-orm/mikro-orm/issues/7769)
* **sql:** allow comparing a composite key relation with `null` ([#9074](https://github.com/mikro-orm/mikro-orm/issues/9074)) ([a12f93b](https://github.com/mikro-orm/mikro-orm/commit/a12f93b33081d2063f8d67895fa3abfd910b587a))
* **sql:** allow sorting by a relation whose primary key is a relation ([#9072](https://github.com/mikro-orm/mikro-orm/issues/9072)) ([576a3b0](https://github.com/mikro-orm/mikro-orm/commit/576a3b01009c58b081d46418e1ec200645ca57f6)), closes [#7916](https://github.com/mikro-orm/mikro-orm/issues/7916) [#9071](https://github.com/mikro-orm/mikro-orm/issues/9071)
* **sql:** apply filters of joined relations in native queries, `countBy()`, `em.clone()` and `em.stream()` ([#9058](https://github.com/mikro-orm/mikro-orm/issues/9058)) ([2f14a62](https://github.com/mikro-orm/mikro-orm/commit/2f14a624526334d45981dbe63bc136885fb379c3)), closes [#9013](https://github.com/mikro-orm/mikro-orm/issues/9013)
* **sql:** compare dates in JSON embeddables as ISO strings ([#9014](https://github.com/mikro-orm/mikro-orm/issues/9014)) ([d3379d4](https://github.com/mikro-orm/mikro-orm/commit/d3379d48b64826b2c70b3486465555f4d892137f)), closes [#9003](https://github.com/mikro-orm/mikro-orm/issues/9003)
* **sql:** do not re-emit unchanged expression and date defaults on every schema diff ([#9065](https://github.com/mikro-orm/mikro-orm/issues/9065)) ([e02237f](https://github.com/mikro-orm/mikro-orm/commit/e02237f4ccac37e57b0428f17db6f82d1245190a)), closes [#9024](https://github.com/mikro-orm/mikro-orm/issues/9024)
* **sql:** fall back to CTE name in CriteriaNode.getPath for raw CTEs ([#9029](https://github.com/mikro-orm/mikro-orm/issues/9029)) ([b642807](https://github.com/mikro-orm/mikro-orm/commit/b64280764385f22d427592d028702ce4cf42b730)), closes [#9028](https://github.com/mikro-orm/mikro-orm/issues/9028) [pre-#8935](https://github.com/pre-/issues/8935) [#9028](https://github.com/mikro-orm/mikro-orm/issues/9028)
* **sql:** handle `$not` inside property conditions ([#9027](https://github.com/mikro-orm/mikro-orm/issues/9027)) ([d773f77](https://github.com/mikro-orm/mikro-orm/commit/d773f770385d32eefca14510183588190c9c3936))
* **sql:** handle JSON `null` and `$like` when querying JSON properties ([#9025](https://github.com/mikro-orm/mikro-orm/issues/9025)) ([817db68](https://github.com/mikro-orm/mikro-orm/commit/817db681a06fbd5cbad23de4a8860a44d193e3ec))
* **sql:** hydrate inverse 1:1 of entities loaded via joined strategy ([#9042](https://github.com/mikro-orm/mikro-orm/issues/9042)) ([eb1bdbf](https://github.com/mikro-orm/mikro-orm/commit/eb1bdbf2aad052fcae027e35110c96155d0dd109)), closes [#8963](https://github.com/mikro-orm/mikro-orm/issues/8963)
* **sqlite:** fix several schema diffing edge cases ([#9011](https://github.com/mikro-orm/mikro-orm/issues/9011)) ([6c1f26f](https://github.com/mikro-orm/mikro-orm/commit/6c1f26f3be19f3406bac283f31db7f538d313c00)), closes [#8988](https://github.com/mikro-orm/mikro-orm/issues/8988) [#8989](https://github.com/mikro-orm/mikro-orm/issues/8989) [#8995](https://github.com/mikro-orm/mikro-orm/issues/8995) [#8998](https://github.com/mikro-orm/mikro-orm/issues/8998)
* **sqlite:** keep check constraints of columns added to an existing table ([#9010](https://github.com/mikro-orm/mikro-orm/issues/9010)) ([8ef7fe7](https://github.com/mikro-orm/mikro-orm/commit/8ef7fe7e069dcd3e9fdce09fbeb7a77a57f9f37d)), closes [#8991](https://github.com/mikro-orm/mikro-orm/issues/8991)
* **sqlite:** keep removed columns when a safe update rebuilds a table ([#9033](https://github.com/mikro-orm/mikro-orm/issues/9033)) ([04f9853](https://github.com/mikro-orm/mikro-orm/commit/04f985355edf0713bf841dea96a1464048b36e81))
* **sqlite:** read back triggers with quoted names and `end`/`begin` in the body ([#8978](https://github.com/mikro-orm/mikro-orm/issues/8978)) ([1483ab7](https://github.com/mikro-orm/mikro-orm/commit/1483ab7b459218b5c6232341249814baf0291729))
* **sql:** join relations inherited from TPT parents in `em.count()` ([#9069](https://github.com/mikro-orm/mikro-orm/issues/9069)) ([ed33ab4](https://github.com/mikro-orm/mikro-orm/commit/ed33ab470ca6a5dd33e57e7785e092b5e64a712c))
* **sql:** keep all groups in `em.countBy()` for composite FK relations ([#8977](https://github.com/mikro-orm/mikro-orm/issues/8977)) ([0764753](https://github.com/mikro-orm/mikro-orm/commit/0764753a6b1bd3bf14be4e19c076ca0c768d6be1))
* **sql:** keep collection operators on a relation when its primary key follows them ([#8983](https://github.com/mikro-orm/mikro-orm/issues/8983)) ([d8506fc](https://github.com/mikro-orm/mikro-orm/commit/d8506fcbc9ea8c2d72ee235ac31d8bdbf95bab59)), closes [#8981](https://github.com/mikro-orm/mikro-orm/issues/8981)
* **sql:** load inlined embeddable fields of joined relations in one query ([#8970](https://github.com/mikro-orm/mikro-orm/issues/8970)) ([36bfbdd](https://github.com/mikro-orm/mikro-orm/commit/36bfbddc1b8a29a56e3b0b23a8e86ce0a4ca53fb))
* **sql:** match `null` concurrency check values in batch updates ([#9009](https://github.com/mikro-orm/mikro-orm/issues/9009)) ([d28cbac](https://github.com/mikro-orm/mikro-orm/commit/d28cbacfdedb43ebc81088837ba9bf107105bec9))
* **sql:** replace M:N items only for rows matched by `em.nativeUpdate()` ([#9039](https://github.com/mikro-orm/mikro-orm/issues/9039)) ([31687fb](https://github.com/mikro-orm/mikro-orm/commit/31687fb173f5a14758b64c7b50b7567c299f777d)), closes [#9026](https://github.com/mikro-orm/mikro-orm/issues/9026)
* **sql:** respect `$or` conditions and descending or custom order when paginating ([#9062](https://github.com/mikro-orm/mikro-orm/issues/9062)) ([967988a](https://github.com/mikro-orm/mikro-orm/commit/967988a9a2125dde389d398100245c1388b1625f)), closes [#9037](https://github.com/mikro-orm/mikro-orm/issues/9037) [#9030](https://github.com/mikro-orm/mikro-orm/issues/9030) [#9031](https://github.com/mikro-orm/mikro-orm/issues/9031)
* **sql:** validate `joinType` in populate hints ([#9054](https://github.com/mikro-orm/mikro-orm/issues/9054)) ([26d3852](https://github.com/mikro-orm/mikro-orm/commit/26d38527e4daed73f8038c08ac940d4254a83371))


## [7.2.16](https://github.com/mikro-orm/mikro-orm/compare/v7.2.15...v7.2.16) (2026-12-18)

### Bug Fixes

- **mysql:** keep generated columns and `extra` on comment-only and rename diffs ([#8956](https://github.com/mikro-orm/mikro-orm/issues/8956)) ([05fd3d7](https://github.com/mikro-orm/mikro-orm/commit/05fd3d759ca4b8e2bed51adff0cb29f479af39dd)), closes [#8946](https://github.com/mikro-orm/mikro-orm/issues/8946) [#8943](https://github.com/mikro-orm/mikro-orm/issues/8943)
- **postgres:** do not alter columns declared with type aliases on every schema diff ([#8962](https://github.com/mikro-orm/mikro-orm/issues/8962)) ([2d7ef23](https://github.com/mikro-orm/mikro-orm/commit/2d7ef23b404f35b77cfdedea4ae8ea5f35679ac1)), closes [#8951](https://github.com/mikro-orm/mikro-orm/issues/8951)
- **postgres:** do not re-emit default expressions on every schema diff ([#8955](https://github.com/mikro-orm/mikro-orm/issues/8955)) ([3355261](https://github.com/mikro-orm/mikro-orm/commit/335526169023b0f1612d5f07b3875f3ba4984ad6)), closes [#8948](https://github.com/mikro-orm/mikro-orm/issues/8948)
- **postgres:** fix schema diffing with same table or constraint names in multiple schemas ([#8923](https://github.com/mikro-orm/mikro-orm/issues/8923)) ([40e7b10](https://github.com/mikro-orm/mikro-orm/commit/40e7b10cc707d3e00cf3bf9d9c54848145ca2c44)), closes [#8924](https://github.com/mikro-orm/mikro-orm/issues/8924)
- **sql:** fix paginating `distinct` queries ([#8940](https://github.com/mikro-orm/mikro-orm/issues/8940)) ([9621457](https://github.com/mikro-orm/mikro-orm/commit/9621457df99e70c39fd3357d3fd957b25db02280))
- **sql:** fix sub-type columns of joined relations into the same TPT hierarchy ([#8960](https://github.com/mikro-orm/mikro-orm/issues/8960)) ([59a3dda](https://github.com/mikro-orm/mikro-orm/commit/59a3ddaa2526710d25a5b5d2d6e8ac9509b5f546)), closes [#8952](https://github.com/mikro-orm/mikro-orm/issues/8952)
- **sql:** recreate a generated column when its expression changes with another property ([#8953](https://github.com/mikro-orm/mikro-orm/issues/8953)) ([b678e1c](https://github.com/mikro-orm/mikro-orm/commit/b678e1cc4170d76b9e4683e5d13740dc96d2b15e)), closes [#8945](https://github.com/mikro-orm/mikro-orm/issues/8945) [#8944](https://github.com/mikro-orm/mikro-orm/issues/8944)

## [7.2.15](https://github.com/mikro-orm/mikro-orm/compare/v7.2.14...v7.2.15) (2026-12-16)

### Bug Fixes

- **postgres:** alter identity columns in place instead of recreating them ([#8918](https://github.com/mikro-orm/mikro-orm/issues/8918)) ([2320652](https://github.com/mikro-orm/mikro-orm/commit/2320652b39479e50a9dda65ac906a8a6df069283)), closes [#8916](https://github.com/mikro-orm/mikro-orm/issues/8916)
- **schema:** run SQLite table rebuilds in a transaction ([#8917](https://github.com/mikro-orm/mikro-orm/issues/8917)) ([b6cc39f](https://github.com/mikro-orm/mikro-orm/commit/b6cc39fbf0d1752ba27fed13ea000dbff2160c30)), closes [#8915](https://github.com/mikro-orm/mikro-orm/issues/8915)
- **sql:** fix collection operators and joined filters with custom entity names ([#8935](https://github.com/mikro-orm/mikro-orm/issues/8935)) ([39af02b](https://github.com/mikro-orm/mikro-orm/commit/39af02b1ca18e546a4ea16c8dc8ecb8f8cd5ad47)), closes [#8934](https://github.com/mikro-orm/mikro-orm/issues/8934) [#8933](https://github.com/mikro-orm/mikro-orm/issues/8933)

## [7.2.14](https://github.com/mikro-orm/mikro-orm/compare/v7.2.13...v7.2.14) (2026-12-12)

### Bug Fixes

- **schema:** match schema-qualified `skipTables` patterns against introspected tables ([#8879](https://github.com/mikro-orm/mikro-orm/issues/8879)) ([3016034](https://github.com/mikro-orm/mikro-orm/commit/30160344120dc55b2bb2f942b43d0222b4f5073e))
- **sql:** copy only existing non-generated columns when rebuilding sqlite tables ([#8911](https://github.com/mikro-orm/mikro-orm/issues/8911)) ([8362abe](https://github.com/mikro-orm/mikro-orm/commit/8362abeaaecf2ec3c9944059046b4c3fee8fbd8c)), closes [#8909](https://github.com/mikro-orm/mikro-orm/issues/8909) [#8910](https://github.com/mikro-orm/mikro-orm/issues/8910)
- **sql:** skip `pragma database_list` when no databases are attached ([#8882](https://github.com/mikro-orm/mikro-orm/issues/8882)) ([7fb791e](https://github.com/mikro-orm/mikro-orm/commit/7fb791ef6cb6215d3fefc93e8c3590dcc01fccfa)), closes [#8881](https://github.com/mikro-orm/mikro-orm/issues/8881)
- **sql:** support `offset` without `limit` in SQLite and MySQL ([#8864](https://github.com/mikro-orm/mikro-orm/issues/8864)) ([eeca2eb](https://github.com/mikro-orm/mikro-orm/commit/eeca2eb8d1bc1a0c0a9a8f56c360298284b14f29)), closes [#8863](https://github.com/mikro-orm/mikro-orm/issues/8863)

### Performance Improvements

- **query-builder:** relate `QueryBuilder` types by their type arguments ([#8899](https://github.com/mikro-orm/mikro-orm/issues/8899)) ([ff76245](https://github.com/mikro-orm/mikro-orm/commit/ff7624536c270b1aafc9582dffe21403843d3933)), closes [#8894](https://github.com/mikro-orm/mikro-orm/issues/8894) [#8894](https://github.com/mikro-orm/mikro-orm/issues/8894)
- **sql:** skip structural variance measurement of `SqlEntityRepository` ([#8896](https://github.com/mikro-orm/mikro-orm/issues/8896)) ([8a29aea](https://github.com/mikro-orm/mikro-orm/commit/8a29aea3e381fff9358b9019834d6cc0c2aa1e4e)), closes [#8899](https://github.com/mikro-orm/mikro-orm/issues/8899)
- **sql:** skip unused column mapping in buildFields and fix TPT inherited relation filters ([#8905](https://github.com/mikro-orm/mikro-orm/issues/8905)) ([6543f4e](https://github.com/mikro-orm/mikro-orm/commit/6543f4e12b7b2d590212f601eeae55b71d7bcca3))

## [7.2.13](https://github.com/mikro-orm/mikro-orm/compare/v7.2.12...v7.2.13) (2026-11-27)

### Bug Fixes

- **postgres:** do not re-emit routines with parameterised parameter or return types ([#8856](https://github.com/mikro-orm/mikro-orm/issues/8856)) ([b7df31f](https://github.com/mikro-orm/mikro-orm/commit/b7df31f546b9fae0aa051527800dfb5ce1e26dd4))
- **postgres:** drop database-only routines with OUT params, overloads and multi-word types ([#8854](https://github.com/mikro-orm/mikro-orm/issues/8854)) ([021cb2e](https://github.com/mikro-orm/mikro-orm/commit/021cb2e4d7a89c1ec506ac5e66e7a56cb0ed638b))
- **schema:** quote introspected routine, view and dotted table names correctly ([#8850](https://github.com/mikro-orm/mikro-orm/issues/8850)) ([e9fd363](https://github.com/mikro-orm/mikro-orm/commit/e9fd363f19545f31dd753f6b15e3fcff5ba61ac1))
- **sql:** apply entity filters inside collection operator subqueries ([#8843](https://github.com/mikro-orm/mikro-orm/issues/8843)) ([1351f00](https://github.com/mikro-orm/mikro-orm/commit/1351f00ec2db124ba91d7f9f9e3d806027ad086f)), closes [#6566](https://github.com/mikro-orm/mikro-orm/issues/6566)
- **sql:** match null values listed in `$in` and `$nin` ([#8830](https://github.com/mikro-orm/mikro-orm/issues/8830)) ([12559f9](https://github.com/mikro-orm/mikro-orm/commit/12559f9ce507c244d0f7f5d35613bcc3b0da4ae0)), closes [#8829](https://github.com/mikro-orm/mikro-orm/issues/8829) [#8828](https://github.com/mikro-orm/mikro-orm/issues/8828)
- **sql:** reject non-object `having` in find and count options ([#8839](https://github.com/mikro-orm/mikro-orm/issues/8839)) ([eae4f30](https://github.com/mikro-orm/mikro-orm/commit/eae4f30d5871d52a6dcb705285b4179bebcb6992))

## [7.2.12](https://github.com/mikro-orm/mikro-orm/compare/v7.2.11...v7.2.12) (2026-11-25)

### Bug Fixes

- **core:** scope relation `filters` override to the relation and its nested joins ([#8809](https://github.com/mikro-orm/mikro-orm/issues/8809)) ([e8d31d1](https://github.com/mikro-orm/mikro-orm/commit/e8d31d1de103e9b387b255cfade543ae79aa20ab)), closes [#8807](https://github.com/mikro-orm/mikro-orm/issues/8807)

### Performance Improvements

- **sql:** avoid quadratic diff of M:N collections in `syncCollections` ([#8791](https://github.com/mikro-orm/mikro-orm/issues/8791)) ([33e9f16](https://github.com/mikro-orm/mikro-orm/commit/33e9f16ed131c4145c5f6e173430048b48e46fbe)), closes [#8788](https://github.com/mikro-orm/mikro-orm/issues/8788)

## [7.2.11](https://github.com/mikro-orm/mikro-orm/compare/v7.2.10...v7.2.11) (2026-11-20)

### Bug Fixes

- **mysql:** read enum items of tables with a quote in their name ([#8779](https://github.com/mikro-orm/mikro-orm/issues/8779)) ([4938fee](https://github.com/mikro-orm/mikro-orm/commit/4938fee733528fbf6bfecb19181ec29a791fdfa7))
- **oracle:** keep dollar signs followed by digits in values intact ([#8782](https://github.com/mikro-orm/mikro-orm/issues/8782)) ([da3a550](https://github.com/mikro-orm/mikro-orm/commit/da3a550ed90faae782532e500eb7f896c9b41d67))
- **sql:** handle unusual identifier names in schema introspection ([#8783](https://github.com/mikro-orm/mikro-orm/issues/8783)) ([b382fd8](https://github.com/mikro-orm/mikro-orm/commit/b382fd800a64a177175d4c17f87222b2a06d11c3))
- **sql:** keep question marks in identifiers and inlined values out of placeholder matching ([#8769](https://github.com/mikro-orm/mikro-orm/issues/8769)) ([84b4ac6](https://github.com/mikro-orm/mikro-orm/commit/84b4ac643256e235da9f0e6b55482085421c57f8))
- **sql:** quote every part of dotted identifiers ([#8765](https://github.com/mikro-orm/mikro-orm/issues/8765)) ([527a554](https://github.com/mikro-orm/mikro-orm/commit/527a55475a7f293b6253bc9dc00f3996e41c7d05)), closes [#8760](https://github.com/mikro-orm/mikro-orm/issues/8760)

## [7.2.10](https://github.com/mikro-orm/mikro-orm/compare/v7.2.9...v7.2.10) (2026-11-16)

### Bug Fixes

- **core:** accept numeric strings in `limit` and `offset` options ([#8697](https://github.com/mikro-orm/mikro-orm/issues/8697)) ([8693316](https://github.com/mikro-orm/mikro-orm/commit/86933164f9481fe15eb5cfd3138b35ea7dd6581f))
- **mssql:** map date results of joined relations to strings ([#8734](https://github.com/mikro-orm/mikro-orm/issues/8734)) ([f93338d](https://github.com/mikro-orm/mikro-orm/commit/f93338dba79527b88ccab01afc5bc90a52c29c73)), closes [#8540](https://github.com/mikro-orm/mikro-orm/issues/8540) [#8733](https://github.com/mikro-orm/mikro-orm/issues/8733)
- **postgres:** quote array elements that postgres would read differently ([#8748](https://github.com/mikro-orm/mikro-orm/issues/8748)) ([fab35eb](https://github.com/mikro-orm/mikro-orm/commit/fab35ebec7685eac20711a9f209ea1d585fb0504)), closes [#8730](https://github.com/mikro-orm/mikro-orm/issues/8730)
- **postgres:** quote the sequence name in setval and nextval when adding autoincrement ([#8731](https://github.com/mikro-orm/mikro-orm/issues/8731)) ([06d42e4](https://github.com/mikro-orm/mikro-orm/commit/06d42e43686e01eac7942ece08e9d64000689584))

### Performance Improvements

- **core:** speed up flushing removed entities ([#8709](https://github.com/mikro-orm/mikro-orm/issues/8709)) ([e9012dc](https://github.com/mikro-orm/mikro-orm/commit/e9012dcfff60c81ad599b04d207ebbc2593976b1)), closes [#8698](https://github.com/mikro-orm/mikro-orm/issues/8698)
- **core:** trim per-row overhead when reading entities ([#8710](https://github.com/mikro-orm/mikro-orm/issues/8710)) ([70777a3](https://github.com/mikro-orm/mikro-orm/commit/70777a36bc4be802ad37bada5b11dc5571c90d77))
- **sql:** precompute joined column aliases and stop deleting them per row ([#8704](https://github.com/mikro-orm/mikro-orm/issues/8704)) ([21d7c6f](https://github.com/mikro-orm/mikro-orm/commit/21d7c6fc0fd3cd8880e62f5f0aa8bcf23a6f5170))

## [7.2.9](https://github.com/mikro-orm/mikro-orm/compare/v7.2.8...v7.2.9) (2026-11-12)

### Bug Fixes

- **core:** write a scalar composite FK value to the column referencing the target PK ([#8645](https://github.com/mikro-orm/mikro-orm/issues/8645)) ([c9cbb76](https://github.com/mikro-orm/mikro-orm/commit/c9cbb76ec85f817a6032dd25168e94f662a68789)), closes [#8644](https://github.com/mikro-orm/mikro-orm/issues/8644) [#7764](https://github.com/mikro-orm/mikro-orm/issues/7764) [#8640](https://github.com/mikro-orm/mikro-orm/issues/8640) [#8641](https://github.com/mikro-orm/mikro-orm/issues/8641)
- **mysql:** unescape quotes in introspected check constraint expressions ([#8639](https://github.com/mikro-orm/mikro-orm/issues/8639)) ([9481b56](https://github.com/mikro-orm/mikro-orm/commit/9481b56dedd29917ec3b7e0cd366bd4208a1afc2)), closes [#8485](https://github.com/mikro-orm/mikro-orm/issues/8485)
- **postgres:** don't diff a check over a list of values as an enum ([#8653](https://github.com/mikro-orm/mikro-orm/issues/8653)) ([64bd76a](https://github.com/mikro-orm/mikro-orm/commit/64bd76a93c3b7e8310bde43dbedd597964bd0364)), closes [#8652](https://github.com/mikro-orm/mikro-orm/issues/8652)
- **schema:** do not diff enum items of a non-enum STI discriminator column ([#8689](https://github.com/mikro-orm/mikro-orm/issues/8689)) ([e972fbd](https://github.com/mikro-orm/mikro-orm/commit/e972fbdaa5edb1a7542f2225f4f33fe3b46cf52a))
- **sql:** bump the version property when `upsert()` updates an existing row ([#8620](https://github.com/mikro-orm/mikro-orm/issues/8620)) ([303b051](https://github.com/mikro-orm/mikro-orm/commit/303b051ec9897d58bb0d03875be99149ff8a992b))
- **sql:** compare bigint defaults by value ([#8631](https://github.com/mikro-orm/mikro-orm/issues/8631)) ([4c740be](https://github.com/mikro-orm/mikro-orm/commit/4c740beb5d370ab655d888d00c5e9d1f67c2737f)), closes [#8132](https://github.com/mikro-orm/mikro-orm/issues/8132) [#8132](https://github.com/mikro-orm/mikro-orm/issues/8132) [#7796](https://github.com/mikro-orm/mikro-orm/issues/7796)
- **sql:** merge every column of a composite FK on upsert conflict ([#8648](https://github.com/mikro-orm/mikro-orm/issues/8648)) ([0a2d093](https://github.com/mikro-orm/mikro-orm/commit/0a2d0931cbdaa0e77713ea6955285e9e7452d213)), closes [#8643](https://github.com/mikro-orm/mikro-orm/issues/8643) [#8642](https://github.com/mikro-orm/mikro-orm/issues/8642)
- **sql:** reject non-string order directions in `orderBy` ([#8680](https://github.com/mikro-orm/mikro-orm/issues/8680)) ([87baf9b](https://github.com/mikro-orm/mikro-orm/commit/87baf9b2b2c7ae0ed6f3895ea1aefefac46c0e72))
- **sql:** run joined `qb.update()` and `qb.delete()` as write queries in `execute()` ([#8628](https://github.com/mikro-orm/mikro-orm/issues/8628)) ([a70a72a](https://github.com/mikro-orm/mikro-orm/commit/a70a72a7936e258f52a462c5dc2688b03466616c))
- **sql:** skip generated columns in `em.clone()` and `qb.insertFrom()` ([#8638](https://github.com/mikro-orm/mikro-orm/issues/8638)) ([1ec3972](https://github.com/mikro-orm/mikro-orm/commit/1ec3972f20ddbc8d13c6b9440fd9d725c4f9c92c))

### Performance Improvements

- **core:** avoid deopt loop when cloning query builder state ([#8686](https://github.com/mikro-orm/mikro-orm/issues/8686)) ([20ea3cb](https://github.com/mikro-orm/mikro-orm/commit/20ea3cb2ad18f74238dab56eed456ff2aa0d3115))
- **postgres:** escape string literals in linear time ([#8659](https://github.com/mikro-orm/mikro-orm/issues/8659)) ([2929460](https://github.com/mikro-orm/mikro-orm/commit/2929460b9876e109432ed42d904673d2a3b7d689)), closes [#8001](https://github.com/mikro-orm/mikro-orm/issues/8001)

## [7.2.8](https://github.com/mikro-orm/mikro-orm/compare/v7.2.7...v7.2.8) (2026-11-06)

### Bug Fixes

- **migrations:** keep table partitioning in the schema snapshot ([#8601](https://github.com/mikro-orm/mikro-orm/issues/8601)) ([03f85d8](https://github.com/mikro-orm/mikro-orm/commit/03f85d8d6070204ae3602d242c9736e1d7132daf)), closes [#7816](https://github.com/mikro-orm/mikro-orm/issues/7816)
- **mssql:** handle composite PK `$in`/`$nin` with an empty list or multiple tuples ([#8609](https://github.com/mikro-orm/mikro-orm/issues/8609)) ([badc189](https://github.com/mikro-orm/mikro-orm/commit/badc18913849e938dd593681013ec63ca17bc6d2))
- **mysql:** escape and parse enum items containing quotes or commas ([#8614](https://github.com/mikro-orm/mikro-orm/issues/8614)) ([cdbc0cb](https://github.com/mikro-orm/mikro-orm/commit/cdbc0cb133f5bd0849a8e3233304b3a297370f76)), closes [#8554](https://github.com/mikro-orm/mikro-orm/issues/8554)
- **sql:** keep `$or`, `$and` and `$not` in the upsert conflict condition ([#8602](https://github.com/mikro-orm/mikro-orm/issues/8602)) ([19d05e4](https://github.com/mikro-orm/mikro-orm/commit/19d05e4b8d881d4007e21e1a8e8097c1218e46fa)), closes [#8600](https://github.com/mikro-orm/mikro-orm/issues/8600)
- **sql:** order by a composite relation key in paginated queries and with an alias prefix ([#8610](https://github.com/mikro-orm/mikro-orm/issues/8610)) ([4b837e4](https://github.com/mikro-orm/mikro-orm/commit/4b837e4ac0facee78f967587df1f29bc9bbc8058))
- **sql:** quote index names in `using` hints and validate `using` on `em.count()` ([#8613](https://github.com/mikro-orm/mikro-orm/issues/8613)) ([35fe690](https://github.com/mikro-orm/mikro-orm/commit/35fe690bf45ce72c4b86acb15d6de06fdbd09e8a))

## [7.2.7](https://github.com/mikro-orm/mikro-orm/compare/v7.2.6...v7.2.7) (2026-11-04)

### Bug Fixes

- **core:** don't convert a sub-query value with the property's custom type ([#8574](https://github.com/mikro-orm/mikro-orm/issues/8574)) ([6843a82](https://github.com/mikro-orm/mikro-orm/commit/6843a82bdd32ee80b805e85b8c66808e72ce76b2)), closes [#8572](https://github.com/mikro-orm/mikro-orm/issues/8572)
- **postgres:** compare interval literals in generated expressions by value ([#8585](https://github.com/mikro-orm/mikro-orm/issues/8585)) ([e19482b](https://github.com/mikro-orm/mikro-orm/commit/e19482b80901cad517a92583ab978d85eaf2f2bb)), closes [#8482](https://github.com/mikro-orm/mikro-orm/issues/8482) [#8481](https://github.com/mikro-orm/mikro-orm/issues/8481)
- **postgres:** keep element type modifiers when introspecting array columns ([#8498](https://github.com/mikro-orm/mikro-orm/issues/8498)) ([08a55c7](https://github.com/mikro-orm/mikro-orm/commit/08a55c760b9491300fa45a7164d122ba31e707b6)), closes [#8497](https://github.com/mikro-orm/mikro-orm/issues/8497)
- **postgres:** map restrict violation errors to `ForeignKeyConstraintViolationException` ([#8558](https://github.com/mikro-orm/mikro-orm/issues/8558)) ([4d9178f](https://github.com/mikro-orm/mikro-orm/commit/4d9178f18cf356860a28c3bc176a4fc927be7164))
- **schema:** reject combining `deferMode` with `where` on unique indexes ([#8514](https://github.com/mikro-orm/mikro-orm/issues/8514)) ([1bc4d12](https://github.com/mikro-orm/mikro-orm/commit/1bc4d12ebed488d4801345cf0fac8ac81990be69)), closes [#8512](https://github.com/mikro-orm/mikro-orm/issues/8512)
- **sql:** convert driver exceptions on the QueryBuilder read path ([#8584](https://github.com/mikro-orm/mikro-orm/issues/8584)) ([fa08c33](https://github.com/mikro-orm/mikro-orm/commit/fa08c337fb83244da8caecf307fc12de7fe3899c)), closes [#8577](https://github.com/mikro-orm/mikro-orm/issues/8577)
- **sql:** emit valid SQL for `$in`/`$nin` on array columns ([#8502](https://github.com/mikro-orm/mikro-orm/issues/8502)) ([2ab63ff](https://github.com/mikro-orm/mikro-orm/commit/2ab63ff214f0451cc76a74b97553cc1cbad1f4b0)), closes [#8454](https://github.com/mikro-orm/mikro-orm/issues/8454)
- **sql:** handle `$not` nested under collection properties ([#8471](https://github.com/mikro-orm/mikro-orm/issues/8471)) ([fee6fc5](https://github.com/mikro-orm/mikro-orm/commit/fee6fc51eced42c60293695c0def3dce208b6549)), closes [#8468](https://github.com/mikro-orm/mikro-orm/issues/8468)
- **sqlite:** fail fast when an entity declares a schema that is not attached ([#8583](https://github.com/mikro-orm/mikro-orm/issues/8583)) ([1cbfa26](https://github.com/mikro-orm/mikro-orm/commit/1cbfa2666d9de02f7e3dcad972788ad789349494))
- **sqlite:** keep child rows when a migration rebuilds a table ([#8510](https://github.com/mikro-orm/mikro-orm/issues/8510)) ([0a3aa8a](https://github.com/mikro-orm/mikro-orm/commit/0a3aa8a9683a61c8537ff1ad651138f7f34e5976)), closes [#6300](https://github.com/mikro-orm/mikro-orm/issues/6300) [#6358](https://github.com/mikro-orm/mikro-orm/issues/6358)
- **sqlite:** read the definition of the first column when introspecting a table ([#8518](https://github.com/mikro-orm/mikro-orm/issues/8518)) ([b0f843e](https://github.com/mikro-orm/mikro-orm/commit/b0f843ed3b4c90a85a2ddefac6a0e88aa9f59a04))
- **sql:** keep aliased FK columns when they match a joined relation name ([#8573](https://github.com/mikro-orm/mikro-orm/issues/8573)) ([0175b57](https://github.com/mikro-orm/mikro-orm/commit/0175b57406858a5c2763218fdd44043705d04d55)), closes [#8571](https://github.com/mikro-orm/mikro-orm/issues/8571)
- **sql:** resolve inherited columns in TPT child formulas to the parent alias ([#8506](https://github.com/mikro-orm/mikro-orm/issues/8506)) ([e02bb16](https://github.com/mikro-orm/mikro-orm/commit/e02bb16952ad4e477bcb5684ebf8e3119efd7d3e)), closes [#8492](https://github.com/mikro-orm/mikro-orm/issues/8492)
- **sql:** return one primary key per row from em.insertMany ([#8582](https://github.com/mikro-orm/mikro-orm/issues/8582)) ([0d3333a](https://github.com/mikro-orm/mikro-orm/commit/0d3333ab11b019a0c6461676838933f7ad92d806)), closes [#8575](https://github.com/mikro-orm/mikro-orm/issues/8575)

## [7.2.6](https://github.com/mikro-orm/mikro-orm/compare/v7.2.5...v7.2.6) (2026-10-31)

### Bug Fixes

- **core:** escape backslashes in string default values on the MySQL family ([#8554](https://github.com/mikro-orm/mikro-orm/issues/8554)) ([a69516e](https://github.com/mikro-orm/mikro-orm/commit/a69516ea21476b1b30cace5b62798ee20bdd15d8)), closes [#8553](https://github.com/mikro-orm/mikro-orm/issues/8553) [#8553](https://github.com/mikro-orm/mikro-orm/issues/8553)
- **core:** support same-named properties of different kinds in polymorphic embeddables ([#8440](https://github.com/mikro-orm/mikro-orm/issues/8440)) ([72ff876](https://github.com/mikro-orm/mikro-orm/commit/72ff8763c97e3d70eee080bcb9d84c312adc8ca5)), closes [#8438](https://github.com/mikro-orm/mikro-orm/issues/8438)
- **mssql:** write JSON values as Unicode literals ([#8542](https://github.com/mikro-orm/mikro-orm/issues/8542)) ([0316a53](https://github.com/mikro-orm/mikro-orm/commit/0316a53fc07a22dea7b8b4f0a67e3b51fbb6b2ce)), closes [#8541](https://github.com/mikro-orm/mikro-orm/issues/8541)
- **mysql:** handle string defaults on text and blob columns ([#8485](https://github.com/mikro-orm/mikro-orm/issues/8485)) ([4df522c](https://github.com/mikro-orm/mikro-orm/commit/4df522ca3d54a2e5d6c9c909bcc268793e6becea))
- **postgres:** match index columns as whole items when introspecting their sort order ([#8490](https://github.com/mikro-orm/mikro-orm/issues/8490)) ([2bff5a0](https://github.com/mikro-orm/mikro-orm/commit/2bff5a0ef99f90b9828c1addfd1cd2d1c7fcb1ed)), closes [#8489](https://github.com/mikro-orm/mikro-orm/issues/8489)
- **schema:** align introspected string defaults with the doubled-quote form ([#8553](https://github.com/mikro-orm/mikro-orm/issues/8553)) ([70946fb](https://github.com/mikro-orm/mikro-orm/commit/70946fbe1865e1f9b5503035faedadace2f67c49)), closes [#8517](https://github.com/mikro-orm/mikro-orm/issues/8517)
- **schema:** treat index columns without options as default options when diffing ([#8450](https://github.com/mikro-orm/mikro-orm/issues/8450)) ([d5d9ef8](https://github.com/mikro-orm/mikro-orm/commit/d5d9ef85f86b1012cddf083fab262fb29fa32c10))
- **sql:** avoid converting custom types twice in collection operator subqueries ([#8470](https://github.com/mikro-orm/mikro-orm/issues/8470)) ([85154fb](https://github.com/mikro-orm/mikro-orm/commit/85154fb99d2da82c1a7ca57e9555363ce3f00062)), closes [#8467](https://github.com/mikro-orm/mikro-orm/issues/8467)
- **sql:** refuse to commit when rolling back to a savepoint failed ([#8462](https://github.com/mikro-orm/mikro-orm/issues/8462)) ([1610b60](https://github.com/mikro-orm/mikro-orm/commit/1610b6005b9ea0e41d7c2808c33bb8603b1d041b)), closes [#8458](https://github.com/mikro-orm/mikro-orm/issues/8458)
- **sql:** reject forbidden sequences in query comments ([#8536](https://github.com/mikro-orm/mikro-orm/issues/8536)) ([63c21b0](https://github.com/mikro-orm/mikro-orm/commit/63c21b031433b86c717bb0c91253a6f08d49cebb))
- **sql:** select a formula once when a column needs SQL conversion ([#8494](https://github.com/mikro-orm/mikro-orm/issues/8494)) ([3887c22](https://github.com/mikro-orm/mikro-orm/commit/3887c2245e318e019bfa5a9869d778f09eb14e5a)), closes [#8492](https://github.com/mikro-orm/mikro-orm/issues/8492) [#8493](https://github.com/mikro-orm/mikro-orm/issues/8493)
- **sql:** select the right column in joined loading when a property is named like another column ([#8527](https://github.com/mikro-orm/mikro-orm/issues/8527)) ([c3563d7](https://github.com/mikro-orm/mikro-orm/commit/c3563d7e11d5925fb760d169aa751aa07bd06ad1)), closes [#8526](https://github.com/mikro-orm/mikro-orm/issues/8526) [#8292](https://github.com/mikro-orm/mikro-orm/issues/8292)
- **sql:** use the persisted JSON keys for indexes on object embeddable properties ([#8487](https://github.com/mikro-orm/mikro-orm/issues/8487)) ([556bb2f](https://github.com/mikro-orm/mikro-orm/commit/556bb2fe1f9c3dcb921f188bb35129a1e6fa2508)), closes [#8486](https://github.com/mikro-orm/mikro-orm/issues/8486)

### Performance Improvements

- **sql:** resolve a joined relation's mapped columns once per query ([#8465](https://github.com/mikro-orm/mikro-orm/issues/8465)) ([8e2b092](https://github.com/mikro-orm/mikro-orm/commit/8e2b09286ecf2ecf34b694207a083f47db80e22c)), closes [#8466](https://github.com/mikro-orm/mikro-orm/issues/8466) [#8460](https://github.com/mikro-orm/mikro-orm/issues/8460)

## [7.2.5](https://github.com/mikro-orm/mikro-orm/compare/v7.2.4...v7.2.5) (2026-10-09)

### Bug Fixes

- **schema:** respect `ignoreRoutines` and `ignoreTriggers` in down migrations ([#8416](https://github.com/mikro-orm/mikro-orm/issues/8416)) ([c28a2ec](https://github.com/mikro-orm/mikro-orm/commit/c28a2ecbbfb17983478d811e7cb533281cb80dff))
- **sql:** match STI subclasses when joining into an STI entity ([#8425](https://github.com/mikro-orm/mikro-orm/issues/8425)) ([74a0ba0](https://github.com/mikro-orm/mikro-orm/commit/74a0ba0f27dc44b09bc16c2943a42a9088201997)), closes [#8424](https://github.com/mikro-orm/mikro-orm/issues/8424)
- **sql:** persist conflicting STI properties via the row subtype's property ([#8423](https://github.com/mikro-orm/mikro-orm/issues/8423)) ([234a84e](https://github.com/mikro-orm/mikro-orm/commit/234a84e82dd72b995abf8dce5e5f64529826cb76))
- **sql:** prioritize formula over convertToJSValueSQL in joined queries ([#8415](https://github.com/mikro-orm/mikro-orm/issues/8415)) ([404f04c](https://github.com/mikro-orm/mikro-orm/commit/404f04ca0e8da920f802ef7cd03c12a1c78392df)), closes [#8414](https://github.com/mikro-orm/mikro-orm/issues/8414)
- **sql:** select formulas of TPT descendants in polymorphic loads ([#8419](https://github.com/mikro-orm/mikro-orm/issues/8419)) ([c65163b](https://github.com/mikro-orm/mikro-orm/commit/c65163b3dbc18ecd37cdc0046aeb4e899bdf78a5))

## [7.2.4](https://github.com/mikro-orm/mikro-orm/compare/v7.2.3...v7.2.4) (2026-10-06)

### Bug Fixes

- **core:** check the version in batch updates ([#8381](https://github.com/mikro-orm/mikro-orm/issues/8381)) ([5156bc4](https://github.com/mikro-orm/mikro-orm/commit/5156bc48e4e66714a4bc434dd46d4e9a47f1d743)), closes [#8380](https://github.com/mikro-orm/mikro-orm/issues/8380)
- **core:** upsert rows with a null unique key without touching unrelated rows ([#8397](https://github.com/mikro-orm/mikro-orm/issues/8397)) ([bb4aa99](https://github.com/mikro-orm/mikro-orm/commit/bb4aa996cc703d72bb4b76c35c7877000d0d6a58)), closes [#8393](https://github.com/mikro-orm/mikro-orm/issues/8393)
- **sqlite:** respect `createForeignKeyConstraints: false` in schema create and update ([#8383](https://github.com/mikro-orm/mikro-orm/issues/8383)) ([656fac7](https://github.com/mikro-orm/mikro-orm/commit/656fac7d48b7853e8cde6d490b19d900ef0876d8)), closes [#8382](https://github.com/mikro-orm/mikro-orm/issues/8382)

## [7.2.3](https://github.com/mikro-orm/mikro-orm/compare/v7.2.2...v7.2.3) (2026-09-30)

### Bug Fixes

- **postgres:** don't restore stale inbound FKs when repartitioning a table ([#8371](https://github.com/mikro-orm/mikro-orm/issues/8371)) ([5c15854](https://github.com/mikro-orm/mikro-orm/commit/5c1585472b6629517ca70b82ea6e45caba6d9eca)), closes [#8369](https://github.com/mikro-orm/mikro-orm/issues/8369)
- **postgres:** drop unique index expressions via `drop index` instead of `drop constraint` ([#8365](https://github.com/mikro-orm/mikro-orm/issues/8365)) ([d798236](https://github.com/mikro-orm/mikro-orm/commit/d7982369e14c4ca81a472604639ae6f531938412)), closes [#8363](https://github.com/mikro-orm/mikro-orm/issues/8363)
- **postgres:** leave list/range partitions not declared in metadata unmanaged ([#8370](https://github.com/mikro-orm/mikro-orm/issues/8370)) ([54d855b](https://github.com/mikro-orm/mikro-orm/commit/54d855b0bc592e880a5bf85872a1230624067fda)), closes [#8362](https://github.com/mikro-orm/mikro-orm/issues/8362)
- **postgres:** normalize double precision casts and `between` in check constraint diffs ([#8366](https://github.com/mikro-orm/mikro-orm/issues/8366)) ([38cb8fc](https://github.com/mikro-orm/mikro-orm/commit/38cb8fc7c5371f0bc792071f4951def6eb771fbd)), closes [#8361](https://github.com/mikro-orm/mikro-orm/issues/8361)
- **postgres:** respect identity options when diffing and rendering columns ([#8351](https://github.com/mikro-orm/mikro-orm/issues/8351)) ([77ad8e3](https://github.com/mikro-orm/mikro-orm/commit/77ad8e3045e2809e0eec4cbca0ab8904290478ff)), closes [#8350](https://github.com/mikro-orm/mikro-orm/issues/8350)
- **sql:** declare the primary key once when replacing it with a new autoincrement column ([#8354](https://github.com/mikro-orm/mikro-orm/issues/8354)) ([5c9dfab](https://github.com/mikro-orm/mikro-orm/commit/5c9dfab4745c46a03c92b800365a2a1ac39857a8))
- **sqlite:** rebuild the table when the primary key is added or changed ([#8356](https://github.com/mikro-orm/mikro-orm/issues/8356)) ([052b83b](https://github.com/mikro-orm/mikro-orm/commit/052b83b0f12bcfa5dc75103e7aa1795645a4d845))
- **sql:** only convert regexps that LIKE can express ([#8367](https://github.com/mikro-orm/mikro-orm/issues/8367)) ([8a6d649](https://github.com/mikro-orm/mikro-orm/commit/8a6d64972400fdae0dfad0ac77e6a29f2910ca1c))
- **sql:** only skip auto-generated enum checks when diffing check constraints ([#8375](https://github.com/mikro-orm/mikro-orm/issues/8375)) ([ceeb1bc](https://github.com/mikro-orm/mikro-orm/commit/ceeb1bc4189ddc10662cfe89be4b21976dfecb7f)), closes [#8374](https://github.com/mikro-orm/mikro-orm/issues/8374)
- **sql:** restore a missing primary key in the schema diff ([#8355](https://github.com/mikro-orm/mikro-orm/issues/8355)) ([a0e4c75](https://github.com/mikro-orm/mikro-orm/commit/a0e4c75abd06d4a95860de3078f4e0c7988b7111))

## [7.2.2](https://github.com/mikro-orm/mikro-orm/compare/v7.2.1...v7.2.2) (2026-09-28)

### Bug Fixes

- **core:** do not mutate the where condition and data passed to the EntityManager ([#8291](https://github.com/mikro-orm/mikro-orm/issues/8291)) ([6b42e5b](https://github.com/mikro-orm/mikro-orm/commit/6b42e5b39af15f9e3fc12ca4e484640ddbd44028)), closes [#8290](https://github.com/mikro-orm/mikro-orm/issues/8290)
- **core:** handle primary key values and objects in polymorphic and relation conditions ([#8329](https://github.com/mikro-orm/mikro-orm/issues/8329)) ([cc54e42](https://github.com/mikro-orm/mikro-orm/commit/cc54e4286a168e2b9a107133d9fc56c565be8f4e)), closes [#8328](https://github.com/mikro-orm/mikro-orm/issues/8328)
- **core:** keep entity identity for relations using `targetKey` ([#8323](https://github.com/mikro-orm/mikro-orm/issues/8323)) ([10c73e3](https://github.com/mikro-orm/mikro-orm/commit/10c73e36a57f664fd199a1ba583778523ace8da3)), closes [#8322](https://github.com/mikro-orm/mikro-orm/issues/8322)
- **mssql:** handle OUTPUT results on tables with triggers ([#8295](https://github.com/mikro-orm/mikro-orm/issues/8295)) ([22a1b66](https://github.com/mikro-orm/mikro-orm/commit/22a1b661d64c03a22e53b46c69867cb18d35b589))
- **mssql:** preserve columns from heterogeneous upsert inputs ([#8296](https://github.com/mikro-orm/mikro-orm/issues/8296)) ([ed463e5](https://github.com/mikro-orm/mikro-orm/commit/ed463e5751c65fc229062bd044786f0f1251a6d4))
- **sql:** apply target filters when populating polymorphic relations ([#8330](https://github.com/mikro-orm/mikro-orm/issues/8330)) ([3338cab](https://github.com/mikro-orm/mikro-orm/commit/3338cab2081b9db7e6fc735144727742a3e9da7d))
- **sql:** do not convert custom types twice in `em.countBy()` ([#8342](https://github.com/mikro-orm/mikro-orm/issues/8342)) ([f2f19f9](https://github.com/mikro-orm/mikro-orm/commit/f2f19f9c037ac6fe4bb081a4851eb27b4d4fad8f)), closes [#8341](https://github.com/mikro-orm/mikro-orm/issues/8341)
- **sql:** do not treat persisted properties as virtual in paginated orderBy ([#8309](https://github.com/mikro-orm/mikro-orm/issues/8309)) ([6e765dd](https://github.com/mikro-orm/mikro-orm/commit/6e765ddaf29537ddc2bd19bc961c0a20b8b33525)), closes [#8308](https://github.com/mikro-orm/mikro-orm/issues/8308)
- **sql:** handle STI subtypes with conflicting property columns and types ([#8340](https://github.com/mikro-orm/mikro-orm/issues/8340)) ([cbf93e0](https://github.com/mikro-orm/mikro-orm/commit/cbf93e08b7a71d3a083509030fb23ebd03e74dca))
- **sql:** keep halfvec and sparsevec dimensions during postgres introspection ([#8315](https://github.com/mikro-orm/mikro-orm/issues/8315)) ([59d3633](https://github.com/mikro-orm/mikro-orm/commit/59d3633ab9b5a90d33745decaf52a3aa3e694177)), closes [#5739](https://github.com/mikro-orm/mikro-orm/issues/5739)
- **sql:** keep rows when ordering by polymorphic relation targets ([#8334](https://github.com/mikro-orm/mikro-orm/issues/8334)) ([b609860](https://github.com/mikro-orm/mikro-orm/commit/b60986026636b83884b09461c5e10eba7bfff99d))
- **sql:** resolve embedded formulas in partial field selections ([#8301](https://github.com/mikro-orm/mikro-orm/issues/8301)) ([3fa975a](https://github.com/mikro-orm/mikro-orm/commit/3fa975acbd0557989f05d293e1327cb976b0749c))
- **sql:** resolve inline embeddable columns that shadow the property name ([#8293](https://github.com/mikro-orm/mikro-orm/issues/8293)) ([7042e34](https://github.com/mikro-orm/mikro-orm/commit/7042e34c40761675cf4e2cb67fcb19c76733a0fc)), closes [#8292](https://github.com/mikro-orm/mikro-orm/issues/8292)
- **sql:** respect `distinct()` and `distinctOn()` in `qb.getCount()` ([#8312](https://github.com/mikro-orm/mikro-orm/issues/8312)) ([00da4bd](https://github.com/mikro-orm/mikro-orm/commit/00da4bd0e27a0fcbf2306fa7850f5624815b88a5)), closes [#8311](https://github.com/mikro-orm/mikro-orm/issues/8311)
- **sql:** respect property returning hints on updates and upserts ([#8299](https://github.com/mikro-orm/mikro-orm/issues/8299)) ([4cb1ce3](https://github.com/mikro-orm/mikro-orm/commit/4cb1ce31f60f7a225b5462edf9db9975a8ca356a))

### Performance Improvements

- **sql:** cache kysely result maps and table name lookups ([#8337](https://github.com/mikro-orm/mikro-orm/issues/8337)) ([814aa8f](https://github.com/mikro-orm/mikro-orm/commit/814aa8f3adff3fc01a09c31b0de5d50b43895f8e)), closes [#8336](https://github.com/mikro-orm/mikro-orm/issues/8336)

## [7.2.1](https://github.com/mikro-orm/mikro-orm/compare/v7.2.0...v7.2.1) (2026-09-19)

### Bug Fixes

- **sql:** do not emit returning clause inside the update sub-query ([#8283](https://github.com/mikro-orm/mikro-orm/issues/8283)) ([60b556a](https://github.com/mikro-orm/mikro-orm/commit/60b556a12a394e1cbfcc113e902ba419cca648d9)), closes [#8282](https://github.com/mikro-orm/mikro-orm/issues/8282)
- **sql:** preserve filtered many-to-many references ([#8273](https://github.com/mikro-orm/mikro-orm/issues/8273)) ([c7a9f49](https://github.com/mikro-orm/mikro-orm/commit/c7a9f49573952606cbec7e99b08aa101dd01e5b9))
- **sql:** respect property returning hints on inserts ([#8277](https://github.com/mikro-orm/mikro-orm/issues/8277)) ([231ac16](https://github.com/mikro-orm/mikro-orm/commit/231ac16cf3e5ac86ea1bc344a1ea473ac81481ae))
- **sql:** select inline embeddable columns once when populating via joins ([#8272](https://github.com/mikro-orm/mikro-orm/issues/8272)) ([0ec88a2](https://github.com/mikro-orm/mikro-orm/commit/0ec88a2c9276453151958fe2ce6444d913ebe635)), closes [#8271](https://github.com/mikro-orm/mikro-orm/issues/8271)

### Features

- **sql:** support read-replica routing in em.execute ([#8262](https://github.com/mikro-orm/mikro-orm/issues/8262)) ([b164e20](https://github.com/mikro-orm/mikro-orm/commit/b164e20c682de6eb341f391668041a6425383eb1))

# [7.2.0](https://github.com/mikro-orm/mikro-orm/compare/v7.1.15...v7.2.0) (2026-09-07)

### Bug Fixes

- **core:** follow the platform's own null ordering in cursor pagination ([7d1b174](https://github.com/mikro-orm/mikro-orm/commit/7d1b174d01f4c76710c46b2e075f12b6c3290151))
- **core:** preserve nested populate filters across loading strategies ([#8243](https://github.com/mikro-orm/mikro-orm/issues/8243)) ([5b5fd36](https://github.com/mikro-orm/mikro-orm/commit/5b5fd36ec39c9a4439f717ef7dcdb015e259768e))

### Features

- **core:** add `getNativeClient()` to access the underlying database client ([#8148](https://github.com/mikro-orm/mikro-orm/issues/8148)) ([27634ad](https://github.com/mikro-orm/mikro-orm/commit/27634adcf8c826c1bea3eb60cc62829567e23322)), closes [#8146](https://github.com/mikro-orm/mikro-orm/issues/8146)
- **core:** add `through` option for read-only to-one relations resolved via subquery ([#8239](https://github.com/mikro-orm/mikro-orm/issues/8239)) ([5e621e0](https://github.com/mikro-orm/mikro-orm/commit/5e621e03760dfb0e6c2d0a3aaf5c396ed5e482ac)), closes [#8238](https://github.com/mikro-orm/mikro-orm/issues/8238)
- **core:** add native support for row level security ([#7984](https://github.com/mikro-orm/mikro-orm/issues/7984)) ([8336552](https://github.com/mikro-orm/mikro-orm/commit/8336552026ffe1125fa0e8f9ab1a3a0632a56982)), closes [#6137](https://github.com/mikro-orm/mikro-orm/issues/6137) [#6413](https://github.com/mikro-orm/mikro-orm/issues/6413) [#6493](https://github.com/mikro-orm/mikro-orm/issues/6493) [#6493](https://github.com/mikro-orm/mikro-orm/issues/6493)
- **core:** support named parameters in `em.execute()` ([#8173](https://github.com/mikro-orm/mikro-orm/issues/8173)) ([17788fc](https://github.com/mikro-orm/mikro-orm/commit/17788fc5e0fe960173cd09e6ec45d1f2965a453a)), closes [#8093](https://github.com/mikro-orm/mikro-orm/issues/8093)
- **mongo:** add `$all` query operator support ([#7931](https://github.com/mikro-orm/mikro-orm/issues/7931)) ([a8fb833](https://github.com/mikro-orm/mikro-orm/commit/a8fb833d4aa08ef1e0d00253b2eeb6c96f80fc7c))
- **sql:** support the `$all` operator on collection properties ([#8248](https://github.com/mikro-orm/mikro-orm/issues/8248)) ([c987f8a](https://github.com/mikro-orm/mikro-orm/commit/c987f8a52f7555b320412783dda8bc378acd4f7a)), closes [#7931](https://github.com/mikro-orm/mikro-orm/issues/7931)

## [7.1.15](https://github.com/mikro-orm/mikro-orm/compare/v7.1.14...v7.1.15) (2026-09-03)

### Bug Fixes

- **core:** apply TPT concurrency check only to the table that declares it ([#8228](https://github.com/mikro-orm/mikro-orm/issues/8228)) ([9d47084](https://github.com/mikro-orm/mikro-orm/commit/9d47084ed0c64487431a1ee1e34f9529bc413257)), closes [#8227](https://github.com/mikro-orm/mikro-orm/issues/8227) [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226) [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226)
- **core:** apply TPT version property only to the table that declares it ([#8227](https://github.com/mikro-orm/mikro-orm/issues/8227)) ([8ee0365](https://github.com/mikro-orm/mikro-orm/commit/8ee036519466e500c953a4fa96ec53d2fde900e2)), closes [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226)
- **core:** support polymorphic relations inside embeddables ([#8219](https://github.com/mikro-orm/mikro-orm/issues/8219)) ([69ed8f8](https://github.com/mikro-orm/mikro-orm/commit/69ed8f816e887067d1ea8de4c3d894b7751b1056)), closes [#8218](https://github.com/mikro-orm/mikro-orm/issues/8218) [#8217](https://github.com/mikro-orm/mikro-orm/issues/8217)
- **sql:** join TPT parent tables for relations targeting a sub-class ([#8233](https://github.com/mikro-orm/mikro-orm/issues/8233)) ([a7e1521](https://github.com/mikro-orm/mikro-orm/commit/a7e1521d7f808e8af9311a29d0a2c2da51045797)), closes [#8231](https://github.com/mikro-orm/mikro-orm/issues/8231)
- **sql:** keep relation filters within their own join branch ([#8212](https://github.com/mikro-orm/mikro-orm/issues/8212)) ([d5feeff](https://github.com/mikro-orm/mikro-orm/commit/d5feeffefd690e998d45753cbd5e97a9d1dcc133)), closes [#8210](https://github.com/mikro-orm/mikro-orm/issues/8210)
- **sql:** prevent endless loop when entity filters form a relation cycle ([#8213](https://github.com/mikro-orm/mikro-orm/issues/8213)) ([f30ead9](https://github.com/mikro-orm/mikro-orm/commit/f30ead943a06612d41c9c38edf3ff33d3c018fc8)), closes [#8211](https://github.com/mikro-orm/mikro-orm/issues/8211)
- **sql:** support upsert for TPT entities ([#8229](https://github.com/mikro-orm/mikro-orm/issues/8229)) ([eafda32](https://github.com/mikro-orm/mikro-orm/commit/eafda3243dafba02d79e743b1548bd7077c1a900)), closes [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226) [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226)

## [7.1.14](https://github.com/mikro-orm/mikro-orm/compare/v7.1.13...v7.1.14) (2026-08-26)

### Bug Fixes

- **core:** respect explicit join alias in JSON property conditions ([#8195](https://github.com/mikro-orm/mikro-orm/issues/8195)) ([16a147c](https://github.com/mikro-orm/mikro-orm/commit/16a147c16c86727ff36470c96086a443aa0e3e70)), closes [#8192](https://github.com/mikro-orm/mikro-orm/issues/8192)
- **postgres:** strip array-typed casts cleanly when recovering check constraints ([#8198](https://github.com/mikro-orm/mikro-orm/issues/8198)) ([2b3d9c3](https://github.com/mikro-orm/mikro-orm/commit/2b3d9c33f2d805d827af44771ea34a7691cbf240)), closes [#8197](https://github.com/mikro-orm/mikro-orm/issues/8197)
- **sql:** keep row-value tuples in `$in` on a `raw()` key ([#8202](https://github.com/mikro-orm/mikro-orm/issues/8202)) ([7c2e382](https://github.com/mikro-orm/mikro-orm/commit/7c2e38250cc51845fe1bfe432b0ced8995f9c95b))
- **sql:** skip trigger diff when only one side uses `expression` ([#8191](https://github.com/mikro-orm/mikro-orm/issues/8191)) ([e486d39](https://github.com/mikro-orm/mikro-orm/commit/e486d39daf8f2ff8a0becd7756339e03adef5def)), closes [#8190](https://github.com/mikro-orm/mikro-orm/issues/8190)

## [7.1.13](https://github.com/mikro-orm/mikro-orm/compare/v7.1.12...v7.1.13) (2026-08-20)

### Bug Fixes

- **core:** keep `$or` conditions intact when populating to-many relations ([#8181](https://github.com/mikro-orm/mikro-orm/issues/8181)) ([026bd8b](https://github.com/mikro-orm/mikro-orm/commit/026bd8b30e131879bed281dc1b008ce2c7899aa4)), closes [#8176](https://github.com/mikro-orm/mikro-orm/issues/8176) [#8180](https://github.com/mikro-orm/mikro-orm/issues/8180)
- **core:** keep `$or` conditions intact when populating to-one relations ([#8176](https://github.com/mikro-orm/mikro-orm/issues/8176)) ([3776fe5](https://github.com/mikro-orm/mikro-orm/commit/3776fe59d53f2b1253263389c014bb6da8425311)), closes [#1882](https://github.com/mikro-orm/mikro-orm/issues/1882) [#6658](https://github.com/mikro-orm/mikro-orm/issues/6658) [#8175](https://github.com/mikro-orm/mikro-orm/issues/8175)
- **core:** respect `connectionType` option in `em.countBy()` ([#8188](https://github.com/mikro-orm/mikro-orm/issues/8188)) ([9e8e3bd](https://github.com/mikro-orm/mikro-orm/commit/9e8e3bdd84ee7f4f16be1dbfbaa1f7ff7047e996)), closes [#8187](https://github.com/mikro-orm/mikro-orm/issues/8187)
- **query-builder:** keep filter `$or` intact when it spans joined to-one relations ([#8182](https://github.com/mikro-orm/mikro-orm/issues/8182)) ([3baa862](https://github.com/mikro-orm/mikro-orm/commit/3baa8620761ca85a780dffbbf26b3d5bcc01a186)), closes [#8176](https://github.com/mikro-orm/mikro-orm/issues/8176) [#8176](https://github.com/mikro-orm/mikro-orm/issues/8176) [#8179](https://github.com/mikro-orm/mikro-orm/issues/8179)
- **sql:** convert custom type values in kysely where clauses ([#8189](https://github.com/mikro-orm/mikro-orm/issues/8189)) ([f81cef2](https://github.com/mikro-orm/mikro-orm/commit/f81cef2fef8c48904d8786e81ecc3863ffe57438))

## [7.1.12](https://github.com/mikro-orm/mikro-orm/compare/v7.1.11...v7.1.12) (2026-08-17)

### Bug Fixes

- **core:** do not mutate the options object provided by the caller ([#8144](https://github.com/mikro-orm/mikro-orm/issues/8144)) ([bc60f44](https://github.com/mikro-orm/mikro-orm/commit/bc60f44be58275efd401b792a4f7bfe7d10a0a28)), closes [#8143](https://github.com/mikro-orm/mikro-orm/issues/8143)
- **postgres:** emit and diff the index access method ([#8126](https://github.com/mikro-orm/mikro-orm/issues/8126)) ([94d57e8](https://github.com/mikro-orm/mikro-orm/commit/94d57e8ad000eed93dd805a7d8531a784d55ef87)), closes [#8124](https://github.com/mikro-orm/mikro-orm/issues/8124)
- **postgres:** flatten dollar-quoted bodies in raw trigger and routine DDL ([#8142](https://github.com/mikro-orm/mikro-orm/issues/8142)) ([5835d84](https://github.com/mikro-orm/mikro-orm/commit/5835d84c93b3115226b6231cad7ec5e7729a73d8)), closes [#8063](https://github.com/mikro-orm/mikro-orm/issues/8063) [#8062](https://github.com/mikro-orm/mikro-orm/issues/8062) [#8140](https://github.com/mikro-orm/mikro-orm/issues/8140)
- **postgres:** keep parens balanced when stripping casts from introspected checks ([#8125](https://github.com/mikro-orm/mikro-orm/issues/8125)) ([93bf909](https://github.com/mikro-orm/mikro-orm/commit/93bf90930cf52f376ebd363e489fb9183886a71c)), closes [#8123](https://github.com/mikro-orm/mikro-orm/issues/8123)
- **query-builder:** allow alias-prefixed keys in nested `$and`/`$or` groups ([#8147](https://github.com/mikro-orm/mikro-orm/issues/8147)) ([ac7cc91](https://github.com/mikro-orm/mikro-orm/commit/ac7cc919ba044241783b2545a9490b347614a88d)), closes [#8145](https://github.com/mikro-orm/mikro-orm/issues/8145)
- **schema:** create foreign keys of new tables after altering existing ones ([#8151](https://github.com/mikro-orm/mikro-orm/issues/8151)) ([96ec0fa](https://github.com/mikro-orm/mikro-orm/commit/96ec0fae03f906e08c9a129569603e226618b8af)), closes [#8141](https://github.com/mikro-orm/mikro-orm/issues/8141)
- **sql:** compare quoted decimal defaults numerically ([#8132](https://github.com/mikro-orm/mikro-orm/issues/8132)) ([2776140](https://github.com/mikro-orm/mikro-orm/commit/27761407b2ff8a8a87ed0bf9b13286bc812bd455)), closes [#8131](https://github.com/mikro-orm/mikro-orm/issues/8131)
- **sql:** resolve TPT parent alias in JSON property conditions ([#8163](https://github.com/mikro-orm/mikro-orm/issues/8163)) ([fec54ef](https://github.com/mikro-orm/mikro-orm/commit/fec54ef0c3480c48bcb4fec5a2d841cfef9f1af5)), closes [#8162](https://github.com/mikro-orm/mikro-orm/issues/8162)
- **sql:** support joining a table or CTE by name via sql.ref() ([#8161](https://github.com/mikro-orm/mikro-orm/issues/8161)) ([45d67be](https://github.com/mikro-orm/mikro-orm/commit/45d67bed10fb371dbbf3a266038b9b1eabf0c050)), closes [#8157](https://github.com/mikro-orm/mikro-orm/issues/8157)

## [7.1.11](https://github.com/mikro-orm/mikro-orm/compare/v7.1.10...v7.1.11) (2026-08-06)

### Bug Fixes

- **entity-generator:** emit check constraints in generated entities ([#8121](https://github.com/mikro-orm/mikro-orm/issues/8121)) ([5f56d24](https://github.com/mikro-orm/mikro-orm/commit/5f56d24e84e96b6ffa9ebde0255ec7a029e0b278)), closes [#8114](https://github.com/mikro-orm/mikro-orm/issues/8114)
- **entity-generator:** keep index column order when columns map to relations ([#8119](https://github.com/mikro-orm/mikro-orm/issues/8119)) ([c3c0601](https://github.com/mikro-orm/mikro-orm/commit/c3c06010d1af4097d21470293f962aa7a1bb498f)), closes [#8116](https://github.com/mikro-orm/mikro-orm/issues/8116)
- **entity-generator:** preserve advanced options of single-column indexes ([#8122](https://github.com/mikro-orm/mikro-orm/issues/8122)) ([e589ed4](https://github.com/mikro-orm/mikro-orm/commit/e589ed425d64bad01212a2f141be579a45ed9cab)), closes [#8118](https://github.com/mikro-orm/mikro-orm/issues/8118) [#8118](https://github.com/mikro-orm/mikro-orm/issues/8118)
- **entity-generator:** preserve the where clause of partial indexes ([#8118](https://github.com/mikro-orm/mikro-orm/issues/8118)) ([fdaa9a8](https://github.com/mikro-orm/mikro-orm/commit/fdaa9a88a09ee8b316a4d74ca816a63b54e4ab3a)), closes [#8115](https://github.com/mikro-orm/mikro-orm/issues/8115)
- **sql:** infer columns with a default value as kysely `Generated` ([#8117](https://github.com/mikro-orm/mikro-orm/issues/8117)) ([29f074f](https://github.com/mikro-orm/mikro-orm/commit/29f074f26dcd0390f2c138a59d253cdb36e3319d)), closes [#8113](https://github.com/mikro-orm/mikro-orm/issues/8113)

## [7.1.10](https://github.com/mikro-orm/mikro-orm/compare/v7.1.9...v7.1.10) (2026-08-04)

### Bug Fixes

- **core:** prevent hash collisions for nested composite keys ([#8088](https://github.com/mikro-orm/mikro-orm/issues/8088)) ([7fef7ee](https://github.com/mikro-orm/mikro-orm/commit/7fef7ee9a4adaebb85318314fbd9aba7443c079c))
- **mssql:** support predictable primary key names ([#8095](https://github.com/mikro-orm/mikro-orm/issues/8095)) ([b16daec](https://github.com/mikro-orm/mikro-orm/commit/b16daec207a72e4a922d511d13fecb172dfdd957))
- **sql:** nest joins referenced by `on` conditions instead of only newly added ones ([#8101](https://github.com/mikro-orm/mikro-orm/issues/8101)) ([d137965](https://github.com/mikro-orm/mikro-orm/commit/d137965922932b9ba6ffc6b52083fb79e4f5fde3)), closes [#8100](https://github.com/mikro-orm/mikro-orm/issues/8100) [7681/#8091](https://github.com/mikro-orm/mikro-orm/issues/8091) [#8100](https://github.com/mikro-orm/mikro-orm/issues/8100) [#8099](https://github.com/mikro-orm/mikro-orm/issues/8099)
- **sql:** prevent forward join alias references when applying joined filters ([#8091](https://github.com/mikro-orm/mikro-orm/issues/8091)) ([8388010](https://github.com/mikro-orm/mikro-orm/commit/83880104c3544be02ba00649f8078c5405db61a4)), closes [#7681](https://github.com/mikro-orm/mikro-orm/issues/7681) [#8090](https://github.com/mikro-orm/mikro-orm/issues/8090)
- **sql:** yield all rows merged from the final batch when streaming ([#8089](https://github.com/mikro-orm/mikro-orm/issues/8089)) ([989690a](https://github.com/mikro-orm/mikro-orm/commit/989690a2d2e5fcfe326972fb4d9531b2cb6c4853)), closes [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078)

## [7.1.9](https://github.com/mikro-orm/mikro-orm/compare/v7.1.8...v7.1.9) (2026-07-30)

### Bug Fixes

- **core:** fix batch updates when the whole primary key is one relation ([#8065](https://github.com/mikro-orm/mikro-orm/issues/8065)) ([aeefa5e](https://github.com/mikro-orm/mikro-orm/commit/aeefa5e90577fa24081a64f9f8ef55d1edbf8bd2))
- **core:** support mixed STI child types in batch updates ([#8057](https://github.com/mikro-orm/mikro-orm/issues/8057)) ([f6e5fd4](https://github.com/mikro-orm/mikro-orm/commit/f6e5fd4fac3c5b62d75ea74838c2108b1b7f126f))
- **libsql:** stop recycling local connections every 10 seconds ([#8050](https://github.com/mikro-orm/mikro-orm/issues/8050)) ([bd2a1cf](https://github.com/mikro-orm/mikro-orm/commit/bd2a1cf06d8d0f4823e19c5d6670a8e2be837c24))
- **mssql:** execute `create trigger` in its own query batch ([#8072](https://github.com/mikro-orm/mikro-orm/issues/8072)) ([5d0420e](https://github.com/mikro-orm/mikro-orm/commit/5d0420edebc27454c09bba22ea7baf637d7c70e0))
- **sql:** apply column comment changes in a single schema update pass ([#8077](https://github.com/mikro-orm/mikro-orm/issues/8077)) ([c48a435](https://github.com/mikro-orm/mikro-orm/commit/c48a435d33113d66db53adf0ae9ff8c5e87c346b))
- **sql:** apply query cancellation strategies inside transactions ([#8067](https://github.com/mikro-orm/mikro-orm/issues/8067)) ([11525e3](https://github.com/mikro-orm/mikro-orm/commit/11525e36bb0d3f13921059d64fe1c5ffe4125c36))
- **sql:** compile an empty `$or` to an always-false predicate ([#8054](https://github.com/mikro-orm/mikro-orm/issues/8054)) ([0578108](https://github.com/mikro-orm/mikro-orm/commit/057810881d2151355770a2782bb08bd136c80209))
- **sql:** emit valid SQL for negated and empty condition groups ([#8060](https://github.com/mikro-orm/mikro-orm/issues/8060)) ([905286b](https://github.com/mikro-orm/mikro-orm/commit/905286b53a4d9234a81f871d1c510e77c8c67e2e))
- **sql:** include composite FK values in the pivot row hash ([#8082](https://github.com/mikro-orm/mikro-orm/issues/8082)) ([f2d5a89](https://github.com/mikro-orm/mikro-orm/commit/f2d5a896531a35a0b2a0b361047322fa06ab38bb)), closes [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078) [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078)
- **sql:** keep multi line comments intact when grouping schema DDL ([#8079](https://github.com/mikro-orm/mikro-orm/issues/8079)) ([b74e332](https://github.com/mikro-orm/mikro-orm/commit/b74e33218f3961e90064e720556f24e4291eead3))
- **sql:** keep multi line trigger bodies stable across schema updates ([#8074](https://github.com/mikro-orm/mikro-orm/issues/8074)) ([165ff59](https://github.com/mikro-orm/mikro-orm/commit/165ff591ff4233457f713a74267e173e2c1f5b8f))
- **sql:** keep pivot rows distinct when the fixed order column is not unique ([#8078](https://github.com/mikro-orm/mikro-orm/issues/8078)) ([63a2c83](https://github.com/mikro-orm/mikro-orm/commit/63a2c8338d6b89c916cd2de5c18d7075fefcf51a)), closes [#8075](https://github.com/mikro-orm/mikro-orm/issues/8075)
- **sql:** keep polymorphic pivot rows distinct when the fixed order column is not unique ([#8085](https://github.com/mikro-orm/mikro-orm/issues/8085)) ([20734f7](https://github.com/mikro-orm/mikro-orm/commit/20734f799da2ae784f911ec81bf9e2fce023c6d1)), closes [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078)
- **sql:** keep the original error when the rollback of a failed transaction also fails ([#8068](https://github.com/mikro-orm/mikro-orm/issues/8068)) ([7663639](https://github.com/mikro-orm/mikro-orm/commit/76636397bdff8167c1a1e8ea67d721c553a6976b))
- **sql:** load M:N collections of owners with a nested composite PK ([#8080](https://github.com/mikro-orm/mikro-orm/issues/8080)) ([d4a5a33](https://github.com/mikro-orm/mikro-orm/commit/d4a5a33a2c3205c73ee23b96c96833d70dcc3045))
- **sql:** load the owner side of a polymorphic M:N pivot shared by owners of different PK arity ([#8084](https://github.com/mikro-orm/mikro-orm/issues/8084)) ([6fbdcc4](https://github.com/mikro-orm/mikro-orm/commit/6fbdcc4a2bf24785bec9ff6c1a0d0305ea65e013)), closes [#8081](https://github.com/mikro-orm/mikro-orm/issues/8081)
- **sql:** load the owner side of a polymorphic M:N with a composite PK owner ([#8081](https://github.com/mikro-orm/mikro-orm/issues/8081)) ([a38cca5](https://github.com/mikro-orm/mikro-orm/commit/a38cca50297083df5847cccd620e7f3c62583262)), closes [#8080](https://github.com/mikro-orm/mikro-orm/issues/8080)
- **sql:** normalize implicit aggregate aliases and multi word casts ([#8058](https://github.com/mikro-orm/mikro-orm/issues/8058)) ([e90c141](https://github.com/mikro-orm/mikro-orm/commit/e90c14175f5f05509d2e028882c80f0eddd24fb3)), closes [#8055](https://github.com/mikro-orm/mikro-orm/issues/8055)
- **sql:** normalize trigger bodies when generating DDL ([#8063](https://github.com/mikro-orm/mikro-orm/issues/8063)) ([32da92f](https://github.com/mikro-orm/mikro-orm/commit/32da92ff4f0d1af47db62a30e82cc4a0d6117839)), closes [#8061](https://github.com/mikro-orm/mikro-orm/issues/8061)
- **sql:** pass a flat PK array when persisting M:N of a composite PK owner ([#8073](https://github.com/mikro-orm/mikro-orm/issues/8073)) ([f88d567](https://github.com/mikro-orm/mikro-orm/commit/f88d567f645a7a19e2848d2c4516b74594e3a08c))

## [7.1.8](https://github.com/mikro-orm/mikro-orm/compare/v7.1.7...v7.1.8) (2026-07-28)

### Bug Fixes

- **sql:** do not apply collection `where` of non-joined nested relations ([#8030](https://github.com/mikro-orm/mikro-orm/issues/8030)) ([f3d48d8](https://github.com/mikro-orm/mikro-orm/commit/f3d48d89ccb50da48039e37c2865586e830fae60)), closes [#8022](https://github.com/mikro-orm/mikro-orm/issues/8022)
- **sql:** order introspection queries so generated schema diffs are stable ([#8031](https://github.com/mikro-orm/mikro-orm/issues/8031)) ([25d956b](https://github.com/mikro-orm/mikro-orm/commit/25d956b3284ff40e3d7c5fd2bf527f5521f5d2ae))
- **sql:** preserve query builder field types across joins and CTEs ([#8005](https://github.com/mikro-orm/mikro-orm/issues/8005)) ([b8a5bea](https://github.com/mikro-orm/mikro-orm/commit/b8a5bea56b5786917d83eab6f31304d243283515))

## [7.1.7](https://github.com/mikro-orm/mikro-orm/compare/v7.1.6...v7.1.7) (2026-07-17)

### Bug Fixes

- **postgres:** make check introspection columnName deterministic ([#7992](https://github.com/mikro-orm/mikro-orm/issues/7992)) ([ab14f97](https://github.com/mikro-orm/mikro-orm/commit/ab14f9767a6bd1fe9347d5722f51515c997855e8)), closes [#7991](https://github.com/mikro-orm/mikro-orm/issues/7991)
- **sql:** validate order by direction against known values ([#7996](https://github.com/mikro-orm/mikro-orm/issues/7996)) ([3aba926](https://github.com/mikro-orm/mikro-orm/commit/3aba926fd07156f5e1ebf06294fd77ee1215bad5))

## [7.1.6](https://github.com/mikro-orm/mikro-orm/compare/v7.1.5...v7.1.6) (2026-07-13)

### Bug Fixes

- **mysql:** treat (current_date) and curdate() date defaults as equal ([#7956](https://github.com/mikro-orm/mikro-orm/issues/7956)) ([441eaa1](https://github.com/mikro-orm/mikro-orm/commit/441eaa110aeeb0920bb6ac40854802ab9ee7b78b))
- **sql:** avoid phantom changeset for inline embeddable loaded via joined strategy ([#7971](https://github.com/mikro-orm/mikro-orm/issues/7971)) ([9c7612a](https://github.com/mikro-orm/mikro-orm/commit/9c7612afd371964d55d01e741bb058137ca331b8)), closes [#7954](https://github.com/mikro-orm/mikro-orm/issues/7954)
- **sql:** do not propagate TPT parent check constraints to child tables ([#7944](https://github.com/mikro-orm/mikro-orm/issues/7944)) ([0f34374](https://github.com/mikro-orm/mikro-orm/commit/0f34374914211ade1ccb60acd2e01b46fb96fe99)), closes [#7714](https://github.com/mikro-orm/mikro-orm/issues/7714) [#7935](https://github.com/mikro-orm/mikro-orm/issues/7935)
- **sql:** expose columns inherited via `extends` in `getKysely()` table type ([#7938](https://github.com/mikro-orm/mikro-orm/issues/7938)) ([ebaa2be](https://github.com/mikro-orm/mikro-orm/commit/ebaa2be3428bee4d269f51154ab11bfc16ae5656)), closes [#7937](https://github.com/mikro-orm/mikro-orm/issues/7937)
- **sql:** infer array columns as arrays in Kysely table types ([#7972](https://github.com/mikro-orm/mikro-orm/issues/7972)) ([2b79554](https://github.com/mikro-orm/mikro-orm/commit/2b79554009180f247331218a8cab9480e71dd19c)), closes [#7967](https://github.com/mikro-orm/mikro-orm/issues/7967)
- **sql:** keep non-lazy `@Formula` out of partial-index predicate rendering ([#7947](https://github.com/mikro-orm/mikro-orm/issues/7947)) ([368123d](https://github.com/mikro-orm/mikro-orm/commit/368123d8b05f3ae9ccaa0cbd4c7811b46570d6a9)), closes [#7946](https://github.com/mikro-orm/mikro-orm/issues/7946)
- **sql:** keep nullable relation FK columns nullable in class-based Kysely inference ([#7965](https://github.com/mikro-orm/mikro-orm/issues/7965)) ([fde9258](https://github.com/mikro-orm/mikro-orm/commit/fde9258bedf8315a4f842b776241eeb8b50295a0)), closes [#7962](https://github.com/mikro-orm/mikro-orm/issues/7962)
- **sql:** stop schema diff churning on generated columns with underscore literals ([#7955](https://github.com/mikro-orm/mikro-orm/issues/7955)) ([6c9f0a6](https://github.com/mikro-orm/mikro-orm/commit/6c9f0a6598a6bcd4f6d34b62242494199c7407a4))
- **sql:** support orderBy on persist(false) virtual fields with pagination ([#7979](https://github.com/mikro-orm/mikro-orm/issues/7979)) ([0454aea](https://github.com/mikro-orm/mikro-orm/commit/0454aea6509e4faac83a5280d7325904f62a917f)), closes [#7932](https://github.com/mikro-orm/mikro-orm/issues/7932)

## [7.1.5](https://github.com/mikro-orm/mikro-orm/compare/v7.1.4...v7.1.5) (2026-06-26)

### Bug Fixes

- **core:** apply populateOrderBy to select-in relations without leaking into M:N pivots ([#7915](https://github.com/mikro-orm/mikro-orm/issues/7915)) ([03bb827](https://github.com/mikro-orm/mikro-orm/commit/03bb8271624185da140a4b34acbe5d52885b400e)), closes [#7910](https://github.com/mikro-orm/mikro-orm/issues/7910)
- **core:** skip view entities in schema.clear() ([#7880](https://github.com/mikro-orm/mikro-orm/issues/7880)) ([3b762fe](https://github.com/mikro-orm/mikro-orm/commit/3b762fe0bb82d45f1838355e17c3d553ea7c19d4)), closes [#7874](https://github.com/mikro-orm/mikro-orm/issues/7874)
- **postgres:** handle stored routines with unnamed parameters ([#7917](https://github.com/mikro-orm/mikro-orm/issues/7917)) ([6302833](https://github.com/mikro-orm/mikro-orm/commit/6302833dab3489ceb3459d8e9af9561a5670885e)), closes [#7905](https://github.com/mikro-orm/mikro-orm/issues/7905)
- **sql:** derive bulk insert columns from all rows, not just the first ([#7884](https://github.com/mikro-orm/mikro-orm/issues/7884)) ([4abfb52](https://github.com/mikro-orm/mikro-orm/commit/4abfb52dce8559090c3bbb9b1a34e690874895c4)), closes [#7871](https://github.com/mikro-orm/mikro-orm/issues/7871)
- **sql:** keep nested collection populateOrderBy by a to-one relation field under joined strategy ([#7916](https://github.com/mikro-orm/mikro-orm/issues/7916)) ([e81d01b](https://github.com/mikro-orm/mikro-orm/commit/e81d01bf639a29d75e5dfc27ea6a663e86b39098)), closes [#7911](https://github.com/mikro-orm/mikro-orm/issues/7911)
- **sql:** resolve target entity schema in nested collection operators ([#7895](https://github.com/mikro-orm/mikro-orm/issues/7895)) ([5be97fb](https://github.com/mikro-orm/mikro-orm/commit/5be97fb7ca11910582369d533df838e5031d1ef0)), closes [#7894](https://github.com/mikro-orm/mikro-orm/issues/7894)
- **sql:** serialize array operators as a single literal in JOIN-ON conditions ([#7900](https://github.com/mikro-orm/mikro-orm/issues/7900)) ([c938c7a](https://github.com/mikro-orm/mikro-orm/commit/c938c7ad229a50330d60f3e06f79ba781808d519)), closes [#7899](https://github.com/mikro-orm/mikro-orm/issues/7899)
- **sql:** strip comments from view definitions in schema generator ([#7883](https://github.com/mikro-orm/mikro-orm/issues/7883)) ([d56826b](https://github.com/mikro-orm/mikro-orm/commit/d56826b2fdd754ff197d35f9f7b4ffee24e364c6)), closes [#7875](https://github.com/mikro-orm/mikro-orm/issues/7875)

## [7.1.4](https://github.com/mikro-orm/mikro-orm/compare/v7.1.3...v7.1.4) (2026-06-06)

### Bug Fixes

- **core:** populate polymorphic embedded arrays loaded via a relation ([#7846](https://github.com/mikro-orm/mikro-orm/issues/7846)) ([18f9b58](https://github.com/mikro-orm/mikro-orm/commit/18f9b58225e2e6c26adec0f81dbb59c5500f1ff7)), closes [#7845](https://github.com/mikro-orm/mikro-orm/issues/7845)
- **postgres:** don't mis-detect JSON operator checks as enums ([#7829](https://github.com/mikro-orm/mikro-orm/issues/7829)) ([dee3d3a](https://github.com/mikro-orm/mikro-orm/commit/dee3d3ab5478276fc99ce782d403edb2d205472e)), closes [#7822](https://github.com/mikro-orm/mikro-orm/issues/7822)
- **postgres:** introspect native enums with no members ([#7830](https://github.com/mikro-orm/mikro-orm/issues/7830)) ([aab9970](https://github.com/mikro-orm/mikro-orm/commit/aab9970ab1aa076a10e70edcd4f63e170767e883)), closes [#7825](https://github.com/mikro-orm/mikro-orm/issues/7825)
- **postgres:** unwrap single-paren CHECK shell for bare boolean CASE bodies ([#7827](https://github.com/mikro-orm/mikro-orm/issues/7827)) ([52ef9e9](https://github.com/mikro-orm/mikro-orm/commit/52ef9e925bbec59f84c821f2bf269e9e9beb97fb)), closes [#7824](https://github.com/mikro-orm/mikro-orm/issues/7824)
- **sql:** emit column name for kysely on-create/on-update hook injection ([#7837](https://github.com/mikro-orm/mikro-orm/issues/7837)) ([f4135f7](https://github.com/mikro-orm/mikro-orm/commit/f4135f72f8a948982f0245123f70d6b23ee24324)), closes [#7836](https://github.com/mikro-orm/mikro-orm/issues/7836)

## [7.1.3](https://github.com/mikro-orm/mikro-orm/compare/v7.1.2...v7.1.3) (2026-05-31)

### Features

- **postgres:** support adding and changing partitioning on existing tables ([#7816](https://github.com/mikro-orm/mikro-orm/issues/7816)) ([db738bd](https://github.com/mikro-orm/mikro-orm/commit/db738bde917d3dffb1f3c900c59e126dc0d6c80b))
- **schema:** add `ignoreRoutines` option to leave routines unmanaged ([#7810](https://github.com/mikro-orm/mikro-orm/issues/7810)) ([84e2ed3](https://github.com/mikro-orm/mikro-orm/commit/84e2ed3f305ad110c041e695609417177ff3802a))
- **schema:** add `ignoreTriggers` option and skip trigger drops in safe mode ([#7809](https://github.com/mikro-orm/mikro-orm/issues/7809)) ([cc35d88](https://github.com/mikro-orm/mikro-orm/commit/cc35d8889e867ea55d815d1fc50265ff8c8fe6a0))

## [7.1.2](https://github.com/mikro-orm/mikro-orm/compare/v7.1.1...v7.1.2) (2026-05-29)

### Bug Fixes

- **sql:** expose raw aliases in QueryBuilder execute() result type ([#7785](https://github.com/mikro-orm/mikro-orm/issues/7785)) ([2944703](https://github.com/mikro-orm/mikro-orm/commit/29447039532eea662e32c222a382308a744d6b6e))
- **sql:** handle scalar PK in joined mapping of composite-FK relations ([#7802](https://github.com/mikro-orm/mikro-orm/issues/7802)) ([88fae8e](https://github.com/mikro-orm/mikro-orm/commit/88fae8ea975e154bf62e17694a5dd53d8685f60d)), closes [#7801](https://github.com/mikro-orm/mikro-orm/issues/7801)
- **sql:** stabilize MySQL snapshot serialization for decimal/text/extra/comment ([#7797](https://github.com/mikro-orm/mikro-orm/issues/7797)) ([184cfde](https://github.com/mikro-orm/mikro-orm/commit/184cfde5c581e31379b69a391c3af80baeb2428e)), closes [#7235](https://github.com/mikro-orm/mikro-orm/issues/7235) [#7608](https://github.com/mikro-orm/mikro-orm/issues/7608) [#7796](https://github.com/mikro-orm/mikro-orm/issues/7796)
- **sql:** stop spurious Postgres schema diff on geometry typmod and truncated check names ([#7803](https://github.com/mikro-orm/mikro-orm/issues/7803)) ([a972992](https://github.com/mikro-orm/mikro-orm/commit/a972992cc93df264488adaf19efa60a380a3a9a3)), closes [#7798](https://github.com/mikro-orm/mikro-orm/issues/7798) [#7798](https://github.com/mikro-orm/mikro-orm/issues/7798)
- **sql:** stop sqlite snapshot flip on table/column comments ([#7799](https://github.com/mikro-orm/mikro-orm/issues/7799)) ([bac9210](https://github.com/mikro-orm/mikro-orm/commit/bac9210e3afc42ad29c53ce9d44b45da0c2dd5ca)), closes [#7798](https://github.com/mikro-orm/mikro-orm/issues/7798)

### Features

- **postgres:** support `EXCLUDE` constraints via `@Check` ([#7789](https://github.com/mikro-orm/mikro-orm/issues/7789)) ([bcfb0cd](https://github.com/mikro-orm/mikro-orm/commit/bcfb0cd455cb78f72b9f3b9103fa9d7959c6753d)), closes [#7787](https://github.com/mikro-orm/mikro-orm/issues/7787)

## [7.1.1](https://github.com/mikro-orm/mikro-orm/compare/v7.1.0...v7.1.1) (2026-05-22)

### Bug Fixes

- **migrations:** preserve partial unique index `where` predicate in snapshot ([#7778](https://github.com/mikro-orm/mikro-orm/issues/7778)) ([5616c3d](https://github.com/mikro-orm/mikro-orm/commit/5616c3dace1006f90887b1fb3f19232c7599faab)), closes [#7773](https://github.com/mikro-orm/mikro-orm/issues/7773)
- **postgres:** recast column default when changing array element type ([#7769](https://github.com/mikro-orm/mikro-orm/issues/7769)) ([e122c20](https://github.com/mikro-orm/mikro-orm/commit/e122c2005a211e0a0b2bc5a44464cf4bb1ee233a))
- **schema:** detect removed default on boolean columns ([#7777](https://github.com/mikro-orm/mikro-orm/issues/7777)) ([c0faca0](https://github.com/mikro-orm/mikro-orm/commit/c0faca002b65c4e4f1a7b29a0acdfd8c8bbdbc86)), closes [#7774](https://github.com/mikro-orm/mikro-orm/issues/7774)

# [7.1.0](https://github.com/mikro-orm/mikro-orm/compare/v7.0.17...v7.1.0) (2026-05-20)

### Bug Fixes

- **sql:** infer scalar array properties as columns in Kysely types ([#7753](https://github.com/mikro-orm/mikro-orm/issues/7753)) ([111d69d](https://github.com/mikro-orm/mikro-orm/commit/111d69d962edebbbf014f4209952f4a3128c23c2)), closes [#7751](https://github.com/mikro-orm/mikro-orm/issues/7751)
- **sql:** wrap raw subqueries with parens inside INSERT VALUES ([#7754](https://github.com/mikro-orm/mikro-orm/issues/7754)) ([d379880](https://github.com/mikro-orm/mikro-orm/commit/d3798800bc62eeb51a28267fb3fee60c5b6249bd)), closes [#7749](https://github.com/mikro-orm/mikro-orm/issues/7749)

### Features

- **cli:** emit typed `EntityManager` alias from `discovery:export` ([#7756](https://github.com/mikro-orm/mikro-orm/issues/7756)) ([fd06439](https://github.com/mikro-orm/mikro-orm/commit/fd064396bd6e6b941204a0a62133cbe6b9f9bbfe))
- **core:** add `em.clone()` and `qb.insertFrom()` for server-side row cloning ([#7365](https://github.com/mikro-orm/mikro-orm/issues/7365)) ([13ca566](https://github.com/mikro-orm/mikro-orm/commit/13ca5667ed66867326735461b2ce2c14d400e3bb)), closes [#5820](https://github.com/mikro-orm/mikro-orm/issues/5820)
- **core:** add `em.countBy()` for grouped counting ([#7372](https://github.com/mikro-orm/mikro-orm/issues/7372)) ([c4d2e99](https://github.com/mikro-orm/mikro-orm/commit/c4d2e990fb7e559c19fad772a23bc8808611335b))
- **core:** add `where` option for partial indexes and unique constraints ([#7593](https://github.com/mikro-orm/mikro-orm/issues/7593)) ([78d00e3](https://github.com/mikro-orm/mikro-orm/commit/78d00e3530d68001b875d3bf1be62a0d70bc822d))
- **core:** add a `chunkSize` option to streams ([#7520](https://github.com/mikro-orm/mikro-orm/issues/7520)) ([13c61fa](https://github.com/mikro-orm/mikro-orm/commit/13c61fad8e0db72ba48bcb936ab886058c2f8d37))
- **core:** add column-level `collation` support for SQL drivers ([#7615](https://github.com/mikro-orm/mikro-orm/issues/7615)) ([12e3a73](https://github.com/mikro-orm/mikro-orm/commit/12e3a7321085ca974244d1c847f6f71e075c8ad8)), closes [#4286](https://github.com/mikro-orm/mikro-orm/issues/4286)
- **core:** add type-safe `using` option for index hints ([#7375](https://github.com/mikro-orm/mikro-orm/issues/7375)) ([3337b58](https://github.com/mikro-orm/mikro-orm/commit/3337b5812ee49841edb69b5c331ec06345fb440d)), closes [#7175](https://github.com/mikro-orm/mikro-orm/issues/7175)
- **core:** expose query cancellation via `AbortSignal` ([#7629](https://github.com/mikro-orm/mikro-orm/issues/7629)) ([1a8379c](https://github.com/mikro-orm/mikro-orm/commit/1a8379c0c3e533bb1594ccb63dbf3fee665f92b5))
- **core:** per-parent limiting for populated collections ([#7370](https://github.com/mikro-orm/mikro-orm/issues/7370)) ([6ff01e4](https://github.com/mikro-orm/mikro-orm/commit/6ff01e488741aca1b181c4704d42b3960d59b263)), closes [#1059](https://github.com/mikro-orm/mikro-orm/issues/1059)
- **core:** support stored procedures and functions ([#7693](https://github.com/mikro-orm/mikro-orm/issues/7693)) ([9bbbb8b](https://github.com/mikro-orm/mikro-orm/commit/9bbbb8b3f9e0bbcd9e1da9150fb9565f012ea210)), closes [#5253](https://github.com/mikro-orm/mikro-orm/issues/5253)
- **core:** union-target polymorphic M:N relations ([#7569](https://github.com/mikro-orm/mikro-orm/issues/7569)) ([dfbe1c2](https://github.com/mikro-orm/mikro-orm/commit/dfbe1c263f730c3d267178a285c4177de44dfb09)), closes [#7564](https://github.com/mikro-orm/mikro-orm/issues/7564) [#7564](https://github.com/mikro-orm/mikro-orm/issues/7564)
- **migrations:** support runtime schema context ([#7597](https://github.com/mikro-orm/mikro-orm/issues/7597)) ([9b00229](https://github.com/mikro-orm/mikro-orm/commit/9b00229a36ccc9dcc857434ec8a39ceafd274ab8)), closes [#3319](https://github.com/mikro-orm/mikro-orm/issues/3319) [#4928](https://github.com/mikro-orm/mikro-orm/issues/4928)
- **pglite:** add PGlite driver ([#7622](https://github.com/mikro-orm/mikro-orm/issues/7622)) ([01f18c5](https://github.com/mikro-orm/mikro-orm/commit/01f18c59f2a3022f01d0d190c003982f275c1192))
- **postgresql:** add support for table partitioning ([#7497](https://github.com/mikro-orm/mikro-orm/issues/7497)) ([63d0977](https://github.com/mikro-orm/mikro-orm/commit/63d0977edd86726b51e75ac74899457d1aa7bd92)), closes [#6944](https://github.com/mikro-orm/mikro-orm/issues/6944) [#6944](https://github.com/mikro-orm/mikro-orm/issues/6944)
- **schema:** add database trigger support ([#7379](https://github.com/mikro-orm/mikro-orm/issues/7379)) ([da4010d](https://github.com/mikro-orm/mikro-orm/commit/da4010d290f3aa3cc2bf0aa2fba31a694d53f38c)), closes [#5053](https://github.com/mikro-orm/mikro-orm/issues/5053)
- **sql:** bind `getKysely()` to the current transaction context ([#7701](https://github.com/mikro-orm/mikro-orm/issues/7701)) ([344be12](https://github.com/mikro-orm/mikro-orm/commit/344be129472ee5f108dbed38db58463af30ff2bf)), closes [#7679](https://github.com/mikro-orm/mikro-orm/issues/7679)

## [7.0.17](https://github.com/mikro-orm/mikro-orm/compare/v7.0.16...v7.0.17) (2026-05-17)

### Bug Fixes

- **core:** merge index `columns` overrides with the full property list ([#7733](https://github.com/mikro-orm/mikro-orm/issues/7733)) ([7aad84b](https://github.com/mikro-orm/mikro-orm/commit/7aad84b99c6c018424eadb9ba0923b5f49e6f4bc))
- **core:** resolve TPT parent alias for custom-typed inherited columns ([#7731](https://github.com/mikro-orm/mikro-orm/issues/7731)) ([202ab1c](https://github.com/mikro-orm/mikro-orm/commit/202ab1cbf0c1f4f1cea0b75425e931c4a3c532dc))
- **core:** scope STI subclass discriminator when extends is a schema ([#7727](https://github.com/mikro-orm/mikro-orm/issues/7727)) ([df74b4b](https://github.com/mikro-orm/mikro-orm/commit/df74b4bd6116d9e31812a264fd3903e47f6d8ec4)), closes [#7726](https://github.com/mikro-orm/mikro-orm/issues/7726)

## [7.0.16](https://github.com/mikro-orm/mikro-orm/compare/v7.0.15...v7.0.16) (2026-05-14)

### Bug Fixes

- **core:** resolve polymorphic TPT-child filter columns to parent table ([#7719](https://github.com/mikro-orm/mikro-orm/issues/7719)) ([2e5a91a](https://github.com/mikro-orm/mikro-orm/commit/2e5a91a5f2f3cb695779e26f31c91b68599d0c96)), closes [#7717](https://github.com/mikro-orm/mikro-orm/issues/7717)
- **schema:** centralize identifier-length truncation across platforms ([#7706](https://github.com/mikro-orm/mikro-orm/issues/7706)) ([1987833](https://github.com/mikro-orm/mikro-orm/commit/1987833d79285c9d9b5623e0c0a388b790bd39ff))

## [7.0.15](https://github.com/mikro-orm/mikro-orm/compare/v7.0.14...v7.0.15) (2026-05-09)

### Bug Fixes

- **sql:** apply customType SQL wrappers in getKysely ([#7682](https://github.com/mikro-orm/mikro-orm/issues/7682)) ([89f9222](https://github.com/mikro-orm/mikro-orm/commit/89f9222d00aa9b5690d78cccf735d354e70e63ed)), closes [#7679](https://github.com/mikro-orm/mikro-orm/issues/7679)
- **sql:** nest auto-joins inside a join cond's target to avoid forward references ([#7683](https://github.com/mikro-orm/mikro-orm/issues/7683)) ([2ad53b3](https://github.com/mikro-orm/mikro-orm/commit/2ad53b3b59b5ba048cde7a72c929afc50f917519)), closes [#7681](https://github.com/mikro-orm/mikro-orm/issues/7681)

## [7.0.14](https://github.com/mikro-orm/mikro-orm/compare/v7.0.13...v7.0.14) (2026-05-04)

### Bug Fixes

- **core:** escape embedded quote characters in quoteIdentifier ([#7653](https://github.com/mikro-orm/mikro-orm/issues/7653)) ([3fadd28](https://github.com/mikro-orm/mikro-orm/commit/3fadd2873e5c0a8bd3a6fd750a48192e03e56405))
- **core:** escape JSON path keys in getSearchJsonPropertyKey ([#7656](https://github.com/mikro-orm/mikro-orm/issues/7656)) ([556d339](https://github.com/mikro-orm/mikro-orm/commit/556d3396b977705cec05d051ceef8c570c6e7d71))
- **sql:** avoid duplicate result cache write on `em.find()` ([#7645](https://github.com/mikro-orm/mikro-orm/issues/7645)) ([fa12c86](https://github.com/mikro-orm/mikro-orm/commit/fa12c8698d831a96c6580728f2441a2d9675ca4d)), closes [#6923](https://github.com/mikro-orm/mikro-orm/issues/6923) [#7644](https://github.com/mikro-orm/mikro-orm/issues/7644)

### Features

- **sql:** add `MikroORM` and `defineConfig` variants in `@mikro-orm/sql` ([#7647](https://github.com/mikro-orm/mikro-orm/issues/7647)) ([ce31ff4](https://github.com/mikro-orm/mikro-orm/commit/ce31ff449901fe84274ee8e1eaa32c71ad99c93d))

## [7.0.13](https://github.com/mikro-orm/mikro-orm/compare/v7.0.12...v7.0.13) (2026-04-27)

### Bug Fixes

- **postgres:** treat `timetz` / `time with time zone` as aliases in schema diff ([#7618](https://github.com/mikro-orm/mikro-orm/issues/7618)) ([57080c5](https://github.com/mikro-orm/mikro-orm/commit/57080c514fc62eea84ee50ad7f7850ea32becca9)), closes [#7616](https://github.com/mikro-orm/mikro-orm/issues/7616)
- **sql:** stabilize migration snapshot serialization ([#7608](https://github.com/mikro-orm/mikro-orm/issues/7608)) ([caec061](https://github.com/mikro-orm/mikro-orm/commit/caec0616cebf111dd32e89d5a0c798ec840d3c36)), closes [#7607](https://github.com/mikro-orm/mikro-orm/issues/7607) [pre-#7607](https://github.com/pre-/issues/7607) [#7610](https://github.com/mikro-orm/mikro-orm/issues/7610) [#7607](https://github.com/mikro-orm/mikro-orm/issues/7607) [#7610](https://github.com/mikro-orm/mikro-orm/issues/7610)

## [7.0.12](https://github.com/mikro-orm/mikro-orm/compare/v7.0.11...v7.0.12) (2026-04-23)

### Bug Fixes

- **core:** expand polymorphic entity refs in where filters ([#7579](https://github.com/mikro-orm/mikro-orm/issues/7579)) ([32a0f08](https://github.com/mikro-orm/mikro-orm/commit/32a0f08dc8d9c93e1e544a391292462b347fa6c3)), closes [#7578](https://github.com/mikro-orm/mikro-orm/issues/7578)
- **postgres:** schema-qualify generated `drop index` statements ([#7603](https://github.com/mikro-orm/mikro-orm/issues/7603)) ([c32bbd6](https://github.com/mikro-orm/mikro-orm/commit/c32bbd625f83cdea244a7ab1497a7f4527a04bb0))
- **sql:** forward ignoreBranch options for M2M pivot alias resolution ([#7591](https://github.com/mikro-orm/mikro-orm/issues/7591)) ([0cb4895](https://github.com/mikro-orm/mikro-orm/commit/0cb48955952aa481fe2fb78b31d348be595de149)), closes [#7590](https://github.com/mikro-orm/mikro-orm/issues/7590)

## [7.0.11](https://github.com/mikro-orm/mikro-orm/compare/v7.0.10...v7.0.11) (2026-04-16)

### Bug Fixes

- **core:** support TPT inheritance targets in polymorphic relations ([#7564](https://github.com/mikro-orm/mikro-orm/issues/7564)) ([0e818fa](https://github.com/mikro-orm/mikro-orm/commit/0e818fabfafdc453c4e6c3c9e6a1d5e8ac38f332)), closes [#7563](https://github.com/mikro-orm/mikro-orm/issues/7563)
- **postgres:** normalize `!=` to `<>` in check constraint diffing ([#7541](https://github.com/mikro-orm/mikro-orm/issues/7541)) ([b8ad2b0](https://github.com/mikro-orm/mikro-orm/commit/b8ad2b0ba87a6771ff27f9aa824c7bf131551154)), closes [#7540](https://github.com/mikro-orm/mikro-orm/issues/7540)
- **schema:** detect native enum value changes on array columns ([#7561](https://github.com/mikro-orm/mikro-orm/issues/7561)) ([ec20701](https://github.com/mikro-orm/mikro-orm/commit/ec2070144acbece47b397c175f2e5674df3611e8)), closes [#7560](https://github.com/mikro-orm/mikro-orm/issues/7560)

## [7.0.10](https://github.com/mikro-orm/mikro-orm/compare/v7.0.9...v7.0.10) (2026-04-10)

### Bug Fixes

- **core:** brand raw query fragments via prototype property ([#7519](https://github.com/mikro-orm/mikro-orm/issues/7519)) ([f596bdd](https://github.com/mikro-orm/mikro-orm/commit/f596bdd77f6de6edd2c27c5a293af8c6cf0f2b9f)), closes [#7518](https://github.com/mikro-orm/mikro-orm/issues/7518)
- **sql:** allow joining relations on entity-typed CTE in `from()` ([#7523](https://github.com/mikro-orm/mikro-orm/issues/7523)) ([514fb4e](https://github.com/mikro-orm/mikro-orm/commit/514fb4ed52dde2db3815c64f4dcdd0229f762fce)), closes [mikro-orm/mikro-orm#7485](https://github.com/mikro-orm/mikro-orm/issues/7485)
- **sql:** skip redundant mapResult in QB when row is already mapped ([#7533](https://github.com/mikro-orm/mikro-orm/issues/7533)) ([1e654a9](https://github.com/mikro-orm/mikro-orm/commit/1e654a9ec5642ed172bb7bb6142bd0c8963d7b1d)), closes [#7527](https://github.com/mikro-orm/mikro-orm/issues/7527)

## [7.0.9](https://github.com/mikro-orm/mikro-orm/compare/v7.0.8...v7.0.9) (2026-04-06)

### Bug Fixes

- **sql:** fix null composite FK producing `undefined` column values in `nativeInsertMany` ([#7476](https://github.com/mikro-orm/mikro-orm/issues/7476)) ([7043886](https://github.com/mikro-orm/mikro-orm/commit/7043886ff95287eb8359a3f0a1ce24b1a4353417)), closes [#7475](https://github.com/mikro-orm/mikro-orm/issues/7475)
- **sql:** fix populate of 1:1 on TPT leaf entity with joined strategy ([#7474](https://github.com/mikro-orm/mikro-orm/issues/7474)) ([053881c](https://github.com/mikro-orm/mikro-orm/commit/053881cf6a3fdaffd8ac7af7cc8ab58115e6604e)), closes [#7469](https://github.com/mikro-orm/mikro-orm/issues/7469)
- **sql:** skip relation props without fieldNames in TPT column mapping ([#7472](https://github.com/mikro-orm/mikro-orm/issues/7472)) ([b63d6ba](https://github.com/mikro-orm/mikro-orm/commit/b63d6ba72841a31390569a4eb193b8558c85e071)), closes [#7471](https://github.com/mikro-orm/mikro-orm/issues/7471)

## [7.0.8](https://github.com/mikro-orm/mikro-orm/compare/v7.0.7...v7.0.8) (2026-04-01)

### Bug Fixes

- **sql:** use pivot entity schema for wildcard check in M:N joins ([#7466](https://github.com/mikro-orm/mikro-orm/issues/7466)) ([cd0d47d](https://github.com/mikro-orm/mikro-orm/commit/cd0d47d012947e1872877ec97544c104110f3ca6))

## [7.0.7](https://github.com/mikro-orm/mikro-orm/compare/v7.0.6...v7.0.7) (2026-03-31)

### Bug Fixes

- **mssql:** use equality conditions for composite PK batch updates ([#7442](https://github.com/mikro-orm/mikro-orm/issues/7442)) ([ba4063b](https://github.com/mikro-orm/mikro-orm/commit/ba4063bffdfc7ea3e5495b2235f7778d6b1abf06))
- **sql:** fix count queries with composite PKs and toMany joins ([#7415](https://github.com/mikro-orm/mikro-orm/issues/7415)) ([bb0d66c](https://github.com/mikro-orm/mikro-orm/commit/bb0d66cf41bbff7ed9cefe37b4e3d3f4f945a5a5)), closes [#7414](https://github.com/mikro-orm/mikro-orm/issues/7414)
- **sql:** fix nativeEnumName schema handling with config-level schema ([#7435](https://github.com/mikro-orm/mikro-orm/issues/7435)) ([2ddd288](https://github.com/mikro-orm/mikro-orm/commit/2ddd28839662412fce2ab4a4c0cb054ade0fdba3)), closes [#7432](https://github.com/mikro-orm/mikro-orm/issues/7432)
- **sql:** generate indexes for materialized view entities ([#7419](https://github.com/mikro-orm/mikro-orm/issues/7419)) ([bf86941](https://github.com/mikro-orm/mikro-orm/commit/bf86941e27b75e23cf69bd5d51df88fd2e585ccc)), closes [#7417](https://github.com/mikro-orm/mikro-orm/issues/7417)
- **sql:** infer Kysely table names for classes extending `defineEntity().class` ([#7425](https://github.com/mikro-orm/mikro-orm/issues/7425)) ([469a667](https://github.com/mikro-orm/mikro-orm/commit/469a66720157ea3dd1564d0502f3e9dae097b0c4)), closes [#7423](https://github.com/mikro-orm/mikro-orm/issues/7423)
- **sql:** pass transaction context through schema introspection to avoid deadlock ([#7426](https://github.com/mikro-orm/mikro-orm/issues/7426)) ([2a1bc05](https://github.com/mikro-orm/mikro-orm/commit/2a1bc05452cd34361bcef8d8f0a1cc110bd6cf72)), closes [#7424](https://github.com/mikro-orm/mikro-orm/issues/7424)
- **sql:** resolve alias placeholder in raw fragments used as operator values ([#7427](https://github.com/mikro-orm/mikro-orm/issues/7427)) ([d23d30b](https://github.com/mikro-orm/mikro-orm/commit/d23d30b172cf3a5574e40744f3d1499dc5e0427b)), closes [#7422](https://github.com/mikro-orm/mikro-orm/issues/7422)

## [7.0.6](https://github.com/mikro-orm/mikro-orm/compare/v7.0.5...v7.0.6) (2026-03-26)

### Bug Fixes

- **schema:** escape single quotes in enum CHECK constraints ([#7396](https://github.com/mikro-orm/mikro-orm/issues/7396)) ([3656519](https://github.com/mikro-orm/mikro-orm/commit/365651984c904b7b037574facfd4c6d32a522b7f)), closes [#7395](https://github.com/mikro-orm/mikro-orm/issues/7395)

## [7.0.5](https://github.com/mikro-orm/mikro-orm/compare/v7.0.4...v7.0.5) (2026-03-23)

### Bug Fixes

- **sql:** infer FK columns for decorator entities in `getKysely` types ([#7368](https://github.com/mikro-orm/mikro-orm/issues/7368)) ([81068f3](https://github.com/mikro-orm/mikro-orm/commit/81068f34993398dc4c2be6531ec4f9e1d07b121d)), closes [#7367](https://github.com/mikro-orm/mikro-orm/issues/7367)
- **sql:** use column name mapping for decorator entities in `getKysely` types ([#7369](https://github.com/mikro-orm/mikro-orm/issues/7369)) ([d3baa56](https://github.com/mikro-orm/mikro-orm/commit/d3baa56309153c1038329b7be2d34a22abf0c31c)), closes [#7367](https://github.com/mikro-orm/mikro-orm/issues/7367)

## [7.0.4](https://github.com/mikro-orm/mikro-orm/compare/v7.0.3...v7.0.4) (2026-03-20)

### Bug Fixes

- **sql:** accept custom types in QueryBuilder operators for joined entities ([#7342](https://github.com/mikro-orm/mikro-orm/issues/7342)) ([0aaafbf](https://github.com/mikro-orm/mikro-orm/commit/0aaafbfad14678e5bb48bbd2f1a1b13497d8d013)), closes [#7341](https://github.com/mikro-orm/mikro-orm/issues/7341)
- **sql:** prune redundant joins in pagination outer query ([#7339](https://github.com/mikro-orm/mikro-orm/issues/7339)) ([48acce9](https://github.com/mikro-orm/mikro-orm/commit/48acce98eabfd8a3ca348f740e25e8d573ee2225)), closes [#6681](https://github.com/mikro-orm/mikro-orm/issues/6681)

### Features

- **postgresql:** generate check constraints for enum array columns ([#7356](https://github.com/mikro-orm/mikro-orm/issues/7356)) ([ec10597](https://github.com/mikro-orm/mikro-orm/commit/ec10597b74ea4626fffd614b50d9c6b7f4a3f184)), closes [#7352](https://github.com/mikro-orm/mikro-orm/issues/7352)

## [7.0.3](https://github.com/mikro-orm/mikro-orm/compare/v7.0.2...v7.0.3) (2026-03-18)

### Bug Fixes

- **core:** provide intellisense for `fields` hint in find options ([#7325](https://github.com/mikro-orm/mikro-orm/issues/7325)) ([4383d9b](https://github.com/mikro-orm/mikro-orm/commit/4383d9bc718483acc373637c81978dc99d689756))
- **postgres:** handle native enum arrays in non-default schemas ([#7330](https://github.com/mikro-orm/mikro-orm/issues/7330)) ([71a1014](https://github.com/mikro-orm/mikro-orm/commit/71a1014e1513f8befac65d870cf833ea93f59388)), closes [#7318](https://github.com/mikro-orm/mikro-orm/issues/7318)
- **schema:** handle SELECT \* expansion in view schema diffing ([#7313](https://github.com/mikro-orm/mikro-orm/issues/7313)) ([3a05128](https://github.com/mikro-orm/mikro-orm/commit/3a05128f8fed862e77f514f84f961ebfa85b7ce4)), closes [#7308](https://github.com/mikro-orm/mikro-orm/issues/7308)
- **sql:** convert undefined FK values to null in batch updates ([#7334](https://github.com/mikro-orm/mikro-orm/issues/7334)) ([b2240eb](https://github.com/mikro-orm/mikro-orm/commit/b2240eb93551aeb05c2da6c225abb90d53a8771a))
- **sql:** fix polymorphic relations with default filters on target entities ([#7332](https://github.com/mikro-orm/mikro-orm/issues/7332)) ([40777d2](https://github.com/mikro-orm/mikro-orm/commit/40777d251dc6b7996838daf81959778c5aa26551)), closes [#7317](https://github.com/mikro-orm/mikro-orm/issues/7317)
- **sql:** fix populating TPT relations with embeddables or custom types in child entities ([#7331](https://github.com/mikro-orm/mikro-orm/issues/7331)) ([5fc6311](https://github.com/mikro-orm/mikro-orm/commit/5fc63111ceca2822111ab1ff54606b11944a12b3)), closes [#7329](https://github.com/mikro-orm/mikro-orm/issues/7329)

## [7.0.2](https://github.com/mikro-orm/mikro-orm/compare/v7.0.1...v7.0.2) (2026-03-14)

### Bug Fixes

- **schema:** handle multiline view expressions in SQLite schema diffing ([#7294](https://github.com/mikro-orm/mikro-orm/issues/7294)) ([2a2ed10](https://github.com/mikro-orm/mikro-orm/commit/2a2ed10ecf180ec8ce97531433b5fa2524b9e1c8)), closes [#7292](https://github.com/mikro-orm/mikro-orm/issues/7292)

## [7.0.1](https://github.com/mikro-orm/mikro-orm/compare/v7.0.0...v7.0.1) (2026-03-11)

### Bug Fixes

- update peer dependency constraints to v7 and pin on release ([fbeace5](https://github.com/mikro-orm/mikro-orm/commit/fbeace54db9e8b0565fbd841a72cd5f5dee69bb7))

## [7.0.0](https://github.com/mikro-orm/mikro-orm/compare/v6.6.9...v7.0.0) (2026-03-11)

### Bug Fixes

- **query-builder:** apply `WHERE` conditions to `ORDER BY` joins in paginated queries ([128e58b](https://github.com/mikro-orm/mikro-orm/commit/128e58b50cbdde26350265604ce4337823292e3b)), closes [#6160](https://github.com/mikro-orm/mikro-orm/issues/6160)
- **schema:** disable FK checks by default only for `orm.schema.clear()` in MySQL ([c0d942d](https://github.com/mikro-orm/mikro-orm/commit/c0d942d9ee9e98a957956b3f4491af91049563a9))
- **schema:** do not ignore changes to entity level comments ([4087704](https://github.com/mikro-orm/mikro-orm/commit/4087704ef71063b6068632814fc5033a3fbf6353)), closes [#7187](https://github.com/mikro-orm/mikro-orm/issues/7187)
- **schema:** do not infer nullability of to-one relations based on `cascade` option ([56be7f3](https://github.com/mikro-orm/mikro-orm/commit/56be7f37c7d01c625423f32d1f176f7051b51df9)), closes [#6972](https://github.com/mikro-orm/mikro-orm/issues/6972)
- **sql:** always alias virtual properties in where query ([37f35af](https://github.com/mikro-orm/mikro-orm/commit/37f35af77aa1e8e3d5386401ddec0c3dabd2168b)), closes [#7196](https://github.com/mikro-orm/mikro-orm/issues/7196)
- **sql:** cross-schema JOINs no longer inherit main entity's schema ([#7250](https://github.com/mikro-orm/mikro-orm/issues/7250)) ([07852fc](https://github.com/mikro-orm/mikro-orm/commit/07852fc690d4293ad5dce112c6fa65a041be7fd9))
- **sql:** fix populating M:N relations with `pivotEntity` that uses `mapToPk: true` ([cdd8f85](https://github.com/mikro-orm/mikro-orm/commit/cdd8f85d29749d8b6a173054563883cc54e0a3c4)), closes [#7107](https://github.com/mikro-orm/mikro-orm/issues/7107)
- **sql:** handle $not operator inside relation filters ([#7226](https://github.com/mikro-orm/mikro-orm/issues/7226)) ([b002e16](https://github.com/mikro-orm/mikro-orm/commit/b002e1620c2ae064d336866bdfd8d7bc1c9ad579))
- **sql:** ignore missing tables during schema clear ([8f90f07](https://github.com/mikro-orm/mikro-orm/commit/8f90f078a249da68ef59edab931337960adc902b))
- **sql:** qualify cross-schema FK references with `dbName` on MySQL/MariaDB ([#7251](https://github.com/mikro-orm/mikro-orm/issues/7251)) ([489d2b9](https://github.com/mikro-orm/mikro-orm/commit/489d2b9de737a476c3115753537e903b8852f344))
- **sql:** skip pagination subquery and force balanced strategy for virtual entities ([e2c1287](https://github.com/mikro-orm/mikro-orm/commit/e2c12876640b458269c8d75cc2d2c8fb6748cf84)), closes [#7195](https://github.com/mikro-orm/mikro-orm/issues/7195)

### Features

- **kysely:** add `MikroKyselyPlugin` to support various ORM features with kysely ([#6998](https://github.com/mikro-orm/mikro-orm/issues/6998)) ([d01d93b](https://github.com/mikro-orm/mikro-orm/commit/d01d93b4a433e2e6662618efc575dea02b72fc5e))
- **query-builder:** add support for common table expressions (CTE) ([#7231](https://github.com/mikro-orm/mikro-orm/issues/7231)) ([ebd0d43](https://github.com/mikro-orm/mikro-orm/commit/ebd0d43bc8e6708ac262c5b840852de957f5b573))
- **schema:** add native support for advanced index features ([#7160](https://github.com/mikro-orm/mikro-orm/issues/7160)) ([a2330d2](https://github.com/mikro-orm/mikro-orm/commit/a2330d20c18a6f1416bc4b90fd26acf3b5896fea))
- **schema:** allow changing defaults for `update/deleteRule` and remove inference from `cascade` option ([#7115](https://github.com/mikro-orm/mikro-orm/issues/7115)) ([dd6a226](https://github.com/mikro-orm/mikro-orm/commit/dd6a22613c5a163f7a9f3a83dd6e9654534b59a2))
- **schema:** allow skipping views ([#7150](https://github.com/mikro-orm/mikro-orm/issues/7150)) ([be74bf9](https://github.com/mikro-orm/mikro-orm/commit/be74bf974c9defb0322a6ca7310555db0e600aac))
- **sql:** add `$elemMatch` operator for JSON array properties ([#7265](https://github.com/mikro-orm/mikro-orm/issues/7265)) ([e40a275](https://github.com/mikro-orm/mikro-orm/commit/e40a2753b619d53f77a8cbaaca2855d23f24ba8d))
- **sql:** improve `QueryBuilder` type safety with context-aware types ([#7138](https://github.com/mikro-orm/mikro-orm/issues/7138)) ([631e351](https://github.com/mikro-orm/mikro-orm/commit/631e351e7b557ff0f0f1111f68137caf34c2b36e))
- **sql:** infer Database for kysely ([#6939](https://github.com/mikro-orm/mikro-orm/issues/6939)) ([8f8ada5](https://github.com/mikro-orm/mikro-orm/commit/8f8ada5b0b1e91b055da3e9a9fc5476323919fe8))
- **sql:** replace knex with kysely ([#6400](https://github.com/mikro-orm/mikro-orm/issues/6400)) ([2a0384e](https://github.com/mikro-orm/mikro-orm/commit/2a0384ec8883ea1a292698dbd08a5266384096c1))
- **sql:** replace knex with native implementation of query and schema building ([#6358](https://github.com/mikro-orm/mikro-orm/issues/6358)) ([c8471ca](https://github.com/mikro-orm/mikro-orm/commit/c8471caa3c5964a81be9ea753971fe50e01bdce0))
- **sql:** strictly type `SelectQueryBuilder.execute()` return type ([#7200](https://github.com/mikro-orm/mikro-orm/issues/7200)) ([1e15042](https://github.com/mikro-orm/mikro-orm/commit/1e150422fbcd6718b00ac524c76a39c5825be96e))
- **sql:** support aliasing formula and regular properties in `QueryBuilder` select ([#7190](https://github.com/mikro-orm/mikro-orm/issues/7190)) ([6d8da38](https://github.com/mikro-orm/mikro-orm/commit/6d8da3887dde91ca2f15cf1fc7395cfc2848319e))
- **sql:** support UNION-based where clauses as index-friendly alternative to `$or` ([#7214](https://github.com/mikro-orm/mikro-orm/issues/7214)) ([1e8a674](https://github.com/mikro-orm/mikro-orm/commit/1e8a6745cf8bc4e2a6ccd2b33fd705365166ba5c))
- **sql:** transparent querying of embedded array properties ([#7264](https://github.com/mikro-orm/mikro-orm/issues/7264)) ([c9f13bb](https://github.com/mikro-orm/mikro-orm/commit/c9f13bb76b606158f7623edb46f7495b91196b54))
