# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [7.2.17](https://github.com/mikro-orm/mikro-orm/compare/v7.2.16...v7.2.17) (2026-12-29)

### Bug Fixes

* **core:** apply filters and discriminator condition in `em.clone()` ([#9013](https://github.com/mikro-orm/mikro-orm/issues/9013)) ([2f159cf](https://github.com/mikro-orm/mikro-orm/commit/2f159cf982dac649fca6db6b9ba90ece2337f370))
* **core:** apply relation-level filters in `Collection.matching()` ([#8937](https://github.com/mikro-orm/mikro-orm/issues/8937)) ([93fa550](https://github.com/mikro-orm/mikro-orm/commit/93fa550685053b0cacb63a7bb24260464dab04a3))
* **core:** avoid duplicate queries for nested to-many `fields` with select-in strategy ([#9043](https://github.com/mikro-orm/mikro-orm/issues/9043)) ([35886e9](https://github.com/mikro-orm/mikro-orm/commit/35886e985265d58cc05a2b3fd3bf5adfaac7d779)), closes [#8980](https://github.com/mikro-orm/mikro-orm/issues/8980)
* **core:** cast properties of object embeddables defined via mapped type classes ([#8976](https://github.com/mikro-orm/mikro-orm/issues/8976)) ([7ac1258](https://github.com/mikro-orm/mikro-orm/commit/7ac1258e0d9bdb0161958a5b5167654280f83c9d))
* **core:** clear inline embeddable columns when `nativeUpdate()` gets `null` ([#9050](https://github.com/mikro-orm/mikro-orm/issues/9050)) ([e8af4e1](https://github.com/mikro-orm/mikro-orm/commit/e8af4e13acf4beb2bd7deb51cb2ea0a0a1650f8a)), closes [#9048](https://github.com/mikro-orm/mikro-orm/issues/9048)
* **core:** clone mutable property defaults for each new entity ([#8969](https://github.com/mikro-orm/mikro-orm/issues/8969)) ([17ab908](https://github.com/mikro-orm/mikro-orm/commit/17ab908051d81079d995f794f494bf230cb009d2))
* **core:** detect in-place mutations inside object embeddables ([#8997](https://github.com/mikro-orm/mikro-orm/issues/8997)) ([4d3213c](https://github.com/mikro-orm/mikro-orm/commit/4d3213cda455c147aad38816dcefecbd500e847f)), closes [#8675](https://github.com/mikro-orm/mikro-orm/issues/8675)
* **core:** do not mark unchanged `date` properties typed as `Date` as dirty ([#9044](https://github.com/mikro-orm/mikro-orm/issues/9044)) ([ccc3c5b](https://github.com/mikro-orm/mikro-orm/commit/ccc3c5b5efeb494a266d55d95f8efb73775acb1a)), closes [#8675](https://github.com/mikro-orm/mikro-orm/issues/8675) [#8974](https://github.com/mikro-orm/mikro-orm/issues/8974)
* **core:** fix two embeddable edge cases ([#9012](https://github.com/mikro-orm/mikro-orm/issues/9012)) ([1a0d38c](https://github.com/mikro-orm/mikro-orm/commit/1a0d38cb536e82de3b5383bde2da67df247a1130)), closes [#9001](https://github.com/mikro-orm/mikro-orm/issues/9001) [#9006](https://github.com/mikro-orm/mikro-orm/issues/9006)
* **core:** include all relation filters in the result cache key ([#9055](https://github.com/mikro-orm/mikro-orm/issues/9055)) ([3867095](https://github.com/mikro-orm/mikro-orm/commit/3867095c16d80412c7ececf2c2d5f720b55207ab))
* **core:** keep `Loaded` with a generic populate hint assignable to itself on TypeScript 7.1 ([#8968](https://github.com/mikro-orm/mikro-orm/issues/8968)) ([7524a55](https://github.com/mikro-orm/mikro-orm/commit/7524a554ca4a589e6c1253e4b3c327e92c4d649b)), closes [#8927](https://github.com/mikro-orm/mikro-orm/issues/8927) [#8966](https://github.com/mikro-orm/mikro-orm/issues/8966) [#8965](https://github.com/mikro-orm/mikro-orm/issues/8965)
* **core:** omit undefined keys inside JSON values in native writes ([#9045](https://github.com/mikro-orm/mikro-orm/issues/9045)) ([0b98132](https://github.com/mikro-orm/mikro-orm/commit/0b981324c7449edfd000437909a4880ca1115817)), closes [#9020](https://github.com/mikro-orm/mikro-orm/issues/9020)
* **core:** reject queued flushes when the running flush fails ([#9017](https://github.com/mikro-orm/mikro-orm/issues/9017)) ([6836add](https://github.com/mikro-orm/mikro-orm/commit/6836add5bb01c5aa8506f9ce2596c51fafacfa58)), closes [#9016](https://github.com/mikro-orm/mikro-orm/issues/9016)
* **core:** remove children of a recreated entity before the entity itself ([#9063](https://github.com/mikro-orm/mikro-orm/issues/9063)) ([1c28448](https://github.com/mikro-orm/mikro-orm/commit/1c284485f09b5d3788c5c8caeb6551fc5e224af7)), closes [#8964](https://github.com/mikro-orm/mikro-orm/issues/8964)
* **core:** remove ignored `filters` option from `em.upsert()` types ([#9040](https://github.com/mikro-orm/mikro-orm/issues/9040)) ([c0acd79](https://github.com/mikro-orm/mikro-orm/commit/c0acd791932fdb2d7d3890820f397c627809025b))
* **core:** respect `refresh: true` in populated inverse relations and fix endless `populate: ['*']` on cyclic data ([#9041](https://github.com/mikro-orm/mikro-orm/issues/9041)) ([86eec9f](https://github.com/mikro-orm/mikro-orm/commit/86eec9f97d1aa11d9c7c9c097a9554e20214052d)), closes [#8982](https://github.com/mikro-orm/mikro-orm/issues/8982)
* **core:** respect filters registered in request context for relations ([#9051](https://github.com/mikro-orm/mikro-orm/issues/9051)) ([de9cad4](https://github.com/mikro-orm/mikro-orm/commit/de9cad466ea7c5be56a973da9c9a65246b22bfae))
* **core:** respect required FKs when resolving longer commit order cycles ([#9053](https://github.com/mikro-orm/mikro-orm/issues/9053)) ([e4c30e8](https://github.com/mikro-orm/mikro-orm/commit/e4c30e8d1cdb8bdc2801b8e9b204e8311a60d20d)), closes [#8804](https://github.com/mikro-orm/mikro-orm/issues/8804) [#9049](https://github.com/mikro-orm/mikro-orm/issues/9049)
* **core:** round negative decimals away from zero when comparing values ([#8979](https://github.com/mikro-orm/mikro-orm/issues/8979)) ([975397c](https://github.com/mikro-orm/mikro-orm/commit/975397c0e77dfb8b1e4083795d9a07ca8476d1ca))
* **core:** run nested transactions of the same parent one after another ([#9070](https://github.com/mikro-orm/mikro-orm/issues/9070)) ([8e97e88](https://github.com/mikro-orm/mikro-orm/commit/8e97e884b3cb56d38369678c85c9fcf5e70a3997)), closes [#9068](https://github.com/mikro-orm/mikro-orm/issues/9068)
* **core:** support cursor pagination over keys of JSON properties ([#9038](https://github.com/mikro-orm/mikro-orm/issues/9038)) ([d894417](https://github.com/mikro-orm/mikro-orm/commit/d894417be8ac4d6bcb2cee8dcb9a16a04bcb3c1b)), closes [#9012](https://github.com/mikro-orm/mikro-orm/issues/9012) [#9019](https://github.com/mikro-orm/mikro-orm/issues/9019)
* **core:** throw on unknown migration names and resolve partial timestamps ([#9046](https://github.com/mikro-orm/mikro-orm/issues/9046)) ([810fe65](https://github.com/mikro-orm/mikro-orm/commit/810fe655c09ab74dc67a6b6d8e7f403b50e7f8dc)), closes [#9032](https://github.com/mikro-orm/mikro-orm/issues/9032)
* **core:** write the whole composite FK when part of the target PK is generated ([#9066](https://github.com/mikro-orm/mikro-orm/issues/9066)) ([dcc5c6d](https://github.com/mikro-orm/mikro-orm/commit/dcc5c6d4a486e9d183c637ebc6222dc6e73fb699)), closes [#8582](https://github.com/mikro-orm/mikro-orm/issues/8582)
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

* **core:** keep the sub-type of relations populated via `em.refresh()` ([#8961](https://github.com/mikro-orm/mikro-orm/issues/8961)) ([591f539](https://github.com/mikro-orm/mikro-orm/commit/591f53985db4fcd37c9f9b522a3a5ae631b4576b)), closes [#8954](https://github.com/mikro-orm/mikro-orm/issues/8954)
* **mysql:** keep generated columns and `extra` on comment-only and rename diffs ([#8956](https://github.com/mikro-orm/mikro-orm/issues/8956)) ([05fd3d7](https://github.com/mikro-orm/mikro-orm/commit/05fd3d759ca4b8e2bed51adff0cb29f479af39dd)), closes [#8946](https://github.com/mikro-orm/mikro-orm/issues/8946) [#8943](https://github.com/mikro-orm/mikro-orm/issues/8943)
* **postgres:** do not alter columns declared with type aliases on every schema diff ([#8962](https://github.com/mikro-orm/mikro-orm/issues/8962)) ([2d7ef23](https://github.com/mikro-orm/mikro-orm/commit/2d7ef23b404f35b77cfdedea4ae8ea5f35679ac1)), closes [#8951](https://github.com/mikro-orm/mikro-orm/issues/8951)
* **postgres:** do not re-emit default expressions on every schema diff ([#8955](https://github.com/mikro-orm/mikro-orm/issues/8955)) ([3355261](https://github.com/mikro-orm/mikro-orm/commit/335526169023b0f1612d5f07b3875f3ba4984ad6)), closes [#8948](https://github.com/mikro-orm/mikro-orm/issues/8948)
* **postgres:** fix schema diffing with same table or constraint names in multiple schemas ([#8923](https://github.com/mikro-orm/mikro-orm/issues/8923)) ([40e7b10](https://github.com/mikro-orm/mikro-orm/commit/40e7b10cc707d3e00cf3bf9d9c54848145ca2c44)), closes [#8924](https://github.com/mikro-orm/mikro-orm/issues/8924)
* **sql:** fix paginating `distinct` queries ([#8940](https://github.com/mikro-orm/mikro-orm/issues/8940)) ([9621457](https://github.com/mikro-orm/mikro-orm/commit/9621457df99e70c39fd3357d3fd957b25db02280))
* **sql:** fix sub-type columns of joined relations into the same TPT hierarchy ([#8960](https://github.com/mikro-orm/mikro-orm/issues/8960)) ([59a3dda](https://github.com/mikro-orm/mikro-orm/commit/59a3ddaa2526710d25a5b5d2d6e8ac9509b5f546)), closes [#8952](https://github.com/mikro-orm/mikro-orm/issues/8952)
* **sql:** recreate a generated column when its expression changes with another property ([#8953](https://github.com/mikro-orm/mikro-orm/issues/8953)) ([b678e1c](https://github.com/mikro-orm/mikro-orm/commit/b678e1cc4170d76b9e4683e5d13740dc96d2b15e)), closes [#8945](https://github.com/mikro-orm/mikro-orm/issues/8945) [#8944](https://github.com/mikro-orm/mikro-orm/issues/8944)


## [7.2.15](https://github.com/mikro-orm/mikro-orm/compare/v7.2.14...v7.2.15) (2026-12-16)

### Bug Fixes

* **core:** keep objects with internal slots by reference when cloning ([#8939](https://github.com/mikro-orm/mikro-orm/issues/8939)) ([837f08d](https://github.com/mikro-orm/mikro-orm/commit/837f08df4f7b767e294449393a17453d137e45d6)), closes [#8920](https://github.com/mikro-orm/mikro-orm/issues/8920)
* **mongo:** validate top-level keys of upsert data ([#8932](https://github.com/mikro-orm/mikro-orm/issues/8932)) ([8eb656d](https://github.com/mikro-orm/mikro-orm/commit/8eb656dea56176d9f5896ce3595936f40814f79b))
* **mssql:** respect `encrypt` and `trustServerCertificate` parameters in `clientUrl` ([#8930](https://github.com/mikro-orm/mikro-orm/issues/8930)) ([1908669](https://github.com/mikro-orm/mikro-orm/commit/1908669ee54ba246e51e8304a5d085ca3755cd43)), closes [#8836](https://github.com/mikro-orm/mikro-orm/issues/8836)
* **postgres:** alter identity columns in place instead of recreating them ([#8918](https://github.com/mikro-orm/mikro-orm/issues/8918)) ([2320652](https://github.com/mikro-orm/mikro-orm/commit/2320652b39479e50a9dda65ac906a8a6df069283)), closes [#8916](https://github.com/mikro-orm/mikro-orm/issues/8916)
* **schema:** run SQLite table rebuilds in a transaction ([#8917](https://github.com/mikro-orm/mikro-orm/issues/8917)) ([b6cc39f](https://github.com/mikro-orm/mikro-orm/commit/b6cc39fbf0d1752ba27fed13ea000dbff2160c30)), closes [#8915](https://github.com/mikro-orm/mikro-orm/issues/8915)
* **sql:** fix collection operators and joined filters with custom entity names ([#8935](https://github.com/mikro-orm/mikro-orm/issues/8935)) ([39af02b](https://github.com/mikro-orm/mikro-orm/commit/39af02b1ca18e546a4ea16c8dc8ecb8f8cd5ad47)), closes [#8934](https://github.com/mikro-orm/mikro-orm/issues/8934) [#8933](https://github.com/mikro-orm/mikro-orm/issues/8933)

### Performance Improvements

* **core:** compute loaded keys once per populate hint ([#8927](https://github.com/mikro-orm/mikro-orm/issues/8927)) ([a882f5c](https://github.com/mikro-orm/mikro-orm/commit/a882f5c883c9658228ad8cdcc88d20242da67a07))
* **core:** defer nested filter expansion until the property type is known ([#8925](https://github.com/mikro-orm/mikro-orm/issues/8925)) ([c0cf939](https://github.com/mikro-orm/mikro-orm/commit/c0cf939be5e1dbed9eefbe228be149b16bdec6e4))
* **core:** defer property expansion in `EntityData` and `RequiredEntityData` ([#8928](https://github.com/mikro-orm/mikro-orm/issues/8928)) ([6693288](https://github.com/mikro-orm/mikro-orm/commit/6693288ed98c35a4a727d709ac1970f79a1ca3be))
* **core:** reuse validated keys in `AutoPath` ([#8926](https://github.com/mikro-orm/mikro-orm/issues/8926)) ([e99abf8](https://github.com/mikro-orm/mikro-orm/commit/e99abf8fb16f5444c40dac83cabe7335ae767fe7))


## [7.2.14](https://github.com/mikro-orm/mikro-orm/compare/v7.2.13...v7.2.14) (2026-12-12)

### Bug Fixes

* **core:** align collection dataloader results with regular loading ([#8892](https://github.com/mikro-orm/mikro-orm/issues/8892)) ([0cc9a27](https://github.com/mikro-orm/mikro-orm/commit/0cc9a2735378d3fb914603a9bd6fbdd15fe828a1))
* **core:** apply fields and exclude to embeddables in serialize() ([#8878](https://github.com/mikro-orm/mikro-orm/issues/8878)) ([562861c](https://github.com/mikro-orm/mikro-orm/commit/562861cb84a1091dea494ef83290cab52bbed20b))
* **core:** do not duplicate relation filters for repeated populate hints ([#8912](https://github.com/mikro-orm/mikro-orm/issues/8912)) ([e3300ee](https://github.com/mikro-orm/mikro-orm/commit/e3300eeca09203402e1c3369a095e736985163f6)), closes [#8902](https://github.com/mikro-orm/mikro-orm/issues/8902)
* **core:** do not modify caller's options in Collection.matching() ([#8886](https://github.com/mikro-orm/mikro-orm/issues/8886)) ([fbfdd1c](https://github.com/mikro-orm/mikro-orm/commit/fbfdd1c770b2843d5af5129ae7738ebf199dfebd))
* **core:** drop nested nulls from computed properties and JSON arrays with `skipNull` ([#8914](https://github.com/mikro-orm/mikro-orm/issues/8914)) ([df6f807](https://github.com/mikro-orm/mikro-orm/commit/df6f807f776aababee6085ce4e76213f906a9eb3))
* **core:** honor skipNull for decorated computed properties ([#8885](https://github.com/mikro-orm/mikro-orm/issues/8885)) ([1e529a5](https://github.com/mikro-orm/mikro-orm/commit/1e529a5d45e3195365d30a0b02644fef0628bf7a))
* **core:** keep JSON properties intact when serializing with `skipNull` ([#8893](https://github.com/mikro-orm/mikro-orm/issues/8893)) ([868ccad](https://github.com/mikro-orm/mikro-orm/commit/868ccadf0f6064ce2061edaa8228b22dfb6f0b1b))
* **core:** only use the given property of an embeddable in onConflictMergeFields and onConflictExcludeFields ([#8871](https://github.com/mikro-orm/mikro-orm/issues/8871)) ([17052b6](https://github.com/mikro-orm/mikro-orm/commit/17052b60f7f07828b25c0d214a7041404e4f558d))
* **core:** respect explicit and property-level filters in `Collection.loadCount()` ([#8884](https://github.com/mikro-orm/mikro-orm/issues/8884)) ([ae04246](https://github.com/mikro-orm/mikro-orm/commit/ae042464d05cf6ae7f3bbefdffbfd141805a5193))
* **core:** respect the property-level where in Collection.matching() and dataloader init ([#8870](https://github.com/mikro-orm/mikro-orm/issues/8870)) ([dbd15ae](https://github.com/mikro-orm/mikro-orm/commit/dbd15ae4f8fc4b61d3f05acf66f5821fa0702ab2))
* **core:** skip embedded plain objects when populating ([#8900](https://github.com/mikro-orm/mikro-orm/issues/8900)) ([56debb8](https://github.com/mikro-orm/mikro-orm/commit/56debb8fa696ea5ad147d3b66bda14989d70cf87)), closes [#8898](https://github.com/mikro-orm/mikro-orm/issues/8898)
* **core:** unset removed entities from ancestor-typed and TPT child relations ([#8901](https://github.com/mikro-orm/mikro-orm/issues/8901)) ([07b399c](https://github.com/mikro-orm/mikro-orm/commit/07b399c59a75768d83a65eb77545f4bebe86469c)), closes [#8897](https://github.com/mikro-orm/mikro-orm/issues/8897)
* **schema:** match schema-qualified `skipTables` patterns against introspected tables ([#8879](https://github.com/mikro-orm/mikro-orm/issues/8879)) ([3016034](https://github.com/mikro-orm/mikro-orm/commit/30160344120dc55b2bb2f942b43d0222b4f5073e))
* **sql:** copy only existing non-generated columns when rebuilding sqlite tables ([#8911](https://github.com/mikro-orm/mikro-orm/issues/8911)) ([8362abe](https://github.com/mikro-orm/mikro-orm/commit/8362abeaaecf2ec3c9944059046b4c3fee8fbd8c)), closes [#8909](https://github.com/mikro-orm/mikro-orm/issues/8909) [#8910](https://github.com/mikro-orm/mikro-orm/issues/8910)
* **sql:** skip `pragma database_list` when no databases are attached ([#8882](https://github.com/mikro-orm/mikro-orm/issues/8882)) ([7fb791e](https://github.com/mikro-orm/mikro-orm/commit/7fb791ef6cb6215d3fefc93e8c3590dcc01fccfa)), closes [#8881](https://github.com/mikro-orm/mikro-orm/issues/8881)
* **sql:** support `offset` without `limit` in SQLite and MySQL ([#8864](https://github.com/mikro-orm/mikro-orm/issues/8864)) ([eeca2eb](https://github.com/mikro-orm/mikro-orm/commit/eeca2eb8d1bc1a0c0a9a8f56c360298284b14f29)), closes [#8863](https://github.com/mikro-orm/mikro-orm/issues/8863)

### Performance Improvements

* **core:** skip structural comparison of find results against `Loaded<T, L>` ([#8895](https://github.com/mikro-orm/mikro-orm/issues/8895)) ([789784b](https://github.com/mikro-orm/mikro-orm/commit/789784b228578d44a7318969f0da49d376930c9a)), closes [#7325](https://github.com/mikro-orm/mikro-orm/issues/7325) [#7325](https://github.com/mikro-orm/mikro-orm/issues/7325) [#8655](https://github.com/mikro-orm/mikro-orm/issues/8655)
* **query-builder:** relate `QueryBuilder` types by their type arguments ([#8899](https://github.com/mikro-orm/mikro-orm/issues/8899)) ([ff76245](https://github.com/mikro-orm/mikro-orm/commit/ff7624536c270b1aafc9582dffe21403843d3933)), closes [#8894](https://github.com/mikro-orm/mikro-orm/issues/8894) [#8894](https://github.com/mikro-orm/mikro-orm/issues/8894)
* **sql:** skip structural variance measurement of `SqlEntityRepository` ([#8896](https://github.com/mikro-orm/mikro-orm/issues/8896)) ([8a29aea](https://github.com/mikro-orm/mikro-orm/commit/8a29aea3e381fff9358b9019834d6cc0c2aa1e4e)), closes [#8899](https://github.com/mikro-orm/mikro-orm/issues/8899)
* **sql:** skip unused column mapping in buildFields and fix TPT inherited relation filters ([#8905](https://github.com/mikro-orm/mikro-orm/issues/8905)) ([6543f4e](https://github.com/mikro-orm/mikro-orm/commit/6543f4e12b7b2d590212f601eeae55b71d7bcca3))


## [7.2.13](https://github.com/mikro-orm/mikro-orm/compare/v7.2.12...v7.2.13) (2026-11-27)

### Bug Fixes

* **core:** convert single-item M:N payloads to references in `em.assign()` with `onlyOwnProperties` ([#8844](https://github.com/mikro-orm/mikro-orm/issues/8844)) ([011f7af](https://github.com/mikro-orm/mikro-orm/commit/011f7afc9dfaed0ce60089caf0e8c04c8a70c91f))
* **core:** do not cache the loaded length as `loadCount()` after a filtered load ([#8831](https://github.com/mikro-orm/mikro-orm/issues/8831)) ([91b43ee](https://github.com/mikro-orm/mikro-orm/commit/91b43ee0254dc033ee629c02618303334d91ab28)), closes [#8827](https://github.com/mikro-orm/mikro-orm/issues/8827)
* **core:** do not interpret unique key values of upsert data as query operators ([#8840](https://github.com/mikro-orm/mikro-orm/issues/8840)) ([d651c4a](https://github.com/mikro-orm/mikro-orm/commit/d651c4a1c38b72aee7511b8398225a222cf35549))
* **core:** do not update unchanged polymorphic to-one relations on every flush ([#8833](https://github.com/mikro-orm/mikro-orm/issues/8833)) ([3f43769](https://github.com/mikro-orm/mikro-orm/commit/3f43769689519c57309734ccfcd71cfead9e5585)), closes [#8832](https://github.com/mikro-orm/mikro-orm/issues/8832)
* **core:** fix joined populate of polymorphic targets with bigint or composite PKs ([#8835](https://github.com/mikro-orm/mikro-orm/issues/8835)) ([5f40a5e](https://github.com/mikro-orm/mikro-orm/commit/5f40a5e670f569d035d9af0b7d84ba02c4cd1d50)), closes [#8833](https://github.com/mikro-orm/mikro-orm/issues/8833)
* **core:** ignore collection operators when inferring the populate condition ([#8857](https://github.com/mikro-orm/mikro-orm/issues/8857)) ([92cefad](https://github.com/mikro-orm/mikro-orm/commit/92cefad0f7d907d77a7356fdca1abdf1ca1537bd))
* **core:** respect ssl query parameters in `clientUrl` ([#8836](https://github.com/mikro-orm/mikro-orm/issues/8836)) ([3843b78](https://github.com/mikro-orm/mikro-orm/commit/3843b785997670d239d8b7c2352753c672bbcc94))
* **mongo:** set the initial version on rows inserted by `upsertMany` ([#8853](https://github.com/mikro-orm/mikro-orm/issues/8853)) ([2dc565c](https://github.com/mikro-orm/mikro-orm/commit/2dc565c460535931d36394206cbb8360ef7f508a))
* **mongo:** store object values with an `$inc` key as they are ([#8848](https://github.com/mikro-orm/mikro-orm/issues/8848)) ([c0892d7](https://github.com/mikro-orm/mikro-orm/commit/c0892d78b2b51caa9fdeef03807694f88a2d6aee))
* **postgres:** do not re-emit routines with parameterised parameter or return types ([#8856](https://github.com/mikro-orm/mikro-orm/issues/8856)) ([b7df31f](https://github.com/mikro-orm/mikro-orm/commit/b7df31f546b9fae0aa051527800dfb5ce1e26dd4))
* **postgres:** drop database-only routines with OUT params, overloads and multi-word types ([#8854](https://github.com/mikro-orm/mikro-orm/issues/8854)) ([021cb2e](https://github.com/mikro-orm/mikro-orm/commit/021cb2e4d7a89c1ec506ac5e66e7a56cb0ed638b))
* **schema:** quote introspected routine, view and dotted table names correctly ([#8850](https://github.com/mikro-orm/mikro-orm/issues/8850)) ([e9fd363](https://github.com/mikro-orm/mikro-orm/commit/e9fd363f19545f31dd753f6b15e3fcff5ba61ac1))
* **sql:** apply entity filters inside collection operator subqueries ([#8843](https://github.com/mikro-orm/mikro-orm/issues/8843)) ([1351f00](https://github.com/mikro-orm/mikro-orm/commit/1351f00ec2db124ba91d7f9f9e3d806027ad086f)), closes [#6566](https://github.com/mikro-orm/mikro-orm/issues/6566)
* **sql:** match null values listed in `$in` and `$nin` ([#8830](https://github.com/mikro-orm/mikro-orm/issues/8830)) ([12559f9](https://github.com/mikro-orm/mikro-orm/commit/12559f9ce507c244d0f7f5d35613bcc3b0da4ae0)), closes [#8829](https://github.com/mikro-orm/mikro-orm/issues/8829) [#8828](https://github.com/mikro-orm/mikro-orm/issues/8828)
* **sql:** reject non-object `having` in find and count options ([#8839](https://github.com/mikro-orm/mikro-orm/issues/8839)) ([eae4f30](https://github.com/mikro-orm/mikro-orm/commit/eae4f30d5871d52a6dcb705285b4179bebcb6992))


## [6.6.20](https://github.com/mikro-orm/mikro-orm/compare/v6.6.19...v6.6.20) (2026-11-27)


### Bug Fixes

* **core:** convert single-item M:N payloads to references in `em.assign()` with `onlyOwnProperties` ([#8847](https://github.com/mikro-orm/mikro-orm/issues/8847)) ([fae707b](https://github.com/mikro-orm/mikro-orm/commit/fae707b27a0480db770961d63194f7a9d5235602)), closes [#8844](https://github.com/mikro-orm/mikro-orm/issues/8844)
* **core:** do not interpret unique key values of upsert data as query operators ([#8846](https://github.com/mikro-orm/mikro-orm/issues/8846)) ([c724006](https://github.com/mikro-orm/mikro-orm/commit/c724006d2bc595e98342c98b61535fab5322d947)), closes [#8840](https://github.com/mikro-orm/mikro-orm/issues/8840)
* **core:** respect ssl query parameters in `clientUrl` ([#8837](https://github.com/mikro-orm/mikro-orm/issues/8837)) ([a171930](https://github.com/mikro-orm/mikro-orm/commit/a171930196291cf81b49fd837e58803bf9a4b669))
* **core:** separate a negative parameter from a preceding minus ([#8820](https://github.com/mikro-orm/mikro-orm/issues/8820)) ([3e6c80f](https://github.com/mikro-orm/mikro-orm/commit/3e6c80f9ef238a07be384dcf44fd15ec3fe0c632)), closes [#8819](https://github.com/mikro-orm/mikro-orm/issues/8819)
* **mongo:** store object values with an `$inc` key as they are ([#8851](https://github.com/mikro-orm/mikro-orm/issues/8851)) ([04afe98](https://github.com/mikro-orm/mikro-orm/commit/04afe98d6332c5ddfeb12adfec4edc45da14020d)), closes [#8848](https://github.com/mikro-orm/mikro-orm/issues/8848)
* **sql:** apply entity filters inside collection operator subqueries ([#8849](https://github.com/mikro-orm/mikro-orm/issues/8849)) ([1ea2ca1](https://github.com/mikro-orm/mikro-orm/commit/1ea2ca1efeef47b20ecf06fe1e37c9c147c0a8b1)), closes [#8843](https://github.com/mikro-orm/mikro-orm/issues/8843)
* **sql:** reject non-object `having` in find and count options ([#8842](https://github.com/mikro-orm/mikro-orm/issues/8842)) ([626c195](https://github.com/mikro-orm/mikro-orm/commit/626c1950c7167753f415dd2a965e2780fe901f29)), closes [#8839](https://github.com/mikro-orm/mikro-orm/issues/8839)





## [7.2.12](https://github.com/mikro-orm/mikro-orm/compare/v7.2.11...v7.2.12) (2026-11-25)

### Bug Fixes

* **cli:** respect `.mjs` and `.cjs` output paths in `mikro-orm compile` ([#8795](https://github.com/mikro-orm/mikro-orm/issues/8795)) ([7fd773e](https://github.com/mikro-orm/mikro-orm/commit/7fd773ef7b0b5f3abdc2db8a9b2d50f5e5354e74))
* **core:** accept fractional seconds in TimeType ([#8759](https://github.com/mikro-orm/mikro-orm/issues/8759)) ([62aea84](https://github.com/mikro-orm/mikro-orm/commit/62aea84a5d24da27ca87c97ba7138dcc100601c1))
* **core:** keep TPT parent tables first with a self-reference on the root ([#8804](https://github.com/mikro-orm/mikro-orm/issues/8804)) ([33f4e66](https://github.com/mikro-orm/mikro-orm/commit/33f4e669fdc7f4444914ea93d71176adb2eb49fc)), closes [#8422](https://github.com/mikro-orm/mikro-orm/issues/8422)
* **core:** keep unflushed inverse 1:1 changes when the relation is populated again ([#8817](https://github.com/mikro-orm/mikro-orm/issues/8817)) ([314960d](https://github.com/mikro-orm/mikro-orm/commit/314960dfddd56bc54ecc3be6e9a258e62dfaf9d2)), closes [#8692](https://github.com/mikro-orm/mikro-orm/issues/8692) [#8814](https://github.com/mikro-orm/mikro-orm/issues/8814)
* **core:** persist extra updates of TPT parent table properties ([#8803](https://github.com/mikro-orm/mikro-orm/issues/8803)) ([b264d54](https://github.com/mikro-orm/mikro-orm/commit/b264d54555bdcf5540e4da54d020754d056ef72a)), closes [#8801](https://github.com/mikro-orm/mikro-orm/issues/8801)
* **core:** scope relation `filters` override to the relation and its nested joins ([#8809](https://github.com/mikro-orm/mikro-orm/issues/8809)) ([e8d31d1](https://github.com/mikro-orm/mikro-orm/commit/e8d31d1de103e9b387b255cfade543ae79aa20ab)), closes [#8807](https://github.com/mikro-orm/mikro-orm/issues/8807)
* **core:** separate a negative parameter from a preceding minus ([#8819](https://github.com/mikro-orm/mikro-orm/issues/8819)) ([8d1aa51](https://github.com/mikro-orm/mikro-orm/commit/8d1aa518283953a6dfbf333c89005b452c2dd5a5))
* **core:** track hydration-time propagation explicitly instead of via shared hydrator state ([#8822](https://github.com/mikro-orm/mikro-orm/issues/8822)) ([4bed003](https://github.com/mikro-orm/mikro-orm/commit/4bed00361107a5fabeef5b23204177ab31cc6588)), closes [#8816](https://github.com/mikro-orm/mikro-orm/issues/8816) [#8816](https://github.com/mikro-orm/mikro-orm/issues/8816) [#8815](https://github.com/mikro-orm/mikro-orm/issues/8815)
* **core:** update related entities with falsy primary keys in `assign()` ([#8806](https://github.com/mikro-orm/mikro-orm/issues/8806)) ([d19dc8a](https://github.com/mikro-orm/mikro-orm/commit/d19dc8a66295ee68b749501bc2aa3ab315426f44)), closes [#8757](https://github.com/mikro-orm/mikro-orm/issues/8757)
* **seeder:** generate valid JavaScript for seeders created with `emit: 'js'` ([#8794](https://github.com/mikro-orm/mikro-orm/issues/8794)) ([a93e321](https://github.com/mikro-orm/mikro-orm/commit/a93e321c211ba5cd6ca307ef95f81ab1c7cd0987))

### Performance Improvements

* **core:** group 1:m dataloader results by owner instead of filtering per collection ([#8800](https://github.com/mikro-orm/mikro-orm/issues/8800)) ([8561267](https://github.com/mikro-orm/mikro-orm/commit/8561267e9cf8105f2e82d8d6f4997406b8b20d92))
* **sql:** avoid quadratic diff of M:N collections in `syncCollections` ([#8791](https://github.com/mikro-orm/mikro-orm/issues/8791)) ([33e9f16](https://github.com/mikro-orm/mikro-orm/commit/33e9f16ed131c4145c5f6e173430048b48e46fbe)), closes [#8788](https://github.com/mikro-orm/mikro-orm/issues/8788)


## [7.2.11](https://github.com/mikro-orm/mikro-orm/compare/v7.2.10...v7.2.11) (2026-11-20)

### Bug Fixes

* **core:** do not replace entity methods with unknown keys in `assign()` ([#8771](https://github.com/mikro-orm/mikro-orm/issues/8771)) ([d411df7](https://github.com/mikro-orm/mikro-orm/commit/d411df7eae79c27ff12b56c474c615149851fe49))
* **core:** honor the per-call fail handler in `ScalarReference.loadOrFail()` ([#8767](https://github.com/mikro-orm/mikro-orm/issues/8767)) ([3728594](https://github.com/mikro-orm/mikro-orm/commit/3728594f52bfc2e10df4b259bfd523ec77492c9a)), closes [#8758](https://github.com/mikro-orm/mikro-orm/issues/8758)
* **core:** ignore commas inside default values when reading constructor params ([#8752](https://github.com/mikro-orm/mikro-orm/issues/8752)) ([be50fca](https://github.com/mikro-orm/mikro-orm/commit/be50fca3baae0749dc0e99efe0818b53a4d43fc0))
* **core:** include filter params in the result cache key of queries loading relations ([#8770](https://github.com/mikro-orm/mikro-orm/issues/8770)) ([dfedae2](https://github.com/mikro-orm/mikro-orm/commit/dfedae260b8b7f245820c5bda9ab34867cb8b596))
* **core:** mark populated collection partial only when the populate filter targets it ([#8755](https://github.com/mikro-orm/mikro-orm/issues/8755)) ([f882683](https://github.com/mikro-orm/mikro-orm/commit/f882683f0c055cace50cf395f44f629e4ec90655)), closes [#8753](https://github.com/mikro-orm/mikro-orm/issues/8753)
* **core:** reuse identity-map entries with falsy primary keys ([#8757](https://github.com/mikro-orm/mikro-orm/issues/8757)) ([8a9cc31](https://github.com/mikro-orm/mikro-orm/commit/8a9cc318a76210bbee55bc0679409c6c9f4e4393))
* **mssql:** quote schema, table and column names in schema helper queries ([#8784](https://github.com/mikro-orm/mikro-orm/issues/8784)) ([bd0e282](https://github.com/mikro-orm/mikro-orm/commit/bd0e282e3448f52e3cc3a1aeacae01e555a1acd3))
* **mysql:** read enum items of tables with a quote in their name ([#8779](https://github.com/mikro-orm/mikro-orm/issues/8779)) ([4938fee](https://github.com/mikro-orm/mikro-orm/commit/4938fee733528fbf6bfecb19181ec29a791fdfa7))
* **oracle:** keep dollar signs followed by digits in values intact ([#8782](https://github.com/mikro-orm/mikro-orm/issues/8782)) ([da3a550](https://github.com/mikro-orm/mikro-orm/commit/da3a550ed90faae782532e500eb7f896c9b41d67))
* **seeder:** normalize the seeder name to a valid class identifier in `seeder:create` ([#8780](https://github.com/mikro-orm/mikro-orm/issues/8780)) ([107748d](https://github.com/mikro-orm/mikro-orm/commit/107748d8a47b2d08e4a8d5f67d864dbe9ecbab67))
* **sql:** handle unusual identifier names in schema introspection ([#8783](https://github.com/mikro-orm/mikro-orm/issues/8783)) ([b382fd8](https://github.com/mikro-orm/mikro-orm/commit/b382fd800a64a177175d4c17f87222b2a06d11c3))
* **sql:** keep question marks in identifiers and inlined values out of placeholder matching ([#8769](https://github.com/mikro-orm/mikro-orm/issues/8769)) ([84b4ac6](https://github.com/mikro-orm/mikro-orm/commit/84b4ac643256e235da9f0e6b55482085421c57f8))
* **sql:** quote every part of dotted identifiers ([#8765](https://github.com/mikro-orm/mikro-orm/issues/8765)) ([527a554](https://github.com/mikro-orm/mikro-orm/commit/527a55475a7f293b6253bc9dc00f3996e41c7d05)), closes [#8760](https://github.com/mikro-orm/mikro-orm/issues/8760)

### Performance Improvements

* **core:** compute populate child fields once per relation instead of per entity ([#8764](https://github.com/mikro-orm/mikro-orm/issues/8764)) ([0f555cf](https://github.com/mikro-orm/mikro-orm/commit/0f555cf0f2ac6975f15dbf490bbd4d21c413efaa))
* **core:** reassign collection indexes once when removing many items ([#8761](https://github.com/mikro-orm/mikro-orm/issues/8761)) ([01861d0](https://github.com/mikro-orm/mikro-orm/commit/01861d033252621d980c37ae1968f7940b073527))


## [6.6.19](https://github.com/mikro-orm/mikro-orm/compare/v6.6.18...v6.6.19) (2026-11-20)


### Bug Fixes

* **core:** do not replace entity methods with unknown keys in `assign()` ([#8773](https://github.com/mikro-orm/mikro-orm/issues/8773)) ([039b436](https://github.com/mikro-orm/mikro-orm/commit/039b436b2b6c85f349278d73ee98141c9b93492a)), closes [#8771](https://github.com/mikro-orm/mikro-orm/issues/8771)
* **core:** include filter params in the result cache key of queries loading relations ([#8772](https://github.com/mikro-orm/mikro-orm/issues/8772)) ([ba86f48](https://github.com/mikro-orm/mikro-orm/commit/ba86f48e59ab32bb44453cbcb9a42aa6ccaf4b59)), closes [#8770](https://github.com/mikro-orm/mikro-orm/issues/8770)
* **sql:** reject queries with more placeholders than parameters ([#8774](https://github.com/mikro-orm/mikro-orm/issues/8774)) ([4a68331](https://github.com/mikro-orm/mikro-orm/commit/4a683312363728627eb99ef152a7549bba2467d0)), closes [#8769](https://github.com/mikro-orm/mikro-orm/issues/8769)





## [7.2.10](https://github.com/mikro-orm/mikro-orm/compare/v7.2.9...v7.2.10) (2026-11-16)

### Bug Fixes

* **cli:** resolve `MIKRO_ORM_TYPE=mongo` to the mongo driver ([#8723](https://github.com/mikro-orm/mikro-orm/issues/8723)) ([daf5d62](https://github.com/mikro-orm/mikro-orm/commit/daf5d62669ed9fac1351ee428eaa47fbc22104c3))
* **core:** accept numeric strings in `limit` and `offset` options ([#8697](https://github.com/mikro-orm/mikro-orm/issues/8697)) ([8693316](https://github.com/mikro-orm/mikro-orm/commit/86933164f9481fe15eb5cfd3138b35ea7dd6581f))
* **core:** do not mark refreshed m:n items with custom types as dirty ([#8742](https://github.com/mikro-orm/mikro-orm/issues/8742)) ([aabaa17](https://github.com/mikro-orm/mikro-orm/commit/aabaa170337d6d6f621e78636b0d64701460911f)), closes [#8739](https://github.com/mikro-orm/mikro-orm/issues/8739)
* **core:** do not queue auto-flush when loading 1:m collections ([#8699](https://github.com/mikro-orm/mikro-orm/issues/8699)) ([263b7ed](https://github.com/mikro-orm/mikro-orm/commit/263b7ede514388465993e30533e9e77f19fae778)), closes [#6982](https://github.com/mikro-orm/mikro-orm/issues/6982)
* **core:** hydrate formulas typed as number to numbers ([#8711](https://github.com/mikro-orm/mikro-orm/issues/8711)) ([fb1ad05](https://github.com/mikro-orm/mikro-orm/commit/fb1ad0571464703c6bedea196134bb7741192208)), closes [#8694](https://github.com/mikro-orm/mikro-orm/issues/8694)
* **core:** keep the CLI's dynamicImportProvider when re-creating Configuration ([#8714](https://github.com/mikro-orm/mikro-orm/issues/8714)) ([f54d8b6](https://github.com/mikro-orm/mikro-orm/commit/f54d8b633154de4e6dfa0843faf929261d2a3fac))
* **core:** keep trailing empty strings in string arrays on non-postgres platforms ([#8720](https://github.com/mikro-orm/mikro-orm/issues/8720)) ([de1ad6f](https://github.com/mikro-orm/mikro-orm/commit/de1ad6f4a8a770708ae4b9822492a8e71b4bde72)), closes [#8719](https://github.com/mikro-orm/mikro-orm/issues/8719)
* **core:** keep unflushed collection changes in `em.populate()` ([#8692](https://github.com/mikro-orm/mikro-orm/issues/8692)) ([149a957](https://github.com/mikro-orm/mikro-orm/commit/149a9572466931b1291f436e2ae54da6768709b9)), closes [#8690](https://github.com/mikro-orm/mikro-orm/issues/8690)
* **core:** match upserted rows by all onConflictFields ([#8696](https://github.com/mikro-orm/mikro-orm/issues/8696)) ([43943c2](https://github.com/mikro-orm/mikro-orm/commit/43943c270cdeb91d7942e05507b5954d735f09cf)), closes [#8695](https://github.com/mikro-orm/mikro-orm/issues/8695) [#8294](https://github.com/mikro-orm/mikro-orm/issues/8294)
* **core:** snapshot merged `targetKey` and polymorphic to-one relations correctly ([#8715](https://github.com/mikro-orm/mikro-orm/issues/8715)) ([faf7597](https://github.com/mikro-orm/mikro-orm/commit/faf7597e35f02565c011b50444ca4a66778d6836)), closes [#8661](https://github.com/mikro-orm/mikro-orm/issues/8661)
* **mssql:** do not mark string properties with a custom column type as dirty after load ([#8747](https://github.com/mikro-orm/mikro-orm/issues/8747)) ([b5adf83](https://github.com/mikro-orm/mikro-orm/commit/b5adf839c0d1a1c67198c0b2d3bf78ca17fc2076)), closes [#8740](https://github.com/mikro-orm/mikro-orm/issues/8740)
* **mssql:** map date results of joined relations to strings ([#8734](https://github.com/mikro-orm/mikro-orm/issues/8734)) ([f93338d](https://github.com/mikro-orm/mikro-orm/commit/f93338dba79527b88ccab01afc5bc90a52c29c73)), closes [#8540](https://github.com/mikro-orm/mikro-orm/issues/8540) [#8733](https://github.com/mikro-orm/mikro-orm/issues/8733)
* **mssql:** validate pooled connections without a query ([#8743](https://github.com/mikro-orm/mikro-orm/issues/8743)) ([5ca2b66](https://github.com/mikro-orm/mikro-orm/commit/5ca2b66f66770aa6534f2f32478450948206d2b1)), closes [#8741](https://github.com/mikro-orm/mikro-orm/issues/8741)
* **postgres:** quote array elements that postgres would read differently ([#8748](https://github.com/mikro-orm/mikro-orm/issues/8748)) ([fab35eb](https://github.com/mikro-orm/mikro-orm/commit/fab35ebec7685eac20711a9f209ea1d585fb0504)), closes [#8730](https://github.com/mikro-orm/mikro-orm/issues/8730)
* **postgres:** quote the sequence name in setval and nextval when adding autoincrement ([#8731](https://github.com/mikro-orm/mikro-orm/issues/8731)) ([06d42e4](https://github.com/mikro-orm/mikro-orm/commit/06d42e43686e01eac7942ece08e9d64000689584))

### Performance Improvements

* **core:** avoid per-entity sets and repeated property lookups in `toObject()` ([#8701](https://github.com/mikro-orm/mikro-orm/issues/8701)) ([4dd6f2c](https://github.com/mikro-orm/mikro-orm/commit/4dd6f2cf253d37f6cfb3c17067aeb861cc2c4377))
* **core:** cut per-entity allocations when computing change sets ([#8707](https://github.com/mikro-orm/mikro-orm/issues/8707)) ([111ed44](https://github.com/mikro-orm/mikro-orm/commit/111ed44f4499eed268c569b46e1ae7404ed0d927))
* **core:** mark collections and references on the prototype ([#8700](https://github.com/mikro-orm/mikro-orm/issues/8700)) ([2e2b1a1](https://github.com/mikro-orm/mikro-orm/commit/2e2b1a1e5797452742d8da0e92664f3e3a9877bf))
* **core:** reset wrapper fields instead of deleting them ([#8698](https://github.com/mikro-orm/mikro-orm/issues/8698)) ([90373ae](https://github.com/mikro-orm/mikro-orm/commit/90373aec6dd8270d98ba81cdfdadd73281746934))
* **core:** skip `ensurePropagation()` for entities without bidirectional to-one relations ([#8702](https://github.com/mikro-orm/mikro-orm/issues/8702)) ([137a009](https://github.com/mikro-orm/mikro-orm/commit/137a009ddeeefaeafd9a18483740df30447d9c68)), closes [#8671](https://github.com/mikro-orm/mikro-orm/issues/8671)
* **core:** skip the merge cascade for entities freshly mapped via `em.map()` ([#8708](https://github.com/mikro-orm/mikro-orm/issues/8708)) ([5ab8e1d](https://github.com/mikro-orm/mikro-orm/commit/5ab8e1deb657a4d91a894bdc0184617aa62939cd))
* **core:** speed up flushing removed entities ([#8709](https://github.com/mikro-orm/mikro-orm/issues/8709)) ([e9012dc](https://github.com/mikro-orm/mikro-orm/commit/e9012dcfff60c81ad599b04d207ebbc2593976b1)), closes [#8698](https://github.com/mikro-orm/mikro-orm/issues/8698)
* **core:** trim per-row overhead when reading entities ([#8710](https://github.com/mikro-orm/mikro-orm/issues/8710)) ([70777a3](https://github.com/mikro-orm/mikro-orm/commit/70777a36bc4be802ad37bada5b11dc5571c90d77))
* **core:** walk only props with `onUpdate` hooks when computing update change sets ([#8718](https://github.com/mikro-orm/mikro-orm/issues/8718)) ([0599484](https://github.com/mikro-orm/mikro-orm/commit/05994849edba9a45540b6edc3f1b2c65bc879435))
* **sql:** precompute joined column aliases and stop deleting them per row ([#8704](https://github.com/mikro-orm/mikro-orm/issues/8704)) ([21d7c6f](https://github.com/mikro-orm/mikro-orm/commit/21d7c6fc0fd3cd8880e62f5f0aa8bcf23a6f5170))


## [7.2.9](https://github.com/mikro-orm/mikro-orm/compare/v7.2.8...v7.2.9) (2026-11-12)

### Bug Fixes

* **cli:** resolve TS loaders from the project root ([#8669](https://github.com/mikro-orm/mikro-orm/issues/8669)) ([1b655f9](https://github.com/mikro-orm/mikro-orm/commit/1b655f9bcdf0b07e0922bb3a45e1f19fb28731bd))
* **core:** accept `FindOptions<T>` typed options in generic `find()` wrappers ([#8662](https://github.com/mikro-orm/mikro-orm/issues/8662)) ([932227e](https://github.com/mikro-orm/mikro-orm/commit/932227ea6669bf6e7ec359d4da3463765109c35e)), closes [#8655](https://github.com/mikro-orm/mikro-orm/issues/8655)
* **core:** clean up the serialization context when `toObject()` or `serialize()` throws ([#8636](https://github.com/mikro-orm/mikro-orm/issues/8636)) ([70ce74e](https://github.com/mikro-orm/mikro-orm/commit/70ce74e908472ed6943e04d97d2556e04ce4e010))
* **core:** detect in-place mutations of Date properties on loaded entities ([#8675](https://github.com/mikro-orm/mikro-orm/issues/8675)) ([2a02c9f](https://github.com/mikro-orm/mikro-orm/commit/2a02c9f0f6edabd551181bdf23e80aa60ebb7588)), closes [#4391](https://github.com/mikro-orm/mikro-orm/issues/4391)
* **core:** do not propagate STI sibling property checks to other subtypes ([#8688](https://github.com/mikro-orm/mikro-orm/issues/8688)) ([b0b2303](https://github.com/mikro-orm/mikro-orm/commit/b0b2303b98abccaabb976e2431c05c745d4c398d)), closes [#8687](https://github.com/mikro-orm/mikro-orm/issues/8687)
* **core:** don't re-query empty inverse 1:1 relations on repeated populate ([#8627](https://github.com/mikro-orm/mikro-orm/issues/8627)) ([b074921](https://github.com/mikro-orm/mikro-orm/commit/b074921516d0e58ae190688986a4e81b34238323)), closes [#8624](https://github.com/mikro-orm/mikro-orm/issues/8624)
* **core:** fill extra columns of a composite FK referencing non-PK target columns ([#8646](https://github.com/mikro-orm/mikro-orm/issues/8646)) ([14737a2](https://github.com/mikro-orm/mikro-orm/commit/14737a2349c834dbb39e1dc82bd5adf32fb2531c)), closes [#8641](https://github.com/mikro-orm/mikro-orm/issues/8641) [#8640](https://github.com/mikro-orm/mikro-orm/issues/8640)
* **core:** keep unrefreshed properties in the snapshot on partial refresh ([#8633](https://github.com/mikro-orm/mikro-orm/issues/8633)) ([254f21f](https://github.com/mikro-orm/mikro-orm/commit/254f21f2450f69e9887b5de17e59237bcbff9eb6)), closes [#8632](https://github.com/mikro-orm/mikro-orm/issues/8632)
* **core:** mark entities managed when merged via em.merge() ([#8666](https://github.com/mikro-orm/mikro-orm/issues/8666)) ([1969694](https://github.com/mikro-orm/mikro-orm/commit/1969694e0b522ca9c4b6b9067c6dc2a3bbac2a71))
* **core:** reject unparseable date strings with ValidationError in assign() ([#8658](https://github.com/mikro-orm/mikro-orm/issues/8658)) ([092e0ba](https://github.com/mikro-orm/mikro-orm/commit/092e0ba5e03428ee57a4f60d63e57554899e9b19)), closes [#8656](https://github.com/mikro-orm/mikro-orm/issues/8656)
* **core:** reuse managed entity in `findOne` when `fields` name an inline embeddable ([#8626](https://github.com/mikro-orm/mikro-orm/issues/8626)) ([6b79fad](https://github.com/mikro-orm/mikro-orm/commit/6b79fadc823d05fb80af98a2f4230847ba937018)), closes [#8625](https://github.com/mikro-orm/mikro-orm/issues/8625)
* **core:** store the database value of the FK in the snapshot set during hydration ([#8661](https://github.com/mikro-orm/mikro-orm/issues/8661)) ([a868c92](https://github.com/mikro-orm/mikro-orm/commit/a868c92cb82051bf48ff44f8ca00e04eff3ea8e7)), closes [#8657](https://github.com/mikro-orm/mikro-orm/issues/8657)
* **core:** treat copies of a custom type instance as the same type in polymorphic embeddables ([#8651](https://github.com/mikro-orm/mikro-orm/issues/8651)) ([10a0998](https://github.com/mikro-orm/mikro-orm/commit/10a0998390e36e5a3d22d4d997e234992e702267)), closes [#8650](https://github.com/mikro-orm/mikro-orm/issues/8650)
* **core:** write a scalar composite FK value to the column referencing the target PK ([#8645](https://github.com/mikro-orm/mikro-orm/issues/8645)) ([c9cbb76](https://github.com/mikro-orm/mikro-orm/commit/c9cbb76ec85f817a6032dd25168e94f662a68789)), closes [#8644](https://github.com/mikro-orm/mikro-orm/issues/8644) [#7764](https://github.com/mikro-orm/mikro-orm/issues/7764) [#8640](https://github.com/mikro-orm/mikro-orm/issues/8640) [#8641](https://github.com/mikro-orm/mikro-orm/issues/8641)
* **mongo:** map property names to field names in the partial index `where` ([#8635](https://github.com/mikro-orm/mikro-orm/issues/8635)) ([1dd8144](https://github.com/mikro-orm/mikro-orm/commit/1dd8144f49f0b259873025a0aa629c23ee1e7765)), closes [#7593](https://github.com/mikro-orm/mikro-orm/issues/7593)
* **mongo:** return the stored version from `em.upsert()` and `em.upsertMany()` ([#8623](https://github.com/mikro-orm/mikro-orm/issues/8623)) ([3af6998](https://github.com/mikro-orm/mikro-orm/commit/3af6998b33714cb438bc1fbe9ac94f8a112c2509)), closes [#8620](https://github.com/mikro-orm/mikro-orm/issues/8620)
* **mssql:** raise the default request timeout to 60s ([#8647](https://github.com/mikro-orm/mikro-orm/issues/8647)) ([7ac45dc](https://github.com/mikro-orm/mikro-orm/commit/7ac45dce633e68bbaa0b35db4f1c62e149387313))
* **mysql:** unescape quotes in introspected check constraint expressions ([#8639](https://github.com/mikro-orm/mikro-orm/issues/8639)) ([9481b56](https://github.com/mikro-orm/mikro-orm/commit/9481b56dedd29917ec3b7e0cd366bd4208a1afc2)), closes [#8485](https://github.com/mikro-orm/mikro-orm/issues/8485)
* **oracledb:** keep fractional seconds on datetime values returned via OUT binds ([#8621](https://github.com/mikro-orm/mikro-orm/issues/8621)) ([0ab4a51](https://github.com/mikro-orm/mikro-orm/commit/0ab4a514f00be6de3ad1ec6586d2627b84df7a6c))
* **postgres:** don't diff a check over a list of values as an enum ([#8653](https://github.com/mikro-orm/mikro-orm/issues/8653)) ([64bd76a](https://github.com/mikro-orm/mikro-orm/commit/64bd76a93c3b7e8310bde43dbedd597964bd0364)), closes [#8652](https://github.com/mikro-orm/mikro-orm/issues/8652)
* **schema:** do not diff enum items of a non-enum STI discriminator column ([#8689](https://github.com/mikro-orm/mikro-orm/issues/8689)) ([e972fbd](https://github.com/mikro-orm/mikro-orm/commit/e972fbdaa5edb1a7542f2225f4f33fe3b46cf52a))
* **sql:** bump the version property when `upsert()` updates an existing row ([#8620](https://github.com/mikro-orm/mikro-orm/issues/8620)) ([303b051](https://github.com/mikro-orm/mikro-orm/commit/303b051ec9897d58bb0d03875be99149ff8a992b))
* **sql:** compare bigint defaults by value ([#8631](https://github.com/mikro-orm/mikro-orm/issues/8631)) ([4c740be](https://github.com/mikro-orm/mikro-orm/commit/4c740beb5d370ab655d888d00c5e9d1f67c2737f)), closes [#8132](https://github.com/mikro-orm/mikro-orm/issues/8132) [#8132](https://github.com/mikro-orm/mikro-orm/issues/8132) [#7796](https://github.com/mikro-orm/mikro-orm/issues/7796)
* **sql:** merge every column of a composite FK on upsert conflict ([#8648](https://github.com/mikro-orm/mikro-orm/issues/8648)) ([0a2d093](https://github.com/mikro-orm/mikro-orm/commit/0a2d0931cbdaa0e77713ea6955285e9e7452d213)), closes [#8643](https://github.com/mikro-orm/mikro-orm/issues/8643) [#8642](https://github.com/mikro-orm/mikro-orm/issues/8642)
* **sql:** reject non-string order directions in `orderBy` ([#8680](https://github.com/mikro-orm/mikro-orm/issues/8680)) ([87baf9b](https://github.com/mikro-orm/mikro-orm/commit/87baf9b2b2c7ae0ed6f3895ea1aefefac46c0e72))
* **sql:** run joined `qb.update()` and `qb.delete()` as write queries in `execute()` ([#8628](https://github.com/mikro-orm/mikro-orm/issues/8628)) ([a70a72a](https://github.com/mikro-orm/mikro-orm/commit/a70a72a7936e258f52a462c5dc2688b03466616c))
* **sql:** skip generated columns in `em.clone()` and `qb.insertFrom()` ([#8638](https://github.com/mikro-orm/mikro-orm/issues/8638)) ([1ec3972](https://github.com/mikro-orm/mikro-orm/commit/1ec3972f20ddbc8d13c6b9440fd9d725c4f9c92c))

### Performance Improvements

* **core:** avoid deopt loop when cloning query builder state ([#8686](https://github.com/mikro-orm/mikro-orm/issues/8686)) ([20ea3cb](https://github.com/mikro-orm/mikro-orm/commit/20ea3cb2ad18f74238dab56eed456ff2aa0d3115))
* **core:** keep scalar properties as plain data properties ([#8671](https://github.com/mikro-orm/mikro-orm/issues/8671)) ([e312571](https://github.com/mikro-orm/mikro-orm/commit/e312571bc5071a7df8ed41bbb48a416e739847b6)), closes [#6982](https://github.com/mikro-orm/mikro-orm/issues/6982)
* **core:** skip re-snapshotting entities freshly mapped via em.map() ([#8676](https://github.com/mikro-orm/mikro-orm/issues/8676)) ([e5e655c](https://github.com/mikro-orm/mikro-orm/commit/e5e655cf02d5f0eb7c55356840b768e1418c4e3c))
* **core:** use Object.keys in getObjectQueryKeys ([#8672](https://github.com/mikro-orm/mikro-orm/issues/8672)) ([c6c1903](https://github.com/mikro-orm/mikro-orm/commit/c6c1903d8512fc69b8d83fd4f2b6e15b30d26d13))
* **postgres:** escape string literals in linear time ([#8659](https://github.com/mikro-orm/mikro-orm/issues/8659)) ([2929460](https://github.com/mikro-orm/mikro-orm/commit/2929460b9876e109432ed42d904673d2a3b7d689)), closes [#8001](https://github.com/mikro-orm/mikro-orm/issues/8001)


## [6.6.18](https://github.com/mikro-orm/mikro-orm/compare/v6.6.17...v6.6.18) (2026-11-12)


### Bug Fixes

* **core:** allow falsy values in concurrency checks (backport to 6.x) ([#8524](https://github.com/mikro-orm/mikro-orm/issues/8524)) ([28a83f8](https://github.com/mikro-orm/mikro-orm/commit/28a83f8e9eaa83a7736ce8705c600a0054484ada)), closes [#8318](https://github.com/mikro-orm/mikro-orm/issues/8318) [#8318](https://github.com/mikro-orm/mikro-orm/issues/8318)
* **core:** detect changes to decimal strings beyond double precision (backport to 6.x) ([#8566](https://github.com/mikro-orm/mikro-orm/issues/8566)) ([3a2b4f9](https://github.com/mikro-orm/mikro-orm/commit/3a2b4f989c4feb3db91d2caf27aafe058d6638eb)), closes [#8368](https://github.com/mikro-orm/mikro-orm/issues/8368) [#8368](https://github.com/mikro-orm/mikro-orm/issues/8368)
* **core:** don't double-wrap `orderBy` in M:N dataloader batch load (backport to 6.x) ([#8563](https://github.com/mikro-orm/mikro-orm/issues/8563)) ([ca7d715](https://github.com/mikro-orm/mikro-orm/commit/ca7d715d545d68e11a99e4cba7cd53c9a9885198)), closes [#8193](https://github.com/mikro-orm/mikro-orm/issues/8193) [#8194](https://github.com/mikro-orm/mikro-orm/issues/8194)
* **core:** escape entity property names in generated hydration/comparison code ([#8453](https://github.com/mikro-orm/mikro-orm/issues/8453)) ([193e462](https://github.com/mikro-orm/mikro-orm/commit/193e462e2c8a9c658bd060be458b89777bfc6c7d)), closes [#8221](https://github.com/mikro-orm/mikro-orm/issues/8221) [#8221](https://github.com/mikro-orm/mikro-orm/issues/8221)
* **core:** evict referrers holding a removed entity in their primary key (backport to 6.x) ([#8525](https://github.com/mikro-orm/mikro-orm/issues/8525)) ([e57f3eb](https://github.com/mikro-orm/mikro-orm/commit/e57f3ebbb6f3a46a34c94d6ea3e010431efbf6d1)), closes [#8203](https://github.com/mikro-orm/mikro-orm/issues/8203) [#8205](https://github.com/mikro-orm/mikro-orm/issues/8205)
* **core:** keep null custom type values in upsert results ([#8429](https://github.com/mikro-orm/mikro-orm/issues/8429)) ([a1f0334](https://github.com/mikro-orm/mikro-orm/commit/a1f033449cc12adf5d3d7b4e1ced24281a6b7e23)), closes [#8427](https://github.com/mikro-orm/mikro-orm/issues/8427) [#8428](https://github.com/mikro-orm/mikro-orm/issues/8428)
* **core:** preserve existing groups when lifting relation filters (backport to 6.x) ([#8567](https://github.com/mikro-orm/mikro-orm/issues/8567)) ([0bf5b96](https://github.com/mikro-orm/mikro-orm/commit/0bf5b9618eaaca8edae485c0e729df01cc885758)), closes [#8304](https://github.com/mikro-orm/mikro-orm/issues/8304) [#8304](https://github.com/mikro-orm/mikro-orm/issues/8304) [#8291](https://github.com/mikro-orm/mikro-orm/issues/8291)
* **core:** prevent hash collisions for nested composite keys ([#8473](https://github.com/mikro-orm/mikro-orm/issues/8473)) ([7eb62e2](https://github.com/mikro-orm/mikro-orm/commit/7eb62e282bbd3b5bd046c70b13cb75305f3a1af2)), closes [#8088](https://github.com/mikro-orm/mikro-orm/issues/8088) [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078) [#8080](https://github.com/mikro-orm/mikro-orm/issues/8080) [#8082](https://github.com/mikro-orm/mikro-orm/issues/8082) [#8088](https://github.com/mikro-orm/mikro-orm/issues/8088) [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078) [#8082](https://github.com/mikro-orm/mikro-orm/issues/8082) [#8080](https://github.com/mikro-orm/mikro-orm/issues/8080) [#8088](https://github.com/mikro-orm/mikro-orm/issues/8088) [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078)
* **core:** respect locally disabled transactions during flush (backport to 6.x) ([#8568](https://github.com/mikro-orm/mikro-orm/issues/8568)) ([80f8f43](https://github.com/mikro-orm/mikro-orm/commit/80f8f4325ec1f594d45d85b796ddc313f76a9461)), closes [#8306](https://github.com/mikro-orm/mikro-orm/issues/8306) [#8306](https://github.com/mikro-orm/mikro-orm/issues/8306)
* **mssql:** use equality conditions for composite PK batch updates (backport to 6.x) ([#8543](https://github.com/mikro-orm/mikro-orm/issues/8543)) ([9092e73](https://github.com/mikro-orm/mikro-orm/commit/9092e73f5cab09888af660359b3841eded4e2bec)), closes [#7442](https://github.com/mikro-orm/mikro-orm/issues/7442) [#7442](https://github.com/mikro-orm/mikro-orm/issues/7442) [#7442](https://github.com/mikro-orm/mikro-orm/issues/7442)
* **query-builder:** reject arrays as order direction in `orderBy` (backport to 6.x) ([#8681](https://github.com/mikro-orm/mikro-orm/issues/8681)) ([2bc69c1](https://github.com/mikro-orm/mikro-orm/commit/2bc69c17ce8a0b0acde27a2d850cd5bf3252b2d4))





## [7.2.8](https://github.com/mikro-orm/mikro-orm/compare/v7.2.7...v7.2.8) (2026-11-06)

### Bug Fixes

* **core:** apply the entity default `orderBy` in `em.stream()` and `em.findOne()` ([#8612](https://github.com/mikro-orm/mikro-orm/issues/8612)) ([840bc49](https://github.com/mikro-orm/mikro-orm/commit/840bc49f24b1513251c5f4be1502e016d6ee663b)), closes [#7133](https://github.com/mikro-orm/mikro-orm/issues/7133) [#8503](https://github.com/mikro-orm/mikro-orm/issues/8503)
* **core:** handle non-JSON query values in result cache and dataloader keys ([#8598](https://github.com/mikro-orm/mikro-orm/issues/8598)) ([def0462](https://github.com/mikro-orm/mikro-orm/commit/def0462ede8fb544fa3e891ed8dc61e2589ef018))
* **core:** include regexp and raw fragment params in result cache keys ([#8597](https://github.com/mikro-orm/mikro-orm/issues/8597)) ([c4d5e78](https://github.com/mikro-orm/mikro-orm/commit/c4d5e78240c7207a14103895bffe605731a015ea))
* **core:** respect FK `deleteRule` when removing an entity with loaded 1:M collections ([#8608](https://github.com/mikro-orm/mikro-orm/issues/8608)) ([9dff7c8](https://github.com/mikro-orm/mikro-orm/commit/9dff7c8b5db87e638e24270445d3ae6112e61bd4)), closes [#8606](https://github.com/mikro-orm/mikro-orm/issues/8606)
* **migrations:** keep table partitioning in the schema snapshot ([#8601](https://github.com/mikro-orm/mikro-orm/issues/8601)) ([03f85d8](https://github.com/mikro-orm/mikro-orm/commit/03f85d8d6070204ae3602d242c9736e1d7132daf)), closes [#7816](https://github.com/mikro-orm/mikro-orm/issues/7816)
* **mongo:** convert `$re` inside `$elemMatch` and keep `$re` keys in entity data ([#8611](https://github.com/mikro-orm/mikro-orm/issues/8611)) ([47ca87b](https://github.com/mikro-orm/mikro-orm/commit/47ca87baa59d8b5d1bc18c0953fe7f7ca66c90cf)), closes [#8599](https://github.com/mikro-orm/mikro-orm/issues/8599)
* **mongo:** convert `$re` on renamed fields, next to other operators and under `$not` ([#8599](https://github.com/mikro-orm/mikro-orm/issues/8599)) ([885bed8](https://github.com/mikro-orm/mikro-orm/commit/885bed81bec9ae2764e504ce8b6eb531df5caa01))
* **mongo:** limit inverse M:N populate per parent instead of per owner array ([#8618](https://github.com/mikro-orm/mikro-orm/issues/8618)) ([79e817a](https://github.com/mikro-orm/mikro-orm/commit/79e817a99233d9e3d06597bbb27a2e1f5c0bc9b7))
* **mssql:** handle composite PK `$in`/`$nin` with an empty list or multiple tuples ([#8609](https://github.com/mikro-orm/mikro-orm/issues/8609)) ([badc189](https://github.com/mikro-orm/mikro-orm/commit/badc18913849e938dd593681013ec63ca17bc6d2))
* **mysql:** escape and parse enum items containing quotes or commas ([#8614](https://github.com/mikro-orm/mikro-orm/issues/8614)) ([cdbc0cb](https://github.com/mikro-orm/mikro-orm/commit/cdbc0cb133f5bd0849a8e3233304b3a297370f76)), closes [#8554](https://github.com/mikro-orm/mikro-orm/issues/8554)
* **sql:** keep `$or`, `$and` and `$not` in the upsert conflict condition ([#8602](https://github.com/mikro-orm/mikro-orm/issues/8602)) ([19d05e4](https://github.com/mikro-orm/mikro-orm/commit/19d05e4b8d881d4007e21e1a8e8097c1218e46fa)), closes [#8600](https://github.com/mikro-orm/mikro-orm/issues/8600)
* **sql:** order by a composite relation key in paginated queries and with an alias prefix ([#8610](https://github.com/mikro-orm/mikro-orm/issues/8610)) ([4b837e4](https://github.com/mikro-orm/mikro-orm/commit/4b837e4ac0facee78f967587df1f29bc9bbc8058))
* **sql:** quote index names in `using` hints and validate `using` on `em.count()` ([#8613](https://github.com/mikro-orm/mikro-orm/issues/8613)) ([35fe690](https://github.com/mikro-orm/mikro-orm/commit/35fe690bf45ce72c4b86acb15d6de06fdbd09e8a))

### Performance Improvements

* **core:** propagate serialization context along the serialized path only ([#8619](https://github.com/mikro-orm/mikro-orm/issues/8619)) ([7816e11](https://github.com/mikro-orm/mikro-orm/commit/7816e11adc0e0ee30f3c9d12bd58e2fed04bdc7e)), closes [#8616](https://github.com/mikro-orm/mikro-orm/issues/8616)


## [7.2.7](https://github.com/mikro-orm/mikro-orm/compare/v7.2.6...v7.2.7) (2026-11-04)

### Bug Fixes

* **core:** don't convert a sub-query value with the property's custom type ([#8574](https://github.com/mikro-orm/mikro-orm/issues/8574)) ([6843a82](https://github.com/mikro-orm/mikro-orm/commit/6843a82bdd32ee80b805e85b8c66808e72ce76b2)), closes [#8572](https://github.com/mikro-orm/mikro-orm/issues/8572)
* **core:** don't treat record types as `LazyRef` ([#8564](https://github.com/mikro-orm/mikro-orm/issues/8564)) ([0aeceac](https://github.com/mikro-orm/mikro-orm/commit/0aeceacb899eb6c3d7f13d8e3a6b6ac3a689f219))
* **core:** keep class instances by reference when merging the config ([#8496](https://github.com/mikro-orm/mikro-orm/issues/8496)) ([d11862d](https://github.com/mikro-orm/mikro-orm/commit/d11862d858d9a80f9e84185800f798f0f9a76608)), closes [#8495](https://github.com/mikro-orm/mikro-orm/issues/8495)
* **core:** respect the entity default `orderBy` in `em.findByCursor()` ([#8503](https://github.com/mikro-orm/mikro-orm/issues/8503)) ([8d789d8](https://github.com/mikro-orm/mikro-orm/commit/8d789d860d40485381648afe244182e57a703e09)), closes [#7133](https://github.com/mikro-orm/mikro-orm/issues/7133)
* **core:** use distinct pivot columns for M:N within one STI hierarchy ([#8592](https://github.com/mikro-orm/mikro-orm/issues/8592)) ([6b5a605](https://github.com/mikro-orm/mikro-orm/commit/6b5a605d4f2ad58bf09326efa5189e2bc09d4654))
* **postgres:** compare interval literals in generated expressions by value ([#8585](https://github.com/mikro-orm/mikro-orm/issues/8585)) ([e19482b](https://github.com/mikro-orm/mikro-orm/commit/e19482b80901cad517a92583ab978d85eaf2f2bb)), closes [#8482](https://github.com/mikro-orm/mikro-orm/issues/8482) [#8481](https://github.com/mikro-orm/mikro-orm/issues/8481)
* **postgres:** keep element type modifiers when introspecting array columns ([#8498](https://github.com/mikro-orm/mikro-orm/issues/8498)) ([08a55c7](https://github.com/mikro-orm/mikro-orm/commit/08a55c760b9491300fa45a7164d122ba31e707b6)), closes [#8497](https://github.com/mikro-orm/mikro-orm/issues/8497)
* **postgres:** map restrict violation errors to `ForeignKeyConstraintViolationException` ([#8558](https://github.com/mikro-orm/mikro-orm/issues/8558)) ([4d9178f](https://github.com/mikro-orm/mikro-orm/commit/4d9178f18cf356860a28c3bc176a4fc927be7164))
* **schema:** reject combining `deferMode` with `where` on unique indexes ([#8514](https://github.com/mikro-orm/mikro-orm/issues/8514)) ([1bc4d12](https://github.com/mikro-orm/mikro-orm/commit/1bc4d12ebed488d4801345cf0fac8ac81990be69)), closes [#8512](https://github.com/mikro-orm/mikro-orm/issues/8512)
* **sql:** convert driver exceptions on the QueryBuilder read path ([#8584](https://github.com/mikro-orm/mikro-orm/issues/8584)) ([fa08c33](https://github.com/mikro-orm/mikro-orm/commit/fa08c337fb83244da8caecf307fc12de7fe3899c)), closes [#8577](https://github.com/mikro-orm/mikro-orm/issues/8577)
* **sql:** emit valid SQL for `$in`/`$nin` on array columns ([#8502](https://github.com/mikro-orm/mikro-orm/issues/8502)) ([2ab63ff](https://github.com/mikro-orm/mikro-orm/commit/2ab63ff214f0451cc76a74b97553cc1cbad1f4b0)), closes [#8454](https://github.com/mikro-orm/mikro-orm/issues/8454)
* **sql:** handle `$not` nested under collection properties ([#8471](https://github.com/mikro-orm/mikro-orm/issues/8471)) ([fee6fc5](https://github.com/mikro-orm/mikro-orm/commit/fee6fc51eced42c60293695c0def3dce208b6549)), closes [#8468](https://github.com/mikro-orm/mikro-orm/issues/8468)
* **sqlite:** fail fast when an entity declares a schema that is not attached ([#8583](https://github.com/mikro-orm/mikro-orm/issues/8583)) ([1cbfa26](https://github.com/mikro-orm/mikro-orm/commit/1cbfa2666d9de02f7e3dcad972788ad789349494))
* **sqlite:** keep child rows when a migration rebuilds a table ([#8510](https://github.com/mikro-orm/mikro-orm/issues/8510)) ([0a3aa8a](https://github.com/mikro-orm/mikro-orm/commit/0a3aa8a9683a61c8537ff1ad651138f7f34e5976)), closes [#6300](https://github.com/mikro-orm/mikro-orm/issues/6300) [#6358](https://github.com/mikro-orm/mikro-orm/issues/6358)
* **sqlite:** read the definition of the first column when introspecting a table ([#8518](https://github.com/mikro-orm/mikro-orm/issues/8518)) ([b0f843e](https://github.com/mikro-orm/mikro-orm/commit/b0f843ed3b4c90a85a2ddefac6a0e88aa9f59a04))
* **sql:** keep aliased FK columns when they match a joined relation name ([#8573](https://github.com/mikro-orm/mikro-orm/issues/8573)) ([0175b57](https://github.com/mikro-orm/mikro-orm/commit/0175b57406858a5c2763218fdd44043705d04d55)), closes [#8571](https://github.com/mikro-orm/mikro-orm/issues/8571)
* **sql:** resolve inherited columns in TPT child formulas to the parent alias ([#8506](https://github.com/mikro-orm/mikro-orm/issues/8506)) ([e02bb16](https://github.com/mikro-orm/mikro-orm/commit/e02bb16952ad4e477bcb5684ebf8e3119efd7d3e)), closes [#8492](https://github.com/mikro-orm/mikro-orm/issues/8492)
* **sql:** return one primary key per row from em.insertMany ([#8582](https://github.com/mikro-orm/mikro-orm/issues/8582)) ([0d3333a](https://github.com/mikro-orm/mikro-orm/commit/0d3333ab11b019a0c6461676838933f7ad92d806)), closes [#8575](https://github.com/mikro-orm/mikro-orm/issues/8575)

### Features

* **core:** embed a query builder passed as a raw fragment param as a sub-query ([#8590](https://github.com/mikro-orm/mikro-orm/issues/8590)) ([64763fd](https://github.com/mikro-orm/mikro-orm/commit/64763fda6e94bb12b74054ac9eaaf27ac1290a19)), closes [#8570](https://github.com/mikro-orm/mikro-orm/issues/8570)

### Performance Improvements

* **core:** avoid quadratic delete-early matching in computeChangeSets ([#8580](https://github.com/mikro-orm/mikro-orm/issues/8580)) ([2de826a](https://github.com/mikro-orm/mikro-orm/commit/2de826ad727f1df0c7c73dd1d8175f41b5c47737)), closes [#8579](https://github.com/mikro-orm/mikro-orm/issues/8579) [#8579](https://github.com/mikro-orm/mikro-orm/issues/8579)
* **core:** match serializer fields and populate paths by first segment ([#8464](https://github.com/mikro-orm/mikro-orm/issues/8464)) ([059a9e5](https://github.com/mikro-orm/mikro-orm/commit/059a9e575c7e250a93df02c9cda9cfd1df095238))


## [7.2.6](https://github.com/mikro-orm/mikro-orm/compare/v7.2.5...v7.2.6) (2026-10-31)

### Bug Fixes

* **cli:** report a configured TS config path skipped without TS support ([#8537](https://github.com/mikro-orm/mikro-orm/issues/8537)) ([c9951e2](https://github.com/mikro-orm/mikro-orm/commit/c9951e2e45aa819917e101cbabeeeeea9d9451df)), closes [#8531](https://github.com/mikro-orm/mikro-orm/issues/8531)
* **core:** escape backslashes in string default values on the MySQL family ([#8554](https://github.com/mikro-orm/mikro-orm/issues/8554)) ([a69516e](https://github.com/mikro-orm/mikro-orm/commit/a69516ea21476b1b30cace5b62798ee20bdd15d8)), closes [#8553](https://github.com/mikro-orm/mikro-orm/issues/8553) [#8553](https://github.com/mikro-orm/mikro-orm/issues/8553)
* **core:** keep the options of property-level indexes and uniques ([#8491](https://github.com/mikro-orm/mikro-orm/issues/8491)) ([c343f42](https://github.com/mikro-orm/mikro-orm/commit/c343f42d334f2e315bcd31698adb50965501c772)), closes [#8488](https://github.com/mikro-orm/mikro-orm/issues/8488)
* **core:** map MSSQL date results to strings so loaded entities are not dirty ([d16b6ab](https://github.com/mikro-orm/mikro-orm/commit/d16b6abb6947d83310cafed6d29dddacd46cc9f1)), closes [#8539](https://github.com/mikro-orm/mikro-orm/issues/8539)
* **core:** resolve circular type inference in defineEntity for non-inline filters ([#8479](https://github.com/mikro-orm/mikro-orm/issues/8479)) ([f4e9f54](https://github.com/mikro-orm/mikro-orm/commit/f4e9f54301ebd42b3e21c1d78c4f816630c48c7a)), closes [#7441](https://github.com/mikro-orm/mikro-orm/issues/7441) [#8478](https://github.com/mikro-orm/mikro-orm/issues/8478)
* **core:** skip scalars of uninitialized references in `em.refresh()` ([#8444](https://github.com/mikro-orm/mikro-orm/issues/8444)) ([f231794](https://github.com/mikro-orm/mikro-orm/commit/f2317948b1caf19d3820da3a1d44ec483bc06b92)), closes [#8413](https://github.com/mikro-orm/mikro-orm/issues/8413) [#8442](https://github.com/mikro-orm/mikro-orm/issues/8442)
* **core:** support same-named properties of different kinds in polymorphic embeddables ([#8440](https://github.com/mikro-orm/mikro-orm/issues/8440)) ([72ff876](https://github.com/mikro-orm/mikro-orm/commit/72ff8763c97e3d70eee080bcb9d84c312adc8ca5)), closes [#8438](https://github.com/mikro-orm/mikro-orm/issues/8438)
* **core:** unwrap references when checking nested partial fields in populate ([#8549](https://github.com/mikro-orm/mikro-orm/issues/8549)) ([3237c58](https://github.com/mikro-orm/mikro-orm/commit/3237c581bbca5e490b598fc35f351e5a5c007644)), closes [#8548](https://github.com/mikro-orm/mikro-orm/issues/8548)
* **mssql:** keep composite foreign key columns paired when introspecting ([#8449](https://github.com/mikro-orm/mikro-orm/issues/8449)) ([690e734](https://github.com/mikro-orm/mikro-orm/commit/690e7344dd92efb44ef7cbd1d7a51cb896c92ad3))
* **mssql:** write JSON values as Unicode literals ([#8542](https://github.com/mikro-orm/mikro-orm/issues/8542)) ([0316a53](https://github.com/mikro-orm/mikro-orm/commit/0316a53fc07a22dea7b8b4f0a67e3b51fbb6b2ce)), closes [#8541](https://github.com/mikro-orm/mikro-orm/issues/8541)
* **mysql:** handle string defaults on text and blob columns ([#8485](https://github.com/mikro-orm/mikro-orm/issues/8485)) ([4df522c](https://github.com/mikro-orm/mikro-orm/commit/4df522ca3d54a2e5d6c9c909bcc268793e6becea))
* **mysql:** map generated ids of a batch insert that mixes explicit and generated primary keys ([#8475](https://github.com/mikro-orm/mikro-orm/issues/8475)) ([85652ae](https://github.com/mikro-orm/mikro-orm/commit/85652aead73a82d327243a2e0040533a3f91ef44))
* **pglite:** reject a commit of an aborted transaction ([#8552](https://github.com/mikro-orm/mikro-orm/issues/8552)) ([c7b0de4](https://github.com/mikro-orm/mikro-orm/commit/c7b0de4127efa7f89c5e4d76c49a7c3d164166cf)), closes [#8499](https://github.com/mikro-orm/mikro-orm/issues/8499) [#8550](https://github.com/mikro-orm/mikro-orm/issues/8550)
* **postgres:** match index columns as whole items when introspecting their sort order ([#8490](https://github.com/mikro-orm/mikro-orm/issues/8490)) ([2bff5a0](https://github.com/mikro-orm/mikro-orm/commit/2bff5a0ef99f90b9828c1addfd1cd2d1c7fcb1ed)), closes [#8489](https://github.com/mikro-orm/mikro-orm/issues/8489)
* **postgresql:** reject a commit PostgreSQL answered with ROLLBACK ([#8499](https://github.com/mikro-orm/mikro-orm/issues/8499)) ([743fafd](https://github.com/mikro-orm/mikro-orm/commit/743fafd702db1c8c9ae79699b9106376e25b4aba)), closes [#8476](https://github.com/mikro-orm/mikro-orm/issues/8476)
* **postgresql:** release pooled client when its connection drops mid-transaction ([#8448](https://github.com/mikro-orm/mikro-orm/issues/8448)) ([ada68f8](https://github.com/mikro-orm/mikro-orm/commit/ada68f831908050078b0a5856518993f132549c7)), closes [kysely-org/kysely#1990](https://github.com/kysely-org/kysely/issues/1990) [#8069](https://github.com/mikro-orm/mikro-orm/issues/8069) [#8447](https://github.com/mikro-orm/mikro-orm/issues/8447)
* **schema:** align introspected string defaults with the doubled-quote form ([#8553](https://github.com/mikro-orm/mikro-orm/issues/8553)) ([70946fb](https://github.com/mikro-orm/mikro-orm/commit/70946fbe1865e1f9b5503035faedadace2f67c49)), closes [#8517](https://github.com/mikro-orm/mikro-orm/issues/8517)
* **schema:** treat index columns without options as default options when diffing ([#8450](https://github.com/mikro-orm/mikro-orm/issues/8450)) ([d5d9ef8](https://github.com/mikro-orm/mikro-orm/commit/d5d9ef85f86b1012cddf083fab262fb29fa32c10))
* **sql:** avoid converting custom types twice in collection operator subqueries ([#8470](https://github.com/mikro-orm/mikro-orm/issues/8470)) ([85154fb](https://github.com/mikro-orm/mikro-orm/commit/85154fb99d2da82c1a7ca57e9555363ce3f00062)), closes [#8467](https://github.com/mikro-orm/mikro-orm/issues/8467)
* **sql:** refuse to commit when rolling back to a savepoint failed ([#8462](https://github.com/mikro-orm/mikro-orm/issues/8462)) ([1610b60](https://github.com/mikro-orm/mikro-orm/commit/1610b6005b9ea0e41d7c2808c33bb8603b1d041b)), closes [#8458](https://github.com/mikro-orm/mikro-orm/issues/8458)
* **sql:** reject forbidden sequences in query comments ([#8536](https://github.com/mikro-orm/mikro-orm/issues/8536)) ([63c21b0](https://github.com/mikro-orm/mikro-orm/commit/63c21b031433b86c717bb0c91253a6f08d49cebb))
* **sql:** select a formula once when a column needs SQL conversion ([#8494](https://github.com/mikro-orm/mikro-orm/issues/8494)) ([3887c22](https://github.com/mikro-orm/mikro-orm/commit/3887c2245e318e019bfa5a9869d778f09eb14e5a)), closes [#8492](https://github.com/mikro-orm/mikro-orm/issues/8492) [#8493](https://github.com/mikro-orm/mikro-orm/issues/8493)
* **sql:** select the right column in joined loading when a property is named like another column ([#8527](https://github.com/mikro-orm/mikro-orm/issues/8527)) ([c3563d7](https://github.com/mikro-orm/mikro-orm/commit/c3563d7e11d5925fb760d169aa751aa07bd06ad1)), closes [#8526](https://github.com/mikro-orm/mikro-orm/issues/8526) [#8292](https://github.com/mikro-orm/mikro-orm/issues/8292)
* **sql:** use the persisted JSON keys for indexes on object embeddable properties ([#8487](https://github.com/mikro-orm/mikro-orm/issues/8487)) ([556bb2f](https://github.com/mikro-orm/mikro-orm/commit/556bb2fe1f9c3dcb921f188bb35129a1e6fa2508)), closes [#8486](https://github.com/mikro-orm/mikro-orm/issues/8486)

### Performance Improvements

* **core:** avoid quadratic lookups in metadata discovery ([#8533](https://github.com/mikro-orm/mikro-orm/issues/8533)) ([eeaaa06](https://github.com/mikro-orm/mikro-orm/commit/eeaaa060e184e11ced1a206d85cc0ab2fc5ac6f4))
* **core:** skip merging a joined row the entity already holds ([#8466](https://github.com/mikro-orm/mikro-orm/issues/8466)) ([e927926](https://github.com/mikro-orm/mikro-orm/commit/e9279263d95f99f5aef136792fad7788740a5d6b)), closes [#8460](https://github.com/mikro-orm/mikro-orm/issues/8460) [#8465](https://github.com/mikro-orm/mikro-orm/issues/8465) [#8465](https://github.com/mikro-orm/mikro-orm/issues/8465) [#8460](https://github.com/mikro-orm/mikro-orm/issues/8460)
* **sql:** resolve a joined relation's mapped columns once per query ([#8465](https://github.com/mikro-orm/mikro-orm/issues/8465)) ([8e2b092](https://github.com/mikro-orm/mikro-orm/commit/8e2b09286ecf2ecf34b694207a083f47db80e22c)), closes [#8466](https://github.com/mikro-orm/mikro-orm/issues/8466) [#8460](https://github.com/mikro-orm/mikro-orm/issues/8460)


## [7.2.5](https://github.com/mikro-orm/mikro-orm/compare/v7.2.4...v7.2.5) (2026-10-09)

### Bug Fixes

* **core:** fix custom types and `serializedName` properties in `em.refresh()` ([#8413](https://github.com/mikro-orm/mikro-orm/issues/8413)) ([7463cb2](https://github.com/mikro-orm/mikro-orm/commit/7463cb2197119b2918d0194c882ab48da387a0eb)), closes [#8410](https://github.com/mikro-orm/mikro-orm/issues/8410)
* **core:** hydrate STI object embeddables declared with different classes via the root ([#8418](https://github.com/mikro-orm/mikro-orm/issues/8418)) ([863195c](https://github.com/mikro-orm/mikro-orm/commit/863195ca7e9a813b7ba7ff2d8e3d1fdbd1150df4)), closes [#8417](https://github.com/mikro-orm/mikro-orm/issues/8417)
* **core:** keep null custom type values in upsert results ([#8428](https://github.com/mikro-orm/mikro-orm/issues/8428)) ([1a7a9c0](https://github.com/mikro-orm/mikro-orm/commit/1a7a9c06c3d16bd18fe53cf4b4ce565f218d8901)), closes [#8429](https://github.com/mikro-orm/mikro-orm/issues/8429) [#8427](https://github.com/mikro-orm/mikro-orm/issues/8427)
* **core:** order flush around relations to TPT subclasses ([#8422](https://github.com/mikro-orm/mikro-orm/issues/8422)) ([3fd72ce](https://github.com/mikro-orm/mikro-orm/commit/3fd72cefb34c5d3bd192024fdccc986f1c8980ea))
* **schema:** respect `ignoreRoutines` and `ignoreTriggers` in down migrations ([#8416](https://github.com/mikro-orm/mikro-orm/issues/8416)) ([c28a2ec](https://github.com/mikro-orm/mikro-orm/commit/c28a2ecbbfb17983478d811e7cb533281cb80dff))
* **sql:** match STI subclasses when joining into an STI entity ([#8425](https://github.com/mikro-orm/mikro-orm/issues/8425)) ([74a0ba0](https://github.com/mikro-orm/mikro-orm/commit/74a0ba0f27dc44b09bc16c2943a42a9088201997)), closes [#8424](https://github.com/mikro-orm/mikro-orm/issues/8424)
* **sql:** persist conflicting STI properties via the row subtype's property ([#8423](https://github.com/mikro-orm/mikro-orm/issues/8423)) ([234a84e](https://github.com/mikro-orm/mikro-orm/commit/234a84e82dd72b995abf8dce5e5f64529826cb76))
* **sql:** prioritize formula over convertToJSValueSQL in joined queries ([#8415](https://github.com/mikro-orm/mikro-orm/issues/8415)) ([404f04c](https://github.com/mikro-orm/mikro-orm/commit/404f04ca0e8da920f802ef7cd03c12a1c78392df)), closes [#8414](https://github.com/mikro-orm/mikro-orm/issues/8414)
* **sql:** select formulas of TPT descendants in polymorphic loads ([#8419](https://github.com/mikro-orm/mikro-orm/issues/8419)) ([c65163b](https://github.com/mikro-orm/mikro-orm/commit/c65163b3dbc18ecd37cdc0046aeb4e899bdf78a5))


## [7.2.4](https://github.com/mikro-orm/mikro-orm/compare/v7.2.3...v7.2.4) (2026-10-06)

### Bug Fixes

* **core:** check the version in batch updates ([#8381](https://github.com/mikro-orm/mikro-orm/issues/8381)) ([5156bc4](https://github.com/mikro-orm/mikro-orm/commit/5156bc48e4e66714a4bc434dd46d4e9a47f1d743)), closes [#8380](https://github.com/mikro-orm/mikro-orm/issues/8380)
* **core:** don't infer `defineEntity` properties from index `where` and key options ([#8395](https://github.com/mikro-orm/mikro-orm/issues/8395)) ([dca7734](https://github.com/mikro-orm/mikro-orm/commit/dca77348c2ce4b8eb762614f500d9860d5d374bf)), closes [#8394](https://github.com/mikro-orm/mikro-orm/issues/8394)
* **core:** match reloaded rows in `upsertMany` when inputs use different unique keys ([#8396](https://github.com/mikro-orm/mikro-orm/issues/8396)) ([20c571d](https://github.com/mikro-orm/mikro-orm/commit/20c571d307005e8aee024cbfcf31f294ff1fdcda))
* **core:** support glob characters in the project path ([#8390](https://github.com/mikro-orm/mikro-orm/issues/8390)) ([f2c02f0](https://github.com/mikro-orm/mikro-orm/commit/f2c02f004ab3230d9e116f69992994cbcc9fae7d)), closes [#1073](https://github.com/mikro-orm/mikro-orm/issues/1073)
* **core:** upsert rows with a null unique key without touching unrelated rows ([#8397](https://github.com/mikro-orm/mikro-orm/issues/8397)) ([bb4aa99](https://github.com/mikro-orm/mikro-orm/commit/bb4aa996cc703d72bb4b76c35c7877000d0d6a58)), closes [#8393](https://github.com/mikro-orm/mikro-orm/issues/8393)
* **mongo:** insert on upsert without a unique value ([#8398](https://github.com/mikro-orm/mikro-orm/issues/8398)) ([1459d92](https://github.com/mikro-orm/mikro-orm/commit/1459d9217c17670ee98f8b0d80722e3fc5f405da))
* **sqlite:** respect `createForeignKeyConstraints: false` in schema create and update ([#8383](https://github.com/mikro-orm/mikro-orm/issues/8383)) ([656fac7](https://github.com/mikro-orm/mikro-orm/commit/656fac7d48b7853e8cde6d490b19d900ef0876d8)), closes [#8382](https://github.com/mikro-orm/mikro-orm/issues/8382)

### Performance Improvements

* **core:** avoid per-owner scans on the owning side of M:N ([#8392](https://github.com/mikro-orm/mikro-orm/issues/8392)) ([39599a7](https://github.com/mikro-orm/mikro-orm/commit/39599a7dab33d8f319df687f678b99b2226c32a2)), closes [#8391](https://github.com/mikro-orm/mikro-orm/issues/8391) [#8391](https://github.com/mikro-orm/mikro-orm/issues/8391)
* **core:** group inverse M:N children in one pass ([#8391](https://github.com/mikro-orm/mikro-orm/issues/8391)) ([fa2eefa](https://github.com/mikro-orm/mikro-orm/commit/fa2eefa456b54e68cf3a45379d17befe06ca9e3a))
* **core:** group reloaded rows by condition values in upsertMany ([#8393](https://github.com/mikro-orm/mikro-orm/issues/8393)) ([33236ce](https://github.com/mikro-orm/mikro-orm/commit/33236ce0c806d29737c28962953cdfe42fc42f67))


## [6.6.17](https://github.com/mikro-orm/mikro-orm/compare/v6.6.16...v6.6.17) (2026-10-02)


### Bug Fixes

* **core:** accept plain arrays for enum array properties in EntityData ([#8168](https://github.com/mikro-orm/mikro-orm/issues/8168)) ([b90c287](https://github.com/mikro-orm/mikro-orm/commit/b90c2874fe965fd7bb811fc2b09c6764aa3e845f)), closes [#8166](https://github.com/mikro-orm/mikro-orm/issues/8166)
* **core:** keep populated relations clean after a result cache hit ([#8270](https://github.com/mikro-orm/mikro-orm/issues/8270)) ([d338572](https://github.com/mikro-orm/mikro-orm/commit/d3385721b722f6e4e29a9cc94b0c1a464417bbcc)), closes [#8268](https://github.com/mikro-orm/mikro-orm/issues/8268) [#8269](https://github.com/mikro-orm/mikro-orm/issues/8269)
* **migrations:** keep the snapshot when the migrated database still matches it ([30f6491](https://github.com/mikro-orm/mikro-orm/commit/30f649155baa761d508b9af156115b9423ff201d)), closes [#7804](https://github.com/mikro-orm/mikro-orm/issues/7804)
* **postgresql:** stop spurious schema diff on PostGIS type modifiers ([1a82866](https://github.com/mikro-orm/mikro-orm/commit/1a828663fab0aead0066cb0168bf7baaa2444539)), closes [#7803](https://github.com/mikro-orm/mikro-orm/issues/7803)
* **query-builder:** do not inline raw query parameters ([#8281](https://github.com/mikro-orm/mikro-orm/issues/8281)) ([28575b4](https://github.com/mikro-orm/mikro-orm/commit/28575b4f63aae75c91bd56e8d94be8867998cf9a))
* **sqlite:** fix enum introspection for enums with more than two values ([#8139](https://github.com/mikro-orm/mikro-orm/issues/8139)) ([1a9bd90](https://github.com/mikro-orm/mikro-orm/commit/1a9bd90f5d98ffb90002b7b3a24b56f88da69beb))





## [7.2.3](https://github.com/mikro-orm/mikro-orm/compare/v7.2.2...v7.2.3) (2026-09-30)

### Bug Fixes

* **core:** detect changes to decimal strings beyond double precision ([#8368](https://github.com/mikro-orm/mikro-orm/issues/8368)) ([6ba4d2b](https://github.com/mikro-orm/mikro-orm/commit/6ba4d2b9270024cd158b3087f46758a41e8ff21c)), closes [high-precision](https://github.com/hi/issues/precision)
* **mssql:** skip TPT child tables when reseeding identities in `clear()` ([#8358](https://github.com/mikro-orm/mikro-orm/issues/8358)) ([7a3614e](https://github.com/mikro-orm/mikro-orm/commit/7a3614e37a2503f99e426c6d59eaf0038b34e6b6))
* **oracle:** introspect primary keys so the schema diff can restore and change them ([#8357](https://github.com/mikro-orm/mikro-orm/issues/8357)) ([1a5c4f0](https://github.com/mikro-orm/mikro-orm/commit/1a5c4f04bab5fbfdb1f207c3470c92e23a687f04))
* **oracle:** return non-PK autoincrement and generated columns after inserts ([#8359](https://github.com/mikro-orm/mikro-orm/issues/8359)) ([1662688](https://github.com/mikro-orm/mikro-orm/commit/1662688770e65ae87ba481d190fc7f9a46b42e44))
* **postgres:** don't restore stale inbound FKs when repartitioning a table ([#8371](https://github.com/mikro-orm/mikro-orm/issues/8371)) ([5c15854](https://github.com/mikro-orm/mikro-orm/commit/5c1585472b6629517ca70b82ea6e45caba6d9eca)), closes [#8369](https://github.com/mikro-orm/mikro-orm/issues/8369)
* **postgres:** drop unique index expressions via `drop index` instead of `drop constraint` ([#8365](https://github.com/mikro-orm/mikro-orm/issues/8365)) ([d798236](https://github.com/mikro-orm/mikro-orm/commit/d7982369e14c4ca81a472604639ae6f531938412)), closes [#8363](https://github.com/mikro-orm/mikro-orm/issues/8363)
* **postgres:** leave list/range partitions not declared in metadata unmanaged ([#8370](https://github.com/mikro-orm/mikro-orm/issues/8370)) ([54d855b](https://github.com/mikro-orm/mikro-orm/commit/54d855b0bc592e880a5bf85872a1230624067fda)), closes [#8362](https://github.com/mikro-orm/mikro-orm/issues/8362)
* **postgres:** normalize double precision casts and `between` in check constraint diffs ([#8366](https://github.com/mikro-orm/mikro-orm/issues/8366)) ([38cb8fc](https://github.com/mikro-orm/mikro-orm/commit/38cb8fc7c5371f0bc792071f4951def6eb771fbd)), closes [#8361](https://github.com/mikro-orm/mikro-orm/issues/8361)
* **postgres:** respect identity options when diffing and rendering columns ([#8351](https://github.com/mikro-orm/mikro-orm/issues/8351)) ([77ad8e3](https://github.com/mikro-orm/mikro-orm/commit/77ad8e3045e2809e0eec4cbca0ab8904290478ff)), closes [#8350](https://github.com/mikro-orm/mikro-orm/issues/8350)
* **sql:** declare the primary key once when replacing it with a new autoincrement column ([#8354](https://github.com/mikro-orm/mikro-orm/issues/8354)) ([5c9dfab](https://github.com/mikro-orm/mikro-orm/commit/5c9dfab4745c46a03c92b800365a2a1ac39857a8))
* **sqlite:** rebuild the table when the primary key is added or changed ([#8356](https://github.com/mikro-orm/mikro-orm/issues/8356)) ([052b83b](https://github.com/mikro-orm/mikro-orm/commit/052b83b0f12bcfa5dc75103e7aa1795645a4d845))
* **sql:** only convert regexps that LIKE can express ([#8367](https://github.com/mikro-orm/mikro-orm/issues/8367)) ([8a6d649](https://github.com/mikro-orm/mikro-orm/commit/8a6d64972400fdae0dfad0ac77e6a29f2910ca1c))
* **sql:** only skip auto-generated enum checks when diffing check constraints ([#8375](https://github.com/mikro-orm/mikro-orm/issues/8375)) ([ceeb1bc](https://github.com/mikro-orm/mikro-orm/commit/ceeb1bc4189ddc10662cfe89be4b21976dfecb7f)), closes [#8374](https://github.com/mikro-orm/mikro-orm/issues/8374)
* **sql:** restore a missing primary key in the schema diff ([#8355](https://github.com/mikro-orm/mikro-orm/issues/8355)) ([a0e4c75](https://github.com/mikro-orm/mikro-orm/commit/a0e4c75abd06d4a95860de3078f4e0c7988b7111))


## [7.2.2](https://github.com/mikro-orm/mikro-orm/compare/v7.2.1...v7.2.2) (2026-09-28)

### Bug Fixes

* **core:** allow falsy values in concurrency checks ([#8318](https://github.com/mikro-orm/mikro-orm/issues/8318)) ([8f483a6](https://github.com/mikro-orm/mikro-orm/commit/8f483a6136b754abc1beb7990d408409bb40b3de))
* **core:** compare FK column for primary key conditions on polymorphic relations ([#8328](https://github.com/mikro-orm/mikro-orm/issues/8328)) ([7ead234](https://github.com/mikro-orm/mikro-orm/commit/7ead23412326065ae037f31f4c569f5cceda16a4)), closes [#8326](https://github.com/mikro-orm/mikro-orm/issues/8326)
* **core:** do not mutate the where condition and data passed to the EntityManager ([#8291](https://github.com/mikro-orm/mikro-orm/issues/8291)) ([6b42e5b](https://github.com/mikro-orm/mikro-orm/commit/6b42e5b39af15f9e3fc12ca4e484640ddbd44028)), closes [#8290](https://github.com/mikro-orm/mikro-orm/issues/8290)
* **core:** handle primary key values and objects in polymorphic and relation conditions ([#8329](https://github.com/mikro-orm/mikro-orm/issues/8329)) ([cc54e42](https://github.com/mikro-orm/mikro-orm/commit/cc54e4286a168e2b9a107133d9fc56c565be8f4e)), closes [#8328](https://github.com/mikro-orm/mikro-orm/issues/8328)
* **core:** hydrate partial upsert results without mismatching entities ([#8294](https://github.com/mikro-orm/mikro-orm/issues/8294)) ([62632c2](https://github.com/mikro-orm/mikro-orm/commit/62632c24977ac68f2fa8754f58fd488e61b91909))
* **core:** keep entity identity for relations using `targetKey` ([#8323](https://github.com/mikro-orm/mikro-orm/issues/8323)) ([10c73e3](https://github.com/mikro-orm/mikro-orm/commit/10c73e36a57f664fd199a1ba583778523ace8da3)), closes [#8322](https://github.com/mikro-orm/mikro-orm/issues/8322)
* **core:** keep the input order in `em.upsertMany()` when a split batch has duplicate rows ([#8310](https://github.com/mikro-orm/mikro-orm/issues/8310)) ([3625eab](https://github.com/mikro-orm/mikro-orm/commit/3625eab402ab97774bb5def3f24354acbdc8b92f))
* **core:** make compiled function keys independent of module evaluation order ([#8339](https://github.com/mikro-orm/mikro-orm/issues/8339)) ([4e52beb](https://github.com/mikro-orm/mikro-orm/commit/4e52bebbb3b4e0f12598d79db1b473acae5dd9ce)), closes [#8335](https://github.com/mikro-orm/mikro-orm/issues/8335)
* **core:** map upsertMany results to the corresponding SQL inputs ([#8305](https://github.com/mikro-orm/mikro-orm/issues/8305)) ([bb0a814](https://github.com/mikro-orm/mikro-orm/commit/bb0a8140a4c92fc84f9c59fa3b23eed13bad313e))
* **core:** merge columns supplied only by some rows in `em.upsertMany()` ([#8298](https://github.com/mikro-orm/mikro-orm/issues/8298)) ([156e5ba](https://github.com/mikro-orm/mikro-orm/commit/156e5bacad9ad70e678a52b8cc652fdc606a656b))
* **core:** preserve concurrency values in batch lock checks ([#8317](https://github.com/mikro-orm/mikro-orm/issues/8317)) ([4cd89c6](https://github.com/mikro-orm/mikro-orm/commit/4cd89c69e5729b93a2f4838eb984dedbf069c7b6))
* **core:** preserve entity schema when restoring cached results ([#8303](https://github.com/mikro-orm/mikro-orm/issues/8303)) ([4be2efc](https://github.com/mikro-orm/mikro-orm/commit/4be2efcdca4c888c2d81b35392f60109175ef9b4))
* **core:** preserve existing groups when lifting relation filters ([#8304](https://github.com/mikro-orm/mikro-orm/issues/8304)) ([22dc99a](https://github.com/mikro-orm/mikro-orm/commit/22dc99a193c4abaf024a7a2b29d18cac21be9d06))
* **core:** resolve repositories in non-transactional callbacks ([#8316](https://github.com/mikro-orm/mikro-orm/issues/8316)) ([287978f](https://github.com/mikro-orm/mikro-orm/commit/287978faeeb2041890f44f62ee65c67429395b9a))
* **core:** respect custom `fieldNames` in polymorphic relations ([#8324](https://github.com/mikro-orm/mikro-orm/issues/8324)) ([dee0655](https://github.com/mikro-orm/mikro-orm/commit/dee0655512fdaab3bcadc85032380963a6d62aec))
* **core:** respect locally disabled transactions during flush ([#8306](https://github.com/mikro-orm/mikro-orm/issues/8306)) ([8185e4f](https://github.com/mikro-orm/mikro-orm/commit/8185e4f0a4185139a747ac5a6b32d829bd1694b6))
* **mongodb:** throw on unsupported polymorphic relation conditions ([#8326](https://github.com/mikro-orm/mikro-orm/issues/8326)) ([3192a2a](https://github.com/mikro-orm/mikro-orm/commit/3192a2ab80ece7bdcc57206c801a6034d098ad08))
* **mssql:** handle OUTPUT results on tables with triggers ([#8295](https://github.com/mikro-orm/mikro-orm/issues/8295)) ([22a1b66](https://github.com/mikro-orm/mikro-orm/commit/22a1b661d64c03a22e53b46c69867cb18d35b589))
* **mssql:** preserve columns from heterogeneous upsert inputs ([#8296](https://github.com/mikro-orm/mikro-orm/issues/8296)) ([ed463e5](https://github.com/mikro-orm/mikro-orm/commit/ed463e5751c65fc229062bd044786f0f1251a6d4))
* **mssql:** restrict TPT identity inserts to the owning table ([#8297](https://github.com/mikro-orm/mikro-orm/issues/8297)) ([b07d131](https://github.com/mikro-orm/mikro-orm/commit/b07d13197339d1566754487b3fdcfa22b82e285f))
* **sql:** apply target filters when populating polymorphic relations ([#8330](https://github.com/mikro-orm/mikro-orm/issues/8330)) ([3338cab](https://github.com/mikro-orm/mikro-orm/commit/3338cab2081b9db7e6fc735144727742a3e9da7d))
* **sql:** do not convert custom types twice in `em.countBy()` ([#8342](https://github.com/mikro-orm/mikro-orm/issues/8342)) ([f2f19f9](https://github.com/mikro-orm/mikro-orm/commit/f2f19f9c037ac6fe4bb081a4851eb27b4d4fad8f)), closes [#8341](https://github.com/mikro-orm/mikro-orm/issues/8341)
* **sql:** do not treat persisted properties as virtual in paginated orderBy ([#8309](https://github.com/mikro-orm/mikro-orm/issues/8309)) ([6e765dd](https://github.com/mikro-orm/mikro-orm/commit/6e765ddaf29537ddc2bd19bc961c0a20b8b33525)), closes [#8308](https://github.com/mikro-orm/mikro-orm/issues/8308)
* **sql:** handle STI subtypes with conflicting property columns and types ([#8340](https://github.com/mikro-orm/mikro-orm/issues/8340)) ([cbf93e0](https://github.com/mikro-orm/mikro-orm/commit/cbf93e08b7a71d3a083509030fb23ebd03e74dca))
* **sql:** keep halfvec and sparsevec dimensions during postgres introspection ([#8315](https://github.com/mikro-orm/mikro-orm/issues/8315)) ([59d3633](https://github.com/mikro-orm/mikro-orm/commit/59d3633ab9b5a90d33745decaf52a3aa3e694177)), closes [#5739](https://github.com/mikro-orm/mikro-orm/issues/5739)
* **sql:** keep rows when ordering by polymorphic relation targets ([#8334](https://github.com/mikro-orm/mikro-orm/issues/8334)) ([b609860](https://github.com/mikro-orm/mikro-orm/commit/b60986026636b83884b09461c5e10eba7bfff99d))
* **sql:** resolve embedded formulas in partial field selections ([#8301](https://github.com/mikro-orm/mikro-orm/issues/8301)) ([3fa975a](https://github.com/mikro-orm/mikro-orm/commit/3fa975acbd0557989f05d293e1327cb976b0749c))
* **sql:** resolve inline embeddable columns that shadow the property name ([#8293](https://github.com/mikro-orm/mikro-orm/issues/8293)) ([7042e34](https://github.com/mikro-orm/mikro-orm/commit/7042e34c40761675cf4e2cb67fcb19c76733a0fc)), closes [#8292](https://github.com/mikro-orm/mikro-orm/issues/8292)
* **sql:** respect `distinct()` and `distinctOn()` in `qb.getCount()` ([#8312](https://github.com/mikro-orm/mikro-orm/issues/8312)) ([00da4bd](https://github.com/mikro-orm/mikro-orm/commit/00da4bd0e27a0fcbf2306fa7850f5624815b88a5)), closes [#8311](https://github.com/mikro-orm/mikro-orm/issues/8311)
* **sql:** respect property returning hints on updates and upserts ([#8299](https://github.com/mikro-orm/mikro-orm/issues/8299)) ([4cb1ce3](https://github.com/mikro-orm/mikro-orm/commit/4cb1ce31f60f7a225b5462edf9db9975a8ca356a))

### Performance Improvements

* **sql:** cache kysely result maps and table name lookups ([#8337](https://github.com/mikro-orm/mikro-orm/issues/8337)) ([814aa8f](https://github.com/mikro-orm/mikro-orm/commit/814aa8f3adff3fc01a09c31b0de5d50b43895f8e)), closes [#8336](https://github.com/mikro-orm/mikro-orm/issues/8336)


## [7.2.1](https://github.com/mikro-orm/mikro-orm/compare/v7.2.0...v7.2.1) (2026-09-19)

### Bug Fixes

* **core:** escape the remaining property names in generated code ([#8289](https://github.com/mikro-orm/mikro-orm/issues/8289)) ([e15eb04](https://github.com/mikro-orm/mikro-orm/commit/e15eb04b9ad7b41403e480662e99eb62df70054d)), closes [#8221](https://github.com/mikro-orm/mikro-orm/issues/8221)
* **core:** keep populated relations clean after a result cache hit ([#8269](https://github.com/mikro-orm/mikro-orm/issues/8269)) ([86fd18f](https://github.com/mikro-orm/mikro-orm/commit/86fd18f59be05b2896b38b5f2fe5659b3e1f711b)), closes [#8268](https://github.com/mikro-orm/mikro-orm/issues/8268)
* **mssql:** map legacy `ntext` and `image` column types ([#8288](https://github.com/mikro-orm/mikro-orm/issues/8288)) ([e46eddf](https://github.com/mikro-orm/mikro-orm/commit/e46eddf66a03e09b8736aa8ec27298de6ae2370a)), closes [#8287](https://github.com/mikro-orm/mikro-orm/issues/8287)
* **sql:** do not emit returning clause inside the update sub-query ([#8283](https://github.com/mikro-orm/mikro-orm/issues/8283)) ([60b556a](https://github.com/mikro-orm/mikro-orm/commit/60b556a12a394e1cbfcc113e902ba419cca648d9)), closes [#8282](https://github.com/mikro-orm/mikro-orm/issues/8282)
* **sql:** preserve filtered many-to-many references ([#8273](https://github.com/mikro-orm/mikro-orm/issues/8273)) ([c7a9f49](https://github.com/mikro-orm/mikro-orm/commit/c7a9f49573952606cbec7e99b08aa101dd01e5b9))
* **sql:** respect property returning hints on inserts ([#8277](https://github.com/mikro-orm/mikro-orm/issues/8277)) ([231ac16](https://github.com/mikro-orm/mikro-orm/commit/231ac16cf3e5ac86ea1bc344a1ea473ac81481ae))
* **sql:** select inline embeddable columns once when populating via joins ([#8272](https://github.com/mikro-orm/mikro-orm/issues/8272)) ([0ec88a2](https://github.com/mikro-orm/mikro-orm/commit/0ec88a2c9276453151958fe2ce6444d913ebe635)), closes [#8271](https://github.com/mikro-orm/mikro-orm/issues/8271)

### Features

* **sql:** support read-replica routing in em.execute ([#8262](https://github.com/mikro-orm/mikro-orm/issues/8262)) ([b164e20](https://github.com/mikro-orm/mikro-orm/commit/b164e20c682de6eb341f391668041a6425383eb1))


# [7.2.0](https://github.com/mikro-orm/mikro-orm/compare/v7.1.15...v7.2.0) (2026-09-07)

### Bug Fixes

* **cli:** surface the real error when a TypeScript loader fails to load ([#8245](https://github.com/mikro-orm/mikro-orm/issues/8245)) ([28bdfd2](https://github.com/mikro-orm/mikro-orm/commit/28bdfd2ae06a085cd7f03d0e4c3d1d38bc538297))
* **core:** decompose nested cursor groups lexicographically ([4f0f696](https://github.com/mikro-orm/mikro-orm/commit/4f0f696eaaae709efdff5def57ec2157a2c1eee5))
* **core:** follow the platform's own null ordering in cursor pagination ([7d1b174](https://github.com/mikro-orm/mikro-orm/commit/7d1b174d01f4c76710c46b2e075f12b6c3290151))
* **core:** handle `orderBy` directions carrying a nulls qualifier ([#8247](https://github.com/mikro-orm/mikro-orm/issues/8247)) ([8f4ae39](https://github.com/mikro-orm/mikro-orm/commit/8f4ae39994809166de2e380844b7c6beef5181a2))
* **core:** preserve nested populate filters across loading strategies ([#8243](https://github.com/mikro-orm/mikro-orm/issues/8243)) ([5b5fd36](https://github.com/mikro-orm/mikro-orm/commit/5b5fd36ec39c9a4439f717ef7dcdb015e259768e))
* **core:** treat `@Formula` properties as nullable in cursor pagination ([#8249](https://github.com/mikro-orm/mikro-orm/issues/8249)) ([f2aa86c](https://github.com/mikro-orm/mikro-orm/commit/f2aa86c3c6de186dfcd84c28178b0a85bb70c07a))
* **decorators:** skip `@oxc-node/core` helper frames when resolving entity path ([#8246](https://github.com/mikro-orm/mikro-orm/issues/8246)) ([11f79e7](https://github.com/mikro-orm/mikro-orm/commit/11f79e76bb190f307e6875812b6249696f46d9ec))
* **postgres:** forward `pool.min` to the `pg` pool ([#8237](https://github.com/mikro-orm/mikro-orm/issues/8237)) ([188b064](https://github.com/mikro-orm/mikro-orm/commit/188b06485e485289ca3bbd4a1f6f4f82b691ddb3)), closes [#8234](https://github.com/mikro-orm/mikro-orm/issues/8234)

### Features

* **cli:** add a "-q" param, to suppress informational output ([#7886](https://github.com/mikro-orm/mikro-orm/issues/7886)) ([1450d3f](https://github.com/mikro-orm/mikro-orm/commit/1450d3fa339460fc12845c3caa90735c1630761e))
* **cli:** add Nub TypeScript loader option ([#8253](https://github.com/mikro-orm/mikro-orm/issues/8253)) ([7196a72](https://github.com/mikro-orm/mikro-orm/commit/7196a723f22fe189fd3f1f49f2de54d041184482))
* **cli:** the "--combined" argument of cache:generate can optionally be a path to the cache file ([#7963](https://github.com/mikro-orm/mikro-orm/issues/7963)) ([6dbe55d](https://github.com/mikro-orm/mikro-orm/commit/6dbe55d09e2af1b6a595fbdd1f144d529a96c32f))
* **core:** add `getNativeClient()` to access the underlying database client ([#8148](https://github.com/mikro-orm/mikro-orm/issues/8148)) ([27634ad](https://github.com/mikro-orm/mikro-orm/commit/27634adcf8c826c1bea3eb60cc62829567e23322)), closes [#8146](https://github.com/mikro-orm/mikro-orm/issues/8146)
* **core:** add `through` option for read-only to-one relations resolved via subquery ([#8239](https://github.com/mikro-orm/mikro-orm/issues/8239)) ([5e621e0](https://github.com/mikro-orm/mikro-orm/commit/5e621e03760dfb0e6c2d0a3aaf5c396ed5e482ac)), closes [#8238](https://github.com/mikro-orm/mikro-orm/issues/8238)
* **core:** add native support for row level security ([#7984](https://github.com/mikro-orm/mikro-orm/issues/7984)) ([8336552](https://github.com/mikro-orm/mikro-orm/commit/8336552026ffe1125fa0e8f9ab1a3a0632a56982)), closes [#6137](https://github.com/mikro-orm/mikro-orm/issues/6137) [#6413](https://github.com/mikro-orm/mikro-orm/issues/6413) [#6493](https://github.com/mikro-orm/mikro-orm/issues/6493) [#6493](https://github.com/mikro-orm/mikro-orm/issues/6493)
* **core:** allow map to bypass identity map ([#8199](https://github.com/mikro-orm/mikro-orm/issues/8199)) ([4d6a564](https://github.com/mikro-orm/mikro-orm/commit/4d6a5640c9dedf8740715a73c71d741f951637de))
* **core:** allow specifying a callback for the RequestContext options ([#7925](https://github.com/mikro-orm/mikro-orm/issues/7925)) ([74ea240](https://github.com/mikro-orm/mikro-orm/commit/74ea24084aa0301d635200353f641ff2d1adde8d))
* **core:** rework cursor pagination for custom types and nullable columns ([#8103](https://github.com/mikro-orm/mikro-orm/issues/8103)) ([35a1455](https://github.com/mikro-orm/mikro-orm/commit/35a1455ccd5acb6c3574bd99294c8e30af6a5239)), closes [#8097](https://github.com/mikro-orm/mikro-orm/issues/8097)
* **core:** support `await using` via `Symbol.asyncDispose` ([#8159](https://github.com/mikro-orm/mikro-orm/issues/8159)) ([e1cbd5d](https://github.com/mikro-orm/mikro-orm/commit/e1cbd5dc565e4c8506d14c570f3c034c2cdc99a9)), closes [#8158](https://github.com/mikro-orm/mikro-orm/issues/8158)
* **core:** support `index` option on M:N properties for pivot table join columns ([#8160](https://github.com/mikro-orm/mikro-orm/issues/8160)) ([aa177ed](https://github.com/mikro-orm/mikro-orm/commit/aa177ed6fdcdcd0ae25f4c42c2ac93186aacbdd6)), closes [#8156](https://github.com/mikro-orm/mikro-orm/issues/8156)
* **core:** support configurable string normalization ([#8169](https://github.com/mikro-orm/mikro-orm/issues/8169)) ([96fdbb4](https://github.com/mikro-orm/mikro-orm/commit/96fdbb4542307b10328845adc2735cff634fd129)), closes [#8165](https://github.com/mikro-orm/mikro-orm/issues/8165)
* **core:** support named parameters in `em.execute()` ([#8173](https://github.com/mikro-orm/mikro-orm/issues/8173)) ([17788fc](https://github.com/mikro-orm/mikro-orm/commit/17788fc5e0fe960173cd09e6ec45d1f2965a453a)), closes [#8093](https://github.com/mikro-orm/mikro-orm/issues/8093)
* **migrations:** allow opting out of snapshot updates on migrate ([#8039](https://github.com/mikro-orm/mikro-orm/issues/8039)) ([c1d8561](https://github.com/mikro-orm/mikro-orm/commit/c1d85616af871518c87561626f51d86c19b8ad27))
* **mongo:** add `$all` query operator support ([#7931](https://github.com/mikro-orm/mikro-orm/issues/7931)) ([a8fb833](https://github.com/mikro-orm/mikro-orm/commit/a8fb833d4aa08ef1e0d00253b2eeb6c96f80fc7c))
* **sql-js:** add sql.js driver for in-memory SQLite in WebAssembly ([#7783](https://github.com/mikro-orm/mikro-orm/issues/7783)) ([c168a0f](https://github.com/mikro-orm/mikro-orm/commit/c168a0fe742d1b9af65f0719a72008492622023f))
* **sql:** support the `$all` operator on collection properties ([#8248](https://github.com/mikro-orm/mikro-orm/issues/8248)) ([c987f8a](https://github.com/mikro-orm/mikro-orm/commit/c987f8a52f7555b320412783dda8bc378acd4f7a)), closes [#7931](https://github.com/mikro-orm/mikro-orm/issues/7931)

### Performance Improvements

* **core:** skip structural variance measurement of `defineEntity` builder and entity types ([#8242](https://github.com/mikro-orm/mikro-orm/issues/8242)) ([b135126](https://github.com/mikro-orm/mikro-orm/commit/b135126f2b31c2d500a498e505182d5e8fdf54ee)), closes [#8240](https://github.com/mikro-orm/mikro-orm/issues/8240)


## [7.1.15](https://github.com/mikro-orm/mikro-orm/compare/v7.1.14...v7.1.15) (2026-09-03)

### Bug Fixes

* **core:** apply TPT concurrency check only to the table that declares it ([#8228](https://github.com/mikro-orm/mikro-orm/issues/8228)) ([9d47084](https://github.com/mikro-orm/mikro-orm/commit/9d47084ed0c64487431a1ee1e34f9529bc413257)), closes [#8227](https://github.com/mikro-orm/mikro-orm/issues/8227) [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226) [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226)
* **core:** apply TPT version property only to the table that declares it ([#8227](https://github.com/mikro-orm/mikro-orm/issues/8227)) ([8ee0365](https://github.com/mikro-orm/mikro-orm/commit/8ee036519466e500c953a4fa96ec53d2fde900e2)), closes [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226)
* **core:** escape entity property names in generated hydration/comparison code ([#8221](https://github.com/mikro-orm/mikro-orm/issues/8221)) ([b01c17d](https://github.com/mikro-orm/mikro-orm/commit/b01c17d8c9590b9f3bc7534dc5d198072812b226))
* **core:** infer `serializer` callback value from relation kind in `defineEntity` ([#8215](https://github.com/mikro-orm/mikro-orm/issues/8215)) ([9631464](https://github.com/mikro-orm/mikro-orm/commit/963146430578325920687e1341ece8cc245a5d5b)), closes [#8214](https://github.com/mikro-orm/mikro-orm/issues/8214)
* **core:** resolve user-class lookups by class reference instead of class name ([#8209](https://github.com/mikro-orm/mikro-orm/issues/8209)) ([2431265](https://github.com/mikro-orm/mikro-orm/commit/2431265f11baafee4afc8c1e19c89cf180c0345f)), closes [#8208](https://github.com/mikro-orm/mikro-orm/issues/8208)
* **core:** support polymorphic relations inside embeddables ([#8219](https://github.com/mikro-orm/mikro-orm/issues/8219)) ([69ed8f8](https://github.com/mikro-orm/mikro-orm/commit/69ed8f816e887067d1ea8de4c3d894b7751b1056)), closes [#8218](https://github.com/mikro-orm/mikro-orm/issues/8218) [#8217](https://github.com/mikro-orm/mikro-orm/issues/8217)
* **sql:** join TPT parent tables for relations targeting a sub-class ([#8233](https://github.com/mikro-orm/mikro-orm/issues/8233)) ([a7e1521](https://github.com/mikro-orm/mikro-orm/commit/a7e1521d7f808e8af9311a29d0a2c2da51045797)), closes [#8231](https://github.com/mikro-orm/mikro-orm/issues/8231)
* **sql:** keep relation filters within their own join branch ([#8212](https://github.com/mikro-orm/mikro-orm/issues/8212)) ([d5feeff](https://github.com/mikro-orm/mikro-orm/commit/d5feeffefd690e998d45753cbd5e97a9d1dcc133)), closes [#8210](https://github.com/mikro-orm/mikro-orm/issues/8210)
* **sql:** prevent endless loop when entity filters form a relation cycle ([#8213](https://github.com/mikro-orm/mikro-orm/issues/8213)) ([f30ead9](https://github.com/mikro-orm/mikro-orm/commit/f30ead943a06612d41c9c38edf3ff33d3c018fc8)), closes [#8211](https://github.com/mikro-orm/mikro-orm/issues/8211)
* **sql:** support upsert for TPT entities ([#8229](https://github.com/mikro-orm/mikro-orm/issues/8229)) ([eafda32](https://github.com/mikro-orm/mikro-orm/commit/eafda3243dafba02d79e743b1548bd7077c1a900)), closes [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226) [#8226](https://github.com/mikro-orm/mikro-orm/issues/8226)


## [7.1.14](https://github.com/mikro-orm/mikro-orm/compare/v7.1.13...v7.1.14) (2026-08-26)

### Bug Fixes

* **core:** don't double-wrap `orderBy` in M:N dataloader batch load ([#8194](https://github.com/mikro-orm/mikro-orm/issues/8194)) ([20aa5a8](https://github.com/mikro-orm/mikro-orm/commit/20aa5a80c551ef7f36e88f3e5ef2ec080bff48a5)), closes [#8193](https://github.com/mikro-orm/mikro-orm/issues/8193)
* **core:** don't require the discriminator value when creating an STI entity ([#8201](https://github.com/mikro-orm/mikro-orm/issues/8201)) ([2b0ca9b](https://github.com/mikro-orm/mikro-orm/commit/2b0ca9b1635401b797b96e077211e54a2034aa10)), closes [#7677](https://github.com/mikro-orm/mikro-orm/issues/7677) [#8200](https://github.com/mikro-orm/mikro-orm/issues/8200)
* **core:** evict referrers holding a removed entity in their primary key ([#8205](https://github.com/mikro-orm/mikro-orm/issues/8205)) ([16d80a9](https://github.com/mikro-orm/mikro-orm/commit/16d80a9b784f01f0ab060e6c0331728dcc420377)), closes [#8203](https://github.com/mikro-orm/mikro-orm/issues/8203)
* **core:** infer primary key from plain class base in `defineEntity` ([#8207](https://github.com/mikro-orm/mikro-orm/issues/8207)) ([7762f42](https://github.com/mikro-orm/mikro-orm/commit/7762f42e9aa2c4babb28c38066221f27948e43ff))
* **core:** respect explicit join alias in JSON property conditions ([#8195](https://github.com/mikro-orm/mikro-orm/issues/8195)) ([16a147c](https://github.com/mikro-orm/mikro-orm/commit/16a147c16c86727ff36470c96086a443aa0e3e70)), closes [#8192](https://github.com/mikro-orm/mikro-orm/issues/8192)
* **postgres:** strip array-typed casts cleanly when recovering check constraints ([#8198](https://github.com/mikro-orm/mikro-orm/issues/8198)) ([2b3d9c3](https://github.com/mikro-orm/mikro-orm/commit/2b3d9c33f2d805d827af44771ea34a7691cbf240)), closes [#8197](https://github.com/mikro-orm/mikro-orm/issues/8197)
* **sql:** keep row-value tuples in `$in` on a `raw()` key ([#8202](https://github.com/mikro-orm/mikro-orm/issues/8202)) ([7c2e382](https://github.com/mikro-orm/mikro-orm/commit/7c2e38250cc51845fe1bfe432b0ced8995f9c95b))
* **sql:** skip trigger diff when only one side uses `expression` ([#8191](https://github.com/mikro-orm/mikro-orm/issues/8191)) ([e486d39](https://github.com/mikro-orm/mikro-orm/commit/e486d39daf8f2ff8a0becd7756339e03adef5def)), closes [#8190](https://github.com/mikro-orm/mikro-orm/issues/8190)


## [7.1.13](https://github.com/mikro-orm/mikro-orm/compare/v7.1.12...v7.1.13) (2026-08-20)

### Bug Fixes

* **core:** accept plain arrays for enum array properties in EntityData ([#8167](https://github.com/mikro-orm/mikro-orm/issues/8167)) ([3812a88](https://github.com/mikro-orm/mikro-orm/commit/3812a88f6c6a6d351177388a60957945faed11c5)), closes [#8166](https://github.com/mikro-orm/mikro-orm/issues/8166)
* **core:** derive FK field names from `targetKey` instead of composite PKs ([#8172](https://github.com/mikro-orm/mikro-orm/issues/8172)) ([92a826b](https://github.com/mikro-orm/mikro-orm/commit/92a826bea1c8af0385f5ae12159a42236bfcab7d))
* **core:** don't overwrite existing rows with onCreate generated values in upsert ([#8186](https://github.com/mikro-orm/mikro-orm/issues/8186)) ([4052f58](https://github.com/mikro-orm/mikro-orm/commit/4052f58086fcafb4b266c7dbb6c0b9fa2c1ed833)), closes [#7399](https://github.com/mikro-orm/mikro-orm/issues/7399)
* **core:** keep `$or` conditions intact when populating to-many relations ([#8181](https://github.com/mikro-orm/mikro-orm/issues/8181)) ([026bd8b](https://github.com/mikro-orm/mikro-orm/commit/026bd8b30e131879bed281dc1b008ce2c7899aa4)), closes [#8176](https://github.com/mikro-orm/mikro-orm/issues/8176) [#8180](https://github.com/mikro-orm/mikro-orm/issues/8180)
* **core:** keep `$or` conditions intact when populating to-one relations ([#8176](https://github.com/mikro-orm/mikro-orm/issues/8176)) ([3776fe5](https://github.com/mikro-orm/mikro-orm/commit/3776fe59d53f2b1253263389c014bb6da8425311)), closes [#1882](https://github.com/mikro-orm/mikro-orm/issues/1882) [#6658](https://github.com/mikro-orm/mikro-orm/issues/6658) [#8175](https://github.com/mikro-orm/mikro-orm/issues/8175)
* **core:** respect `connectionType` option in `em.countBy()` ([#8188](https://github.com/mikro-orm/mikro-orm/issues/8188)) ([9e8e3bd](https://github.com/mikro-orm/mikro-orm/commit/9e8e3bdd84ee7f4f16be1dbfbaa1f7ff7047e996)), closes [#8187](https://github.com/mikro-orm/mikro-orm/issues/8187)
* **core:** skip enum check constraints for `json`/`jsonb` columns ([#8184](https://github.com/mikro-orm/mikro-orm/issues/8184)) ([018e522](https://github.com/mikro-orm/mikro-orm/commit/018e5228ce322f69b924ca626fdbe9c28f514647)), closes [#8183](https://github.com/mikro-orm/mikro-orm/issues/8183)
* **decorators:** don't mutate base class metadata in TC39 decorators ([#8177](https://github.com/mikro-orm/mikro-orm/issues/8177)) ([b4e72bd](https://github.com/mikro-orm/mikro-orm/commit/b4e72bd2b7c47c7949dab8ad1a44c10edec33cca)), closes [#8178](https://github.com/mikro-orm/mikro-orm/issues/8178)
* **query-builder:** keep filter `$or` intact when it spans joined to-one relations ([#8182](https://github.com/mikro-orm/mikro-orm/issues/8182)) ([3baa862](https://github.com/mikro-orm/mikro-orm/commit/3baa8620761ca85a780dffbbf26b3d5bcc01a186)), closes [#8176](https://github.com/mikro-orm/mikro-orm/issues/8176) [#8176](https://github.com/mikro-orm/mikro-orm/issues/8176) [#8179](https://github.com/mikro-orm/mikro-orm/issues/8179)
* **sql:** convert custom type values in kysely where clauses ([#8189](https://github.com/mikro-orm/mikro-orm/issues/8189)) ([f81cef2](https://github.com/mikro-orm/mikro-orm/commit/f81cef2fef8c48904d8786e81ecc3863ffe57438))

### Features

* **core:** inherit `collation` from referenced PK on FK columns ([#8171](https://github.com/mikro-orm/mikro-orm/issues/8171)) ([126675c](https://github.com/mikro-orm/mikro-orm/commit/126675c4ac891f30572c3a998e60c867d19a0b3c)), closes [#8170](https://github.com/mikro-orm/mikro-orm/issues/8170)


## [7.1.12](https://github.com/mikro-orm/mikro-orm/compare/v7.1.11...v7.1.12) (2026-08-17)

### Bug Fixes

* **core:** do not mutate caller-provided options in `merge`, `create`, `getReference` and `fork` ([#8150](https://github.com/mikro-orm/mikro-orm/issues/8150)) ([8f3ea3f](https://github.com/mikro-orm/mikro-orm/commit/8f3ea3feeaf2b1c8356803745152db0dba5add52)), closes [#8144](https://github.com/mikro-orm/mikro-orm/issues/8144) [#8143](https://github.com/mikro-orm/mikro-orm/issues/8143)
* **core:** do not mutate the options object provided by the caller ([#8144](https://github.com/mikro-orm/mikro-orm/issues/8144)) ([bc60f44](https://github.com/mikro-orm/mikro-orm/commit/bc60f44be58275efd401b792a4f7bfe7d10a0a28)), closes [#8143](https://github.com/mikro-orm/mikro-orm/issues/8143)
* **core:** use own-property checks in populate hints, canPopulate, and filter options ([#8164](https://github.com/mikro-orm/mikro-orm/issues/8164)) ([fdf9f50](https://github.com/mikro-orm/mikro-orm/commit/fdf9f5011f64e79c153439f994ecada5cfba55d9))
* **postgres:** emit and diff the index access method ([#8126](https://github.com/mikro-orm/mikro-orm/issues/8126)) ([94d57e8](https://github.com/mikro-orm/mikro-orm/commit/94d57e8ad000eed93dd805a7d8531a784d55ef87)), closes [#8124](https://github.com/mikro-orm/mikro-orm/issues/8124)
* **postgres:** flatten dollar-quoted bodies in raw trigger and routine DDL ([#8142](https://github.com/mikro-orm/mikro-orm/issues/8142)) ([5835d84](https://github.com/mikro-orm/mikro-orm/commit/5835d84c93b3115226b6231cad7ec5e7729a73d8)), closes [#8063](https://github.com/mikro-orm/mikro-orm/issues/8063) [#8062](https://github.com/mikro-orm/mikro-orm/issues/8062) [#8140](https://github.com/mikro-orm/mikro-orm/issues/8140)
* **postgres:** keep parens balanced when stripping casts from introspected checks ([#8125](https://github.com/mikro-orm/mikro-orm/issues/8125)) ([93bf909](https://github.com/mikro-orm/mikro-orm/commit/93bf90930cf52f376ebd363e489fb9183886a71c)), closes [#8123](https://github.com/mikro-orm/mikro-orm/issues/8123)
* **query-builder:** allow alias-prefixed keys in nested `$and`/`$or` groups ([#8147](https://github.com/mikro-orm/mikro-orm/issues/8147)) ([ac7cc91](https://github.com/mikro-orm/mikro-orm/commit/ac7cc919ba044241783b2545a9490b347614a88d)), closes [#8145](https://github.com/mikro-orm/mikro-orm/issues/8145)
* **schema:** create foreign keys of new tables after altering existing ones ([#8151](https://github.com/mikro-orm/mikro-orm/issues/8151)) ([96ec0fa](https://github.com/mikro-orm/mikro-orm/commit/96ec0fae03f906e08c9a129569603e226618b8af)), closes [#8141](https://github.com/mikro-orm/mikro-orm/issues/8141)
* **sql:** compare quoted decimal defaults numerically ([#8132](https://github.com/mikro-orm/mikro-orm/issues/8132)) ([2776140](https://github.com/mikro-orm/mikro-orm/commit/27761407b2ff8a8a87ed0bf9b13286bc812bd455)), closes [#8131](https://github.com/mikro-orm/mikro-orm/issues/8131)
* **sql:** resolve TPT parent alias in JSON property conditions ([#8163](https://github.com/mikro-orm/mikro-orm/issues/8163)) ([fec54ef](https://github.com/mikro-orm/mikro-orm/commit/fec54ef0c3480c48bcb4fec5a2d841cfef9f1af5)), closes [#8162](https://github.com/mikro-orm/mikro-orm/issues/8162)
* **sql:** support joining a table or CTE by name via sql.ref() ([#8161](https://github.com/mikro-orm/mikro-orm/issues/8161)) ([45d67be](https://github.com/mikro-orm/mikro-orm/commit/45d67bed10fb371dbbf3a266038b9b1eabf0c050)), closes [#8157](https://github.com/mikro-orm/mikro-orm/issues/8157)


## [7.1.11](https://github.com/mikro-orm/mikro-orm/compare/v7.1.10...v7.1.11) (2026-08-06)

### Bug Fixes

* **core:** ignore metadata cache entries cached from a different source file ([#8111](https://github.com/mikro-orm/mikro-orm/issues/8111)) ([f53ab65](https://github.com/mikro-orm/mikro-orm/commit/f53ab65c39c26dc8e79beee4ab33cf4ac66b1676)), closes [#8107](https://github.com/mikro-orm/mikro-orm/issues/8107)
* **core:** ignore own `__proto__` key when cloning objects ([#8120](https://github.com/mikro-orm/mikro-orm/issues/8120)) ([e09c881](https://github.com/mikro-orm/mikro-orm/commit/e09c8814a660097a60d011d75c69efb060077a58))
* **core:** resolve entity metadata via class references instead of class names ([#8108](https://github.com/mikro-orm/mikro-orm/issues/8108)) ([d3564bf](https://github.com/mikro-orm/mikro-orm/commit/d3564bf29e4fafc2cdd9a5bd5a89bbb25f105e27)), closes [#8107](https://github.com/mikro-orm/mikro-orm/issues/8107)
* **entity-generator:** emit check constraints in generated entities ([#8121](https://github.com/mikro-orm/mikro-orm/issues/8121)) ([5f56d24](https://github.com/mikro-orm/mikro-orm/commit/5f56d24e84e96b6ffa9ebde0255ec7a029e0b278)), closes [#8114](https://github.com/mikro-orm/mikro-orm/issues/8114)
* **entity-generator:** keep index column order when columns map to relations ([#8119](https://github.com/mikro-orm/mikro-orm/issues/8119)) ([c3c0601](https://github.com/mikro-orm/mikro-orm/commit/c3c06010d1af4097d21470293f962aa7a1bb498f)), closes [#8116](https://github.com/mikro-orm/mikro-orm/issues/8116)
* **entity-generator:** preserve advanced options of single-column indexes ([#8122](https://github.com/mikro-orm/mikro-orm/issues/8122)) ([e589ed4](https://github.com/mikro-orm/mikro-orm/commit/e589ed425d64bad01212a2f141be579a45ed9cab)), closes [#8118](https://github.com/mikro-orm/mikro-orm/issues/8118) [#8118](https://github.com/mikro-orm/mikro-orm/issues/8118)
* **entity-generator:** preserve the where clause of partial indexes ([#8118](https://github.com/mikro-orm/mikro-orm/issues/8118)) ([fdaa9a8](https://github.com/mikro-orm/mikro-orm/commit/fdaa9a88a09ee8b316a4d74ca816a63b54e4ab3a)), closes [#8115](https://github.com/mikro-orm/mikro-orm/issues/8115)
* **migrations:** allow stable migration names when class names are minified ([#8109](https://github.com/mikro-orm/mikro-orm/issues/8109)) ([560fb4f](https://github.com/mikro-orm/mikro-orm/commit/560fb4fac46b02715cf79af14c0fcc1c6126e22b))
* **sql:** infer columns with a default value as kysely `Generated` ([#8117](https://github.com/mikro-orm/mikro-orm/issues/8117)) ([29f074f](https://github.com/mikro-orm/mikro-orm/commit/29f074f26dcd0390f2c138a59d253cdb36e3319d)), closes [#8113](https://github.com/mikro-orm/mikro-orm/issues/8113)


## [7.1.10](https://github.com/mikro-orm/mikro-orm/compare/v7.1.9...v7.1.10) (2026-08-04)

### Bug Fixes

* **core:** duck-type `Routine.is()` to survive the CJS/ESM dual-package hazard ([#8094](https://github.com/mikro-orm/mikro-orm/issues/8094)) ([59df822](https://github.com/mikro-orm/mikro-orm/commit/59df82261cab79649314ae597fbd00000bf9bd7f)), closes [#7289](https://github.com/mikro-orm/mikro-orm/issues/7289) [#8092](https://github.com/mikro-orm/mikro-orm/issues/8092)
* **core:** map cursor offsets based on property types ([#8097](https://github.com/mikro-orm/mikro-orm/issues/8097)) ([231ff06](https://github.com/mikro-orm/mikro-orm/commit/231ff06df5052c0e8235dda1b705710a2b81aff3))
* **core:** prevent hash collisions for nested composite keys ([#8088](https://github.com/mikro-orm/mikro-orm/issues/8088)) ([7fef7ee](https://github.com/mikro-orm/mikro-orm/commit/7fef7ee9a4adaebb85318314fbd9aba7443c079c))
* **mongo:** support cursor pagination ordered by date inside object embeddable ([#8102](https://github.com/mikro-orm/mikro-orm/issues/8102)) ([d3bb418](https://github.com/mikro-orm/mikro-orm/commit/d3bb41839fb8a991c3eb5cdd8a2ec27131f02e62)), closes [#8097](https://github.com/mikro-orm/mikro-orm/issues/8097)
* **mssql:** support predictable primary key names ([#8095](https://github.com/mikro-orm/mikro-orm/issues/8095)) ([b16daec](https://github.com/mikro-orm/mikro-orm/commit/b16daec207a72e4a922d511d13fecb172dfdd957))
* **sql:** nest joins referenced by `on` conditions instead of only newly added ones ([#8101](https://github.com/mikro-orm/mikro-orm/issues/8101)) ([d137965](https://github.com/mikro-orm/mikro-orm/commit/d137965922932b9ba6ffc6b52083fb79e4f5fde3)), closes [#8100](https://github.com/mikro-orm/mikro-orm/issues/8100) [7681/#8091](https://github.com/mikro-orm/mikro-orm/issues/8091) [#8100](https://github.com/mikro-orm/mikro-orm/issues/8100) [#8099](https://github.com/mikro-orm/mikro-orm/issues/8099)
* **sql:** prevent forward join alias references when applying joined filters ([#8091](https://github.com/mikro-orm/mikro-orm/issues/8091)) ([8388010](https://github.com/mikro-orm/mikro-orm/commit/83880104c3544be02ba00649f8078c5405db61a4)), closes [#7681](https://github.com/mikro-orm/mikro-orm/issues/7681) [#8090](https://github.com/mikro-orm/mikro-orm/issues/8090)
* **sql:** yield all rows merged from the final batch when streaming ([#8089](https://github.com/mikro-orm/mikro-orm/issues/8089)) ([989690a](https://github.com/mikro-orm/mikro-orm/commit/989690a2d2e5fcfe326972fb4d9531b2cb6c4853)), closes [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078)


## [7.1.9](https://github.com/mikro-orm/mikro-orm/compare/v7.1.8...v7.1.9) (2026-07-30)


### Bug Fixes

* **core:** fix batch updates when the whole primary key is one relation ([#8065](https://github.com/mikro-orm/mikro-orm/issues/8065)) ([aeefa5e](https://github.com/mikro-orm/mikro-orm/commit/aeefa5e90577fa24081a64f9f8ef55d1edbf8bd2))
* **core:** keep `null` value of embedded arrays in snapshots and hydration ([#8046](https://github.com/mikro-orm/mikro-orm/issues/8046)) ([93d62bf](https://github.com/mikro-orm/mikro-orm/commit/93d62bf278b21169ade73b6448daab846634d5d0)), closes [#8045](https://github.com/mikro-orm/mikro-orm/issues/8045)
* **core:** keep the fixed order column as the sole pivot PK for polymorphic M:N ([#8083](https://github.com/mikro-orm/mikro-orm/issues/8083)) ([3ac8b73](https://github.com/mikro-orm/mikro-orm/commit/3ac8b73ebd90dc85a414ae8f36ffddb185c71fd1))
* **core:** map returning values back to entities after batch update ([#8056](https://github.com/mikro-orm/mikro-orm/issues/8056)) ([5895309](https://github.com/mikro-orm/mikro-orm/commit/589530926386ae962aa551465094e61307527e8b))
* **core:** support mixed STI child types in batch updates ([#8057](https://github.com/mikro-orm/mikro-orm/issues/8057)) ([f6e5fd4](https://github.com/mikro-orm/mikro-orm/commit/f6e5fd4fac3c5b62d75ea74838c2108b1b7f126f))
* **core:** support version and optimistic locking on nested composite keys ([#8064](https://github.com/mikro-orm/mikro-orm/issues/8064)) ([d533e76](https://github.com/mikro-orm/mikro-orm/commit/d533e76fe441ed3f06b5efcbb45407d82eb63ab8))
* **entity-generator:** correctly escape generated string literals and keys ([#8048](https://github.com/mikro-orm/mikro-orm/issues/8048)) ([adf2b84](https://github.com/mikro-orm/mikro-orm/commit/adf2b84c069bae7d91ae2e66126db4241d45cf89))
* **entity-generator:** sanitize file names taken from database metadata ([#8052](https://github.com/mikro-orm/mikro-orm/issues/8052)) ([4efac39](https://github.com/mikro-orm/mikro-orm/commit/4efac398acb84014a3d0414b2c09fef06bc82afa))
* **libsql:** stop recycling local connections every 10 seconds ([#8050](https://github.com/mikro-orm/mikro-orm/issues/8050)) ([bd2a1cf](https://github.com/mikro-orm/mikro-orm/commit/bd2a1cf06d8d0f4823e19c5d6670a8e2be837c24))
* **migrations:** sanitize custom migration names into valid class identifiers ([#8053](https://github.com/mikro-orm/mikro-orm/issues/8053)) ([20a3ae2](https://github.com/mikro-orm/mikro-orm/commit/20a3ae258b2592176bc6207204aeb4f9c95b142e))
* **mssql:** execute `create trigger` in its own query batch ([#8072](https://github.com/mikro-orm/mikro-orm/issues/8072)) ([5d0420e](https://github.com/mikro-orm/mikro-orm/commit/5d0420edebc27454c09bba22ea7baf637d7c70e0))
* **mssql:** manage table and column comments via extended properties ([#8076](https://github.com/mikro-orm/mikro-orm/issues/8076)) ([d579f04](https://github.com/mikro-orm/mikro-orm/commit/d579f04aaf969c876d4630aab1369e369ad1807e))
* **oracledb:** bind every returned column of a multi column property ([#8059](https://github.com/mikro-orm/mikro-orm/issues/8059)) ([dc17ec2](https://github.com/mikro-orm/mikro-orm/commit/dc17ec2afe93cb173d89277dc33ed234c2cc7506))
* **oracle:** keep the config user in sync with the pool after `dropDatabase()` ([#8043](https://github.com/mikro-orm/mikro-orm/issues/8043)) ([6e1113d](https://github.com/mikro-orm/mikro-orm/commit/6e1113d6334f01ad8ebbc5a846d6249d23d34ecd))
* **oracle:** set the session schema when the connection user differs from `dbName` ([#8042](https://github.com/mikro-orm/mikro-orm/issues/8042)) ([3a942d2](https://github.com/mikro-orm/mikro-orm/commit/3a942d22bdc50914e3e4db61f1f8f3f8a22c7c73)), closes [#8040](https://github.com/mikro-orm/mikro-orm/issues/8040)
* **postgresql:** don't crash the process when the server drops a connection ([#8069](https://github.com/mikro-orm/mikro-orm/issues/8069)) ([66d3b1a](https://github.com/mikro-orm/mikro-orm/commit/66d3b1a18979eac676c57755e595f62377566362))
* **sql:** apply column comment changes in a single schema update pass ([#8077](https://github.com/mikro-orm/mikro-orm/issues/8077)) ([c48a435](https://github.com/mikro-orm/mikro-orm/commit/c48a435d33113d66db53adf0ae9ff8c5e87c346b))
* **sql:** apply query cancellation strategies inside transactions ([#8067](https://github.com/mikro-orm/mikro-orm/issues/8067)) ([11525e3](https://github.com/mikro-orm/mikro-orm/commit/11525e36bb0d3f13921059d64fe1c5ffe4125c36))
* **sql:** compile an empty `$or` to an always-false predicate ([#8054](https://github.com/mikro-orm/mikro-orm/issues/8054)) ([0578108](https://github.com/mikro-orm/mikro-orm/commit/057810881d2151355770a2782bb08bd136c80209))
* **sql:** emit valid SQL for negated and empty condition groups ([#8060](https://github.com/mikro-orm/mikro-orm/issues/8060)) ([905286b](https://github.com/mikro-orm/mikro-orm/commit/905286b53a4d9234a81f871d1c510e77c8c67e2e))
* **sql:** include composite FK values in the pivot row hash ([#8082](https://github.com/mikro-orm/mikro-orm/issues/8082)) ([f2d5a89](https://github.com/mikro-orm/mikro-orm/commit/f2d5a896531a35a0b2a0b361047322fa06ab38bb)), closes [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078) [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078)
* **sql:** keep multi line comments intact when grouping schema DDL ([#8079](https://github.com/mikro-orm/mikro-orm/issues/8079)) ([b74e332](https://github.com/mikro-orm/mikro-orm/commit/b74e33218f3961e90064e720556f24e4291eead3))
* **sql:** keep multi line trigger bodies stable across schema updates ([#8074](https://github.com/mikro-orm/mikro-orm/issues/8074)) ([165ff59](https://github.com/mikro-orm/mikro-orm/commit/165ff591ff4233457f713a74267e173e2c1f5b8f))
* **sql:** keep pivot rows distinct when the fixed order column is not unique ([#8078](https://github.com/mikro-orm/mikro-orm/issues/8078)) ([63a2c83](https://github.com/mikro-orm/mikro-orm/commit/63a2c8338d6b89c916cd2de5c18d7075fefcf51a)), closes [#8075](https://github.com/mikro-orm/mikro-orm/issues/8075)
* **sql:** keep polymorphic pivot rows distinct when the fixed order column is not unique ([#8085](https://github.com/mikro-orm/mikro-orm/issues/8085)) ([20734f7](https://github.com/mikro-orm/mikro-orm/commit/20734f799da2ae784f911ec81bf9e2fce023c6d1)), closes [#8078](https://github.com/mikro-orm/mikro-orm/issues/8078)
* **sql:** keep the original error when the rollback of a failed transaction also fails ([#8068](https://github.com/mikro-orm/mikro-orm/issues/8068)) ([7663639](https://github.com/mikro-orm/mikro-orm/commit/76636397bdff8167c1a1e8ea67d721c553a6976b))
* **sql:** load M:N collections of owners with a nested composite PK ([#8080](https://github.com/mikro-orm/mikro-orm/issues/8080)) ([d4a5a33](https://github.com/mikro-orm/mikro-orm/commit/d4a5a33a2c3205c73ee23b96c96833d70dcc3045))
* **sql:** load the owner side of a polymorphic M:N pivot shared by owners of different PK arity ([#8084](https://github.com/mikro-orm/mikro-orm/issues/8084)) ([6fbdcc4](https://github.com/mikro-orm/mikro-orm/commit/6fbdcc4a2bf24785bec9ff6c1a0d0305ea65e013)), closes [#8081](https://github.com/mikro-orm/mikro-orm/issues/8081)
* **sql:** load the owner side of a polymorphic M:N with a composite PK owner ([#8081](https://github.com/mikro-orm/mikro-orm/issues/8081)) ([a38cca5](https://github.com/mikro-orm/mikro-orm/commit/a38cca50297083df5847cccd620e7f3c62583262)), closes [#8080](https://github.com/mikro-orm/mikro-orm/issues/8080)
* **sql:** normalize implicit aggregate aliases and multi word casts ([#8058](https://github.com/mikro-orm/mikro-orm/issues/8058)) ([e90c141](https://github.com/mikro-orm/mikro-orm/commit/e90c14175f5f05509d2e028882c80f0eddd24fb3)), closes [#8055](https://github.com/mikro-orm/mikro-orm/issues/8055)
* **sql:** normalize trigger bodies when generating DDL ([#8063](https://github.com/mikro-orm/mikro-orm/issues/8063)) ([32da92f](https://github.com/mikro-orm/mikro-orm/commit/32da92ff4f0d1af47db62a30e82cc4a0d6117839)), closes [#8061](https://github.com/mikro-orm/mikro-orm/issues/8061)
* **sql:** pass a flat PK array when persisting M:N of a composite PK owner ([#8073](https://github.com/mikro-orm/mikro-orm/issues/8073)) ([f88d567](https://github.com/mikro-orm/mikro-orm/commit/f88d567f645a7a19e2848d2c4516b74594e3a08c))





## [7.1.8](https://github.com/mikro-orm/mikro-orm/compare/v7.1.7...v7.1.8) (2026-07-28)


### Bug Fixes

* **core:** convert custom types when querying composite PK via array form ([#8035](https://github.com/mikro-orm/mikro-orm/issues/8035)) ([ba0c4c2](https://github.com/mikro-orm/mikro-orm/commit/ba0c4c23e9eed5ada3aa51687425543198862704))
* **core:** don't let a partially loaded fork entity clobber the parent context ([#8036](https://github.com/mikro-orm/mikro-orm/issues/8036)) ([d3e9f1c](https://github.com/mikro-orm/mikro-orm/commit/d3e9f1c7d0e2ee6550c77683effba50d11aba913))
* **core:** fix infinite recursion when flushing a `mapToPk` FK with value `0` ([#8004](https://github.com/mikro-orm/mikro-orm/issues/8004)) ([f01fd6f](https://github.com/mikro-orm/mikro-orm/commit/f01fd6faf7cbd7a9e6810015b605f9a29bdc04da)), closes [#8003](https://github.com/mikro-orm/mikro-orm/issues/8003)
* **core:** key composite primary keys with custom types by their database form ([#8029](https://github.com/mikro-orm/mikro-orm/issues/8029)) ([5d582ec](https://github.com/mikro-orm/mikro-orm/commit/5d582ec19b44a25f5c311769817cb9978ef12c34)), closes [#8021](https://github.com/mikro-orm/mikro-orm/issues/8021)
* **core:** populate 1:m collections of parents with falsy PK values ([#8002](https://github.com/mikro-orm/mikro-orm/issues/8002)) ([eaa25d4](https://github.com/mikro-orm/mikro-orm/commit/eaa25d49536422e591d3a5ce1fe5a50b71fa4dba)), closes [#8000](https://github.com/mikro-orm/mikro-orm/issues/8000)
* **core:** respect custom type conversion in identity map lookups ([#8021](https://github.com/mikro-orm/mikro-orm/issues/8021)) ([44d470d](https://github.com/mikro-orm/mikro-orm/commit/44d470d4333c57720b2ffdfda62eeab1eed2fbe8)), closes [#8020](https://github.com/mikro-orm/mikro-orm/issues/8020)
* **migrations:** respect `skipTables`/`skipViews` when rewriting the snapshot ([#8038](https://github.com/mikro-orm/mikro-orm/issues/8038)) ([08e5801](https://github.com/mikro-orm/mikro-orm/commit/08e580114bdb61bc57cb8d8517110b06f83eabd5)), closes [#8037](https://github.com/mikro-orm/mikro-orm/issues/8037)
* **migrations:** store the create snapshot in the resolved migrations folder ([#8027](https://github.com/mikro-orm/mikro-orm/issues/8027)) ([d7a9ea8](https://github.com/mikro-orm/mikro-orm/commit/d7a9ea81a6be5a650201cd80774b4d1489508fae)), closes [#8024](https://github.com/mikro-orm/mikro-orm/issues/8024)
* **sql:** do not apply collection `where` of non-joined nested relations ([#8030](https://github.com/mikro-orm/mikro-orm/issues/8030)) ([f3d48d8](https://github.com/mikro-orm/mikro-orm/commit/f3d48d89ccb50da48039e37c2865586e830fae60)), closes [#8022](https://github.com/mikro-orm/mikro-orm/issues/8022)
* **sql:** order introspection queries so generated schema diffs are stable ([#8031](https://github.com/mikro-orm/mikro-orm/issues/8031)) ([25d956b](https://github.com/mikro-orm/mikro-orm/commit/25d956b3284ff40e3d7c5fd2bf527f5521f5d2ae))
* **sql:** preserve query builder field types across joins and CTEs ([#8005](https://github.com/mikro-orm/mikro-orm/issues/8005)) ([b8a5bea](https://github.com/mikro-orm/mikro-orm/commit/b8a5bea56b5786917d83eab6f31304d243283515))





## [7.1.7](https://github.com/mikro-orm/mikro-orm/compare/v7.1.6...v7.1.7) (2026-07-17)


### Bug Fixes

* **core:** ignore special object keys in `assign()` ([#7998](https://github.com/mikro-orm/mikro-orm/issues/7998)) ([6c65ffb](https://github.com/mikro-orm/mikro-orm/commit/6c65ffb10ef2387adaa202121dd0ba1ca644c018))
* **core:** support same-named nested embeddables with different props in polymorphic embeddables ([#7986](https://github.com/mikro-orm/mikro-orm/issues/7986)) ([c926fd8](https://github.com/mikro-orm/mikro-orm/commit/c926fd86f7dd93f060e8a77ebcdf40d889009dcd)), closes [#7983](https://github.com/mikro-orm/mikro-orm/issues/7983)
* **mariadb:** keep JSON columns as strings on mysql2 3.23+ ([#7994](https://github.com/mikro-orm/mikro-orm/issues/7994)) ([0154130](https://github.com/mikro-orm/mikro-orm/commit/015413015b465b7d3f4a65d1b7a58f33f1da0f5b)), closes [#7981](https://github.com/mikro-orm/mikro-orm/issues/7981)
* **mssql:** map FK, CHECK, PK/unique, deadlock and lock-timeout errors to driver exceptions ([#7959](https://github.com/mikro-orm/mikro-orm/issues/7959)) ([adc52fc](https://github.com/mikro-orm/mikro-orm/commit/adc52fced854c89b6f6496b4c356f1910379d0c3))
* **mssql:** retry create database when the model database is locked ([#7985](https://github.com/mikro-orm/mikro-orm/issues/7985)) ([f528107](https://github.com/mikro-orm/mikro-orm/commit/f52810710c9fdea1d3e10cfcc80f9c12257edeb0))
* **postgres:** make check introspection columnName deterministic ([#7992](https://github.com/mikro-orm/mikro-orm/issues/7992)) ([ab14f97](https://github.com/mikro-orm/mikro-orm/commit/ab14f9767a6bd1fe9347d5722f51515c997855e8)), closes [#7991](https://github.com/mikro-orm/mikro-orm/issues/7991)
* **sql:** validate order by direction against known values ([#7996](https://github.com/mikro-orm/mikro-orm/issues/7996)) ([3aba926](https://github.com/mikro-orm/mikro-orm/commit/3aba926fd07156f5e1ebf06294fd77ee1215bad5))





## [6.6.16](https://github.com/mikro-orm/mikro-orm/compare/v6.6.15...v6.6.16) (2026-07-17)


### Bug Fixes

* **core:** avoid evaluating getters when snapshotting unhydrated references ([#7921](https://github.com/mikro-orm/mikro-orm/issues/7921)) ([ed56677](https://github.com/mikro-orm/mikro-orm/commit/ed56677a531f7daddda9e4f3282ee5c5f0f43ac6)), closes [#7919](https://github.com/mikro-orm/mikro-orm/issues/7919) [#7918](https://github.com/mikro-orm/mikro-orm/issues/7918)
* **core:** ignore special object keys in `assign()` ([#7999](https://github.com/mikro-orm/mikro-orm/issues/7999)) ([1fe24fe](https://github.com/mikro-orm/mikro-orm/commit/1fe24fe3c65d8285c0b05f7ba1f157c7ea236476)), closes [#7998](https://github.com/mikro-orm/mikro-orm/issues/7998)
* **sql:** validate order by direction against known values ([#7997](https://github.com/mikro-orm/mikro-orm/issues/7997)) ([89e5546](https://github.com/mikro-orm/mikro-orm/commit/89e5546bf8e10f8465682016a3bdf622ff55d8c5)), closes [#7996](https://github.com/mikro-orm/mikro-orm/issues/7996)





## [7.1.6](https://github.com/mikro-orm/mikro-orm/compare/v7.1.5...v7.1.6) (2026-07-13)


### Bug Fixes

* **core:** carry merged ancestor builders so Kysely types span multi-level `extends` ([#7939](https://github.com/mikro-orm/mikro-orm/issues/7939)) ([3c56082](https://github.com/mikro-orm/mikro-orm/commit/3c560825f8123d277c1d493490e2f26dac66e0f6)), closes [#7938](https://github.com/mikro-orm/mikro-orm/issues/7938) [#7938](https://github.com/mikro-orm/mikro-orm/issues/7938) [#7938](https://github.com/mikro-orm/mikro-orm/issues/7938) [#7937](https://github.com/mikro-orm/mikro-orm/issues/7937)
* **core:** ignore process-local metadata `_id` when loading from cache ([#7978](https://github.com/mikro-orm/mikro-orm/issues/7978)) ([4777f9d](https://github.com/mikro-orm/mikro-orm/commit/4777f9dc0703fe4736ad3e9b466b37d577f8cf77)), closes [#7975](https://github.com/mikro-orm/mikro-orm/issues/7975)
* **core:** infer `string` for `time` type properties instead of `any` ([#7961](https://github.com/mikro-orm/mikro-orm/issues/7961)) ([486eff8](https://github.com/mikro-orm/mikro-orm/commit/486eff8e0cdc218e97b038f920e1579e3beb055e))
* **core:** keep custom-typed PK snapshots in DB-form to avoid spurious updates ([#7973](https://github.com/mikro-orm/mikro-orm/issues/7973)) ([393a7f3](https://github.com/mikro-orm/mikro-orm/commit/393a7f3ab4f2eaef2cc9148a8507bb05ebf63279)), closes [#7966](https://github.com/mikro-orm/mikro-orm/issues/7966)
* **core:** make entity type inference robust under TS 7 stable type ordering ([#7948](https://github.com/mikro-orm/mikro-orm/issues/7948)) ([a5d1827](https://github.com/mikro-orm/mikro-orm/commit/a5d18271d55b398a63d972cfce8a4874374107c8)), closes [microsoft/typescript-go#4464](https://github.com/microsoft/typescript-go/issues/4464)
* **core:** support `@Check()` on class level with TC39 decorators ([#7982](https://github.com/mikro-orm/mikro-orm/issues/7982)) ([23e47d9](https://github.com/mikro-orm/mikro-orm/commit/23e47d9075e1cf04f2a1332164af3d9a293d691b))
* **mysql:** treat (current_date) and curdate() date defaults as equal ([#7956](https://github.com/mikro-orm/mikro-orm/issues/7956)) ([441eaa1](https://github.com/mikro-orm/mikro-orm/commit/441eaa110aeeb0920bb6ac40854802ab9ee7b78b))
* **oracle:** keep FK schema owner case consistent with columns and tables ([#7964](https://github.com/mikro-orm/mikro-orm/issues/7964)) ([ad776b7](https://github.com/mikro-orm/mikro-orm/commit/ad776b7d971f3e868128dfd33e9c198bc9973515)), closes [#7960](https://github.com/mikro-orm/mikro-orm/issues/7960)
* **sql:** avoid phantom changeset for inline embeddable loaded via joined strategy ([#7971](https://github.com/mikro-orm/mikro-orm/issues/7971)) ([9c7612a](https://github.com/mikro-orm/mikro-orm/commit/9c7612afd371964d55d01e741bb058137ca331b8)), closes [#7954](https://github.com/mikro-orm/mikro-orm/issues/7954)
* **sql:** do not propagate TPT parent check constraints to child tables ([#7944](https://github.com/mikro-orm/mikro-orm/issues/7944)) ([0f34374](https://github.com/mikro-orm/mikro-orm/commit/0f34374914211ade1ccb60acd2e01b46fb96fe99)), closes [#7714](https://github.com/mikro-orm/mikro-orm/issues/7714) [#7935](https://github.com/mikro-orm/mikro-orm/issues/7935)
* **sql:** expose columns inherited via `extends` in `getKysely()` table type ([#7938](https://github.com/mikro-orm/mikro-orm/issues/7938)) ([ebaa2be](https://github.com/mikro-orm/mikro-orm/commit/ebaa2be3428bee4d269f51154ab11bfc16ae5656)), closes [#7937](https://github.com/mikro-orm/mikro-orm/issues/7937)
* **sql:** infer array columns as arrays in Kysely table types ([#7972](https://github.com/mikro-orm/mikro-orm/issues/7972)) ([2b79554](https://github.com/mikro-orm/mikro-orm/commit/2b79554009180f247331218a8cab9480e71dd19c)), closes [#7967](https://github.com/mikro-orm/mikro-orm/issues/7967)
* **sql:** keep non-lazy `@Formula` out of partial-index predicate rendering ([#7947](https://github.com/mikro-orm/mikro-orm/issues/7947)) ([368123d](https://github.com/mikro-orm/mikro-orm/commit/368123d8b05f3ae9ccaa0cbd4c7811b46570d6a9)), closes [#7946](https://github.com/mikro-orm/mikro-orm/issues/7946)
* **sql:** keep nullable relation FK columns nullable in class-based Kysely inference ([#7965](https://github.com/mikro-orm/mikro-orm/issues/7965)) ([fde9258](https://github.com/mikro-orm/mikro-orm/commit/fde9258bedf8315a4f842b776241eeb8b50295a0)), closes [#7962](https://github.com/mikro-orm/mikro-orm/issues/7962)
* **sql:** stop schema diff churning on generated columns with underscore literals ([#7955](https://github.com/mikro-orm/mikro-orm/issues/7955)) ([6c9f0a6](https://github.com/mikro-orm/mikro-orm/commit/6c9f0a6598a6bcd4f6d34b62242494199c7407a4))
* **sql:** support orderBy on persist(false) virtual fields with pagination ([#7979](https://github.com/mikro-orm/mikro-orm/issues/7979)) ([0454aea](https://github.com/mikro-orm/mikro-orm/commit/0454aea6509e4faac83a5280d7325904f62a917f)), closes [#7932](https://github.com/mikro-orm/mikro-orm/issues/7932)





## [7.1.5](https://github.com/mikro-orm/mikro-orm/compare/v7.1.4...v7.1.5) (2026-06-26)


### Bug Fixes

* **cli:** discovery:export casts the DriverEntityManager to the right type ([#7873](https://github.com/mikro-orm/mikro-orm/issues/7873)) ([b4fa4de](https://github.com/mikro-orm/mikro-orm/commit/b4fa4de0e018c19b952a6d53205af9fcf905a9a6))
* **core:** apply populateOrderBy to select-in relations without leaking into M:N pivots ([#7915](https://github.com/mikro-orm/mikro-orm/issues/7915)) ([03bb827](https://github.com/mikro-orm/mikro-orm/commit/03bb8271624185da140a4b34acbe5d52885b400e)), closes [#7910](https://github.com/mikro-orm/mikro-orm/issues/7910)
* **core:** avoid evaluating getters when snapshotting unhydrated references ([#7919](https://github.com/mikro-orm/mikro-orm/issues/7919)) ([528789b](https://github.com/mikro-orm/mikro-orm/commit/528789b69e1201800baac87073c388d5bcc7573e)), closes [#7918](https://github.com/mikro-orm/mikro-orm/issues/7918)
* **core:** enable RequestContext to use almost all fork options ([#7920](https://github.com/mikro-orm/mikro-orm/issues/7920)) ([021457f](https://github.com/mikro-orm/mikro-orm/commit/021457fabd88bc86b02d581fd7a681953f3fe844))
* **core:** keep async-clonable resources by reference in config clone ([#7887](https://github.com/mikro-orm/mikro-orm/issues/7887)) ([57f0b2c](https://github.com/mikro-orm/mikro-orm/commit/57f0b2cb8ef935c5c4ce8895cf4d598112fd3b2d)), closes [#7862](https://github.com/mikro-orm/mikro-orm/issues/7862) [#7862](https://github.com/mikro-orm/mikro-orm/issues/7862) [#7870](https://github.com/mikro-orm/mikro-orm/issues/7870) [#7862](https://github.com/mikro-orm/mikro-orm/issues/7862)
* **core:** key change set groups by metadata id to avoid dropped writes ([#7904](https://github.com/mikro-orm/mikro-orm/issues/7904)) ([243247d](https://github.com/mikro-orm/mikro-orm/commit/243247dc5e156ccb23032cf00e481b59a1f6744b)), closes [#7511](https://github.com/mikro-orm/mikro-orm/issues/7511) [#7903](https://github.com/mikro-orm/mikro-orm/issues/7903)
* **core:** skip view entities in schema.clear() ([#7880](https://github.com/mikro-orm/mikro-orm/issues/7880)) ([3b762fe](https://github.com/mikro-orm/mikro-orm/commit/3b762fe0bb82d45f1838355e17c3d553ea7c19d4)), closes [#7874](https://github.com/mikro-orm/mikro-orm/issues/7874)
* **core:** stop STI subtype property leaking to siblings when shared by 2+ children ([#7923](https://github.com/mikro-orm/mikro-orm/issues/7923)) ([647b28c](https://github.com/mikro-orm/mikro-orm/commit/647b28c35db1f9000d8bb73823388ce88a3ec77e)), closes [#7922](https://github.com/mikro-orm/mikro-orm/issues/7922)
* **migrations:** restore triggers when reading the migration snapshot ([#7882](https://github.com/mikro-orm/mikro-orm/issues/7882)) ([5e68e04](https://github.com/mikro-orm/mikro-orm/commit/5e68e04bc95b578eda0cb1a11a607256ccca5d05)), closes [#7878](https://github.com/mikro-orm/mikro-orm/issues/7878)
* **mssql:** return result sets from callRoutine without OUT params ([#7879](https://github.com/mikro-orm/mikro-orm/issues/7879)) ([fbe7fd3](https://github.com/mikro-orm/mikro-orm/commit/fbe7fd317285c82786ab484a53b0c8fb2b3c0a34)), closes [#7872](https://github.com/mikro-orm/mikro-orm/issues/7872)
* **pglite:** make createDatabase/dropDatabase true no-ops in single-database mode ([#7885](https://github.com/mikro-orm/mikro-orm/issues/7885)) ([8248a16](https://github.com/mikro-orm/mikro-orm/commit/8248a16460d260354c6e33957c6e6e4edccbe1af))
* **pglite:** really close in-memory instances on orm.close() ([#7870](https://github.com/mikro-orm/mikro-orm/issues/7870)) ([a1a4d1d](https://github.com/mikro-orm/mikro-orm/commit/a1a4d1dced26880fb3bc4fbca1715b9ee54689a3)), closes [#7862](https://github.com/mikro-orm/mikro-orm/issues/7862)
* **postgres:** handle stored routines with unnamed parameters ([#7917](https://github.com/mikro-orm/mikro-orm/issues/7917)) ([6302833](https://github.com/mikro-orm/mikro-orm/commit/6302833dab3489ceb3459d8e9af9561a5670885e)), closes [#7905](https://github.com/mikro-orm/mikro-orm/issues/7905)
* **sql:** derive bulk insert columns from all rows, not just the first ([#7884](https://github.com/mikro-orm/mikro-orm/issues/7884)) ([4abfb52](https://github.com/mikro-orm/mikro-orm/commit/4abfb52dce8559090c3bbb9b1a34e690874895c4)), closes [#7871](https://github.com/mikro-orm/mikro-orm/issues/7871)
* **sql:** keep nested collection populateOrderBy by a to-one relation field under joined strategy ([#7916](https://github.com/mikro-orm/mikro-orm/issues/7916)) ([e81d01b](https://github.com/mikro-orm/mikro-orm/commit/e81d01bf639a29d75e5dfc27ea6a663e86b39098)), closes [#7911](https://github.com/mikro-orm/mikro-orm/issues/7911)
* **sql:** resolve target entity schema in nested collection operators ([#7895](https://github.com/mikro-orm/mikro-orm/issues/7895)) ([5be97fb](https://github.com/mikro-orm/mikro-orm/commit/5be97fb7ca11910582369d533df838e5031d1ef0)), closes [#7894](https://github.com/mikro-orm/mikro-orm/issues/7894)
* **sql:** serialize array operators as a single literal in JOIN-ON conditions ([#7900](https://github.com/mikro-orm/mikro-orm/issues/7900)) ([c938c7a](https://github.com/mikro-orm/mikro-orm/commit/c938c7ad229a50330d60f3e06f79ba781808d519)), closes [#7899](https://github.com/mikro-orm/mikro-orm/issues/7899)
* **sql:** strip comments from view definitions in schema generator ([#7883](https://github.com/mikro-orm/mikro-orm/issues/7883)) ([d56826b](https://github.com/mikro-orm/mikro-orm/commit/d56826b2fdd754ff197d35f9f7b4ffee24e364c6)), closes [#7875](https://github.com/mikro-orm/mikro-orm/issues/7875)





## [6.6.15](https://github.com/mikro-orm/mikro-orm/compare/v6.6.14...v6.6.15) (2026-06-17)


### Bug Fixes

* **core:** avoid crash on STI subclass narrowing an inverse collection ([#7868](https://github.com/mikro-orm/mikro-orm/issues/7868)) ([49d73a5](https://github.com/mikro-orm/mikro-orm/commit/49d73a5d33b938718f45a3f900574c0618c88cc2)), closes [#7636](https://github.com/mikro-orm/mikro-orm/issues/7636) [#7867](https://github.com/mikro-orm/mikro-orm/issues/7867)
* **core:** avoid stack overflow in IdentityMap.keys()/values() for large maps ([#7849](https://github.com/mikro-orm/mikro-orm/issues/7849)) ([a3db208](https://github.com/mikro-orm/mikro-orm/commit/a3db2084fc009821a5b19e67dd114753f70950f2))
* **core:** preserve sibling conditions next to `$and`/`$or` on relation filters ([#7791](https://github.com/mikro-orm/mikro-orm/issues/7791)) ([5c5e4c9](https://github.com/mikro-orm/mikro-orm/commit/5c5e4c9d60d0450fa4f17a1f395eabdc775fd540)), closes [#7790](https://github.com/mikro-orm/mikro-orm/issues/7790)
* **core:** reload suppressed entities from partially-suppressed upsertMany ([#7780](https://github.com/mikro-orm/mikro-orm/issues/7780)) ([65e1967](https://github.com/mikro-orm/mikro-orm/commit/65e19679259503310197f81d96cf86f2057f323d)), closes [#7779](https://github.com/mikro-orm/mikro-orm/issues/7779) [#7775](https://github.com/mikro-orm/mikro-orm/issues/7775)
* **knex:** resolve target entity schema in nested collection operators ([#7898](https://github.com/mikro-orm/mikro-orm/issues/7898)) ([6040aa1](https://github.com/mikro-orm/mikro-orm/commit/6040aa16b1c74ab54dded6b15eefe48b210ffd5f)), closes [#7895](https://github.com/mikro-orm/mikro-orm/issues/7895) [#7894](https://github.com/mikro-orm/mikro-orm/issues/7894)





## [7.1.4](https://github.com/mikro-orm/mikro-orm/compare/v7.1.3...v7.1.4) (2026-06-06)


### Bug Fixes

* **core:** allow array return in onCreate/onUpdate on embedded/scalar arrays ([#7848](https://github.com/mikro-orm/mikro-orm/issues/7848)) ([b7e5232](https://github.com/mikro-orm/mikro-orm/commit/b7e52326492f3f5e5dfb7a2aa68852229d552941)), closes [#7847](https://github.com/mikro-orm/mikro-orm/issues/7847)
* **core:** avoid spurious updates for object embeddables with undeclared keys ([#7823](https://github.com/mikro-orm/mikro-orm/issues/7823)) ([6b017d9](https://github.com/mikro-orm/mikro-orm/commit/6b017d925a30fe6cfd42fcff7e39f798eb5b0e6a)), closes [#7821](https://github.com/mikro-orm/mikro-orm/issues/7821) [#7821](https://github.com/mikro-orm/mikro-orm/issues/7821)
* **core:** avoid stack overflow in IdentityMap.keys()/values() for large maps ([#7857](https://github.com/mikro-orm/mikro-orm/issues/7857)) ([8adf861](https://github.com/mikro-orm/mikro-orm/commit/8adf86178ef5841f9191ca29a4eac5f0e7034d18))
* **core:** keep STI primary key NOT NULL when a child re-declares it ([#7828](https://github.com/mikro-orm/mikro-orm/issues/7828)) ([31a12bb](https://github.com/mikro-orm/mikro-orm/commit/31a12bb52a41d7b32604724814762a9e9f3bb2f0)), closes [#7826](https://github.com/mikro-orm/mikro-orm/issues/7826)
* **core:** populate polymorphic embedded arrays loaded via a relation ([#7846](https://github.com/mikro-orm/mikro-orm/issues/7846)) ([18f9b58](https://github.com/mikro-orm/mikro-orm/commit/18f9b58225e2e6c26adec0f81dbb59c5500f1ff7)), closes [#7845](https://github.com/mikro-orm/mikro-orm/issues/7845)
* **core:** use owner targetKey for inverse collection loads ([#7844](https://github.com/mikro-orm/mikro-orm/issues/7844)) ([8d46fe9](https://github.com/mikro-orm/mikro-orm/commit/8d46fe9e0440d01d68048ebb190a17e92823919f)), closes [#7842](https://github.com/mikro-orm/mikro-orm/issues/7842) [#7842](https://github.com/mikro-orm/mikro-orm/issues/7842)
* **postgres:** don't mis-detect JSON operator checks as enums ([#7829](https://github.com/mikro-orm/mikro-orm/issues/7829)) ([dee3d3a](https://github.com/mikro-orm/mikro-orm/commit/dee3d3ab5478276fc99ce782d403edb2d205472e)), closes [#7822](https://github.com/mikro-orm/mikro-orm/issues/7822)
* **postgres:** introspect native enums with no members ([#7830](https://github.com/mikro-orm/mikro-orm/issues/7830)) ([aab9970](https://github.com/mikro-orm/mikro-orm/commit/aab9970ab1aa076a10e70edcd4f63e170767e883)), closes [#7825](https://github.com/mikro-orm/mikro-orm/issues/7825)
* **postgres:** unwrap single-paren CHECK shell for bare boolean CASE bodies ([#7827](https://github.com/mikro-orm/mikro-orm/issues/7827)) ([52ef9e9](https://github.com/mikro-orm/mikro-orm/commit/52ef9e925bbec59f84c821f2bf269e9e9beb97fb)), closes [#7824](https://github.com/mikro-orm/mikro-orm/issues/7824)
* **sql:** emit column name for kysely on-create/on-update hook injection ([#7837](https://github.com/mikro-orm/mikro-orm/issues/7837)) ([f4135f7](https://github.com/mikro-orm/mikro-orm/commit/f4135f72f8a948982f0245123f70d6b23ee24324)), closes [#7836](https://github.com/mikro-orm/mikro-orm/issues/7836)


### Features

* **cli:** added searchConfiguration() to analyze config file for context ([#7834](https://github.com/mikro-orm/mikro-orm/issues/7834)) ([8a1066b](https://github.com/mikro-orm/mikro-orm/commit/8a1066bbd79b89a045f99d1ef00d7dda739c8ac6))
* **pglite:** support named databases inside a cluster ([#7854](https://github.com/mikro-orm/mikro-orm/issues/7854)) ([2038f07](https://github.com/mikro-orm/mikro-orm/commit/2038f075e863a7e56c7e18a3d796fe498ac5a42f)), closes [#7852](https://github.com/mikro-orm/mikro-orm/issues/7852)





## [7.1.3](https://github.com/mikro-orm/mikro-orm/compare/v7.1.2...v7.1.3) (2026-05-31)


### Bug Fixes

* **core:** emit composite unique for OneToOne across 3+ STI variants ([#7806](https://github.com/mikro-orm/mikro-orm/issues/7806)) ([ae89033](https://github.com/mikro-orm/mikro-orm/commit/ae890330cc5284d25ba3f609ea71425ab57dd59f)), closes [#7805](https://github.com/mikro-orm/mikro-orm/issues/7805)
* **core:** support `mapToPk` scalar typing with ES decorators ([#7818](https://github.com/mikro-orm/mikro-orm/issues/7818)) ([9b8b4e4](https://github.com/mikro-orm/mikro-orm/commit/9b8b4e42c2ad86dc632d044f568e6a55043fc9f3)), closes [#7817](https://github.com/mikro-orm/mikro-orm/issues/7817)


### Features

* **core:** support onReserveConnection across SQL drivers ([#7815](https://github.com/mikro-orm/mikro-orm/issues/7815)) ([166c966](https://github.com/mikro-orm/mikro-orm/commit/166c9669c4668374d0a726e03a57390e3897000c)), closes [/github.com/mikro-orm/mikro-orm/discussions/6137#discussioncomment-16625910](https://github.com//github.com/mikro-orm/mikro-orm/discussions/6137/issues/discussioncomment-16625910)
* **postgres:** support adding and changing partitioning on existing tables ([#7816](https://github.com/mikro-orm/mikro-orm/issues/7816)) ([db738bd](https://github.com/mikro-orm/mikro-orm/commit/db738bde917d3dffb1f3c900c59e126dc0d6c80b))
* **schema:** add `ignoreRoutines` option to leave routines unmanaged ([#7810](https://github.com/mikro-orm/mikro-orm/issues/7810)) ([84e2ed3](https://github.com/mikro-orm/mikro-orm/commit/84e2ed3f305ad110c041e695609417177ff3802a))
* **schema:** add `ignoreTriggers` option and skip trigger drops in safe mode ([#7809](https://github.com/mikro-orm/mikro-orm/issues/7809)) ([cc35d88](https://github.com/mikro-orm/mikro-orm/commit/cc35d8889e867ea55d815d1fc50265ff8c8fe6a0))





## [7.1.2](https://github.com/mikro-orm/mikro-orm/compare/v7.1.1...v7.1.2) (2026-05-29)


### Bug Fixes

* **cli:** allow `discovery:export` to generate an empty list of entities ([#7795](https://github.com/mikro-orm/mikro-orm/issues/7795)) ([604f109](https://github.com/mikro-orm/mikro-orm/commit/604f1094a98a80f1b59de6ed78b077d752c6f154))
* **core:** avoid circular type in defineEntity index/unique `where` with self-referencing relations ([#7784](https://github.com/mikro-orm/mikro-orm/issues/7784)) ([82ad42a](https://github.com/mikro-orm/mikro-orm/commit/82ad42a6ba21002cf3f4d1467e5ec1a76d7c3cbf)), closes [#7440](https://github.com/mikro-orm/mikro-orm/issues/7440)
* **core:** preserve sibling conditions next to `$and`/`$or` on relation filters ([#7790](https://github.com/mikro-orm/mikro-orm/issues/7790)) ([2b59672](https://github.com/mikro-orm/mikro-orm/commit/2b596729ad8cdb8c467c559f8b6b48bfa2a4f713))
* **core:** reload non-merged columns after upsert with a raw conflict target ([#7800](https://github.com/mikro-orm/mikro-orm/issues/7800)) ([1366074](https://github.com/mikro-orm/mikro-orm/commit/13660743d5ebf85f5e2907e62bad7dd3f0fedcd8))
* **migrations:** stop migrator.up() from churning a snapshot that matches the DB ([#7804](https://github.com/mikro-orm/mikro-orm/issues/7804)) ([3f1297c](https://github.com/mikro-orm/mikro-orm/commit/3f1297c60fce63e5e452225421a9b2e63b91b3a7)), closes [#7803](https://github.com/mikro-orm/mikro-orm/issues/7803) [#7798](https://github.com/mikro-orm/mikro-orm/issues/7798) [#7798](https://github.com/mikro-orm/mikro-orm/issues/7798)
* **sql:** expose raw aliases in QueryBuilder execute() result type ([#7785](https://github.com/mikro-orm/mikro-orm/issues/7785)) ([2944703](https://github.com/mikro-orm/mikro-orm/commit/29447039532eea662e32c222a382308a744d6b6e))
* **sql:** handle scalar PK in joined mapping of composite-FK relations ([#7802](https://github.com/mikro-orm/mikro-orm/issues/7802)) ([88fae8e](https://github.com/mikro-orm/mikro-orm/commit/88fae8ea975e154bf62e17694a5dd53d8685f60d)), closes [#7801](https://github.com/mikro-orm/mikro-orm/issues/7801)
* **sql:** stabilize MySQL snapshot serialization for decimal/text/extra/comment ([#7797](https://github.com/mikro-orm/mikro-orm/issues/7797)) ([184cfde](https://github.com/mikro-orm/mikro-orm/commit/184cfde5c581e31379b69a391c3af80baeb2428e)), closes [#7235](https://github.com/mikro-orm/mikro-orm/issues/7235) [#7608](https://github.com/mikro-orm/mikro-orm/issues/7608) [#7796](https://github.com/mikro-orm/mikro-orm/issues/7796)
* **sql:** stop spurious Postgres schema diff on geometry typmod and truncated check names ([#7803](https://github.com/mikro-orm/mikro-orm/issues/7803)) ([a972992](https://github.com/mikro-orm/mikro-orm/commit/a972992cc93df264488adaf19efa60a380a3a9a3)), closes [#7798](https://github.com/mikro-orm/mikro-orm/issues/7798) [#7798](https://github.com/mikro-orm/mikro-orm/issues/7798)
* **sql:** stop sqlite snapshot flip on table/column comments ([#7799](https://github.com/mikro-orm/mikro-orm/issues/7799)) ([bac9210](https://github.com/mikro-orm/mikro-orm/commit/bac9210e3afc42ad29c53ce9d44b45da0c2dd5ca)), closes [#7798](https://github.com/mikro-orm/mikro-orm/issues/7798)


### Features

* **postgres:** support `EXCLUDE` constraints via `@Check` ([#7789](https://github.com/mikro-orm/mikro-orm/issues/7789)) ([bcfb0cd](https://github.com/mikro-orm/mikro-orm/commit/bcfb0cd455cb78f72b9f3b9103fa9d7959c6753d)), closes [#7787](https://github.com/mikro-orm/mikro-orm/issues/7787)





## [7.1.1](https://github.com/mikro-orm/mikro-orm/compare/v7.1.0...v7.1.1) (2026-05-22)


### Bug Fixes

* **cli:** skip local-dependency check under Deno ([#7767](https://github.com/mikro-orm/mikro-orm/issues/7767)) ([c27c211](https://github.com/mikro-orm/mikro-orm/commit/c27c2119ffb87f66b41d9ade761b185fb6f402db)), closes [#7766](https://github.com/mikro-orm/mikro-orm/issues/7766)
* **core:** reload suppressed entities from partially-suppressed upsertMany ([#7779](https://github.com/mikro-orm/mikro-orm/issues/7779)) ([36eaff3](https://github.com/mikro-orm/mikro-orm/commit/36eaff3c7fac9ca7e351acaf71ad183b2e13ab76)), closes [#7775](https://github.com/mikro-orm/mikro-orm/issues/7775)
* **core:** skip PK collapse when composite FK doesn't align with target PK ([#7765](https://github.com/mikro-orm/mikro-orm/issues/7765)) ([fce1cc6](https://github.com/mikro-orm/mikro-orm/commit/fce1cc6d97cb75fd215ab8b7b0410cafdf66a81f)), closes [#7764](https://github.com/mikro-orm/mikro-orm/issues/7764)
* **migrations:** preserve partial unique index `where` predicate in snapshot ([#7778](https://github.com/mikro-orm/mikro-orm/issues/7778)) ([5616c3d](https://github.com/mikro-orm/mikro-orm/commit/5616c3dace1006f90887b1fb3f19232c7599faab)), closes [#7773](https://github.com/mikro-orm/mikro-orm/issues/7773)
* **postgres:** recast column default when changing array element type ([#7769](https://github.com/mikro-orm/mikro-orm/issues/7769)) ([e122c20](https://github.com/mikro-orm/mikro-orm/commit/e122c2005a211e0a0b2bc5a44464cf4bb1ee233a))
* **schema:** detect removed default on boolean columns ([#7777](https://github.com/mikro-orm/mikro-orm/issues/7777)) ([c0faca0](https://github.com/mikro-orm/mikro-orm/commit/c0faca002b65c4e4f1a7b29a0acdfd8c8bbdbc86)), closes [#7774](https://github.com/mikro-orm/mikro-orm/issues/7774)
* **seeder:** widen `Factory.model` type to `EntityName<T>` ([#7776](https://github.com/mikro-orm/mikro-orm/issues/7776)) ([878078c](https://github.com/mikro-orm/mikro-orm/commit/878078c92e5a7d362d7584ccf194b4ef009c4df1)), closes [#7768](https://github.com/mikro-orm/mikro-orm/issues/7768)





# [7.1.0](https://github.com/mikro-orm/mikro-orm/compare/v7.0.17...v7.1.0) (2026-05-20)


### Bug Fixes

* **core:** coerce ISO date strings to `Date` in `em.assign()` ([#7740](https://github.com/mikro-orm/mikro-orm/issues/7740)) ([0940a5f](https://github.com/mikro-orm/mikro-orm/commit/0940a5f32c57a7ad2287b11b10147a1f83338df0)), closes [#7737](https://github.com/mikro-orm/mikro-orm/issues/7737)
* **core:** skip M:N inverse scrub for STI siblings that can't reference the entity ([#7759](https://github.com/mikro-orm/mikro-orm/issues/7759)) ([6971c8a](https://github.com/mikro-orm/mikro-orm/commit/6971c8a171ace363518cffd175b526ffe4766548)), closes [/github.com/ameinhardt/reproduction/blob/e7faf2d4863c2a71c847277973a84bc8333da50b/src/example.test.ts#L45-L51](https://github.com//github.com/ameinhardt/reproduction/blob/e7faf2d4863c2a71c847277973a84bc8333da50b/src/example.test.ts/issues/L45-L51)
* **core:** treat inlined embeddables as loaded when their leaves are ([#7758](https://github.com/mikro-orm/mikro-orm/issues/7758)) ([e89dab0](https://github.com/mikro-orm/mikro-orm/commit/e89dab0d9f84de36b249295bd3c580589f8237ab))
* **mongo:** clean up inlined pivot on em.remove when owning side is populated ([#7755](https://github.com/mikro-orm/mikro-orm/issues/7755)) ([4c5f03a](https://github.com/mikro-orm/mikro-orm/commit/4c5f03a82ed2662b3510049e1d2db30ee26124ec)), closes [#7752](https://github.com/mikro-orm/mikro-orm/issues/7752)
* **mongo:** create collections before ensuring indexes in `create()` ([#7745](https://github.com/mikro-orm/mikro-orm/issues/7745)) ([531bc6b](https://github.com/mikro-orm/mikro-orm/commit/531bc6b4182902ce7daea55def235cc0fe5520f8))
* **mongo:** throw on em.remove of inlined-pivot M:N target with uninitialized owning side ([#7752](https://github.com/mikro-orm/mikro-orm/issues/7752)) ([231f84c](https://github.com/mikro-orm/mikro-orm/commit/231f84cd6f4f29cf229259cbfba861dad0c9858b)), closes [#7750](https://github.com/mikro-orm/mikro-orm/issues/7750)
* **sql:** infer scalar array properties as columns in Kysely types ([#7753](https://github.com/mikro-orm/mikro-orm/issues/7753)) ([111d69d](https://github.com/mikro-orm/mikro-orm/commit/111d69d962edebbbf014f4209952f4a3128c23c2)), closes [#7751](https://github.com/mikro-orm/mikro-orm/issues/7751)
* **sql:** wrap raw subqueries with parens inside INSERT VALUES ([#7754](https://github.com/mikro-orm/mikro-orm/issues/7754)) ([d379880](https://github.com/mikro-orm/mikro-orm/commit/d3798800bc62eeb51a28267fb3fee60c5b6249bd)), closes [#7749](https://github.com/mikro-orm/mikro-orm/issues/7749)


### Features

* **cli:** add `discovery:export` command ([#7335](https://github.com/mikro-orm/mikro-orm/issues/7335)) ([e38f5c4](https://github.com/mikro-orm/mikro-orm/commit/e38f5c4a10c8bef488a5236e8061c50605f97ad3)), closes [#7323](https://github.com/mikro-orm/mikro-orm/issues/7323) [#7323](https://github.com/mikro-orm/mikro-orm/issues/7323)
* **cli:** add `migration:log` and `migration:unlog` commands ([#7347](https://github.com/mikro-orm/mikro-orm/issues/7347)) ([6cf1045](https://github.com/mikro-orm/mikro-orm/commit/6cf10454cbdc80a36aaa5e7fd9ec79f1e3305fa2)), closes [#5390](https://github.com/mikro-orm/mikro-orm/issues/5390)
* **cli:** emit typed `EntityManager` alias from `discovery:export` ([#7756](https://github.com/mikro-orm/mikro-orm/issues/7756)) ([fd06439](https://github.com/mikro-orm/mikro-orm/commit/fd064396bd6e6b941204a0a62133cbe6b9f9bbfe))
* **core:** accept enum references directly in `items` ([#7606](https://github.com/mikro-orm/mikro-orm/issues/7606)) ([3d67892](https://github.com/mikro-orm/mikro-orm/commit/3d67892cbb763776e3e00f43d18161839a4ccdab))
* **core:** add `discriminator` option and column-name override ([#7748](https://github.com/mikro-orm/mikro-orm/issues/7748)) ([5390ce8](https://github.com/mikro-orm/mikro-orm/commit/5390ce8ccaa0c8755b5a5cd03f8e029c1ad86408)), closes [#7121](https://github.com/mikro-orm/mikro-orm/issues/7121)
* **core:** add `em.clone()` and `qb.insertFrom()` for server-side row cloning ([#7365](https://github.com/mikro-orm/mikro-orm/issues/7365)) ([13ca566](https://github.com/mikro-orm/mikro-orm/commit/13ca5667ed66867326735461b2ce2c14d400e3bb)), closes [#5820](https://github.com/mikro-orm/mikro-orm/issues/5820)
* **core:** add `em.countBy()` for grouped counting ([#7372](https://github.com/mikro-orm/mikro-orm/issues/7372)) ([c4d2e99](https://github.com/mikro-orm/mikro-orm/commit/c4d2e990fb7e559c19fad772a23bc8808611335b))
* **core:** add `fields` whitelist option to `serialize()` ([#7517](https://github.com/mikro-orm/mikro-orm/issues/7517)) ([6ea6d64](https://github.com/mikro-orm/mikro-orm/commit/6ea6d64a1aad6036f87765b857fb784397d3a1e9)), closes [#7507](https://github.com/mikro-orm/mikro-orm/issues/7507)
* **core:** add `initNullableProperties` config option ([#7554](https://github.com/mikro-orm/mikro-orm/issues/7554)) ([03a3122](https://github.com/mikro-orm/mikro-orm/commit/03a3122129aee5ade3a5d74bc61b629eb0905063)), closes [#7551](https://github.com/mikro-orm/mikro-orm/issues/7551)
* **core:** add `LazyRef<T>`, `Loadable` mixin, and `unref()` escape hatch ([#7587](https://github.com/mikro-orm/mikro-orm/issues/7587)) ([221c2fc](https://github.com/mikro-orm/mikro-orm/commit/221c2fca23e94a5ce6fd40c8cdc0ea910f014607))
* **core:** add `where` option for partial indexes and unique constraints ([#7593](https://github.com/mikro-orm/mikro-orm/issues/7593)) ([78d00e3](https://github.com/mikro-orm/mikro-orm/commit/78d00e3530d68001b875d3bf1be62a0d70bc822d))
* **core:** add a `chunkSize` option to streams ([#7520](https://github.com/mikro-orm/mikro-orm/issues/7520)) ([13c61fa](https://github.com/mikro-orm/mikro-orm/commit/13c61fad8e0db72ba48bcb936ab886058c2f8d37))
* **core:** add column-level `collation` support for SQL drivers ([#7615](https://github.com/mikro-orm/mikro-orm/issues/7615)) ([12e3a73](https://github.com/mikro-orm/mikro-orm/commit/12e3a7321085ca974244d1c847f6f71e075c8ad8)), closes [#4286](https://github.com/mikro-orm/mikro-orm/issues/4286)
* **core:** add dataloader support for `Collection.loadCount()` ([#7373](https://github.com/mikro-orm/mikro-orm/issues/7373)) ([120189c](https://github.com/mikro-orm/mikro-orm/commit/120189cfd413888c368312b9558b58688bb49693)), closes [#7372](https://github.com/mikro-orm/mikro-orm/issues/7372) [#6425](https://github.com/mikro-orm/mikro-orm/issues/6425)
* **core:** add type-safe `using` option for index hints ([#7375](https://github.com/mikro-orm/mikro-orm/issues/7375)) ([3337b58](https://github.com/mikro-orm/mikro-orm/commit/3337b5812ee49841edb69b5c331ec06345fb440d)), closes [#7175](https://github.com/mikro-orm/mikro-orm/issues/7175)
* **core:** auto-generated classes inherit from parent with defineEntity extends ([#7404](https://github.com/mikro-orm/mikro-orm/issues/7404)) ([94450ef](https://github.com/mikro-orm/mikro-orm/commit/94450eff3f52c36c08c42ca64a6981e8a4ceea44))
* **core:** expose query cancellation via `AbortSignal` ([#7629](https://github.com/mikro-orm/mikro-orm/issues/7629)) ([1a8379c](https://github.com/mikro-orm/mikro-orm/commit/1a8379c0c3e533bb1594ccb63dbf3fee665f92b5))
* **core:** per-parent limiting for populated collections ([#7370](https://github.com/mikro-orm/mikro-orm/issues/7370)) ([6ff01e4](https://github.com/mikro-orm/mikro-orm/commit/6ff01e488741aca1b181c4704d42b3960d59b263)), closes [#1059](https://github.com/mikro-orm/mikro-orm/issues/1059)
* **core:** support `array` option on scalar properties ([#7378](https://github.com/mikro-orm/mikro-orm/issues/7378)) ([b54b756](https://github.com/mikro-orm/mikro-orm/commit/b54b7567fda1a38636869d43c2e788777c7c9862)), closes [#7363](https://github.com/mikro-orm/mikro-orm/issues/7363)
* **core:** support stored procedures and functions ([#7693](https://github.com/mikro-orm/mikro-orm/issues/7693)) ([9bbbb8b](https://github.com/mikro-orm/mikro-orm/commit/9bbbb8b3f9e0bbcd9e1da9150fb9565f012ea210)), closes [#5253](https://github.com/mikro-orm/mikro-orm/issues/5253)
* **core:** union-target polymorphic M:N relations ([#7569](https://github.com/mikro-orm/mikro-orm/issues/7569)) ([dfbe1c2](https://github.com/mikro-orm/mikro-orm/commit/dfbe1c263f730c3d267178a285c4177de44dfb09)), closes [#7564](https://github.com/mikro-orm/mikro-orm/issues/7564) [#7564](https://github.com/mikro-orm/mikro-orm/issues/7564)
* **migrations:** add migration:rollup command ([#7468](https://github.com/mikro-orm/mikro-orm/issues/7468)) ([8de2c92](https://github.com/mikro-orm/mikro-orm/commit/8de2c923d9af285139377969dbe5a9011659dcc7)), closes [#3633](https://github.com/mikro-orm/mikro-orm/issues/3633)
* **migrations:** support runtime schema context ([#7597](https://github.com/mikro-orm/mikro-orm/issues/7597)) ([9b00229](https://github.com/mikro-orm/mikro-orm/commit/9b00229a36ccc9dcc857434ec8a39ceafd274ab8)), closes [#3319](https://github.com/mikro-orm/mikro-orm/issues/3319) [#4928](https://github.com/mikro-orm/mikro-orm/issues/4928)
* **pglite:** add PGlite driver ([#7622](https://github.com/mikro-orm/mikro-orm/issues/7622)) ([01f18c5](https://github.com/mikro-orm/mikro-orm/commit/01f18c59f2a3022f01d0d190c003982f275c1192))
* **postgresql:** add support for table partitioning ([#7497](https://github.com/mikro-orm/mikro-orm/issues/7497)) ([63d0977](https://github.com/mikro-orm/mikro-orm/commit/63d0977edd86726b51e75ac74899457d1aa7bd92)), closes [#6944](https://github.com/mikro-orm/mikro-orm/issues/6944) [#6944](https://github.com/mikro-orm/mikro-orm/issues/6944)
* **schema:** add database trigger support ([#7379](https://github.com/mikro-orm/mikro-orm/issues/7379)) ([da4010d](https://github.com/mikro-orm/mikro-orm/commit/da4010d290f3aa3cc2bf0aa2fba31a694d53f38c)), closes [#5053](https://github.com/mikro-orm/mikro-orm/issues/5053)
* **sql:** bind `getKysely()` to the current transaction context ([#7701](https://github.com/mikro-orm/mikro-orm/issues/7701)) ([344be12](https://github.com/mikro-orm/mikro-orm/commit/344be129472ee5f108dbed38db58463af30ff2bf)), closes [#7679](https://github.com/mikro-orm/mikro-orm/issues/7679)





## [7.0.17](https://github.com/mikro-orm/mikro-orm/compare/v7.0.16...v7.0.17) (2026-05-17)


### Bug Fixes

* **core:** allow local `forceObject: false` to override global setting ([#7739](https://github.com/mikro-orm/mikro-orm/issues/7739)) ([4f5b71d](https://github.com/mikro-orm/mikro-orm/commit/4f5b71d15e5beda58fbb2e803ac4dbebb7bf6ce4)), closes [#7738](https://github.com/mikro-orm/mikro-orm/issues/7738)
* **core:** avoid duplicate queries when `:ref` populate overlaps with `fields` ([#7720](https://github.com/mikro-orm/mikro-orm/issues/7720)) ([793f079](https://github.com/mikro-orm/mikro-orm/commit/793f079f2f9566a238bfec1a080bffe03aed9141))
* **core:** carry user-declared STI discriminator through mergeData ([#7736](https://github.com/mikro-orm/mikro-orm/issues/7736)) ([826ab28](https://github.com/mikro-orm/mikro-orm/commit/826ab28d61ab67332cc68279313f15581b5e79c2)), closes [#7735](https://github.com/mikro-orm/mikro-orm/issues/7735)
* **core:** merge index `columns` overrides with the full property list ([#7733](https://github.com/mikro-orm/mikro-orm/issues/7733)) ([7aad84b](https://github.com/mikro-orm/mikro-orm/commit/7aad84b99c6c018424eadb9ba0923b5f49e6f4bc))
* **core:** populate partial inverse one-to-one refs ([#7721](https://github.com/mikro-orm/mikro-orm/issues/7721)) ([a235b42](https://github.com/mikro-orm/mikro-orm/commit/a235b422027f6d1ad8f96c85ad5f59b377272575))
* **core:** propagate pivot entity to STI root for inverse M:N ([#7725](https://github.com/mikro-orm/mikro-orm/issues/7725)) ([8852875](https://github.com/mikro-orm/mikro-orm/commit/885287580f5a352b51acfe8085fc62960b437bfe)), closes [#7724](https://github.com/mikro-orm/mikro-orm/issues/7724)
* **core:** resolve TPT parent alias for custom-typed inherited columns ([#7731](https://github.com/mikro-orm/mikro-orm/issues/7731)) ([202ab1c](https://github.com/mikro-orm/mikro-orm/commit/202ab1cbf0c1f4f1cea0b75425e931c4a3c532dc))
* **core:** scope auto-joined filter refs to fields shared by all polymorphic targets ([#7723](https://github.com/mikro-orm/mikro-orm/issues/7723)) ([d67c2c5](https://github.com/mikro-orm/mikro-orm/commit/d67c2c5f826b68a5175ca848df4f8347fb5a6ec2)), closes [#7722](https://github.com/mikro-orm/mikro-orm/issues/7722)
* **core:** scope STI subclass discriminator when extends is a schema ([#7727](https://github.com/mikro-orm/mikro-orm/issues/7727)) ([df74b4b](https://github.com/mikro-orm/mikro-orm/commit/df74b4bd6116d9e31812a264fd3903e47f6d8ec4)), closes [#7726](https://github.com/mikro-orm/mikro-orm/issues/7726)





## [7.0.16](https://github.com/mikro-orm/mikro-orm/compare/v7.0.15...v7.0.16) (2026-05-14)


### Bug Fixes

* **core:** do not propagate parent indexes to child TPT tables ([#7715](https://github.com/mikro-orm/mikro-orm/issues/7715)) ([de68566](https://github.com/mikro-orm/mikro-orm/commit/de6856648afd91862acc443a47924c87363dbac8)), closes [#7714](https://github.com/mikro-orm/mikro-orm/issues/7714)
* **core:** pass entity instance to `beforeUpsert` hook and propagate mutations to SQL ([#7716](https://github.com/mikro-orm/mikro-orm/issues/7716)) ([b84d48e](https://github.com/mikro-orm/mikro-orm/commit/b84d48e418126ff77919427c711fc4a1c0e73c3d))
* **core:** reset stale collections on upserted entities ([#7718](https://github.com/mikro-orm/mikro-orm/issues/7718)) ([bbc82c5](https://github.com/mikro-orm/mikro-orm/commit/bbc82c58532bacbafe7e268c2ffd38d05fd27a7f))
* **core:** resolve polymorphic TPT-child filter columns to parent table ([#7719](https://github.com/mikro-orm/mikro-orm/issues/7719)) ([2e5a91a](https://github.com/mikro-orm/mikro-orm/commit/2e5a91a5f2f3cb695779e26f31c91b68599d0c96)), closes [#7717](https://github.com/mikro-orm/mikro-orm/issues/7717)
* **core:** respect partial `fields` option when populating inverse 1:1 relations ([#7708](https://github.com/mikro-orm/mikro-orm/issues/7708)) ([721d6ff](https://github.com/mikro-orm/mikro-orm/commit/721d6ff2f511b1182055cb5d86cff20b904d71f5))
* **core:** treat `LockMode.NONE` like `undefined` in `em.findOne()` ([#7704](https://github.com/mikro-orm/mikro-orm/issues/7704)) ([08d7ecf](https://github.com/mikro-orm/mikro-orm/commit/08d7ecf43f61871d05419f25d4ee47aa90eb7e37)), closes [#7702](https://github.com/mikro-orm/mikro-orm/issues/7702)
* **schema:** centralize identifier-length truncation across platforms ([#7706](https://github.com/mikro-orm/mikro-orm/issues/7706)) ([1987833](https://github.com/mikro-orm/mikro-orm/commit/1987833d79285c9d9b5623e0c0a388b790bd39ff))


### Features

* **core:** expose embedded sub-columns to check constraint callbacks ([#7713](https://github.com/mikro-orm/mikro-orm/issues/7713)) ([b15f957](https://github.com/mikro-orm/mikro-orm/commit/b15f9578f8186cebcc420afe6b05a87aff41cd72)), closes [#7712](https://github.com/mikro-orm/mikro-orm/issues/7712)
* **postgres:** support `driverOptions.onPoolCreated` hook for `pg.Pool` ([#7711](https://github.com/mikro-orm/mikro-orm/issues/7711)) ([72bac1b](https://github.com/mikro-orm/mikro-orm/commit/72bac1bc7b749482aedef3519628b54b5032611e))





## [7.0.15](https://github.com/mikro-orm/mikro-orm/compare/v7.0.14...v7.0.15) (2026-05-09)


### Bug Fixes

* **core:** apply array customType to scalar arrays defined via property chain ([#7689](https://github.com/mikro-orm/mikro-orm/issues/7689)) ([26f8107](https://github.com/mikro-orm/mikro-orm/commit/26f8107d4683edc843ce2c284a745bfab270aa9c)), closes [#7688](https://github.com/mikro-orm/mikro-orm/issues/7688)
* **core:** apply filters to inverse 1:1 populate joins instead of duplicating them ([#7684](https://github.com/mikro-orm/mikro-orm/issues/7684)) ([895c93e](https://github.com/mikro-orm/mikro-orm/commit/895c93e38cf323d61fe14e8ef6e9794035cccc11)), closes [#7680](https://github.com/mikro-orm/mikro-orm/issues/7680)
* **core:** narrow inherited discriminator to literal value in `defineEntity` ([#7678](https://github.com/mikro-orm/mikro-orm/issues/7678)) ([571a91e](https://github.com/mikro-orm/mikro-orm/commit/571a91ebf749c50dcf37bb134d4c98af70cc09f2)), closes [#7677](https://github.com/mikro-orm/mikro-orm/issues/7677)
* **migrations:** log migration inside the runner's transaction ([#7676](https://github.com/mikro-orm/mikro-orm/issues/7676)) ([59a96f4](https://github.com/mikro-orm/mikro-orm/commit/59a96f470be05b0f915f7ad3d0d278a10c16123b))
* **mysql:** default maxIdle when pool.idleTimeoutMillis is set ([#7673](https://github.com/mikro-orm/mikro-orm/issues/7673)) ([b711997](https://github.com/mikro-orm/mikro-orm/commit/b71199743e3aaefa4be07cc83637104224e81948)), closes [#7672](https://github.com/mikro-orm/mikro-orm/issues/7672)
* **sql:** apply customType SQL wrappers in getKysely ([#7682](https://github.com/mikro-orm/mikro-orm/issues/7682)) ([89f9222](https://github.com/mikro-orm/mikro-orm/commit/89f9222d00aa9b5690d78cccf735d354e70e63ed)), closes [#7679](https://github.com/mikro-orm/mikro-orm/issues/7679)
* **sql:** nest auto-joins inside a join cond's target to avoid forward references ([#7683](https://github.com/mikro-orm/mikro-orm/issues/7683)) ([2ad53b3](https://github.com/mikro-orm/mikro-orm/commit/2ad53b3b59b5ba048cde7a72c929afc50f917519)), closes [#7681](https://github.com/mikro-orm/mikro-orm/issues/7681)





## [7.0.14](https://github.com/mikro-orm/mikro-orm/compare/v7.0.13...v7.0.14) (2026-05-04)


### Bug Fixes

* **core:** avoid crash on STI subclass with 1:M override ([#7636](https://github.com/mikro-orm/mikro-orm/issues/7636)) ([34427ff](https://github.com/mikro-orm/mikro-orm/commit/34427ff9141a6f59a1008f169541437fa6960df0)), closes [#7635](https://github.com/mikro-orm/mikro-orm/issues/7635)
* **core:** drop entity from persist/remove stacks in `uow.unsetIdentity()` ([#7639](https://github.com/mikro-orm/mikro-orm/issues/7639)) ([0b90c31](https://github.com/mikro-orm/mikro-orm/commit/0b90c318ea0406ea6e5a821546e53a94c6fee6b0)), closes [#7638](https://github.com/mikro-orm/mikro-orm/issues/7638)
* **core:** escape embedded quote characters in quoteIdentifier ([#7653](https://github.com/mikro-orm/mikro-orm/issues/7653)) ([3fadd28](https://github.com/mikro-orm/mikro-orm/commit/3fadd2873e5c0a8bd3a6fd750a48192e03e56405))
* **core:** escape JSON path keys in getSearchJsonPropertyKey ([#7656](https://github.com/mikro-orm/mikro-orm/issues/7656)) ([556d339](https://github.com/mikro-orm/mikro-orm/commit/556d3396b977705cec05d051ceef8c570c6e7d71))
* **core:** respect `hidden` flag with `populate: ['*']` in `serialize()` ([#7637](https://github.com/mikro-orm/mikro-orm/issues/7637)) ([88ed196](https://github.com/mikro-orm/mikro-orm/commit/88ed196a53b43914063cf343f803b955d5af5b81)), closes [#7634](https://github.com/mikro-orm/mikro-orm/issues/7634)
* **sql:** avoid duplicate result cache write on `em.find()` ([#7645](https://github.com/mikro-orm/mikro-orm/issues/7645)) ([fa12c86](https://github.com/mikro-orm/mikro-orm/commit/fa12c8698d831a96c6580728f2441a2d9675ca4d)), closes [#6923](https://github.com/mikro-orm/mikro-orm/issues/6923) [#7644](https://github.com/mikro-orm/mikro-orm/issues/7644)


### Features

* **sql:** add `MikroORM` and `defineConfig` variants in `@mikro-orm/sql` ([#7647](https://github.com/mikro-orm/mikro-orm/issues/7647)) ([ce31ff4](https://github.com/mikro-orm/mikro-orm/commit/ce31ff449901fe84274ee8e1eaa32c71ad99c93d))





## [6.6.14](https://github.com/mikro-orm/mikro-orm/compare/v6.6.13...v6.6.14) (2026-05-04)


### Bug Fixes

* **core:** avoid crash on STI subclass @ManyToOne override targeting same hierarchy ([#7646](https://github.com/mikro-orm/mikro-orm/issues/7646)) ([1df1632](https://github.com/mikro-orm/mikro-orm/commit/1df16327ad9b8865fd45cf1161791e9c83bce356)), closes [#7599](https://github.com/mikro-orm/mikro-orm/issues/7599) [#7598](https://github.com/mikro-orm/mikro-orm/issues/7598)
* **core:** drop entity from persist/remove stacks in uow.unsetIdentity() ([#7661](https://github.com/mikro-orm/mikro-orm/issues/7661)) ([8bc4c77](https://github.com/mikro-orm/mikro-orm/commit/8bc4c77d3a56146ce03801b298e8fc57e620cc99)), closes [#7639](https://github.com/mikro-orm/mikro-orm/issues/7639)
* **core:** escape embedded quote characters in quoteIdentifier ([#7654](https://github.com/mikro-orm/mikro-orm/issues/7654)) ([a1f005b](https://github.com/mikro-orm/mikro-orm/commit/a1f005b34fea004f133003b5d28e27d773c4a684))
* **core:** escape JSON path keys in getSearchJsonPropertyKey ([#7657](https://github.com/mikro-orm/mikro-orm/issues/7657)) ([1d0710c](https://github.com/mikro-orm/mikro-orm/commit/1d0710c8bd0034fdf15cbb598a253ded69422a46))
* **core:** merge nested fields paths into explicit populate ([#7664](https://github.com/mikro-orm/mikro-orm/issues/7664)) ([f73568a](https://github.com/mikro-orm/mikro-orm/commit/f73568a9d3b0ebbe129f22c7eef38ac255567f13)), closes [#7605](https://github.com/mikro-orm/mikro-orm/issues/7605)
* **core:** recognize TypeScript's __esDecorate helper in decorator path lookup ([#7665](https://github.com/mikro-orm/mikro-orm/issues/7665)) ([3b53296](https://github.com/mikro-orm/mikro-orm/commit/3b53296745afd0642775ba0092a85f0f27fd5eb0)), closes [#7584](https://github.com/mikro-orm/mikro-orm/issues/7584) [#7583](https://github.com/mikro-orm/mikro-orm/issues/7583)
* **core:** respect hidden flag with populate: ['*'] in serialize() ([#7660](https://github.com/mikro-orm/mikro-orm/issues/7660)) ([752c108](https://github.com/mikro-orm/mikro-orm/commit/752c108376e5291dad1d4a686b1cc1dc7392fa7a)), closes [#7637](https://github.com/mikro-orm/mikro-orm/issues/7637)
* **core:** skip getter-only properties in assignDefaultValues ([#7659](https://github.com/mikro-orm/mikro-orm/issues/7659)) ([ff65622](https://github.com/mikro-orm/mikro-orm/commit/ff6562229aca9411d8bd2722492242bb06639707)), closes [#7575](https://github.com/mikro-orm/mikro-orm/issues/7575)
* **postgres:** schema-qualify generated drop index statements ([#7662](https://github.com/mikro-orm/mikro-orm/issues/7662)) ([d588a02](https://github.com/mikro-orm/mikro-orm/commit/d588a02daec66adb53e1ccbdd4c29598f526f679)), closes [#7603](https://github.com/mikro-orm/mikro-orm/issues/7603)
* **postgres:** treat timetz / time with time zone as aliases in schema diff ([#7663](https://github.com/mikro-orm/mikro-orm/issues/7663)) ([686d2f8](https://github.com/mikro-orm/mikro-orm/commit/686d2f861d33aa7e309033ec6b2e89b53766636b)), closes [#7618](https://github.com/mikro-orm/mikro-orm/issues/7618)





## [7.0.13](https://github.com/mikro-orm/mikro-orm/compare/v7.0.12...v7.0.13) (2026-04-27)


### Bug Fixes

* **cli:** don't auto-register extensions on CLI-passed options ([#7614](https://github.com/mikro-orm/mikro-orm/issues/7614)) ([2a4cd8a](https://github.com/mikro-orm/mikro-orm/commit/2a4cd8a66577939836d8a24ccacaee446bb4cd3d)), closes [#7613](https://github.com/mikro-orm/mikro-orm/issues/7613)
* **core:** allow `targetKey` to point at a primary key ([#7626](https://github.com/mikro-orm/mikro-orm/issues/7626)) ([be4c04f](https://github.com/mikro-orm/mikro-orm/commit/be4c04f8d34f078321d377fe2b53d05244ce693c)), closes [#7625](https://github.com/mikro-orm/mikro-orm/issues/7625)
* **core:** infer FK column from accessor name for backing-field relations ([#7627](https://github.com/mikro-orm/mikro-orm/issues/7627)) ([c136f42](https://github.com/mikro-orm/mikro-orm/commit/c136f422725e251d986c9348faef3542a4ddfad3))
* **core:** link TPT subclass iterated before its abstract parent ([#7611](https://github.com/mikro-orm/mikro-orm/issues/7611)) ([0468716](https://github.com/mikro-orm/mikro-orm/commit/0468716625f28b058675667542beb74d091fb3f7)), closes [#7609](https://github.com/mikro-orm/mikro-orm/issues/7609)
* **core:** merge nested `fields` paths into explicit `populate` ([#7605](https://github.com/mikro-orm/mikro-orm/issues/7605)) ([5489104](https://github.com/mikro-orm/mikro-orm/commit/548910426dcebac07ac0da35c66391c7682a5eb0))
* **mssql:** clean up `.mdf/.ldf` files on drop ([#7621](https://github.com/mikro-orm/mikro-orm/issues/7621)) ([5d6ed58](https://github.com/mikro-orm/mikro-orm/commit/5d6ed583b5ec3e8b34e6e5133e071c17473b8085))
* **mssql:** use `set offline` instead of `set single_user` to drop databases ([#7620](https://github.com/mikro-orm/mikro-orm/issues/7620)) ([921cd81](https://github.com/mikro-orm/mikro-orm/commit/921cd81e2abaeb3dfe34ef02d2f012641e0f0601))
* **mysql:** skip password callback when reusing a pooled connection ([#7604](https://github.com/mikro-orm/mikro-orm/issues/7604)) ([1965155](https://github.com/mikro-orm/mikro-orm/commit/1965155f2647601319579c9aa5560794409ab9a7)), closes [#7576](https://github.com/mikro-orm/mikro-orm/issues/7576)
* **postgres:** treat `timetz` / `time with time zone` as aliases in schema diff ([#7618](https://github.com/mikro-orm/mikro-orm/issues/7618)) ([57080c5](https://github.com/mikro-orm/mikro-orm/commit/57080c514fc62eea84ee50ad7f7850ea32becca9)), closes [#7616](https://github.com/mikro-orm/mikro-orm/issues/7616)
* **sql:** stabilize migration snapshot serialization ([#7608](https://github.com/mikro-orm/mikro-orm/issues/7608)) ([caec061](https://github.com/mikro-orm/mikro-orm/commit/caec0616cebf111dd32e89d5a0c798ec840d3c36)), closes [#7607](https://github.com/mikro-orm/mikro-orm/issues/7607) [pre-#7607](https://github.com/pre-/issues/7607) [#7610](https://github.com/mikro-orm/mikro-orm/issues/7610) [#7607](https://github.com/mikro-orm/mikro-orm/issues/7607) [#7610](https://github.com/mikro-orm/mikro-orm/issues/7610)





## [7.0.12](https://github.com/mikro-orm/mikro-orm/compare/v7.0.11...v7.0.12) (2026-04-23)


### Bug Fixes

* **core:** avoid crash on STI subclass @ManyToOne override targeting same hierarchy ([#7599](https://github.com/mikro-orm/mikro-orm/issues/7599)) ([eeebf6f](https://github.com/mikro-orm/mikro-orm/commit/eeebf6fabe46551a8d437eb95742215a2d079eb9)), closes [#7598](https://github.com/mikro-orm/mikro-orm/issues/7598)
* **core:** expand polymorphic entity refs in where filters ([#7579](https://github.com/mikro-orm/mikro-orm/issues/7579)) ([32a0f08](https://github.com/mikro-orm/mikro-orm/commit/32a0f08dc8d9c93e1e544a391292462b347fa6c3)), closes [#7578](https://github.com/mikro-orm/mikro-orm/issues/7578)
* **core:** expand polymorphic entity refs inside scalar operators ([#7581](https://github.com/mikro-orm/mikro-orm/issues/7581)) ([1027e90](https://github.com/mikro-orm/mikro-orm/commit/1027e90f75253ed57e3185a7dfd9a37fd99d8e50)), closes [#7579](https://github.com/mikro-orm/mikro-orm/issues/7579) [#7578](https://github.com/mikro-orm/mikro-orm/issues/7578)
* **core:** recognize TypeScript's `__esDecorate` helper in decorator path lookup ([#7584](https://github.com/mikro-orm/mikro-orm/issues/7584)) ([ad9c86a](https://github.com/mikro-orm/mikro-orm/commit/ad9c86a20f03a0fdc74c0d64bc485f7f77c1e2da)), closes [#7583](https://github.com/mikro-orm/mikro-orm/issues/7583)
* **core:** skip getter-only properties in assignDefaultValues ([#7575](https://github.com/mikro-orm/mikro-orm/issues/7575)) ([0251777](https://github.com/mikro-orm/mikro-orm/commit/0251777f63e19f7b487de5f8922e4dde6340f827)), closes [#7574](https://github.com/mikro-orm/mikro-orm/issues/7574)
* **mysql:** resolve password callback per-connection for short-lived tokens ([#7577](https://github.com/mikro-orm/mikro-orm/issues/7577)) ([9b9fe2d](https://github.com/mikro-orm/mikro-orm/commit/9b9fe2d2781a0177129e995a4ab433b9b00a5dd1)), closes [#7576](https://github.com/mikro-orm/mikro-orm/issues/7576)
* **postgres:** schema-qualify generated `drop index` statements ([#7603](https://github.com/mikro-orm/mikro-orm/issues/7603)) ([c32bbd6](https://github.com/mikro-orm/mikro-orm/commit/c32bbd625f83cdea244a7ab1497a7f4527a04bb0))
* **sql:** forward ignoreBranch options for M2M pivot alias resolution ([#7591](https://github.com/mikro-orm/mikro-orm/issues/7591)) ([0cb4895](https://github.com/mikro-orm/mikro-orm/commit/0cb48955952aa481fe2fb78b31d348be595de149)), closes [#7590](https://github.com/mikro-orm/mikro-orm/issues/7590)





## [7.0.11](https://github.com/mikro-orm/mikro-orm/compare/v7.0.10...v7.0.11) (2026-04-16)


### Bug Fixes

* **core:** allow `unknown` values for `Opt<unknown>` properties ([#7555](https://github.com/mikro-orm/mikro-orm/issues/7555)) ([7368fa1](https://github.com/mikro-orm/mikro-orm/commit/7368fa1dee4c2d72ea635ef9ae5f7f0db2158df7))
* **core:** hydrate version property when merging data via SELECT_IN populate ([#7547](https://github.com/mikro-orm/mikro-orm/issues/7547)) ([23ed086](https://github.com/mikro-orm/mikro-orm/commit/23ed0862e57839f29bc8b026384a75d6ffd564d0)), closes [#7543](https://github.com/mikro-orm/mikro-orm/issues/7543)
* **core:** prevent infinite loop with `populate: ['*']` and `refresh: true` ([#7548](https://github.com/mikro-orm/mikro-orm/issues/7548)) ([2f0518f](https://github.com/mikro-orm/mikro-orm/commit/2f0518f24881f3fb49288f8ea8fa70f088b72ea8)), closes [#7544](https://github.com/mikro-orm/mikro-orm/issues/7544)
* **core:** support TPT inheritance targets in polymorphic relations ([#7564](https://github.com/mikro-orm/mikro-orm/issues/7564)) ([0e818fa](https://github.com/mikro-orm/mikro-orm/commit/0e818fabfafdc453c4e6c3c9e6a1d5e8ac38f332)), closes [#7563](https://github.com/mikro-orm/mikro-orm/issues/7563)
* **core:** unwrap IType serialized type for scalar-based properties in EntityDTO ([#7549](https://github.com/mikro-orm/mikro-orm/issues/7549)) ([42e4675](https://github.com/mikro-orm/mikro-orm/commit/42e467519bebdfa16193d53846f8d195e92f36b1)), closes [/github.com/mikro-orm/mikro-orm/discussions/6555#discussioncomment-16520713](https://github.com//github.com/mikro-orm/mikro-orm/discussions/6555/issues/discussioncomment-16520713)
* **core:** validate TPT leaf entity indexes against own properties ([#7573](https://github.com/mikro-orm/mikro-orm/issues/7573)) ([1f5e518](https://github.com/mikro-orm/mikro-orm/commit/1f5e518566b3a468fec7de3615a5711f9b597e37)), closes [#7570](https://github.com/mikro-orm/mikro-orm/issues/7570)
* **decorators:** allow ES decorators on abstract classes ([#7556](https://github.com/mikro-orm/mikro-orm/issues/7556)) ([a4eb8f2](https://github.com/mikro-orm/mikro-orm/commit/a4eb8f297744222e811657da8e56e24c33a78d2d)), closes [#7553](https://github.com/mikro-orm/mikro-orm/issues/7553)
* **migrations:** skip database connection in `create()` and `getPending()` when snapshot exists ([#7568](https://github.com/mikro-orm/mikro-orm/issues/7568)) ([4bf6ed5](https://github.com/mikro-orm/mikro-orm/commit/4bf6ed55f2c49e78a1d3b710852bf345829eaac3)), closes [#7493](https://github.com/mikro-orm/mikro-orm/issues/7493) [/github.com/mikro-orm/mikro-orm/discussions/7481#discussioncomment-16538274](https://github.com//github.com/mikro-orm/mikro-orm/discussions/7481/issues/discussioncomment-16538274)
* **postgres:** normalize `!=` to `<>` in check constraint diffing ([#7541](https://github.com/mikro-orm/mikro-orm/issues/7541)) ([b8ad2b0](https://github.com/mikro-orm/mikro-orm/commit/b8ad2b0ba87a6771ff27f9aa824c7bf131551154)), closes [#7540](https://github.com/mikro-orm/mikro-orm/issues/7540)
* **schema:** convert default values of custom-typed properties to DB form ([#7567](https://github.com/mikro-orm/mikro-orm/issues/7567)) ([0c1d2c9](https://github.com/mikro-orm/mikro-orm/commit/0c1d2c9331ec20e3dd2a5da39a9420ea2aeaef3e)), closes [#7565](https://github.com/mikro-orm/mikro-orm/issues/7565)
* **schema:** detect native enum value changes on array columns ([#7561](https://github.com/mikro-orm/mikro-orm/issues/7561)) ([ec20701](https://github.com/mikro-orm/mikro-orm/commit/ec2070144acbece47b397c175f2e5674df3611e8)), closes [#7560](https://github.com/mikro-orm/mikro-orm/issues/7560)


### Features

* **core:** add `logging` option to `em.upsert()`, `nativeUpdate()` etc ([#7562](https://github.com/mikro-orm/mikro-orm/issues/7562)) ([8808779](https://github.com/mikro-orm/mikro-orm/commit/8808779d21347920267c4049680bae310090b6d3)), closes [#7557](https://github.com/mikro-orm/mikro-orm/issues/7557)





## [7.0.10](https://github.com/mikro-orm/mikro-orm/compare/v7.0.9...v7.0.10) (2026-04-10)


### Bug Fixes

* **core:** avoid forwarding `cwd: undefined` to tinyglobby ([#7510](https://github.com/mikro-orm/mikro-orm/issues/7510)) ([6a134f4](https://github.com/mikro-orm/mikro-orm/commit/6a134f4c2b19222d1afc46f0abdb0abf88b7d90b)), closes [#7509](https://github.com/mikro-orm/mikro-orm/issues/7509)
* **core:** brand raw query fragments via prototype property ([#7519](https://github.com/mikro-orm/mikro-orm/issues/7519)) ([f596bdd](https://github.com/mikro-orm/mikro-orm/commit/f596bdd77f6de6edd2c27c5a293af8c6cf0f2b9f)), closes [#7518](https://github.com/mikro-orm/mikro-orm/issues/7518)
* **core:** emit enum check constraints for embedded enum properties ([#7526](https://github.com/mikro-orm/mikro-orm/issues/7526)) ([6f52ad1](https://github.com/mikro-orm/mikro-orm/commit/6f52ad1795a5d27254fcd6605683f9fb90748117))
* **core:** guard user-defined prototype getters against deep-clone walkers ([#7508](https://github.com/mikro-orm/mikro-orm/issues/7508)) ([83254db](https://github.com/mikro-orm/mikro-orm/commit/83254db77dd63c8bdc80025833abea5ef3dec5a4)), closes [#7151](https://github.com/mikro-orm/mikro-orm/issues/7151)
* **core:** populate TPT child-specific relations when entity is already in identity map ([#7536](https://github.com/mikro-orm/mikro-orm/issues/7536)) ([8fa3ac2](https://github.com/mikro-orm/mikro-orm/commit/8fa3ac277e0c471913a04eac9cbb4000ebce0d48)), closes [#7529](https://github.com/mikro-orm/mikro-orm/issues/7529)
* **core:** skip composite PK inlining when operator value is an array ([#7524](https://github.com/mikro-orm/mikro-orm/issues/7524)) ([b0ccf51](https://github.com/mikro-orm/mikro-orm/commit/b0ccf518f2a22bf7687ce3bbb898b6ad1ce69184))
* **core:** skip inverse collections when deduplicating ownColumns ([#7504](https://github.com/mikro-orm/mikro-orm/issues/7504)) ([40b2760](https://github.com/mikro-orm/mikro-orm/commit/40b27603799c3d7b4f7d083f170f338563dcf057)), closes [#7490](https://github.com/mikro-orm/mikro-orm/issues/7490)
* **core:** skip namespace-merged functions in `extractEnumValues` ([a08e685](https://github.com/mikro-orm/mikro-orm/commit/a08e68526e80404618127f433fc2fcb552fb495a)), closes [#7500](https://github.com/mikro-orm/mikro-orm/issues/7500)
* **core:** skip overwriting loaded entities with uninitialized references during transaction merge ([#7531](https://github.com/mikro-orm/mikro-orm/issues/7531)) ([25214f2](https://github.com/mikro-orm/mikro-orm/commit/25214f2a35bab49ebecc430d47d92f02910fcb7b)), closes [#7528](https://github.com/mikro-orm/mikro-orm/issues/7528)
* **core:** use change set meta in commit order to fix cross-ORM flush ([#7513](https://github.com/mikro-orm/mikro-orm/issues/7513)) ([02303e8](https://github.com/mikro-orm/mikro-orm/commit/02303e826485b0358956300a43389ca3c728c1a0)), closes [#7511](https://github.com/mikro-orm/mikro-orm/issues/7511)
* **core:** use globally registered entity marker symbol ([#7518](https://github.com/mikro-orm/mikro-orm/issues/7518)) ([294ed5f](https://github.com/mikro-orm/mikro-orm/commit/294ed5f7cf58ae35b9594d1024b17f2286d53693)), closes [#7515](https://github.com/mikro-orm/mikro-orm/issues/7515)
* **core:** use globally registered symbols for Reference/Collection markers ([#7535](https://github.com/mikro-orm/mikro-orm/issues/7535)) ([47e5d9f](https://github.com/mikro-orm/mikro-orm/commit/47e5d9f2754a01c30da5ad83052ead17541a616f)), closes [#7515](https://github.com/mikro-orm/mikro-orm/issues/7515) [#7515](https://github.com/mikro-orm/mikro-orm/issues/7515) [#7534](https://github.com/mikro-orm/mikro-orm/issues/7534)
* **sql:** allow joining relations on entity-typed CTE in `from()` ([#7523](https://github.com/mikro-orm/mikro-orm/issues/7523)) ([514fb4e](https://github.com/mikro-orm/mikro-orm/commit/514fb4ed52dde2db3815c64f4dcdd0229f762fce)), closes [mikro-orm/mikro-orm#7485](https://github.com/mikro-orm/mikro-orm/issues/7485)
* **sql:** skip redundant mapResult in QB when row is already mapped ([#7533](https://github.com/mikro-orm/mikro-orm/issues/7533)) ([1e654a9](https://github.com/mikro-orm/mikro-orm/commit/1e654a9ec5642ed172bb7bb6142bd0c8963d7b1d)), closes [#7527](https://github.com/mikro-orm/mikro-orm/issues/7527)





## [6.6.13](https://github.com/mikro-orm/mikro-orm/compare/v6.6.12...v6.6.13) (2026-04-10)


### Bug Fixes

* **core:** guard prototype-installed methods and accessors against `this === prototype` ([#7512](https://github.com/mikro-orm/mikro-orm/issues/7512)) ([62928f1](https://github.com/mikro-orm/mikro-orm/commit/62928f18b65b4492c62e173283e41975825b0ffe)), closes [#7508](https://github.com/mikro-orm/mikro-orm/issues/7508) [#7151](https://github.com/mikro-orm/mikro-orm/issues/7151) [#7151](https://github.com/mikro-orm/mikro-orm/issues/7151)
* **core:** resolve EntityIdentifier in composite FK with shared join columns ([#7478](https://github.com/mikro-orm/mikro-orm/issues/7478)) ([dcf89d7](https://github.com/mikro-orm/mikro-orm/commit/dcf89d7f443675c094b634d8dd6070c9c4779327)), closes [#7477](https://github.com/mikro-orm/mikro-orm/issues/7477)
* **core:** skip composite PK inlining when operator value is an array ([#7525](https://github.com/mikro-orm/mikro-orm/issues/7525)) ([030d82b](https://github.com/mikro-orm/mikro-orm/commit/030d82b6cfbfea01846308b9d70ab3352efcb882)), closes [#7524](https://github.com/mikro-orm/mikro-orm/issues/7524)
* **core:** skip inverse collections when deduplicating ownColumns ([#7505](https://github.com/mikro-orm/mikro-orm/issues/7505)) ([132a8d2](https://github.com/mikro-orm/mikro-orm/commit/132a8d217210deea368b3bf739630f757fd45808)), closes [#7504](https://github.com/mikro-orm/mikro-orm/issues/7504) [#7492](https://github.com/mikro-orm/mikro-orm/issues/7492)
* **core:** skip overwriting loaded entities with uninitialized references during transaction merge ([#7532](https://github.com/mikro-orm/mikro-orm/issues/7532)) ([7ab9769](https://github.com/mikro-orm/mikro-orm/commit/7ab976929a3dd6352692c1838013a15851356019)), closes [#7531](https://github.com/mikro-orm/mikro-orm/issues/7531) [#7528](https://github.com/mikro-orm/mikro-orm/issues/7528)
* **core:** skip shared join columns with null value in mapDataToFieldNames ([#7492](https://github.com/mikro-orm/mikro-orm/issues/7492)) ([eaa2712](https://github.com/mikro-orm/mikro-orm/commit/eaa2712171a2ab8d41fa60b2e1b6f1af262e2c2d)), closes [#7490](https://github.com/mikro-orm/mikro-orm/issues/7490)





## [7.0.9](https://github.com/mikro-orm/mikro-orm/compare/v7.0.8...v7.0.9) (2026-04-06)


### Bug Fixes

* **core:** escape special characters in base Platform array marshalling ([#7489](https://github.com/mikro-orm/mikro-orm/issues/7489)) ([9bc798f](https://github.com/mikro-orm/mikro-orm/commit/9bc798fedf9aeb8e5ed42aea30a1edeaa26f2c15)), closes [#7488](https://github.com/mikro-orm/mikro-orm/issues/7488)
* **core:** include generated columns in mergeData diff for identity map reuse ([#7491](https://github.com/mikro-orm/mikro-orm/issues/7491)) ([97fd5c6](https://github.com/mikro-orm/mikro-orm/commit/97fd5c6dbc449893628245026772822e40f4802e)), closes [#7421](https://github.com/mikro-orm/mikro-orm/issues/7421) [#7486](https://github.com/mikro-orm/mikro-orm/issues/7486)
* **core:** resolve EntityIdentifier in composite FK with shared join columns ([#7477](https://github.com/mikro-orm/mikro-orm/issues/7477)) ([cb44ba0](https://github.com/mikro-orm/mikro-orm/commit/cb44ba007a75171878bfc59eb899ab395e1119ed))
* **core:** respect compiledFunctions in driver's EntityComparator ([#7494](https://github.com/mikro-orm/mikro-orm/issues/7494)) ([d2c5cce](https://github.com/mikro-orm/mikro-orm/commit/d2c5cceacc029bb2bed7bb4c163ada4713c92c99))
* **core:** skip shared join columns with null value in mapDataToFieldNames ([#7490](https://github.com/mikro-orm/mikro-orm/issues/7490)) ([f6b4273](https://github.com/mikro-orm/mikro-orm/commit/f6b4273c49a5c3e4998012ddcd14377423ee6217))
* **core:** use symbol brand in CollectionShape to prevent false structural matches ([#7473](https://github.com/mikro-orm/mikro-orm/issues/7473)) ([c9e93e4](https://github.com/mikro-orm/mikro-orm/commit/c9e93e47495ed9f991423bde8adf8b63f11432e5)), closes [#7470](https://github.com/mikro-orm/mikro-orm/issues/7470)
* **migrations:** skip database connection in checkSchema() when snapshot exists ([#7493](https://github.com/mikro-orm/mikro-orm/issues/7493)) ([2bcde16](https://github.com/mikro-orm/mikro-orm/commit/2bcde166777a8856b7ff0088a61f4e2660dbde28))
* **sql:** fix null composite FK producing `undefined` column values in `nativeInsertMany` ([#7476](https://github.com/mikro-orm/mikro-orm/issues/7476)) ([7043886](https://github.com/mikro-orm/mikro-orm/commit/7043886ff95287eb8359a3f0a1ce24b1a4353417)), closes [#7475](https://github.com/mikro-orm/mikro-orm/issues/7475)
* **sql:** fix populate of 1:1 on TPT leaf entity with joined strategy ([#7474](https://github.com/mikro-orm/mikro-orm/issues/7474)) ([053881c](https://github.com/mikro-orm/mikro-orm/commit/053881cf6a3fdaffd8ac7af7cc8ab58115e6604e)), closes [#7469](https://github.com/mikro-orm/mikro-orm/issues/7469)
* **sql:** skip relation props without fieldNames in TPT column mapping ([#7472](https://github.com/mikro-orm/mikro-orm/issues/7472)) ([b63d6ba](https://github.com/mikro-orm/mikro-orm/commit/b63d6ba72841a31390569a4eb193b8558c85e071)), closes [#7471](https://github.com/mikro-orm/mikro-orm/issues/7471)
* **sql:** use composite unique constraint for OneToOne on STI entities ([#7480](https://github.com/mikro-orm/mikro-orm/issues/7480)) ([cef70b9](https://github.com/mikro-orm/mikro-orm/commit/cef70b9f865e5ea93cf65e6cfbbdea0579085e32)), closes [#7479](https://github.com/mikro-orm/mikro-orm/issues/7479)





## [7.0.8](https://github.com/mikro-orm/mikro-orm/compare/v7.0.7...v7.0.8) (2026-04-01)


### Bug Fixes

* **core:** exclude namespace functions from enum type inference in `defineEntity` ([#7449](https://github.com/mikro-orm/mikro-orm/issues/7449)) ([3ed8060](https://github.com/mikro-orm/mikro-orm/commit/3ed806004f5226d0e44cf71d04e826cb8e9256ab)), closes [#7446](https://github.com/mikro-orm/mikro-orm/issues/7446)
* **core:** fix wrong column name for nested inline embeddables when parent is null ([#7464](https://github.com/mikro-orm/mikro-orm/issues/7464)) ([b784da9](https://github.com/mikro-orm/mikro-orm/commit/b784da9efbbbe826f84f7a7c1222ad2f8eddc27c)), closes [#7463](https://github.com/mikro-orm/mikro-orm/issues/7463)
* **core:** make recomputeSingleChangeSet TPT-aware ([#7460](https://github.com/mikro-orm/mikro-orm/issues/7460)) ([618695d](https://github.com/mikro-orm/mikro-orm/commit/618695d292021036364cb1fe9d756e390e3d7772)), closes [#7455](https://github.com/mikro-orm/mikro-orm/issues/7455)
* **core:** populate child-specific relations for TPT entities with `populate: ['*']` ([#7459](https://github.com/mikro-orm/mikro-orm/issues/7459)) ([8962ef9](https://github.com/mikro-orm/mikro-orm/commit/8962ef9bb0e1cadef2513b98ca08c62daad903f9)), closes [#7453](https://github.com/mikro-orm/mikro-orm/issues/7453)
* **core:** resolve circular type inference in `defineEntity` with composite `primaryKeys` ([#7447](https://github.com/mikro-orm/mikro-orm/issues/7447)) ([b5e6442](https://github.com/mikro-orm/mikro-orm/commit/b5e6442bb43772547013f49cf2818843cfc3e66b)), closes [#7445](https://github.com/mikro-orm/mikro-orm/issues/7445)
* **core:** skip FK nullification on orphan removal when FK is part of PK ([#7462](https://github.com/mikro-orm/mikro-orm/issues/7462)) ([134eca7](https://github.com/mikro-orm/mikro-orm/commit/134eca70ba5fcfbfb7f6ca1e544decaaa357d116)), closes [#7461](https://github.com/mikro-orm/mikro-orm/issues/7461)
* **core:** use full entity snapshot for TPT entities in commitCreateChangeSets ([#7458](https://github.com/mikro-orm/mikro-orm/issues/7458)) ([0a0a1c0](https://github.com/mikro-orm/mikro-orm/commit/0a0a1c0b37027e102fbf98a140336a9855c19104)), closes [#7454](https://github.com/mikro-orm/mikro-orm/issues/7454)
* **sql:** use pivot entity schema for wildcard check in M:N joins ([#7466](https://github.com/mikro-orm/mikro-orm/issues/7466)) ([cd0d47d](https://github.com/mikro-orm/mikro-orm/commit/cd0d47d012947e1872877ec97544c104110f3ca6))





## [6.6.12](https://github.com/mikro-orm/mikro-orm/compare/v6.6.11...v6.6.12) (2026-04-01)


### Bug Fixes

* **core:** recursively nullify nested inline embeddable columns when parent is null ([#7465](https://github.com/mikro-orm/mikro-orm/issues/7465)) ([a711523](https://github.com/mikro-orm/mikro-orm/commit/a7115238bc3f11c6b3d66fee44d0ed2239576db7)), closes [#6966](https://github.com/mikro-orm/mikro-orm/issues/6966) [#7463](https://github.com/mikro-orm/mikro-orm/issues/7463)
* **core:** skip FK nullification on orphan removal when FK is part of PK ([#7461](https://github.com/mikro-orm/mikro-orm/issues/7461)) ([7cc10c0](https://github.com/mikro-orm/mikro-orm/commit/7cc10c04053585bec3b709677d5a6b3b0c907558)), closes [#7439](https://github.com/mikro-orm/mikro-orm/issues/7439) [#7436](https://github.com/mikro-orm/mikro-orm/issues/7436)
* **knex:** use pivot entity schema for wildcard check in M:N joins ([#7467](https://github.com/mikro-orm/mikro-orm/issues/7467)) ([795d62b](https://github.com/mikro-orm/mikro-orm/commit/795d62b814a5d813b2f4af2aa903e1bef774d5f7)), closes [#7466](https://github.com/mikro-orm/mikro-orm/issues/7466)
* **migrations:** save transaction ref before prefix() deletes it from options ([#7443](https://github.com/mikro-orm/mikro-orm/issues/7443)) ([586f5b9](https://github.com/mikro-orm/mikro-orm/commit/586f5b900810003080357b520278916654bbb2af)), closes [#7424](https://github.com/mikro-orm/mikro-orm/issues/7424)





## [7.0.7](https://github.com/mikro-orm/mikro-orm/compare/v7.0.6...v7.0.7) (2026-03-31)


### Bug Fixes

* **core:** apply embedded sub-property defaults during upsert ([#7411](https://github.com/mikro-orm/mikro-orm/issues/7411)) ([baf89e1](https://github.com/mikro-orm/mikro-orm/commit/baf89e1269985eebb906afbc601e1d3aa3c7e66f))
* **core:** fire orphan removal for OneToOne replacement when inverse already set ([#7436](https://github.com/mikro-orm/mikro-orm/issues/7436)) ([6e4fe2a](https://github.com/mikro-orm/mikro-orm/commit/6e4fe2af14ddf613d086969fa8bb3a5a18dfe76a))
* **core:** preserve user changes on references during initialization ([#7421](https://github.com/mikro-orm/mikro-orm/issues/7421)) ([69ed5be](https://github.com/mikro-orm/mikro-orm/commit/69ed5be3213672e81135da00f6819c3b19de0b94))
* **core:** prevent incorrect nullification of 1:1 inverse relations during joined loading ([#7434](https://github.com/mikro-orm/mikro-orm/issues/7434)) ([725e924](https://github.com/mikro-orm/mikro-orm/commit/725e9244f19057f99423a2e1bcc6e3fcff9d6f3d))
* **core:** resolve circular type inference in defineEntity with repository + filters ([#7441](https://github.com/mikro-orm/mikro-orm/issues/7441)) ([0ad9c60](https://github.com/mikro-orm/mikro-orm/commit/0ad9c60153997e9821e03602874c33916b7ba0c7)), closes [#7440](https://github.com/mikro-orm/mikro-orm/issues/7440)
* **core:** resolve entity name from registry in MetadataProvider ([#7408](https://github.com/mikro-orm/mikro-orm/issues/7408)) ([6953f34](https://github.com/mikro-orm/mikro-orm/commit/6953f3426e931f4be6054674f8d13efe7527fd9f))
* **core:** skip required validation for embeddables with only formula properties ([#7429](https://github.com/mikro-orm/mikro-orm/issues/7429)) ([88eb092](https://github.com/mikro-orm/mikro-orm/commit/88eb0923937540765265bd2b8f2b232948f4bab4))
* **core:** use className instead of tableName for pivot join column names ([#7430](https://github.com/mikro-orm/mikro-orm/issues/7430)) ([5767c20](https://github.com/mikro-orm/mikro-orm/commit/5767c202f268af1e7f3b1abac0e013cce4e0a843))
* **mssql:** use equality conditions for composite PK batch updates ([#7442](https://github.com/mikro-orm/mikro-orm/issues/7442)) ([ba4063b](https://github.com/mikro-orm/mikro-orm/commit/ba4063bffdfc7ea3e5495b2235f7778d6b1abf06))
* **repo:** use npx to invoke lint-staged and commitlint in husky hooks ([b9fda19](https://github.com/mikro-orm/mikro-orm/commit/b9fda192f9699903f5640e71e572ca6371601fd3))
* **sql:** fix count queries with composite PKs and toMany joins ([#7415](https://github.com/mikro-orm/mikro-orm/issues/7415)) ([bb0d66c](https://github.com/mikro-orm/mikro-orm/commit/bb0d66cf41bbff7ed9cefe37b4e3d3f4f945a5a5)), closes [#7414](https://github.com/mikro-orm/mikro-orm/issues/7414)
* **sql:** fix nativeEnumName schema handling with config-level schema ([#7435](https://github.com/mikro-orm/mikro-orm/issues/7435)) ([2ddd288](https://github.com/mikro-orm/mikro-orm/commit/2ddd28839662412fce2ab4a4c0cb054ade0fdba3)), closes [#7432](https://github.com/mikro-orm/mikro-orm/issues/7432)
* **sql:** generate indexes for materialized view entities ([#7419](https://github.com/mikro-orm/mikro-orm/issues/7419)) ([bf86941](https://github.com/mikro-orm/mikro-orm/commit/bf86941e27b75e23cf69bd5d51df88fd2e585ccc)), closes [#7417](https://github.com/mikro-orm/mikro-orm/issues/7417)
* **sql:** infer Kysely table names for classes extending `defineEntity().class` ([#7425](https://github.com/mikro-orm/mikro-orm/issues/7425)) ([469a667](https://github.com/mikro-orm/mikro-orm/commit/469a66720157ea3dd1564d0502f3e9dae097b0c4)), closes [#7423](https://github.com/mikro-orm/mikro-orm/issues/7423)
* **sql:** pass transaction context through schema introspection to avoid deadlock ([#7426](https://github.com/mikro-orm/mikro-orm/issues/7426)) ([2a1bc05](https://github.com/mikro-orm/mikro-orm/commit/2a1bc05452cd34361bcef8d8f0a1cc110bd6cf72)), closes [#7424](https://github.com/mikro-orm/mikro-orm/issues/7424)
* **sql:** resolve alias placeholder in raw fragments used as operator values ([#7427](https://github.com/mikro-orm/mikro-orm/issues/7427)) ([d23d30b](https://github.com/mikro-orm/mikro-orm/commit/d23d30b172cf3a5574e40744f3d1499dc5e0427b)), closes [#7422](https://github.com/mikro-orm/mikro-orm/issues/7422)





## [6.6.11](https://github.com/mikro-orm/mikro-orm/compare/v6.6.10...v6.6.11) (2026-03-31)


### Bug Fixes

* **core:** fire orphan removal for OneToOne replacement when inverse already set ([#7439](https://github.com/mikro-orm/mikro-orm/issues/7439)) ([674efd0](https://github.com/mikro-orm/mikro-orm/commit/674efd03c1b96c55edde7837003b909a7d562aa1)), closes [#7436](https://github.com/mikro-orm/mikro-orm/issues/7436)
* **core:** prevent incorrect nullification of 1:1 inverse relations during joined loading ([#7434](https://github.com/mikro-orm/mikro-orm/issues/7434)) ([1d46f0f](https://github.com/mikro-orm/mikro-orm/commit/1d46f0f577eb64788baae3047ce3f75640e5e5ea))
* **knex:** allow contextual type inference for `raw()` with string inputs ([1683a54](https://github.com/mikro-orm/mikro-orm/commit/1683a545dd68b0185a3b9a1e75c5232746404a7d))
* **sql:** pass transaction context through schema introspection to avoid deadlock ([#7431](https://github.com/mikro-orm/mikro-orm/issues/7431)) ([03bd640](https://github.com/mikro-orm/mikro-orm/commit/03bd6405df4794b66ed484bb75614974450d67f9)), closes [#7426](https://github.com/mikro-orm/mikro-orm/issues/7426) [#7424](https://github.com/mikro-orm/mikro-orm/issues/7424)





## [7.0.6](https://github.com/mikro-orm/mikro-orm/compare/v7.0.5...v7.0.6) (2026-03-26)


### Bug Fixes

* **core:** allow `readonly` enum builder items in `defineEntity()` ([#7406](https://github.com/mikro-orm/mikro-orm/issues/7406)) ([ebf87e6](https://github.com/mikro-orm/mikro-orm/commit/ebf87e66d8d5bd7bebb9500783dd346002dec8cd)), closes [#7352](https://github.com/mikro-orm/mikro-orm/issues/7352)
* **core:** apply onCreate hooks in em.upsert and em.upsertMany ([#7400](https://github.com/mikro-orm/mikro-orm/issues/7400)) ([5bc0e92](https://github.com/mikro-orm/mikro-orm/commit/5bc0e923e92e6e5424e38c7488c4909303761c89)), closes [#7399](https://github.com/mikro-orm/mikro-orm/issues/7399)
* **core:** preserve explicit entity name in defineEntity + setClass during discovery ([fca6e6b](https://github.com/mikro-orm/mikro-orm/commit/fca6e6b2c6930bed98ef90d879c9e9bb2b25bc91)), closes [#7391](https://github.com/mikro-orm/mikro-orm/issues/7391)
* **core:** prevent prototype pollution in `Utils.merge` ([954bdba](https://github.com/mikro-orm/mikro-orm/commit/954bdba3f863a0c6007a7cf4f5e67c3c2baf123f))
* **core:** tighten query construction validation ([f7e59a5](https://github.com/mikro-orm/mikro-orm/commit/f7e59a5ce7820611bc0c20810221477effff302c))
* **decorators:** handle esbuild ES decorator stack frames in path lookup ([e6ea9fc](https://github.com/mikro-orm/mikro-orm/commit/e6ea9fcfb2ac978773d7a8197fe6cf8a7ed670b6))
* **reflection:** resolve inherited property types with ES decorators in TsMorphMetadataProvider ([8296a0e](https://github.com/mikro-orm/mikro-orm/commit/8296a0e3cf12d892a39e448420483e9a020d8dc6)), closes [#7389](https://github.com/mikro-orm/mikro-orm/issues/7389)
* **schema:** escape single quotes in enum CHECK constraints ([#7396](https://github.com/mikro-orm/mikro-orm/issues/7396)) ([3656519](https://github.com/mikro-orm/mikro-orm/commit/365651984c904b7b037574facfd4c6d32a522b7f)), closes [#7395](https://github.com/mikro-orm/mikro-orm/issues/7395)





## [6.6.10](https://github.com/mikro-orm/mikro-orm/compare/v6.6.9...v6.6.10) (2026-03-26)


### Bug Fixes

* **core:** handle JSON column type conversion in `em.refresh()` for detached entities ([e41b500](https://github.com/mikro-orm/mikro-orm/commit/e41b500842a764757f06f1cb2089f7fc7f354d49)), closes [#7383](https://github.com/mikro-orm/mikro-orm/issues/7383)
* **core:** prevent prototype pollution in `Utils.merge` ([06ed5f6](https://github.com/mikro-orm/mikro-orm/commit/06ed5f6b08ce728c0809dd4d4f60fff6e06409f4))
* **core:** tighten query construction validation ([ad3643e](https://github.com/mikro-orm/mikro-orm/commit/ad3643e53a086a0f168dc5622c31abf74312ddc2))
* **schema:** escape single quotes in enum CHECK constraints ([#7397](https://github.com/mikro-orm/mikro-orm/issues/7397)) ([db19731](https://github.com/mikro-orm/mikro-orm/commit/db197313fe1bcfd2050b808eab9c39a334e45b68)), closes [#7396](https://github.com/mikro-orm/mikro-orm/issues/7396) [#7395](https://github.com/mikro-orm/mikro-orm/issues/7395)





## [7.0.5](https://github.com/mikro-orm/mikro-orm/compare/v7.0.4...v7.0.5) (2026-03-23)


### Bug Fixes

* **core:** handle `check` constraint in `defineEntity` ([#7374](https://github.com/mikro-orm/mikro-orm/issues/7374)) ([a46ae8a](https://github.com/mikro-orm/mikro-orm/commit/a46ae8a7dce51c388b86e8ec654928e1c7b952af))
* **core:** handle Bun path lookup for native ES decorators ([#7382](https://github.com/mikro-orm/mikro-orm/issues/7382)) ([9916203](https://github.com/mikro-orm/mikro-orm/commit/991620353ae2892e196078f9c3795c22ddf59b13)), closes [/bun.com/blog/bun-v1.3.10#tc39](https://github.com//bun.com/blog/bun-v1.3.10/issues/tc39) [#7381](https://github.com/mikro-orm/mikro-orm/issues/7381)
* **core:** handle JSON column type conversion in `em.refresh()` for detached entities ([a6fef86](https://github.com/mikro-orm/mikro-orm/commit/a6fef860bdad6834de983bda152a2a98568149c8)), closes [#7383](https://github.com/mikro-orm/mikro-orm/issues/7383)
* **core:** handle JSON column type conversion in `em.refresh()` for detached entities ([6c4e896](https://github.com/mikro-orm/mikro-orm/commit/6c4e8960abef3c9385df6c8cea809da8db2dc68a)), closes [#7383](https://github.com/mikro-orm/mikro-orm/issues/7383)
* **core:** ignore discriminator column in changeset for uninitialized STI references ([#7385](https://github.com/mikro-orm/mikro-orm/issues/7385)) ([a7db194](https://github.com/mikro-orm/mikro-orm/commit/a7db1942ca21cbbbab7d11b4eeac890245a31d7f)), closes [#7384](https://github.com/mikro-orm/mikro-orm/issues/7384)
* **core:** share EntitySchema.REGISTRY across CJS/ESM module boundaries ([#7377](https://github.com/mikro-orm/mikro-orm/issues/7377)) ([7c1e5d4](https://github.com/mikro-orm/mikro-orm/commit/7c1e5d4c7d965f65f4e49f99a942cd35bd8f4c54)), closes [#7376](https://github.com/mikro-orm/mikro-orm/issues/7376)
* **mssql:** force-disconnect sessions before dropping database ([bdc45e4](https://github.com/mikro-orm/mikro-orm/commit/bdc45e49798cdb06515995fc98945ff9796ba224))
* **sql:** infer FK columns for decorator entities in `getKysely` types ([#7368](https://github.com/mikro-orm/mikro-orm/issues/7368)) ([81068f3](https://github.com/mikro-orm/mikro-orm/commit/81068f34993398dc4c2be6531ec4f9e1d07b121d)), closes [#7367](https://github.com/mikro-orm/mikro-orm/issues/7367)
* **sql:** use column name mapping for decorator entities in `getKysely` types ([#7369](https://github.com/mikro-orm/mikro-orm/issues/7369)) ([d3baa56](https://github.com/mikro-orm/mikro-orm/commit/d3baa56309153c1038329b7be2d34a22abf0c31c)), closes [#7367](https://github.com/mikro-orm/mikro-orm/issues/7367)





## [7.0.4](https://github.com/mikro-orm/mikro-orm/compare/v7.0.3...v7.0.4) (2026-03-20)


### Bug Fixes

* **core:** accept readonly arrays in `EnumOptions.items` ([c287a1f](https://github.com/mikro-orm/mikro-orm/commit/c287a1fe0754bb30abc0cfbcdf5cdb054c290673)), closes [#7352](https://github.com/mikro-orm/mikro-orm/issues/7352)
* **core:** discover `defineEntity` classes via glob when only class is exported ([#7355](https://github.com/mikro-orm/mikro-orm/issues/7355)) ([fccc42e](https://github.com/mikro-orm/mikro-orm/commit/fccc42e6cd323e818ab40fbd507928b8000137fd))
* **core:** exclude unloaded lazy ref properties from snapshot generator ([#7353](https://github.com/mikro-orm/mikro-orm/issues/7353)) ([48ea304](https://github.com/mikro-orm/mikro-orm/commit/48ea30409c8734805c9196cd3b04d3d5294bd1c5))
* **core:** prevent double-wrapping of ScalarReference in hydrator ([ac1f66e](https://github.com/mikro-orm/mikro-orm/commit/ac1f66e732d16afadb64325cabe1ca8cefd82ec2))
* **core:** strip `persist: false` properties from upsert data ([#7345](https://github.com/mikro-orm/mikro-orm/issues/7345)) ([4b5a833](https://github.com/mikro-orm/mikro-orm/commit/4b5a833011e297154ca48a03298e680278679a72)), closes [#7344](https://github.com/mikro-orm/mikro-orm/issues/7344)
* **decorators:** handle Rolldown-bundled @oxc-project/runtime in path lookup ([14d04ae](https://github.com/mikro-orm/mikro-orm/commit/14d04ae70df2711e45ae099d970a28ad700dbd62))
* **migrations:** stop making up() and down() async unnecessarily ([#7338](https://github.com/mikro-orm/mikro-orm/issues/7338)) ([3612f79](https://github.com/mikro-orm/mikro-orm/commit/3612f79c2d150ee158289263a92d8f2d37314e65))
* **reflection:** detect array enums from text-based type before clearing enum flag ([02d2b52](https://github.com/mikro-orm/mikro-orm/commit/02d2b52e7d7cc87691686fe8f99bcaf5da629442)), closes [#7352](https://github.com/mikro-orm/mikro-orm/issues/7352)
* **sql:** accept custom types in QueryBuilder operators for joined entities ([#7342](https://github.com/mikro-orm/mikro-orm/issues/7342)) ([0aaafbf](https://github.com/mikro-orm/mikro-orm/commit/0aaafbfad14678e5bb48bbd2f1a1b13497d8d013)), closes [#7341](https://github.com/mikro-orm/mikro-orm/issues/7341)
* **sql:** prune redundant joins in pagination outer query ([#7339](https://github.com/mikro-orm/mikro-orm/issues/7339)) ([48acce9](https://github.com/mikro-orm/mikro-orm/commit/48acce98eabfd8a3ca348f740e25e8d573ee2225)), closes [#6681](https://github.com/mikro-orm/mikro-orm/issues/6681)


### Features

* **cli:** add oxc as a TS loader option via `@oxc-node/core` ([#7354](https://github.com/mikro-orm/mikro-orm/issues/7354)) ([3d62317](https://github.com/mikro-orm/mikro-orm/commit/3d62317c0a20dae73ea149a6abe3827190171b72))
* **postgresql:** generate check constraints for enum array columns ([#7356](https://github.com/mikro-orm/mikro-orm/issues/7356)) ([ec10597](https://github.com/mikro-orm/mikro-orm/commit/ec10597b74ea4626fffd614b50d9c6b7f4a3f184)), closes [#7352](https://github.com/mikro-orm/mikro-orm/issues/7352)





## [7.0.3](https://github.com/mikro-orm/mikro-orm/compare/v7.0.2...v7.0.3) (2026-03-18)


### Bug Fixes

* **cli:** support Yarn PnP with ESM loader ([#7327](https://github.com/mikro-orm/mikro-orm/issues/7327)) ([af227cb](https://github.com/mikro-orm/mikro-orm/commit/af227cbea85cbf95bd9fe72dfac5fd1f701cf7cd)), closes [#7324](https://github.com/mikro-orm/mikro-orm/issues/7324)
* **core:** add missing index/unique options to defineEntity type ([#7320](https://github.com/mikro-orm/mikro-orm/issues/7320)) ([289b81d](https://github.com/mikro-orm/mikro-orm/commit/289b81d6fc5f439b21fd18f8e7360499d50f066a))
* **core:** allow base entity properties in defineEntity indexes/uniques with extends ([#7326](https://github.com/mikro-orm/mikro-orm/issues/7326)) ([364f7ae](https://github.com/mikro-orm/mikro-orm/commit/364f7aed40fd920a8cb5621b38b490b98295956b))
* **core:** provide intellisense for `fields` hint in find options ([#7325](https://github.com/mikro-orm/mikro-orm/issues/7325)) ([4383d9b](https://github.com/mikro-orm/mikro-orm/commit/4383d9bc718483acc373637c81978dc99d689756))
* **core:** respect partial loading fields hint in serialize() return type ([#7333](https://github.com/mikro-orm/mikro-orm/issues/7333)) ([b8628c7](https://github.com/mikro-orm/mikro-orm/commit/b8628c72998cc70e614214010f9f462eacdd68a3))
* **decorators:** polyfill metadata symbol if not available ([#7312](https://github.com/mikro-orm/mikro-orm/issues/7312)) ([af64dca](https://github.com/mikro-orm/mikro-orm/commit/af64dca781d8c0f9d1d5ec6ecbfc0025905f6f8d))
* **postgres:** handle native enum arrays in non-default schemas ([#7330](https://github.com/mikro-orm/mikro-orm/issues/7330)) ([71a1014](https://github.com/mikro-orm/mikro-orm/commit/71a1014e1513f8befac65d870cf833ea93f59388)), closes [#7318](https://github.com/mikro-orm/mikro-orm/issues/7318)
* **schema:** handle SELECT * expansion in view schema diffing ([#7313](https://github.com/mikro-orm/mikro-orm/issues/7313)) ([3a05128](https://github.com/mikro-orm/mikro-orm/commit/3a05128f8fed862e77f514f84f961ebfa85b7ce4)), closes [#7308](https://github.com/mikro-orm/mikro-orm/issues/7308)
* **sql:** convert undefined FK values to null in batch updates ([#7334](https://github.com/mikro-orm/mikro-orm/issues/7334)) ([b2240eb](https://github.com/mikro-orm/mikro-orm/commit/b2240eb93551aeb05c2da6c225abb90d53a8771a))
* **sql:** fix polymorphic relations with default filters on target entities ([#7332](https://github.com/mikro-orm/mikro-orm/issues/7332)) ([40777d2](https://github.com/mikro-orm/mikro-orm/commit/40777d251dc6b7996838daf81959778c5aa26551)), closes [#7317](https://github.com/mikro-orm/mikro-orm/issues/7317)
* **sql:** fix populating TPT relations with embeddables or custom types in child entities ([#7331](https://github.com/mikro-orm/mikro-orm/issues/7331)) ([5fc6311](https://github.com/mikro-orm/mikro-orm/commit/5fc63111ceca2822111ab1ff54606b11944a12b3)), closes [#7329](https://github.com/mikro-orm/mikro-orm/issues/7329)


### Features

* **core:** add `strictNullable()` property builder ([#7314](https://github.com/mikro-orm/mikro-orm/issues/7314)) ([46c353a](https://github.com/mikro-orm/mikro-orm/commit/46c353aa6d8c25fedf29ddf38a1538e85cb86f54)), closes [#7307](https://github.com/mikro-orm/mikro-orm/issues/7307)





## [7.0.2](https://github.com/mikro-orm/mikro-orm/compare/v7.0.1...v7.0.2) (2026-03-14)


### Bug Fixes

* **core:** apply property `default` values when creating new entity instances ([#7301](https://github.com/mikro-orm/mikro-orm/issues/7301)) ([b4d1e7f](https://github.com/mikro-orm/mikro-orm/commit/b4d1e7f41f64a38b069802b12ee7c3fe60436f12)), closes [#7284](https://github.com/mikro-orm/mikro-orm/issues/7284)
* **core:** handle CJS entity files in folder-based discovery ([#7287](https://github.com/mikro-orm/mikro-orm/issues/7287)) ([314626b](https://github.com/mikro-orm/mikro-orm/commit/314626bcbb4194f903f76e14741f69b6280220eb))
* **core:** preserve nullability in Opt/Hidden branded types for defineEntity ([#7295](https://github.com/mikro-orm/mikro-orm/issues/7295)) ([2b74802](https://github.com/mikro-orm/mikro-orm/commit/2b74802f96fa785e5573b105e021c8dd1b121699)), closes [#7291](https://github.com/mikro-orm/mikro-orm/issues/7291)
* **core:** use branded types for built-in type detection in CJS/ESM dual-package hazard ([#7293](https://github.com/mikro-orm/mikro-orm/issues/7293)) ([65ae903](https://github.com/mikro-orm/mikro-orm/commit/65ae903b44d16b696b6e23c4ba3c9754d3b60f2f))
* **core:** use EntitySchema.is() instead of instanceof for CJS/ESM dual-package hazard ([#7289](https://github.com/mikro-orm/mikro-orm/issues/7289)) ([355301f](https://github.com/mikro-orm/mikro-orm/commit/355301f1b56c5aeb6092b53b0c8b7d7580f2f08e))
* **decorators:** skip @oxc-project/runtime frames in decorator path lookup ([199ccd1](https://github.com/mikro-orm/mikro-orm/commit/199ccd1100128179a66bc844f9f65bff70bf4dab))
* **entity-generator:** emit enum definitions before entity class ([bbb38c7](https://github.com/mikro-orm/mikro-orm/commit/bbb38c7b8cb6a2757ffcfd444132eac77bbac1bc))
* **schema:** handle multiline view expressions in SQLite schema diffing ([#7294](https://github.com/mikro-orm/mikro-orm/issues/7294)) ([2a2ed10](https://github.com/mikro-orm/mikro-orm/commit/2a2ed10ecf180ec8ce97531433b5fa2524b9e1c8)), closes [#7292](https://github.com/mikro-orm/mikro-orm/issues/7292)





## [7.0.1](https://github.com/mikro-orm/mikro-orm/compare/v7.0.0...v7.0.1) (2026-03-11)


### Bug Fixes

* update lockfile for v7 peer dependencies ([d59eaea](https://github.com/mikro-orm/mikro-orm/commit/d59eaeac650a01dddc35dea189e428c4dbb3c7f4))
* update peer dependency constraints to v7 and pin on release ([fbeace5](https://github.com/mikro-orm/mikro-orm/commit/fbeace54db9e8b0565fbd841a72cd5f5dee69bb7))





# [7.0.0](https://github.com/mikro-orm/mikro-orm/compare/v6.6.9...v7.0.0) (2026-03-11)


### Bug Fixes

* **core:** allow using property accessor on to-one relations ([621d10a](https://github.com/mikro-orm/mikro-orm/commit/621d10a71057bb936b2e782091bfdcdf0f239ced)), closes [#7211](https://github.com/mikro-orm/mikro-orm/issues/7211)
* **core:** always check the database when querying by PK with filters ([8bd62b2](https://github.com/mikro-orm/mikro-orm/commit/8bd62b2f9644bd16be6eedd0cc5f16e3888e3d3d)), closes [#7084](https://github.com/mikro-orm/mikro-orm/issues/7084)
* **core:** do not convert custom types in `em.refresh` ([3f8abdf](https://github.com/mikro-orm/mikro-orm/commit/3f8abdfddd420a9bc15c1e03b3ef0b23843e953d)), closes [#7073](https://github.com/mikro-orm/mikro-orm/issues/7073)
* **core:** do not propagate cursor related options to populate queries ([e667290](https://github.com/mikro-orm/mikro-orm/commit/e667290e7a89e9bf848095b21ef80b423f532a44)), closes [#7148](https://github.com/mikro-orm/mikro-orm/issues/7148)
* **core:** duplicate discovery of embeddables with defineEntity ([#7125](https://github.com/mikro-orm/mikro-orm/issues/7125)) ([3d57516](https://github.com/mikro-orm/mikro-orm/commit/3d57516348d75ba420cf2b0b6eee8fa81ae9447d))
* **core:** enable `forceUtcTimezone` by default for all SQL drivers ([#7087](https://github.com/mikro-orm/mikro-orm/issues/7087)) ([c89890b](https://github.com/mikro-orm/mikro-orm/commit/c89890b72ee2cfeaeaf581b64a1360d33bfe93ce)), closes [#5591](https://github.com/mikro-orm/mikro-orm/issues/5591)
* **core:** ensure `populate` hint won't include `undefined` for optional relations ([ea6722c](https://github.com/mikro-orm/mikro-orm/commit/ea6722cfa95eaf72a6783069c9ee07c8c38737b5))
* **core:** ensure column name conflicts in M:N are propagated to STI child entities ([562515c](https://github.com/mikro-orm/mikro-orm/commit/562515c7b2141430cef4b0bb8f7a9517a2162594)), closes [#7123](https://github.com/mikro-orm/mikro-orm/issues/7123)
* **core:** ensure no collisions in polymorphic embeddables with shadowed properties ([25554b1](https://github.com/mikro-orm/mikro-orm/commit/25554b19f944a58794c6219678998658e05c7d15))
* **core:** ensure owning FK is selected for to-many inverse sides ([cead90d](https://github.com/mikro-orm/mikro-orm/commit/cead90d70eb797d36bf455014618f46722a1d264))
* **core:** fix applying filters on nested relation conditions ([e828240](https://github.com/mikro-orm/mikro-orm/commit/e82824089614e8c269fd6140345a3e5f9a9015b2))
* **core:** fix double processing of JSON properties when reloading an entity ([945e5cd](https://github.com/mikro-orm/mikro-orm/commit/945e5cdc3411d7e5e7924373a8f7f9bd07b58f06))
* **core:** fix enum arrays with `defineEntity` failing on metadata validation ([0412fd3](https://github.com/mikro-orm/mikro-orm/commit/0412fd32c5ee20511b4aecff5773abdfafda4bf4))
* **core:** fix findOne with entity refs for composite PKs with shared FK columns ([b8a39e2](https://github.com/mikro-orm/mikro-orm/commit/b8a39e2eaf5b0d4e898d8d87923c1ec5e2669aa0)), closes [#5629](https://github.com/mikro-orm/mikro-orm/issues/5629)
* **core:** fix processing filters on to-many relations ([8b193aa](https://github.com/mikro-orm/mikro-orm/commit/8b193aaff6d9f71ccc93b82b59f26e0d1f23ef2c))
* **core:** fix result caching for custom types ([10a4044](https://github.com/mikro-orm/mikro-orm/commit/10a4044c2692a90533a41e45942c7a0e7676bdbf)), closes [#7112](https://github.com/mikro-orm/mikro-orm/issues/7112)
* **core:** improve handling of deeply nested composite keys in `em.create` ([28261a0](https://github.com/mikro-orm/mikro-orm/commit/28261a07197678ebff720741211af547dbab0dbe)), closes [#6894](https://github.com/mikro-orm/mikro-orm/issues/6894)
* **core:** improve intellisense for partial loading in `em.populate` ([384f432](https://github.com/mikro-orm/mikro-orm/commit/384f432324d9434fdf7e841aea89ce8e7877c0c2))
* **core:** make entity prototype `toJSON` non-enumerable to prevent data leaks ([013f57f](https://github.com/mikro-orm/mikro-orm/commit/013f57f3662333ffc24582ce069dcbc1ddc775cd))
* **core:** map arrays inside object embeddables to JSON arrays by default ([6835f72](https://github.com/mikro-orm/mikro-orm/commit/6835f72453f20e66d31b08f1ba6c6dd200a35885))
* **core:** normalize `populate` option in `Collection.matching()` for M:N relations ([#7091](https://github.com/mikro-orm/mikro-orm/issues/7091)) ([d9b996f](https://github.com/mikro-orm/mikro-orm/commit/d9b996fff09010c88e54b6e6748e2d98eae9f113))
* **core:** only respect `Hidden` type on scalar properties ([#7097](https://github.com/mikro-orm/mikro-orm/issues/7097)) ([36372a2](https://github.com/mikro-orm/mikro-orm/commit/36372a2a7e2320db3ecd0b43854efcbf71876ce3)), closes [#7062](https://github.com/mikro-orm/mikro-orm/issues/7062)
* **core:** preserve embeddable properties in `toPOJO` regardless of partial loading hints ([455be24](https://github.com/mikro-orm/mikro-orm/commit/455be2437b08c557dbcbdc7151736548ccdab721))
* **core:** preserve function expression indexes through metadata cache round-trip ([#7228](https://github.com/mikro-orm/mikro-orm/issues/7228)) ([b7c002c](https://github.com/mikro-orm/mikro-orm/commit/b7c002ced299f893b88be188854a58961bf584b2))
* **core:** prevent double JSON-encoding of nested embeddable arrays ([ba22eba](https://github.com/mikro-orm/mikro-orm/commit/ba22eba80ae5dc447ac518e40ede890faf2fd5e2))
* **core:** prevent property mutation during polymorphic embeddable discovery ([#7270](https://github.com/mikro-orm/mikro-orm/issues/7270)) ([c3a5978](https://github.com/mikro-orm/mikro-orm/commit/c3a5978a6c04771295de473c4ee83379e12654fc)), closes [#6522](https://github.com/mikro-orm/mikro-orm/issues/6522)
* **core:** respect `exclude` hint in implicit serialization via `toObject` ([#7259](https://github.com/mikro-orm/mikro-orm/issues/7259)) ([cd9e09f](https://github.com/mikro-orm/mikro-orm/commit/cd9e09f45d7091bd944a38a22e31bcc96f29b27a))
* **core:** respect `exclude` option on eager properties ([908e236](https://github.com/mikro-orm/mikro-orm/commit/908e236e10e0bb71f473d986bc995e86a255e506))
* **core:** respect `orphanRemoval` on 1:1 relations when inverse side is a PK ([#7081](https://github.com/mikro-orm/mikro-orm/issues/7081)) ([960425c](https://github.com/mikro-orm/mikro-orm/commit/960425c6035ad1f6f192abe64ae6e0a764def80c))
* **core:** respect custom repositories with `InferEntity` ([c5160ee](https://github.com/mikro-orm/mikro-orm/commit/c5160ee163a8db6e0170c08a2acc66b4c63fc71d))
* **core:** respect EM schema when joining a wildcard entity from a static schema entity ([69ca26c](https://github.com/mikro-orm/mikro-orm/commit/69ca26c107b34d812d70568d0d9b3bec446d7cc2)), closes [#7082](https://github.com/mikro-orm/mikro-orm/issues/7082)
* **core:** respect explicit `tableName` when computing join table names ([fe5e10f](https://github.com/mikro-orm/mikro-orm/commit/fe5e10f49db273a5601f0de9c087ddb5f9da7bff))
* **core:** respect loaded hint for `Ref` relations inside array embeddables ([27efe05](https://github.com/mikro-orm/mikro-orm/commit/27efe05cfd5dc857e641807eaa8d07022b73947c))
* **core:** support overlapping properties with different field names in STI ([5d83d0f](https://github.com/mikro-orm/mikro-orm/commit/5d83d0f1649c8cb735ead5eda5297758670baa23)), closes [#5813](https://github.com/mikro-orm/mikro-orm/issues/5813)
* **core:** support querying by all keys of discriminated union types ([21b7a80](https://github.com/mikro-orm/mikro-orm/commit/21b7a807b5d5b101314ecc6bc2c70aabad2ef5d6)), closes [#7111](https://github.com/mikro-orm/mikro-orm/issues/7111)
* **core:** support schema parameter in formula query when using QB with partial loading ([4820bb6](https://github.com/mikro-orm/mikro-orm/commit/4820bb6e7cbae0ba1d471d86f487153dfd309575))
* **core:** support wildcard `wrap(e).populate()` hints on type level ([a05e46c](https://github.com/mikro-orm/mikro-orm/commit/a05e46caea540aedf95a33bc298fa687b1de7052))
* **core:** use full hydration in `mergeData` for initialized entities ([32a0baa](https://github.com/mikro-orm/mikro-orm/commit/32a0baa112bccb71dc65af390bb3eddbbee1321c)), closes [#7205](https://github.com/mikro-orm/mikro-orm/issues/7205)
* **core:** use less strict `repository` option type to fix issues with `defineEntity` and cycles ([7110dc3](https://github.com/mikro-orm/mikro-orm/commit/7110dc39472ae7faf155722367fd25379f75e116))
* **defineEntity:** fix inference issues in `hooks` definition ([d5e9f92](https://github.com/mikro-orm/mikro-orm/commit/d5e9f92e96d306e24f5240fd82e59f1207d0b21b))
* **entity-generator:** strip schema prefix from FK property names ([#7134](https://github.com/mikro-orm/mikro-orm/issues/7134)) ([173ff9b](https://github.com/mikro-orm/mikro-orm/commit/173ff9bc033b28410cfda9957095f81236c6eb4c))
* guard prototype.toJSON against being called on prototype itself ([#7152](https://github.com/mikro-orm/mikro-orm/issues/7152)) ([0392156](https://github.com/mikro-orm/mikro-orm/commit/0392156581c8cf4a696cf2626241089c5dca0f4d)), closes [#7151](https://github.com/mikro-orm/mikro-orm/issues/7151)
* **migrations:** delete snapshot file after `migration:down` ([95e0d88](https://github.com/mikro-orm/mikro-orm/commit/95e0d8898e823d1fda7e7c5419c55d409c94a543))
* **migrations:** normalize snapshots and write on both up/down ([#7235](https://github.com/mikro-orm/mikro-orm/issues/7235)) ([511d8ad](https://github.com/mikro-orm/mikro-orm/commit/511d8adb48ecbe4906bbf0d8d6cf0c35169c5bde))
* **migrations:** skip snapshot write on `migration:up` to support read-only filesystems ([c5ebd0a](https://github.com/mikro-orm/mikro-orm/commit/c5ebd0a847c870cecb263aa295fa32758f3f974b))
* **migrations:** support emitting multiline comments ([#7186](https://github.com/mikro-orm/mikro-orm/issues/7186)) ([2fe61c8](https://github.com/mikro-orm/mikro-orm/commit/2fe61c8c1711d5d5d1cb37ca4c8227998f4081b3))
* **mongo:** fix field name conversion when querying object embedded entities ([a713819](https://github.com/mikro-orm/mikro-orm/commit/a713819991938a3b30aea6c3fefc1d7ac167ca35))
* **mongo:** fix support for deno by handling `TypedArray` when cloning ([#7258](https://github.com/mikro-orm/mikro-orm/issues/7258)) ([17ec4f5](https://github.com/mikro-orm/mikro-orm/commit/17ec4f551fde30277b63897a86dcf1ebba1a0c4c))
* **mongo:** rework support for serialized primary keys ([54ad3c5](https://github.com/mikro-orm/mikro-orm/commit/54ad3c5c448ded14956085c15e4474fab52b3600))
* **postgres:** fix phantom diffs for complex check constraints ([#7216](https://github.com/mikro-orm/mikro-orm/issues/7216)) ([b0fefd0](https://github.com/mikro-orm/mikro-orm/commit/b0fefd06c0db6404136e8d4c006c17d631b38d4b))
* **postres:** fix casting of object embedded relation properties ([0e80f59](https://github.com/mikro-orm/mikro-orm/commit/0e80f5977803d1f5f44475f8e8114fd6973e392a))
* **query-builder:** apply `WHERE` conditions to `ORDER BY` joins in paginated queries ([128e58b](https://github.com/mikro-orm/mikro-orm/commit/128e58b50cbdde26350265604ce4337823292e3b)), closes [#6160](https://github.com/mikro-orm/mikro-orm/issues/6160)
* **schema:** disable FK checks by default only for `orm.schema.clear()` in MySQL ([c0d942d](https://github.com/mikro-orm/mikro-orm/commit/c0d942d9ee9e98a957956b3f4491af91049563a9))
* **schema:** do not ignore changes to entity level comments ([4087704](https://github.com/mikro-orm/mikro-orm/commit/4087704ef71063b6068632814fc5033a3fbf6353)), closes [#7187](https://github.com/mikro-orm/mikro-orm/issues/7187)
* **schema:** do not infer nullability of to-one relations based on `cascade` option ([56be7f3](https://github.com/mikro-orm/mikro-orm/commit/56be7f37c7d01c625423f32d1f176f7051b51df9)), closes [#6972](https://github.com/mikro-orm/mikro-orm/issues/6972)
* **sql:** always alias virtual properties in where query ([37f35af](https://github.com/mikro-orm/mikro-orm/commit/37f35af77aa1e8e3d5386401ddec0c3dabd2168b)), closes [#7196](https://github.com/mikro-orm/mikro-orm/issues/7196)
* **sql:** cross-schema JOINs no longer inherit main entity's schema ([#7250](https://github.com/mikro-orm/mikro-orm/issues/7250)) ([07852fc](https://github.com/mikro-orm/mikro-orm/commit/07852fc690d4293ad5dce112c6fa65a041be7fd9))
* **sql:** fix populating M:N relations with `pivotEntity` that uses `mapToPk: true` ([cdd8f85](https://github.com/mikro-orm/mikro-orm/commit/cdd8f85d29749d8b6a173054563883cc54e0a3c4)), closes [#7107](https://github.com/mikro-orm/mikro-orm/issues/7107)
* **sql:** handle $not operator inside relation filters ([#7226](https://github.com/mikro-orm/mikro-orm/issues/7226)) ([b002e16](https://github.com/mikro-orm/mikro-orm/commit/b002e1620c2ae064d336866bdfd8d7bc1c9ad579))
* **sql:** ignore missing tables during schema clear ([8f90f07](https://github.com/mikro-orm/mikro-orm/commit/8f90f078a249da68ef59edab931337960adc902b))
* **sql:** qualify cross-schema FK references with `dbName` on MySQL/MariaDB ([#7251](https://github.com/mikro-orm/mikro-orm/issues/7251)) ([489d2b9](https://github.com/mikro-orm/mikro-orm/commit/489d2b9de737a476c3115753537e903b8852f344))
* **sql:** skip pagination subquery and force balanced strategy for virtual entities ([e2c1287](https://github.com/mikro-orm/mikro-orm/commit/e2c12876640b458269c8d75cc2d2c8fb6748cf84)), closes [#7195](https://github.com/mikro-orm/mikro-orm/issues/7195)
* **sti:** ensure stable order in the generated discriminator map ([b51d6fd](https://github.com/mikro-orm/mikro-orm/commit/b51d6fd7379050f45a2b6d09400ddaf9788d94e5)), closes [#6455](https://github.com/mikro-orm/mikro-orm/issues/6455)


### Features

* add JSR publishing support ([#7253](https://github.com/mikro-orm/mikro-orm/issues/7253)) ([c93c92a](https://github.com/mikro-orm/mikro-orm/commit/c93c92aae07d40b14a348e957cbc58926d30a714))
* change default `loadStrategy` to `balanced` ([431f989](https://github.com/mikro-orm/mikro-orm/commit/431f989ac3a10d5e58f1dbb53a0b716a5e11a244))
* **cli:** support various TS loaders ([#6987](https://github.com/mikro-orm/mikro-orm/issues/6987)) ([3fe125c](https://github.com/mikro-orm/mikro-orm/commit/3fe125ca43b72d609bbaa1450e47027c0e02e9da))
* **core:** add `$size` collection operator ([#7090](https://github.com/mikro-orm/mikro-orm/issues/7090)) ([e12051e](https://github.com/mikro-orm/mikro-orm/commit/e12051e45e50cc67f44ee3ea4ba8b54899c580e8))
* **core:** add `collation` support and MongoDB query options ([#7189](https://github.com/mikro-orm/mikro-orm/issues/7189)) ([e350aa1](https://github.com/mikro-orm/mikro-orm/commit/e350aa12a7fb67fd83f57bad2b84290c539750ea))
* **core:** add `EntityName` symbol for decorator-based Kysely type inference ([#7199](https://github.com/mikro-orm/mikro-orm/issues/7199)) ([0b78e36](https://github.com/mikro-orm/mikro-orm/commit/0b78e36cf0feb3581446b85abdc0e8d2e62ae373))
* **core:** add `EntitySchema.new` helper to create entity instances ([#7077](https://github.com/mikro-orm/mikro-orm/issues/7077)) ([64ad492](https://github.com/mikro-orm/mikro-orm/commit/64ad49293ce985972b895cf4c6ee4310cb2d9110))
* **core:** add `forceObject` option to `defineEntity` ([0a3df4d](https://github.com/mikro-orm/mikro-orm/commit/0a3df4d429b11384a0a246cb0bb89f43117d7c84))
* **core:** add `populateHints` option to `FindOptions` for per-relation populate overrides ([#7198](https://github.com/mikro-orm/mikro-orm/issues/7198)) ([158e1cf](https://github.com/mikro-orm/mikro-orm/commit/158e1cf43cd4e1aa697d52c673717d61b94561cd))
* **core:** add entity-level default `orderBy` option ([#7133](https://github.com/mikro-orm/mikro-orm/issues/7133)) ([4bfa0e4](https://github.com/mikro-orm/mikro-orm/commit/4bfa0e43d24da36eb8fe0164428e47e2c94f0198))
* **core:** add slow query logging support ([#7271](https://github.com/mikro-orm/mikro-orm/issues/7271)) ([13b97f5](https://github.com/mikro-orm/mikro-orm/commit/13b97f5e0b79e21084a3c57bcd1efab2d0c5c260)), closes [#4695](https://github.com/mikro-orm/mikro-orm/issues/4695)
* **core:** add support for polymorphic relations ([#7121](https://github.com/mikro-orm/mikro-orm/issues/7121)) ([e9eb256](https://github.com/mikro-orm/mikro-orm/commit/e9eb256c9cd021f51c8db4e53655cfd2e7834fce))
* **core:** add support for streaming ([#6923](https://github.com/mikro-orm/mikro-orm/issues/6923)) ([88b0d5b](https://github.com/mikro-orm/mikro-orm/commit/88b0d5bbe8de8c1f7afb70b2162af124e8683440))
* **core:** add support for Table-Per-Type inheritance ([#7137](https://github.com/mikro-orm/mikro-orm/issues/7137)) ([f6abee5](https://github.com/mikro-orm/mikro-orm/commit/f6abee5c8e6a0a5a40d5c200f28eaa1710b92b26))
* **core:** add support for view entities ([#7116](https://github.com/mikro-orm/mikro-orm/issues/7116)) ([7bfcb10](https://github.com/mikro-orm/mikro-orm/commit/7bfcb10cee8e2bbe2a3d1b82c96ebb2bc77fd267))
* **core:** add WHERE clause support to upsert via `onConflictWhere` option ([#7117](https://github.com/mikro-orm/mikro-orm/issues/7117)) ([673c1bb](https://github.com/mikro-orm/mikro-orm/commit/673c1bb1c4250a67d65b301852af4b2d7c8195b1))
* **core:** allow reusing raw query fragments ([#7058](https://github.com/mikro-orm/mikro-orm/issues/7058)) ([bcf8cb7](https://github.com/mikro-orm/mikro-orm/commit/bcf8cb7fcb498cfdff8370111970f827ee7779af))
* **core:** execute transaction events on child transactions ([0fc822f](https://github.com/mikro-orm/mikro-orm/commit/0fc822f586cba0672fce846ddab19eb87b76290a))
* **core:** improve formula callback to provide more information about the table and column mapping ([#7105](https://github.com/mikro-orm/mikro-orm/issues/7105)) ([9ee78d5](https://github.com/mikro-orm/mikro-orm/commit/9ee78d5940b57dd2f5e4fa7ff4dda3af62d3cd27))
* **core:** improve type safety of various decorators ([463eef6](https://github.com/mikro-orm/mikro-orm/commit/463eef69c0aef21af9cf4cf8e19fbc4ea374a710))
* **core:** make `em.assign` typing stricter to catch typos ([5c3aea1](https://github.com/mikro-orm/mikro-orm/commit/5c3aea1316eb6a465f7c30913727174f82c32a36))
* **core:** make `em.create` typing stricter to catch typos ([39e8c30](https://github.com/mikro-orm/mikro-orm/commit/39e8c30754f714d1e040639bb58193e533496c61))
* **core:** move file discovery to separate file ([#6993](https://github.com/mikro-orm/mikro-orm/issues/6993)) ([d880412](https://github.com/mikro-orm/mikro-orm/commit/d8804123f72cc99f2222e4b7217caf56619f5e0f))
* **core:** propagate persist stack in `em.transactional` fork ([0c90e67](https://github.com/mikro-orm/mikro-orm/commit/0c90e67e83de26e16c20bbd01ef8a20abfbb3a92))
* **core:** support FKs pointing to non-PK columns via `targetKey` option ([#7099](https://github.com/mikro-orm/mikro-orm/issues/7099)) ([f98541b](https://github.com/mikro-orm/mikro-orm/commit/f98541b1a0c32a6389a953c91e3f287be027bcf5))
* **core:** support null values in cursor-based pagination ([#7095](https://github.com/mikro-orm/mikro-orm/issues/7095)) ([b1fb67c](https://github.com/mikro-orm/mikro-orm/commit/b1fb67c819b8c150fc7be07736e6d44354bd8e8f))
* **core:** support pre-compiled functions for eval-free runtimes ([#7166](https://github.com/mikro-orm/mikro-orm/issues/7166)) ([d8b2c3e](https://github.com/mikro-orm/mikro-orm/commit/d8b2c3e41abe605c3cf9cb17f3eddebe631c5c27))
* **core:** validate dangerous property names ([#7089](https://github.com/mikro-orm/mikro-orm/issues/7089)) ([78e570d](https://github.com/mikro-orm/mikro-orm/commit/78e570dcf2fdbfd907f8ce41f9e7125d040564a8))
* **decorators:** introduce `@mikro-orm/decorators` package with legacy and ES decorator definitions ([#7011](https://github.com/mikro-orm/mikro-orm/issues/7011)) ([81e5e97](https://github.com/mikro-orm/mikro-orm/commit/81e5e9741bf7e322e24806f1f4bf188bac62eb70))
* **defineEntity:** allow extending generated class with custom methods ([#7104](https://github.com/mikro-orm/mikro-orm/issues/7104)) ([25362b8](https://github.com/mikro-orm/mikro-orm/commit/25362b840025ce1f077006cb8bb54c7d87baf8d4))
* **entity-generator:** add `manyToManyPropertyName` to `NamingStrategy` ([#7130](https://github.com/mikro-orm/mikro-orm/issues/7130)) ([edf1c49](https://github.com/mikro-orm/mikro-orm/commit/edf1c496a626f8cfbf6a078863b062331421521f))
* **kysely:** add `MikroKyselyPlugin` to support various ORM features with kysely ([#6998](https://github.com/mikro-orm/mikro-orm/issues/6998)) ([d01d93b](https://github.com/mikro-orm/mikro-orm/commit/d01d93b4a433e2e6662618efc575dea02b72fc5e))
* **migrations:** remove umzug dependency, improve bundler support ([#7203](https://github.com/mikro-orm/mikro-orm/issues/7203)) ([05f195f](https://github.com/mikro-orm/mikro-orm/commit/05f195f3ac76735688170163748d9a612102595c))
* **oracle:** add Oracle DB driver ([#6704](https://github.com/mikro-orm/mikro-orm/issues/6704)) ([ef140af](https://github.com/mikro-orm/mikro-orm/commit/ef140afca122e801243a1b890278dffa3a49d483))
* **postgres:** add support for materialized views ([#7119](https://github.com/mikro-orm/mikro-orm/issues/7119)) ([b68e774](https://github.com/mikro-orm/mikro-orm/commit/b68e774ed96ac6de55f068fd4c4c71954db560b9))
* **query-builder:** add support for common table expressions (CTE) ([#7231](https://github.com/mikro-orm/mikro-orm/issues/7231)) ([ebd0d43](https://github.com/mikro-orm/mikro-orm/commit/ebd0d43bc8e6708ac262c5b840852de957f5b573))
* **schema:** add native support for advanced index features ([#7160](https://github.com/mikro-orm/mikro-orm/issues/7160)) ([a2330d2](https://github.com/mikro-orm/mikro-orm/commit/a2330d20c18a6f1416bc4b90fd26acf3b5896fea))
* **schema:** allow changing defaults for `update/deleteRule` and remove inference from `cascade` option ([#7115](https://github.com/mikro-orm/mikro-orm/issues/7115)) ([dd6a226](https://github.com/mikro-orm/mikro-orm/commit/dd6a22613c5a163f7a9f3a83dd6e9654534b59a2))
* **schema:** allow skipping views ([#7150](https://github.com/mikro-orm/mikro-orm/issues/7150)) ([be74bf9](https://github.com/mikro-orm/mikro-orm/commit/be74bf974c9defb0322a6ca7310555db0e600aac))
* **seeder:** remove `tinyglobby` dependency, add `seedersList` option ([#7206](https://github.com/mikro-orm/mikro-orm/issues/7206)) ([7f923e5](https://github.com/mikro-orm/mikro-orm/commit/7f923e536ceed6d3772d3d3610d6d17d25ffb900))
* **sql:** add `$elemMatch` operator for JSON array properties ([#7265](https://github.com/mikro-orm/mikro-orm/issues/7265)) ([e40a275](https://github.com/mikro-orm/mikro-orm/commit/e40a2753b619d53f77a8cbaaca2855d23f24ba8d))
* **sql:** improve `QueryBuilder` type safety with context-aware types ([#7138](https://github.com/mikro-orm/mikro-orm/issues/7138)) ([631e351](https://github.com/mikro-orm/mikro-orm/commit/631e351e7b557ff0f0f1111f68137caf34c2b36e))
* **sql:** infer Database for kysely ([#6939](https://github.com/mikro-orm/mikro-orm/issues/6939)) ([8f8ada5](https://github.com/mikro-orm/mikro-orm/commit/8f8ada5b0b1e91b055da3e9a9fc5476323919fe8))
* **sql:** replace knex with kysely ([#6400](https://github.com/mikro-orm/mikro-orm/issues/6400)) ([2a0384e](https://github.com/mikro-orm/mikro-orm/commit/2a0384ec8883ea1a292698dbd08a5266384096c1))
* **sql:** replace knex with native implementation of query and schema building ([#6358](https://github.com/mikro-orm/mikro-orm/issues/6358)) ([c8471ca](https://github.com/mikro-orm/mikro-orm/commit/c8471caa3c5964a81be9ea753971fe50e01bdce0))
* **sql:** strictly type `SelectQueryBuilder.execute()` return type ([#7200](https://github.com/mikro-orm/mikro-orm/issues/7200)) ([1e15042](https://github.com/mikro-orm/mikro-orm/commit/1e150422fbcd6718b00ac524c76a39c5825be96e))
* **sql:** support aliasing formula and regular properties in `QueryBuilder` select ([#7190](https://github.com/mikro-orm/mikro-orm/issues/7190)) ([6d8da38](https://github.com/mikro-orm/mikro-orm/commit/6d8da3887dde91ca2f15cf1fc7395cfc2848319e))
* **sql:** support UNION-based where clauses as index-friendly alternative to `$or` ([#7214](https://github.com/mikro-orm/mikro-orm/issues/7214)) ([1e8a674](https://github.com/mikro-orm/mikro-orm/commit/1e8a6745cf8bc4e2a6ccd2b33fd705365166ba5c))
* **sql:** transparent querying of embedded array properties ([#7264](https://github.com/mikro-orm/mikro-orm/issues/7264)) ([c9f13bb](https://github.com/mikro-orm/mikro-orm/commit/c9f13bb76b606158f7623edb46f7495b91196b54)), closes [#1887](https://github.com/mikro-orm/mikro-orm/issues/1887)
* **sqlite:** add `ATTACH DATABASE` support for multiple database files ([#7131](https://github.com/mikro-orm/mikro-orm/issues/7131)) ([27f9cac](https://github.com/mikro-orm/mikro-orm/commit/27f9cacd4bff486004f6ca405abc0399a43af8d0))
* **sqlite:** enable down migrations ([bd3bb56](https://github.com/mikro-orm/mikro-orm/commit/bd3bb56d8b48b3513cce986f7a65ae4fa654df3a))
* **sqlite:** simplify using other sqlite libraries like `node:sqlite` ([#7204](https://github.com/mikro-orm/mikro-orm/issues/7204)) ([7e8da43](https://github.com/mikro-orm/mikro-orm/commit/7e8da4340858e23e49549fdd884351c193e1c0e1))


### Performance Improvements

* **core:** improve `defineEntity` type performance ([#7202](https://github.com/mikro-orm/mikro-orm/issues/7202)) ([d7491a7](https://github.com/mikro-orm/mikro-orm/commit/d7491a72c5e04f36cfd7f0e58d9c9179690bac4e))
* **core:** improve `InferEntity` performance when `extends` is used ([#7120](https://github.com/mikro-orm/mikro-orm/issues/7120)) ([f6640e8](https://github.com/mikro-orm/mikro-orm/commit/f6640e8f9aadba91b88af52bae0cce5b2f4f41f9))
* **core:** improve `Loaded` type performance by optimizing field selection ([#7201](https://github.com/mikro-orm/mikro-orm/issues/7201)) ([a34269a](https://github.com/mikro-orm/mikro-orm/commit/a34269ab76ed168db1ab643cc5c200317a0d1754))
* **core:** improve inference via `InferEntity` type ([#7108](https://github.com/mikro-orm/mikro-orm/issues/7108)) ([9f8f393](https://github.com/mikro-orm/mikro-orm/commit/9f8f39345e1de9c34be2578870aeb12f1b44ea4d))
* **core:** optimize `AutoPath` and `Loaded` type instantiation costs ([#7128](https://github.com/mikro-orm/mikro-orm/issues/7128)) ([6f7349d](https://github.com/mikro-orm/mikro-orm/commit/6f7349d4ad6ee413a729d7dca0dcdc0b86ae09d3))
* **core:** optimize `em.assign` typing ([#7129](https://github.com/mikro-orm/mikro-orm/issues/7129)) ([9e84be3](https://github.com/mikro-orm/mikro-orm/commit/9e84be341a37ad307e45837a8283405a75f21dcf))
* **core:** optimize type instantiation costs with structural shapes ([#7132](https://github.com/mikro-orm/mikro-orm/issues/7132)) ([b6b0f0f](https://github.com/mikro-orm/mikro-orm/commit/b6b0f0f928cf54d172a17a5488a700058f841d66))
* **core:** rework auto-flush detection to rely on explicit `em.persist` calls ([#6982](https://github.com/mikro-orm/mikro-orm/issues/6982)) ([e66f138](https://github.com/mikro-orm/mikro-orm/commit/e66f13813f97da247893f1a3fc3ac95ab55288d9))


## [6.6.9](https://github.com/mikro-orm/mikro-orm/compare/v6.6.8...v6.6.9) (2026-03-05)


### Bug Fixes

* **core:** fix findOne with entity refs for composite PKs with shared FK columns ([6f95f72](https://github.com/mikro-orm/mikro-orm/commit/6f95f7255aa1b620372cff036e29cc39df078ca0)), closes [#5629](https://github.com/mikro-orm/mikro-orm/issues/5629)
* **core:** make entity prototype `toJSON` non-enumerable to prevent data leaks ([c895808](https://github.com/mikro-orm/mikro-orm/commit/c89580864e94c64a6e68b81f9900e0a6f2d57760))
* **core:** prevent double JSON-encoding of nested embeddable arrays ([309b278](https://github.com/mikro-orm/mikro-orm/commit/309b27853d69a3ecc3d4722842b6fc40381b886d)), closes [#7233](https://github.com/mikro-orm/mikro-orm/issues/7233)
* **migrations:** normalize snapshots and write on both up/down ([#7236](https://github.com/mikro-orm/mikro-orm/issues/7236)) ([a07aca6](https://github.com/mikro-orm/mikro-orm/commit/a07aca6d4183262b5fe3bfe124063c4c73c05a90)), closes [#7234](https://github.com/mikro-orm/mikro-orm/issues/7234)
* **migrations:** skip snapshot write on `migration:up` to support read-only filesystems ([c8584e8](https://github.com/mikro-orm/mikro-orm/commit/c8584e866caca17d2e1fb5b5eec8494463b5f611)), closes [#7232](https://github.com/mikro-orm/mikro-orm/issues/7232)
* **mysql:** fix `table.bigincrements()` producing `int` instead of `bigint` ([5660607](https://github.com/mikro-orm/mikro-orm/commit/5660607e4a751386ba1debe95cafdf8d886e5b37)), closes [#7246](https://github.com/mikro-orm/mikro-orm/issues/7246)





## [6.6.8](https://github.com/mikro-orm/mikro-orm/compare/v6.6.7...v6.6.8) (2026-03-01)


### Bug Fixes

* **core:** allow using property accessor on to-one relations ([06978c9](https://github.com/mikro-orm/mikro-orm/commit/06978c929879bfad1ccfc4b13583cd73cb62a197)), closes [#7211](https://github.com/mikro-orm/mikro-orm/issues/7211)
* **core:** fix double processing of JSON properties when reloading an entity ([514ed87](https://github.com/mikro-orm/mikro-orm/commit/514ed878247d50919ec4a9bb0d6fbb6ccbb624f1))
* **core:** preserve embeddable properties in `toPOJO` regardless of partial loading hints ([c27dbae](https://github.com/mikro-orm/mikro-orm/commit/c27dbae46310660f75107fbcbdd5547b395f5ac0))
* **core:** preserve function expression indexes through metadata cache round-trip ([#7229](https://github.com/mikro-orm/mikro-orm/issues/7229)) ([9ae8d20](https://github.com/mikro-orm/mikro-orm/commit/9ae8d203896c28aec008b9937d5515dc4cbd903b)), closes [#7238](https://github.com/mikro-orm/mikro-orm/issues/7238)
* **core:** use full hydration in `mergeData` for initialized entities ([5529308](https://github.com/mikro-orm/mikro-orm/commit/55293084872bdfd8e5241dedeeb0750b6f4d9394)), closes [#7205](https://github.com/mikro-orm/mikro-orm/issues/7205)
* **knex:** handle $not operator inside relation filters ([#7227](https://github.com/mikro-orm/mikro-orm/issues/7227)) ([d0dac2f](https://github.com/mikro-orm/mikro-orm/commit/d0dac2f1093ce0e87975ba7c67135299215ad6d6)), closes [#7226](https://github.com/mikro-orm/mikro-orm/issues/7226)
* **migrations:** delete snapshot file after `migration:down` ([dfcc8c6](https://github.com/mikro-orm/mikro-orm/commit/dfcc8c6177a21d292f48a1f4405b01336c2f6a92)), closes [#7210](https://github.com/mikro-orm/mikro-orm/issues/7210)
* **postgres:** fix phantom diffs for check constraints ([#7224](https://github.com/mikro-orm/mikro-orm/issues/7224)) ([103346c](https://github.com/mikro-orm/mikro-orm/commit/103346c4e14455509f26239031f2bd11682599cb))





## [6.6.7](https://github.com/mikro-orm/mikro-orm/compare/v6.6.6...v6.6.7) (2026-02-15)


### Bug Fixes

* **core:** do not propagate cursor related options to populate queries ([e6b9a6a](https://github.com/mikro-orm/mikro-orm/commit/e6b9a6a22efc860f8cb123713ca67b8c0ab8a180)), closes [#7148](https://github.com/mikro-orm/mikro-orm/issues/7148)
* **core:** ignore empty conditions produced by filters ([1ebbfb0](https://github.com/mikro-orm/mikro-orm/commit/1ebbfb0229b1ef3dfab918b1926c0e9e6034b1c2))
* guard prototype.toJSON against being called on prototype itself ([#7152](https://github.com/mikro-orm/mikro-orm/issues/7152)) ([fa5290e](https://github.com/mikro-orm/mikro-orm/commit/fa5290ed121b19b4c8e13d651e40b5aa5fba40bf)), closes [#7151](https://github.com/mikro-orm/mikro-orm/issues/7151)
* **migrations:** support emitting multiline queries ([fcf360a](https://github.com/mikro-orm/mikro-orm/commit/fcf360aa7e4f6e453444d0a1d076d0d8139d57e6)), closes [#7185](https://github.com/mikro-orm/mikro-orm/issues/7185)
* **schema:** do not ignore changes to entity level comments ([b421c9d](https://github.com/mikro-orm/mikro-orm/commit/b421c9d87e1b1486cd1583a2674f8f6646e88c3a)), closes [#7187](https://github.com/mikro-orm/mikro-orm/issues/7187)
* **sql:** always alias virtual properties in where query ([2f7492d](https://github.com/mikro-orm/mikro-orm/commit/2f7492d0eb6a4274047d262b9363c0842bb7c09c)), closes [#7196](https://github.com/mikro-orm/mikro-orm/issues/7196)
* **sql:** skip pagination subquery and force balanced strategy for virtual entities ([260a2e0](https://github.com/mikro-orm/mikro-orm/commit/260a2e02755cbfa2fdae2ed3ad50bf377abd66f9)), closes [#7195](https://github.com/mikro-orm/mikro-orm/issues/7195)


### Features

* **core:** add WHERE clause support to upsert via `onConflictWhere` option ([#7181](https://github.com/mikro-orm/mikro-orm/issues/7181)) ([9ed5ef5](https://github.com/mikro-orm/mikro-orm/commit/9ed5ef517d9efb914c6d29a623fe9408592626e9))





## [6.6.6](https://github.com/mikro-orm/mikro-orm/compare/v6.6.5...v6.6.6) (2026-01-30)


### Bug Fixes

* **core:** ensure column name conflicts in M:N are propagated to STI child entities ([5be76ae](https://github.com/mikro-orm/mikro-orm/commit/5be76ae21ccd05e161a74631288dbbd3c6f32401)), closes [#7123](https://github.com/mikro-orm/mikro-orm/issues/7123)
* **core:** ensure no collisions in polymorphic embeddables with shadowed properties ([b7707b4](https://github.com/mikro-orm/mikro-orm/commit/b7707b45d26a85d83bc9e394c10c84799152d7e8))
* **core:** fix result caching for custom types ([b0ed700](https://github.com/mikro-orm/mikro-orm/commit/b0ed700647ef31ddb1e0adb5a844f1c19093a6c9)), closes [#7112](https://github.com/mikro-orm/mikro-orm/issues/7112)
* **core:** respect `exclude` option on eager properties ([cb26a7e](https://github.com/mikro-orm/mikro-orm/commit/cb26a7e7ac0f8c3053ce51d17c4004bff9efd3c7))
* **core:** support schema parameter in formula query when using QB with partial loading ([30b37f7](https://github.com/mikro-orm/mikro-orm/commit/30b37f7dea9e8d3acfbd2744e97991411f15a960)), closes [#7102](https://github.com/mikro-orm/mikro-orm/issues/7102)
* **core:** use less strict `repository` option type to fix issues with `defineEntity` and cycles ([aeb1bb1](https://github.com/mikro-orm/mikro-orm/commit/aeb1bb1126202c21464aa8ce86e2419ef7ef39c7))






## [6.6.5](https://github.com/mikro-orm/mikro-orm/compare/v6.6.4...v6.6.5) (2026-01-21)


### Bug Fixes

* **core:** always check the database when querying by PK with filters ([bd44c82](https://github.com/mikro-orm/mikro-orm/commit/bd44c823cd2c03ee04a2d7483cf35c76042c594f)), closes [#7084](https://github.com/mikro-orm/mikro-orm/issues/7084)
* **core:** ensure `populate` hint won't include `undefined` for optional relations ([fede490](https://github.com/mikro-orm/mikro-orm/commit/fede490b499a86936ebf05a6c2c1faf7abb047d7))
* **core:** improve handling of deeply nested composite keys in `em.create` ([8caae8f](https://github.com/mikro-orm/mikro-orm/commit/8caae8f13a60529d53777fca9397d266c59922c0)), closes [#6894](https://github.com/mikro-orm/mikro-orm/issues/6894)
* **core:** normalize `populate` option in `Collection.matching()` for M:N relations ([#7091](https://github.com/mikro-orm/mikro-orm/issues/7091)) ([886772a](https://github.com/mikro-orm/mikro-orm/commit/886772a1901ebfd747f9edf86c1d7769733c0e2e))
* **core:** support overlapping properties with different field names in STI ([badbc00](https://github.com/mikro-orm/mikro-orm/commit/badbc00d1ebe5610b6c4729cacfe25ca8991cbc5)), closes [#5813](https://github.com/mikro-orm/mikro-orm/issues/5813)
* **sql:** fix populating M:N relations with `pivotEntity` that uses `mapToPk: true` ([0ab55fe](https://github.com/mikro-orm/mikro-orm/commit/0ab55fecba1e859ba8e9a59d62dd94258e99612e)), closes [#7107](https://github.com/mikro-orm/mikro-orm/issues/7107)


### Features

* **core:** improve formula callback to provide more information about the table and column mapping ([#7105](https://github.com/mikro-orm/mikro-orm/issues/7105)) ([059bf97](https://github.com/mikro-orm/mikro-orm/commit/059bf97f5c890a648a6d28858bfb45dfa803b38c)), closes [#7102](https://github.com/mikro-orm/mikro-orm/issues/7102)





## [6.6.4](https://github.com/mikro-orm/mikro-orm/compare/v6.6.3...v6.6.4) (2026-01-14)


### Bug Fixes

* **core:** do not convert custom types in `em.refresh` ([143a4ed](https://github.com/mikro-orm/mikro-orm/commit/143a4ed46896b764c48914ae77e7ea33959db8e4)), closes [#7073](https://github.com/mikro-orm/mikro-orm/issues/7073)
* **core:** fix applying filters on nested relation conditions ([2ec6474](https://github.com/mikro-orm/mikro-orm/commit/2ec64742ff3d62c8fa494f9de06f479a9c056dd4))
* **core:** fix processing filters on to-many relations ([4a55799](https://github.com/mikro-orm/mikro-orm/commit/4a55799079ca2ad175ad8aa252e9112cd23d3c8b))
* **core:** respect `orphanRemoval` on 1:1 relations when inverse side is a PK ([#7081](https://github.com/mikro-orm/mikro-orm/issues/7081)) ([ce4bfee](https://github.com/mikro-orm/mikro-orm/commit/ce4bfeeea3fd7ba18fb2cd0c5dbebc2bfa56eb11))
* **core:** support wildcard `wrap(e).populate()` hints on type level ([45224ee](https://github.com/mikro-orm/mikro-orm/commit/45224ee294a920c9cfe54ed719df6b4a8023e0ef))
* **mongo:** fix field name conversion when querying object embedded entities ([3ea8193](https://github.com/mikro-orm/mikro-orm/commit/3ea819360d466b3dab98047666d505036b066c24))
* **postres:** fix casting of object embedded relation properties ([6095889](https://github.com/mikro-orm/mikro-orm/commit/6095889cc74bfaf9153cc03786adc2fd3e5da6e1))





## [6.6.3](https://github.com/mikro-orm/mikro-orm/compare/v6.6.2...v6.6.3) (2026-01-04)


### Bug Fixes

* **core:** do not connect to database when calling `orm.close()` ([79cabd7](https://github.com/mikro-orm/mikro-orm/commit/79cabd788a69335ed05178a39218c592d400de38)), closes [#7041](https://github.com/mikro-orm/mikro-orm/issues/7041)
* **core:** don't reset entity identifiers when using `assign` on entity references ([#7048](https://github.com/mikro-orm/mikro-orm/issues/7048)) ([ca5d9b8](https://github.com/mikro-orm/mikro-orm/commit/ca5d9b8df3f26bd5d1dfc62e17274b0cbfc827b7))
* **core:** handle custom types properly in `em.refresh` ([#7061](https://github.com/mikro-orm/mikro-orm/issues/7061)) ([7dc5d7d](https://github.com/mikro-orm/mikro-orm/commit/7dc5d7d9bf9d30959f58887fed110f2da2300598))
* **defineEntity:** avoid circular type inference in meta ([#7039](https://github.com/mikro-orm/mikro-orm/issues/7039)) ([a18e63d](https://github.com/mikro-orm/mikro-orm/commit/a18e63d633595bdaee91fbb59ad3ad93f2cb5992))
* **query-builder:** do not reset schema when creating subquery for collection operators ([4f4ea6d](https://github.com/mikro-orm/mikro-orm/commit/4f4ea6d447ea8ab613fe3ea29e0aa74e45a64932)), closes [#7053](https://github.com/mikro-orm/mikro-orm/issues/7053)
* **schema:** ensure `SchemaGenerator` respects `skipTables` option when diffing a schema ([#7040](https://github.com/mikro-orm/mikro-orm/issues/7040)) ([40fa85a](https://github.com/mikro-orm/mikro-orm/commit/40fa85ab9f8b9d7d8f2316b74a0c076e0a84a3f9))





## [6.6.2](https://github.com/mikro-orm/mikro-orm/compare/v6.6.1...v6.6.2) (2025-12-07)


### Bug Fixes

* **core:** deprecate some EM and MikroORM methods ([551b1df](https://github.com/mikro-orm/mikro-orm/commit/551b1df61f816af45c5adc0841dea0c481f4765d))
* **core:** fix joining embedded entity with virtual property ([2a76b1d](https://github.com/mikro-orm/mikro-orm/commit/2a76b1da7cb641659c340fd4c121ec90da94d925)), closes [#7023](https://github.com/mikro-orm/mikro-orm/issues/7023)
* **core:** handle `BigInt` in `Date` hydration ([#7003](https://github.com/mikro-orm/mikro-orm/issues/7003)) ([236b429](https://github.com/mikro-orm/mikro-orm/commit/236b429d07869871d5436d6c841ad45d985b3538)), closes [#7002](https://github.com/mikro-orm/mikro-orm/issues/7002)


### Features

* **core:** use upsert when adding items to not initialized M:N collections ([#7019](https://github.com/mikro-orm/mikro-orm/issues/7019)) ([268f378](https://github.com/mikro-orm/mikro-orm/commit/268f3789110b83c8b59e321f55e55fa937ade925)), closes [#6625](https://github.com/mikro-orm/mikro-orm/issues/6625)


### Performance Improvements

* **core:** store subscribers in `Set` to deduplicate them by identity ([#7010](https://github.com/mikro-orm/mikro-orm/issues/7010)) ([a41c498](https://github.com/mikro-orm/mikro-orm/commit/a41c49884c8c958acb3d4576d0f301ed0d5c38bf)), closes [#7009](https://github.com/mikro-orm/mikro-orm/issues/7009)





## [6.6.1](https://github.com/mikro-orm/mikro-orm/compare/v6.6.0...v6.6.1) (2025-11-25)


### Bug Fixes

* **core:** try to infer property types regardless of `inferDefaultValues` option ([98eef5e](https://github.com/mikro-orm/mikro-orm/commit/98eef5e58b132d10166bd59d5dd7622aecde2090))
* **mongo:** fix processing of nested lazy scalar properties ([94927c6](https://github.com/mikro-orm/mikro-orm/commit/94927c6f0826db7a5a1584adfe8a72266a0f1d62)), closes [#6994](https://github.com/mikro-orm/mikro-orm/issues/6994)
* **mongo:** respect property `fieldName` on index creation ([#6979](https://github.com/mikro-orm/mikro-orm/issues/6979)) ([44998c0](https://github.com/mikro-orm/mikro-orm/commit/44998c0f6804b7a86a336a8fa69b69b1096bcd77)), closes [#6978](https://github.com/mikro-orm/mikro-orm/issues/6978)
* **mysql:** ensure raw values are rehydrated after flush ([9a86383](https://github.com/mikro-orm/mikro-orm/commit/9a863836f50eceacf12cdbe83b30da522b43592d)), closes [#6968](https://github.com/mikro-orm/mikro-orm/issues/6968)
* **query-builder:** do not require transaction when for `LockMode.NONE` ([6c2a4b6](https://github.com/mikro-orm/mikro-orm/commit/6c2a4b69a5f4fe030b646d821a84809c589bd62a)), closes [#6969](https://github.com/mikro-orm/mikro-orm/issues/6969)


### Performance Improvements

* **core:** simplify processing of scalars that use simple ORM provided type classes ([15d7e74](https://github.com/mikro-orm/mikro-orm/commit/15d7e748906370f834a8a8419027bf7237e50b57))





# [6.6.0](https://github.com/mikro-orm/mikro-orm/compare/v6.5.9...v6.6.0) (2025-11-11)


### Bug Fixes

* **core:** do not ignore updating the whole inlined embedded property to `null` ([d0913f1](https://github.com/mikro-orm/mikro-orm/commit/d0913f1962059e5b38680a0b2b64814fd5d4e878)), closes [#6966](https://github.com/mikro-orm/mikro-orm/issues/6966)
* **core:** ensure base properties in STI entities won't be ignored when overridden in one child ([b31ffec](https://github.com/mikro-orm/mikro-orm/commit/b31ffec52b06f69b6c623242c0ba1533d9fedbce)), closes [#6957](https://github.com/mikro-orm/mikro-orm/issues/6957)
* **core:** ensure original entity data are in correct shape after merging ([7a30cca](https://github.com/mikro-orm/mikro-orm/commit/7a30ccac3649539798d15792955afe1e96f835f4)), closes [#6951](https://github.com/mikro-orm/mikro-orm/issues/6951)
* **core:** rehydrate nullable to-one properties that were discarded via filters with select-in strategy ([3d58538](https://github.com/mikro-orm/mikro-orm/commit/3d585387a303e89ea34217fe4878dff9e91ffb87)), closes [#6460](https://github.com/mikro-orm/mikro-orm/issues/6460)
* **core:** support falsy values in scalar references ([#6942](https://github.com/mikro-orm/mikro-orm/issues/6942)) ([a02c2a8](https://github.com/mikro-orm/mikro-orm/commit/a02c2a881a48e3ab39b02f60fb64d382ce771717))
* **core:** support type detection on classes with dots in their names like `Temporal.Instant` ([8cca4a8](https://github.com/mikro-orm/mikro-orm/commit/8cca4a878b681af40d6e8929ae664bc833e61b0b)), closes [#6953](https://github.com/mikro-orm/mikro-orm/issues/6953)
* **postgres:** allow executing schema queries via knex in migrations ([5196f24](https://github.com/mikro-orm/mikro-orm/commit/5196f24aae3e6efff7539a031c9741cf9bb38f4b)), closes [#6949](https://github.com/mikro-orm/mikro-orm/issues/6949)
* **reflection:** support string literal properties ([#6960](https://github.com/mikro-orm/mikro-orm/issues/6960)) ([148ac75](https://github.com/mikro-orm/mikro-orm/commit/148ac750b56c7392582cd040711fa152bef77918))


### Features

* **core:** allow control over relation filters in entity definition ([#6959](https://github.com/mikro-orm/mikro-orm/issues/6959)) ([28a7e44](https://github.com/mikro-orm/mikro-orm/commit/28a7e4416796ad6b49ee3a6cd5d8cee4b11f5f1b)), closes [#6457](https://github.com/mikro-orm/mikro-orm/issues/6457)
* **core:** allow defining filters on nullable relations as strict ([#6952](https://github.com/mikro-orm/mikro-orm/issues/6952)) ([1dae6cf](https://github.com/mikro-orm/mikro-orm/commit/1dae6cf6b4e0a5e15b6760d80239261547493699)), closes [#6784](https://github.com/mikro-orm/mikro-orm/issues/6784) [#6943](https://github.com/mikro-orm/mikro-orm/issues/6943) [#6784](https://github.com/mikro-orm/mikro-orm/issues/6784)
* **core:** allow disabling filters on relations ([7798e57](https://github.com/mikro-orm/mikro-orm/commit/7798e575700498bda51a15354eddccbf39b3213a)), closes [#6457](https://github.com/mikro-orm/mikro-orm/issues/6457)
* **core:** support private properties with get/set accessors ([#6967](https://github.com/mikro-orm/mikro-orm/issues/6967)) ([659ca93](https://github.com/mikro-orm/mikro-orm/commit/659ca936487d5d060ed07d16f1fb4d6cac3eb5fe)), closes [#6932](https://github.com/mikro-orm/mikro-orm/issues/6932)
* **entity-generator:** allow generating enums as type or JS dictionary ([#6956](https://github.com/mikro-orm/mikro-orm/issues/6956)) ([ccf24df](https://github.com/mikro-orm/mikro-orm/commit/ccf24df60609775d34dd25cddd0ddb79ffde884b)), closes [#6457](https://github.com/mikro-orm/mikro-orm/issues/6457)
* **entity-generator:** support generating `defineEntity()` definitions ([#6954](https://github.com/mikro-orm/mikro-orm/issues/6954)) ([d523f13](https://github.com/mikro-orm/mikro-orm/commit/d523f138060b3e70646c86a5a1724cabcba430a4))
* **entity-generator:** support native postgres enums ([#6958](https://github.com/mikro-orm/mikro-orm/issues/6958)) ([746e4bf](https://github.com/mikro-orm/mikro-orm/commit/746e4bf547f8ff7bf69985bfa74cd2eaae5e03e6))
* **knex:** reexport `raw` helper that supports `QueryBuilder` and `Knex.QueryBuilder` ([#6955](https://github.com/mikro-orm/mikro-orm/issues/6955)) ([897cc7f](https://github.com/mikro-orm/mikro-orm/commit/897cc7f831157e894f9f957ceb04770f71b614e6)), closes [#6751](https://github.com/mikro-orm/mikro-orm/issues/6751) [#6782](https://github.com/mikro-orm/mikro-orm/issues/6782)
* **postgres:** skip left joined relations from pessimistic locks automatically ([ffb71a1](https://github.com/mikro-orm/mikro-orm/commit/ffb71a1237924163f979128c528efbb1b6e786a9)), closes [#6412](https://github.com/mikro-orm/mikro-orm/issues/6412)





## [6.5.9](https://github.com/mikro-orm/mikro-orm/compare/v6.5.8...v6.5.9) (2025-10-23)


### Bug Fixes

* **core:** add some missing options to `defineEntity` relation builders ([#6922](https://github.com/mikro-orm/mikro-orm/issues/6922)) ([3bedcca](https://github.com/mikro-orm/mikro-orm/commit/3bedccac95ac194100ae1187bfdba0e0001b115d))
* **core:** ensure correct state of custom typed data after merging to existing results ([5907da0](https://github.com/mikro-orm/mikro-orm/commit/5907da000253ea9c94ff53cdc213c82683538721)), closes [#6926](https://github.com/mikro-orm/mikro-orm/issues/6926)
* **core:** fix extra updates caused by `em.refresh` ([3d12a8b](https://github.com/mikro-orm/mikro-orm/commit/3d12a8b97a83797bb8de6818a4f49b2fb40aef1f)), closes [#6940](https://github.com/mikro-orm/mikro-orm/issues/6940)
* **core:** support auto-discovery of relation targets with `defineEntity` ([a93f2e0](https://github.com/mikro-orm/mikro-orm/commit/a93f2e0e5b3371851b736baa1369305ff6475e89))
* **core:** support custom classes in `defineEntity` relation property builders ([8a03eca](https://github.com/mikro-orm/mikro-orm/commit/8a03ecabe4a899a2b288b65f62b7e0bb14dc635c))
* **core:** update `extends` type in `defineEntity` and `EntitySchema` ([#6936](https://github.com/mikro-orm/mikro-orm/issues/6936)) ([589d0f3](https://github.com/mikro-orm/mikro-orm/commit/589d0f302fb7fa32bd813315672e6d12ff50c912))
* **postgres:** do not create non-autoincrement simple PKs twice ([89e139e](https://github.com/mikro-orm/mikro-orm/commit/89e139ee3a28a4f2ced1c11098341881b7b8849e))





## [6.5.8](https://github.com/mikro-orm/mikro-orm/compare/v6.5.7...v6.5.8) (2025-10-13)


### Bug Fixes

* **core:** don't skip diffing of non-hydrated properties ([4a46bd8](https://github.com/mikro-orm/mikro-orm/commit/4a46bd824a4affd857cd1a4cb9e2ca91c9630bcc)), closes [#6918](https://github.com/mikro-orm/mikro-orm/issues/6918)
* **core:** enhance `mapToPk()` and remove default `ref: true` in `defineEntity` helper ([#6919](https://github.com/mikro-orm/mikro-orm/issues/6919)) ([f0d4e8e](https://github.com/mikro-orm/mikro-orm/commit/f0d4e8e07f1a0a872643275ccf6b846dd52bf17f))
* **core:** improve auto flush detection for STI base classes ([da5e993](https://github.com/mikro-orm/mikro-orm/commit/da5e993d534d22f14794e10b4228fe2cf03fb6fb))
* **core:** rework support for partial loading of embedded properties ([29091aa](https://github.com/mikro-orm/mikro-orm/commit/29091aa29076f2bc3fe0a4d2d362ce5c3cdde578)), closes [#6907](https://github.com/mikro-orm/mikro-orm/issues/6907)
* **core:** support class-based entity definitions with `defineEntity` ([#6920](https://github.com/mikro-orm/mikro-orm/issues/6920)) ([aa7295e](https://github.com/mikro-orm/mikro-orm/commit/aa7295e423da79d6b385b59fea9fbb75d20e933d)), closes [/github.com/mikro-orm/mikro-orm/discussions/6865#discussioncomment-14465227](https://github.com//github.com/mikro-orm/mikro-orm/discussions/6865/issues/discussioncomment-14465227)
* **mongo:** support indexes on JSON properties ([a9edc05](https://github.com/mikro-orm/mikro-orm/commit/a9edc05e92783919bd3c867314670271c25ef089)), closes [#6899](https://github.com/mikro-orm/mikro-orm/issues/6899)
* **mongo:** support upsert with nested `onConflictFields` on JSON properties ([4eab82e](https://github.com/mikro-orm/mikro-orm/commit/4eab82e63c8bcd04835ba6cfa5de69c935cb17d4)), closes [#6900](https://github.com/mikro-orm/mikro-orm/issues/6900)
* **query-builder:** do not ignore nested joins inside nested joins ([a37d6fa](https://github.com/mikro-orm/mikro-orm/commit/a37d6fad0a952543c0354021c7d3c57d63877e34))
* **schema:** fix down migrations with `createForeignKeyConstraint` property option ([23e898b](https://github.com/mikro-orm/mikro-orm/commit/23e898b8fdc88cca0ba3a5f49744babc61df5f0c)), closes [#6903](https://github.com/mikro-orm/mikro-orm/issues/6903)
* **schema:** support raw fragments in check constraint expressions ([ff360b0](https://github.com/mikro-orm/mikro-orm/commit/ff360b0b3dc83c1b63b38d2fa2e818aa351e6005)), closes [#6914](https://github.com/mikro-orm/mikro-orm/issues/6914)


### Features

* **core:** improve type-level support for composite keys with `defineEntity` helper  ([#6912](https://github.com/mikro-orm/mikro-orm/issues/6912)) ([2d39dd0](https://github.com/mikro-orm/mikro-orm/commit/2d39dd012280209fed7fe9b728903a5225547220))





## [6.5.7](https://github.com/mikro-orm/mikro-orm/compare/v6.5.6...v6.5.7) (2025-10-06)


### Bug Fixes

* **core:** enhance branded type definitions for `Opt`, `Hidden`, `Config` and `RequiredNullable` ([#6884](https://github.com/mikro-orm/mikro-orm/issues/6884)) ([6ce418d](https://github.com/mikro-orm/mikro-orm/commit/6ce418d0e9a83f6e40939a5f41ff67850f43e28f))
* **core:** ensure nullable ScalarReference properties are loaded as initialized ScalarReference instances ([#6902](https://github.com/mikro-orm/mikro-orm/issues/6902)) ([51feb3b](https://github.com/mikro-orm/mikro-orm/commit/51feb3b67ce05640ca7fa3b12133597b1834b1f8)), closes [#6885](https://github.com/mikro-orm/mikro-orm/issues/6885)
* **core:** mark `autoincrement` properties with `Opt` type in `defineEntity` helper ([#6910](https://github.com/mikro-orm/mikro-orm/issues/6910)) ([e2a8ed4](https://github.com/mikro-orm/mikro-orm/commit/e2a8ed44dce368b97defd78e4b532b4932c045c5))
* **core:** prefer `id` property over `uuid` property for default PK inference ([7a9c834](https://github.com/mikro-orm/mikro-orm/commit/7a9c834c64597730dad7193a494de6c0ef218d05)), closes [#6865](https://github.com/mikro-orm/mikro-orm/issues/6865)
* **core:** skip entity validation when propagating to upper context in `em.transactional` ([a3941a1](https://github.com/mikro-orm/mikro-orm/commit/a3941a1cb84adbbf9874e4520b4eeb9d8aa042be)), closes [#6895](https://github.com/mikro-orm/mikro-orm/issues/6895)
* **query-builder:** expand embeddable fields on select ([#6896](https://github.com/mikro-orm/mikro-orm/issues/6896)) ([6b76f60](https://github.com/mikro-orm/mikro-orm/commit/6b76f60dd954cdab75115be962eb13af5726524a))
* **query-builder:** support embedded fields in join conditions ([#6897](https://github.com/mikro-orm/mikro-orm/issues/6897)) ([409e0ef](https://github.com/mikro-orm/mikro-orm/commit/409e0ef058bee33fd1082394d22eec269ab84768)), closes [#6883](https://github.com/mikro-orm/mikro-orm/issues/6883)


### Features

* **mongo:** implement optimistic locking support for version properties ([#6887](https://github.com/mikro-orm/mikro-orm/issues/6887)) ([591fb43](https://github.com/mikro-orm/mikro-orm/commit/591fb43cf9ef420015e742ef735b81e7b218a062)), closes [#3612](https://github.com/mikro-orm/mikro-orm/issues/3612) [mikro-orm/mikro-orm#3612](https://github.com/mikro-orm/mikro-orm/issues/3612)


### Performance Improvements

* optimize merging of entities to upper context after `em.transactional` ([36bdc43](https://github.com/mikro-orm/mikro-orm/commit/36bdc43772d06635f0db94296ad47241e40aa63d)), closes [#6905](https://github.com/mikro-orm/mikro-orm/issues/6905)
* optimize merging of entities to upper context after `em.transactional` ([b29e88c](https://github.com/mikro-orm/mikro-orm/commit/b29e88cbd527ee8e2c08cb5d32199dd9c9615d8f)), closes [#6890](https://github.com/mikro-orm/mikro-orm/issues/6890)
* optimize merging of entities to upper context after `em.transactional` when it's empty ([b7751d5](https://github.com/mikro-orm/mikro-orm/commit/b7751d55abf5bd2ca421545dc81d8cab33e38b12)), closes [#6890](https://github.com/mikro-orm/mikro-orm/issues/6890)





## [6.5.6](https://github.com/mikro-orm/mikro-orm/compare/v6.5.5...v6.5.6) (2025-09-25)


### Bug Fixes

* **core:** account for nullability when applying default value ([#6880](https://github.com/mikro-orm/mikro-orm/issues/6880)) ([9763275](https://github.com/mikro-orm/mikro-orm/commit/976327510e61a749f9c732bb763055322d4f0dd5)), closes [#6879](https://github.com/mikro-orm/mikro-orm/issues/6879)
* **core:** enhance type of bigint, array, decimal properties when using `defineEntity` helper ([#6873](https://github.com/mikro-orm/mikro-orm/issues/6873)) ([42e7df1](https://github.com/mikro-orm/mikro-orm/commit/42e7df147dc1134cd9a52e8d953094df1d41b22a)), closes [/github.com/mikro-orm/mikro-orm/discussions/6865#discussioncomment-14483413](https://github.com//github.com/mikro-orm/mikro-orm/discussions/6865/issues/discussioncomment-14483413)
* **core:** ensure `em.refresh` will refresh detached entities too ([c156e30](https://github.com/mikro-orm/mikro-orm/commit/c156e306449968ed4a94306dfe8b4270172e92b8)), closes [#6867](https://github.com/mikro-orm/mikro-orm/issues/6867)
* **core:** prevent stack overflow errors when populating relations on lots of entities with select-in strategy ([#6874](https://github.com/mikro-orm/mikro-orm/issues/6874)) ([d5c23c7](https://github.com/mikro-orm/mikro-orm/commit/d5c23c7d1c78f3b1fd834f2d9c2a0d764bd29cb3))


### Features

* **core:** allow sha256 hashing in `FileCacheAdapter` ([#6866](https://github.com/mikro-orm/mikro-orm/issues/6866)) ([21d364d](https://github.com/mikro-orm/mikro-orm/commit/21d364d5b1af58498ee967c7e8d2ecbfee16bae7))
* **schema:** add `skipTables` and `skipColumns` options to schema generator ([#6870](https://github.com/mikro-orm/mikro-orm/issues/6870)) ([5937ab6](https://github.com/mikro-orm/mikro-orm/commit/5937ab695d781f347fee67ddc5708ff4b5c46bac)), closes [#5346](https://github.com/mikro-orm/mikro-orm/issues/5346)





## [6.5.5](https://github.com/mikro-orm/mikro-orm/compare/v6.5.4...v6.5.5) (2025-09-21)


### Bug Fixes

* **core:** add missing `IncludeCount` type argument to `repo.findByCursor()` ([34c9630](https://github.com/mikro-orm/mikro-orm/commit/34c963086e37c059ec9d2ece1fe988bfbeca2967))
* **core:** correctly diff nullable properties between undefined and null ([#6864](https://github.com/mikro-orm/mikro-orm/issues/6864)) ([c30d1c9](https://github.com/mikro-orm/mikro-orm/commit/c30d1c9ffa6c133e99f411ba18d43d53dbb9fc5e))
* **core:** skip mapping undeclared columns that match a different property name ([#6860](https://github.com/mikro-orm/mikro-orm/issues/6860)) ([b29527e](https://github.com/mikro-orm/mikro-orm/commit/b29527eb3ae7a9fe7a2a1a31f7fccbf9c9f4a7cd)), closes [#6861](https://github.com/mikro-orm/mikro-orm/issues/6861)
* **schema:** improve diffing of generated columns ([9a59ba6](https://github.com/mikro-orm/mikro-orm/commit/9a59ba68c08514db22a2e86fe282a6546b71d1ae)), closes [#6858](https://github.com/mikro-orm/mikro-orm/issues/6858)





## [6.5.4](https://github.com/mikro-orm/mikro-orm/compare/v6.5.3...v6.5.4) (2025-09-17)


### Bug Fixes

* **core:** initialize collection properties after flushing an entity reference ([83ca9c1](https://github.com/mikro-orm/mikro-orm/commit/83ca9c14cc4fd443b45ea40f1945c5a249336747)), closes [#6855](https://github.com/mikro-orm/mikro-orm/issues/6855)
* **core:** support inference of default value from property initializer with `ref()` ([56e441d](https://github.com/mikro-orm/mikro-orm/commit/56e441dbfe2978c1497fc067ccb3409fabc5a4b7)), closes [#6853](https://github.com/mikro-orm/mikro-orm/issues/6853)
* **query-builder:** fix aliasing of 1:1 inverse side when used in a filter nested inside M:N relation ([61969f6](https://github.com/mikro-orm/mikro-orm/commit/61969f6769513f017c245a7a28c8b9ec2cfd6b51)), closes [#6851](https://github.com/mikro-orm/mikro-orm/issues/6851)





## [6.5.3](https://github.com/mikro-orm/mikro-orm/compare/v6.5.2...v6.5.3) (2025-09-13)


### Bug Fixes

* **core:** align implementation of filters in `em.find` and `em.count` ([ead5074](https://github.com/mikro-orm/mikro-orm/commit/ead5074f0ac9fa5febc81ea8861db6374dba3209)), closes [#6823](https://github.com/mikro-orm/mikro-orm/issues/6823)
* **core:** export `RequiredNullable` from `@mikro-orm/core` ([#6836](https://github.com/mikro-orm/mikro-orm/issues/6836)) ([961ee74](https://github.com/mikro-orm/mikro-orm/commit/961ee74b4a7a8bff1c744e63abf0c5c1141afed6))
* **core:** fix propagation from `em.transactional` with composite custom type PK ([0b82f43](https://github.com/mikro-orm/mikro-orm/commit/0b82f43b9fee50c749769de5766cebf7d7ffcba3)), closes [#6825](https://github.com/mikro-orm/mikro-orm/issues/6825)
* **core:** include hidden properties when refreshing via `em.refresh()` ([9a7bbc3](https://github.com/mikro-orm/mikro-orm/commit/9a7bbc3b2a8d9e03972f69c419edc0dffe2b1f0c)), closes [#6828](https://github.com/mikro-orm/mikro-orm/issues/6828)
* **query-builder:** properly wrap composite keys in join conditions ([#6831](https://github.com/mikro-orm/mikro-orm/issues/6831)) ([b720ca5](https://github.com/mikro-orm/mikro-orm/commit/b720ca53c247ec27570ad56278ab11e4a57d763e)), closes [#6830](https://github.com/mikro-orm/mikro-orm/issues/6830)
* **query-builder:** skip branching on to-one joins ([#6826](https://github.com/mikro-orm/mikro-orm/issues/6826)) ([65812c4](https://github.com/mikro-orm/mikro-orm/commit/65812c4db887086ebb78022490de73028379c073)), closes [#6824](https://github.com/mikro-orm/mikro-orm/issues/6824)





## [6.5.2](https://github.com/mikro-orm/mikro-orm/compare/v6.5.1...v6.5.2) (2025-09-02)


### Bug Fixes

* **core:** process owning sides of M:N relations in `em.assign` with `onlyOwnProperties` ([#6822](https://github.com/mikro-orm/mikro-orm/issues/6822)) ([099869f](https://github.com/mikro-orm/mikro-orm/commit/099869fea507d20a0b45c3abf31e592c2d348eac)), closes [#6813](https://github.com/mikro-orm/mikro-orm/issues/6813)
* **migrations:** improve extraction of Migration class ([2dacc4b](https://github.com/mikro-orm/mikro-orm/commit/2dacc4b8de84ccd0500b8819098d190592f9fbc2)), closes [#6817](https://github.com/mikro-orm/mikro-orm/issues/6817)
* **query-builder:** fix aliasing of conditions targeting a nested composite FK ([b159342](https://github.com/mikro-orm/mikro-orm/commit/b159342a90718148e5a36f80917402d9e99c5746)), closes [#6819](https://github.com/mikro-orm/mikro-orm/issues/6819)
* **query-builder:** fix join conditions targeting a composite FK ([3f88e9b](https://github.com/mikro-orm/mikro-orm/commit/3f88e9b278291e18ef6a116b413848714bdf5a94)), closes [#6819](https://github.com/mikro-orm/mikro-orm/issues/6819)
* **query-builder:** fix processing deeply nested joins ([d033729](https://github.com/mikro-orm/mikro-orm/commit/d0337298cd1e3bdadd7b81fc7913708ef1f4ab78)), closes [#6818](https://github.com/mikro-orm/mikro-orm/issues/6818)
* **query-builder:** hydrate lazy properties regardless of populate hint ([8b45281](https://github.com/mikro-orm/mikro-orm/commit/8b452814408fcd28b9a190baa9d3a7cdc98bd676))





## [6.5.1](https://github.com/mikro-orm/mikro-orm/compare/v6.5.0...v6.5.1) (2025-08-27)

* **core:** add `indexName` argument to index expression callback ([b77c90f](https://github.com/mikro-orm/mikro-orm/commit/b77c90ff80f04217ac1712ce98aef9633cdcbf4f))


# [6.5.0](https://github.com/mikro-orm/mikro-orm/compare/v6.4.16...v6.5.0) (2025-08-27)


### Bug Fixes

* **core:** allow querying embeddables for `null` values via collection operators ([d7b25a7](https://github.com/mikro-orm/mikro-orm/commit/d7b25a70f9b7b8d231906abed634e5a15f4a8d55)), closes [#6736](https://github.com/mikro-orm/mikro-orm/issues/6736)
* **core:** do not fail version mismatch checks when getting the current version fails ([086d767](https://github.com/mikro-orm/mikro-orm/commit/086d7676cc72cae1d1f5686dfcafa55a4caadb8d)), closes [#6765](https://github.com/mikro-orm/mikro-orm/issues/6765)
* **core:** do not propagate changes to collections when partially loaded ([7068b35](https://github.com/mikro-orm/mikro-orm/commit/7068b352b77938b002d5c53c6316b16a70df112d)), closes [#6732](https://github.com/mikro-orm/mikro-orm/issues/6732) [#6734](https://github.com/mikro-orm/mikro-orm/issues/6734)
* **core:** ensure `em.transactional` context propagation won't result in breaking identity map ([2b608fc](https://github.com/mikro-orm/mikro-orm/commit/2b608fc3c994ee179ab5363576fee0bf99bd028f)), closes [#6764](https://github.com/mikro-orm/mikro-orm/issues/6764)
* **core:** ensure correct runtime value of `decimal` and `float` properties ([#6807](https://github.com/mikro-orm/mikro-orm/issues/6807)) ([7cd8b1c](https://github.com/mikro-orm/mikro-orm/commit/7cd8b1ce34e83e30381fc50e49b88db1f5894841)), closes [#6806](https://github.com/mikro-orm/mikro-orm/issues/6806) [#6806](https://github.com/mikro-orm/mikro-orm/issues/6806)
* **core:** fix extra updates after `em.refresh` on nested entities with embeddables ([640985c](https://github.com/mikro-orm/mikro-orm/commit/640985ce33cb3c09387715598ba0329ea9f44a39)), closes [#6705](https://github.com/mikro-orm/mikro-orm/issues/6705)
* **core:** fix fetching of autoincrement PK when upserting without a unique value ([0dccac7](https://github.com/mikro-orm/mikro-orm/commit/0dccac7d5864ccb0ecec5e03ebf60ddd37dc1e62)), closes [#6755](https://github.com/mikro-orm/mikro-orm/issues/6755)
* **core:** fix hydration with select-in strategy and PKs with custom types ([#6808](https://github.com/mikro-orm/mikro-orm/issues/6808)) ([4770462](https://github.com/mikro-orm/mikro-orm/commit/477046203212109b9c76e5745a66fd73ffb8eef7)), closes [#6726](https://github.com/mikro-orm/mikro-orm/issues/6726)
* **core:** fix querying by a nested FK as PK ([c2c5bfd](https://github.com/mikro-orm/mikro-orm/commit/c2c5bfd91d29594b26b8d620b57e34b0a655a57f))
* **core:** hydrate persisted getters without setters unless explicitly disabled ([459329a](https://github.com/mikro-orm/mikro-orm/commit/459329abb05925b3d124eeba57056266f78d86e5)), closes [#6723](https://github.com/mikro-orm/mikro-orm/issues/6723)
* **core:** ignore properties with `hydrate: false` from change tracking ([4a6fb9b](https://github.com/mikro-orm/mikro-orm/commit/4a6fb9bc80c13340b4fa32ee51eec63453fa916d)), closes [#6723](https://github.com/mikro-orm/mikro-orm/issues/6723)
* **core:** improve detection of empty flush ([6debac9](https://github.com/mikro-orm/mikro-orm/commit/6debac94b2176f905917e554e2af4fc220a5e7c7))
* **core:** respect joined filters in `em.count` ([323ffef](https://github.com/mikro-orm/mikro-orm/commit/323ffeffd2787726b9dcae3c74ce4b3721d9d75b)), closes [#6666](https://github.com/mikro-orm/mikro-orm/issues/6666)
* **core:** respect logger context in queries from `flush` and others ([#6777](https://github.com/mikro-orm/mikro-orm/issues/6777)) ([083a1ee](https://github.com/mikro-orm/mikro-orm/commit/083a1eec70c065c49023d10363d976662e1daf4a)), closes [#6776](https://github.com/mikro-orm/mikro-orm/issues/6776)
* **core:** support cursor based pagination with `ScalarReference` properties ([84d20b1](https://github.com/mikro-orm/mikro-orm/commit/84d20b1335b9a563045ce91c24199214cb73f3c4)), closes [#6793](https://github.com/mikro-orm/mikro-orm/issues/6793)
* **core:** use `default` for missing values in multi insert for custom types ([eae635f](https://github.com/mikro-orm/mikro-orm/commit/eae635f7ff798c34d16985494b53e836dd893945)), closes [#6727](https://github.com/mikro-orm/mikro-orm/issues/6727)
* **postgres:** quote string array values with `''` instead of `\'` ([4bc1c9e](https://github.com/mikro-orm/mikro-orm/commit/4bc1c9e01d7b20f74650d3a0d4bd586ef467f5bf))
* **postgres:** support `primary key` with generated identity columns ([382d5b3](https://github.com/mikro-orm/mikro-orm/commit/382d5b30c3a5d789342d9df7256b91460d156e5c)), closes [#6693](https://github.com/mikro-orm/mikro-orm/issues/6693)
* **query-builder:** fix `qb.leftJoinAndSelect` with a subquery on M:N relations ([aa52abb](https://github.com/mikro-orm/mikro-orm/commit/aa52abbfa029006069051e8e85982e172eb234a7))
* **query-builder:** fix hydrating 1:1 inverse side via joined strategy ([d48359c](https://github.com/mikro-orm/mikro-orm/commit/d48359cb946ef0e9e84ad27920a11873f9b3aa08))
* **query-builder:** support group operators inside join conditions ([#6796](https://github.com/mikro-orm/mikro-orm/issues/6796)) ([efe5a56](https://github.com/mikro-orm/mikro-orm/commit/efe5a568c6a32fb6f1d50744d5d763b4a8026b63)), closes [#6795](https://github.com/mikro-orm/mikro-orm/issues/6795)
* **reflection:** unwrap `runtimeType` to support correct hydration of scalar references ([ff6a7ae](https://github.com/mikro-orm/mikro-orm/commit/ff6a7ae96d4ec7ec5517c25b72a0d40bf6acce20)), closes [#5557](https://github.com/mikro-orm/mikro-orm/issues/5557)
* **reflection:** unwrap `ScalarRef<T>` and `EntityRef<T>` type ([6b1a349](https://github.com/mikro-orm/mikro-orm/commit/6b1a3494780f55130d4240109cba8e7af4131c89)), closes [#5557](https://github.com/mikro-orm/mikro-orm/issues/5557)
* **schema:** properly handle array defaults in mysql ([#6703](https://github.com/mikro-orm/mikro-orm/issues/6703)) ([534193c](https://github.com/mikro-orm/mikro-orm/commit/534193c327b2721ffae1703ddd259eb0a3a2cbe4)), closes [#6688](https://github.com/mikro-orm/mikro-orm/issues/6688)
* **sql:** correctly handle lazy scalar properties with custom types ([#6715](https://github.com/mikro-orm/mikro-orm/issues/6715)) ([c8add75](https://github.com/mikro-orm/mikro-orm/commit/c8add75959e45d93bb2d5ce6e631091523b5b780))
* **sql:** fix computing `order by` clause when ordering by a not populated relation ([b8a7984](https://github.com/mikro-orm/mikro-orm/commit/b8a7984f5c2175dae3ebfa272cd97fa24a626256)), closes [#6757](https://github.com/mikro-orm/mikro-orm/issues/6757)


### Features

* **core:** add `balanced` loading strategy ([#6787](https://github.com/mikro-orm/mikro-orm/issues/6787)) ([a7bff86](https://github.com/mikro-orm/mikro-orm/commit/a7bff8682c09e49a5baecc92d4cdc09ee2aad932)), closes [#6129](https://github.com/mikro-orm/mikro-orm/issues/6129)
* **core:** add `loadOrFail` to `ScalarReference` wrapper ([#6716](https://github.com/mikro-orm/mikro-orm/issues/6716)) ([dcff19f](https://github.com/mikro-orm/mikro-orm/commit/dcff19f4651b3f7eeacb393048951fc7726fa2bb))
* **core:** add `RequiredNullable` helper type ([#6756](https://github.com/mikro-orm/mikro-orm/issues/6756)) ([71f5153](https://github.com/mikro-orm/mikro-orm/commit/71f515391a2a182d80a7e8a319738624763d0311)), closes [6744](https://github.com/mikro-orm/mikro-orm/discussions/6744)
* **core:** add comprehensive transaction propagation support ([#6802](https://github.com/mikro-orm/mikro-orm/issues/6802)) ([19ebac4](https://github.com/mikro-orm/mikro-orm/commit/19ebac464d87ec73576d354bd1dda817d4d40539)), closes [#6788](https://github.com/mikro-orm/mikro-orm/issues/6788)
* **core:** allow defining entities with inferred interfaces ([#6253](https://github.com/mikro-orm/mikro-orm/issues/6253)) ([1e6961a](https://github.com/mikro-orm/mikro-orm/commit/1e6961ac16068836d0baea13239cc5ac468789cb)), closes [#6242](https://github.com/mikro-orm/mikro-orm/issues/6242)
* **core:** allow triggering `onCreate` hooks during `em.create` ([#6263](https://github.com/mikro-orm/mikro-orm/issues/6263)) ([1a2cc2e](https://github.com/mikro-orm/mikro-orm/commit/1a2cc2ec5e5f287cec4fc80762ae7b654c63d4cb))
* **core:** support `contextName` in `@Transactional` decorator ([#6719](https://github.com/mikro-orm/mikro-orm/issues/6719)) ([9ce9499](https://github.com/mikro-orm/mikro-orm/commit/9ce9499b6c58d10f81bf00942c89c3b1b606ff0f))
* **schema:** allow disabling foreign key constraint creation, per relation ([#6702](https://github.com/mikro-orm/mikro-orm/issues/6702)) ([79e6cb0](https://github.com/mikro-orm/mikro-orm/commit/79e6cb06b7526470443da7c64edf4698446be210)), closes [2548](https://github.com/mikro-orm/mikro-orm/issues/2548)
* **schema:** allow wilcard-schema friendly index expression ([#6706](https://github.com/mikro-orm/mikro-orm/issues/6706)) ([688043a](https://github.com/mikro-orm/mikro-orm/commit/688043acdc306b7d898fed55e70571a044ac8a4f)), closes [#6446](https://github.com/mikro-orm/mikro-orm/issues/6446)
* **sql:** refactor handling of filters on relations ([2d1b889](https://github.com/mikro-orm/mikro-orm/commit/2d1b889a4bda432219550b9650bd32f891d30142)), closes [#6760](https://github.com/mikro-orm/mikro-orm/issues/6760) [#6784](https://github.com/mikro-orm/mikro-orm/issues/6784)


### Performance Improvements

* **core:** make `em.refresh` faster for reloading large entity graphs ([a44f671](https://github.com/mikro-orm/mikro-orm/commit/a44f671dc1e4993560ce82d91786118a5acdc016))
* **sql:** speed up hydration of large to-many collections with joined strategy ([#6801](https://github.com/mikro-orm/mikro-orm/issues/6801)) ([5faf30c](https://github.com/mikro-orm/mikro-orm/commit/5faf30c66180854c5ff58316baa4ba1cee26daac))





## [6.4.16](https://github.com/mikro-orm/mikro-orm/compare/v6.4.15...v6.4.16) (2025-05-30)


### Bug Fixes

* **core:** fix extra updates after `em.refresh` is called on properties with custom types ([6a6167e](https://github.com/mikro-orm/mikro-orm/commit/6a6167e7dc8b809eebff69b145d62de293a425d0)), closes [#6674](https://github.com/mikro-orm/mikro-orm/issues/6674)
* **core:** fix implicit serialization when multiple populate hints are present ([dbf8f3c](https://github.com/mikro-orm/mikro-orm/commit/dbf8f3cc67114797f3fce8dc790d7a1173dc273f)), closes [#6658](https://github.com/mikro-orm/mikro-orm/issues/6658)
* **core:** support custom types in `type` option of version properties ([bd31fb6](https://github.com/mikro-orm/mikro-orm/commit/bd31fb65acfacee1fa471f28cd0651dc1e7cb787))
* **core:** unlink old 1:1 relation on the owning side when changing inverse side ([2f292cc](https://github.com/mikro-orm/mikro-orm/commit/2f292cced0623c4b2b034885de43eae915d19869)), closes [#6655](https://github.com/mikro-orm/mikro-orm/issues/6655)
* **core:** use explicit dataloader for M:N properties ([6372e4c](https://github.com/mikro-orm/mikro-orm/commit/6372e4c829f6e15764e05a196ee6aaf5d9071d32)), closes [#6665](https://github.com/mikro-orm/mikro-orm/issues/6665)


### Features

* **mssql:** allow inserting when triggers are present in mssql tables ([#6662](https://github.com/mikro-orm/mikro-orm/issues/6662)) ([efafb9b](https://github.com/mikro-orm/mikro-orm/commit/efafb9b1f8683ce7b25527f7b18644942d737b84))
* **query-builder:** validate wrong group operator position on scalar properties ([0f5ce3d](https://github.com/mikro-orm/mikro-orm/commit/0f5ce3d8e20f95bd90bf614a849840335becbc15)), closes [#6684](https://github.com/mikro-orm/mikro-orm/issues/6684)





## [6.4.15](https://github.com/mikro-orm/mikro-orm/compare/v6.4.14...v6.4.15) (2025-05-09)


### Bug Fixes

* **cli:** improve detection of dependency versions for `debug` command ([2a8bcce](https://github.com/mikro-orm/mikro-orm/commit/2a8bcce2105b0c8799f5e8ec641ebb23ad815929))
* **core:** support dataloader for M:N without inverse side ([#6053](https://github.com/mikro-orm/mikro-orm/issues/6053)) ([c319f1c](https://github.com/mikro-orm/mikro-orm/commit/c319f1cf50816889a9775833c1cc7198d7c7ce61)), closes [#6031](https://github.com/mikro-orm/mikro-orm/issues/6031) [#6502](https://github.com/mikro-orm/mikro-orm/issues/6502) [#6503](https://github.com/mikro-orm/mikro-orm/issues/6503)
* **postgres:** don't lowercase native enum labels when schema diffing ([469ff02](https://github.com/mikro-orm/mikro-orm/commit/469ff0291fd1df9c34a61f578e1123b456b6f979)), closes [#6643](https://github.com/mikro-orm/mikro-orm/issues/6643)
* **query-builder:** fix missing alias when joining relations via `populateWhere` ([6dd3ec7](https://github.com/mikro-orm/mikro-orm/commit/6dd3ec7ce7e5da745f933ed8dd854166b04a7433)), closes [#6635](https://github.com/mikro-orm/mikro-orm/issues/6635)


### Features

* **core:** allow overriding embedded column name ([#6642](https://github.com/mikro-orm/mikro-orm/issues/6642)) ([8b52077](https://github.com/mikro-orm/mikro-orm/commit/8b52077897e37102089c958f2b86db68f936bc9b)), closes [#5361](https://github.com/mikro-orm/mikro-orm/issues/5361) [#6641](https://github.com/mikro-orm/mikro-orm/issues/6641)





## [6.4.14](https://github.com/mikro-orm/mikro-orm/compare/v6.4.13...v6.4.14) (2025-05-05)


### Bug Fixes

* **core:** add support for zero count result cache ([#6600](https://github.com/mikro-orm/mikro-orm/issues/6600)) ([3a8fdff](https://github.com/mikro-orm/mikro-orm/commit/3a8fdff9e4db0407802b0972d470f8aa3125b3a5))
* **core:** copy `EntitySchema` before processing the metadata ([cbf4a7f](https://github.com/mikro-orm/mikro-orm/commit/cbf4a7f72cba36e23da670945e5b6d3e982f6ea3)), closes [#6540](https://github.com/mikro-orm/mikro-orm/issues/6540)
* **core:** disallow passing array items to scalar array properties in `em.create` and `em.assign` ([1455027](https://github.com/mikro-orm/mikro-orm/commit/14550270981167db6cd477cffb29401bbb7a7f39)), closes [#6609](https://github.com/mikro-orm/mikro-orm/issues/6609)
* **core:** don't remove generated primary keys from entity snapshot ([980e53e](https://github.com/mikro-orm/mikro-orm/commit/980e53e3879ce009de7db4a1cac3abf969ca11c0)), closes [#6593](https://github.com/mikro-orm/mikro-orm/issues/6593)
* **core:** enforce correct runtime type when `object` gets inferred ([6e46afa](https://github.com/mikro-orm/mikro-orm/commit/6e46afa9add618293abaecd6b460ac01dc12da78)), closes [#6633](https://github.com/mikro-orm/mikro-orm/issues/6633)
* **core:** fix `orderBy` value type ([06f1a72](https://github.com/mikro-orm/mikro-orm/commit/06f1a72c459e1dc67d15f48617beb5e363d16718))
* **core:** respect `null` as a valid cache result ([#6585](https://github.com/mikro-orm/mikro-orm/issues/6585)) ([e3bb8e4](https://github.com/mikro-orm/mikro-orm/commit/e3bb8e49f9e35bc86d248f0efddccc768b4cd31c)), closes [#6584](https://github.com/mikro-orm/mikro-orm/issues/6584)
* **core:** respect schema option when loading missing fields on upsert ([3bd72ea](https://github.com/mikro-orm/mikro-orm/commit/3bd72ea59f7cc5ef8f743d331b029ae95a7ae334)), closes [#6622](https://github.com/mikro-orm/mikro-orm/issues/6622)
* **mssql:** handle mapping for order by expressions with nulls first/last ([#6618](https://github.com/mikro-orm/mikro-orm/issues/6618)) ([2cae74b](https://github.com/mikro-orm/mikro-orm/commit/2cae74b36c6930a3af4b187760384a75523815d4))
* **query-builder:** don't alias formula properties in join conditions ([34d1df4](https://github.com/mikro-orm/mikro-orm/commit/34d1df43860aba3fc9b1cf1c438eaa24943a4211)), closes [#6620](https://github.com/mikro-orm/mikro-orm/issues/6620)


### Features

* **schema:** allow setting a custom FK constraint name ([#6623](https://github.com/mikro-orm/mikro-orm/issues/6623)) ([9680c1c](https://github.com/mikro-orm/mikro-orm/commit/9680c1c7e288e83f8503d79c9a6073fc4cc0f9a7)), closes [#6624](https://github.com/mikro-orm/mikro-orm/issues/6624)





## [6.4.13](https://github.com/mikro-orm/mikro-orm/compare/v6.4.12...v6.4.13) (2025-04-12)


### Bug Fixes

* **core:** allow passing `null` and `undefined` to `ref()` and respect it in return type ([2708c7a](https://github.com/mikro-orm/mikro-orm/commit/2708c7afdb28309d6d7c9eb370c42c4f8dfe172e))
* **core:** fix entity path discovery for bun 1.2.7 ([#6564](https://github.com/mikro-orm/mikro-orm/issues/6564)) ([a749a4a](https://github.com/mikro-orm/mikro-orm/commit/a749a4a72b15954338b92b8104ee215e6e40ea98))
* **core:** fix type of a `Record` properties when mapping to `EntityDTO` ([e4ef475](https://github.com/mikro-orm/mikro-orm/commit/e4ef4750dc89cf18585da24b538b33f56273b116))
* **core:** ignore collection operators in auto-joined filter conditions ([c72c8c5](https://github.com/mikro-orm/mikro-orm/commit/c72c8c55823af4dd01e70ae76c96eaffdc33bb4e)), closes [#6567](https://github.com/mikro-orm/mikro-orm/issues/6567)
* **core:** make `populate` parameter of `em.populate()` readonly ([#6580](https://github.com/mikro-orm/mikro-orm/issues/6580)) ([87d8c95](https://github.com/mikro-orm/mikro-orm/commit/87d8c953345b2cc06defa452bf1df1cdb27031b2)), closes [#6579](https://github.com/mikro-orm/mikro-orm/issues/6579)
* **core:** respect owner schema when persisting M:N with wildcard entities ([a53765f](https://github.com/mikro-orm/mikro-orm/commit/a53765f3bcd4ade9861a395f4063b5bee53a663a)), closes [#6575](https://github.com/mikro-orm/mikro-orm/issues/6575)
* **core:** skip extra populate query for nullable 1:1 inverse sides ([3a72ce5](https://github.com/mikro-orm/mikro-orm/commit/3a72ce5f0f7ec639735dcac51e7a91810560d72d)), closes [#6568](https://github.com/mikro-orm/mikro-orm/issues/6568)
* **mssql:** ensure formula properties are not selected twice when partial loading on a joined relation ([763db15](https://github.com/mikro-orm/mikro-orm/commit/763db153c307432a37effa7bf259e6844dd25fbb)), closes [#6547](https://github.com/mikro-orm/mikro-orm/issues/6547)
* **postgres:** fix schema diffing for `default` and `nullable` of check constraint enums ([#6572](https://github.com/mikro-orm/mikro-orm/issues/6572)) ([db9b0bf](https://github.com/mikro-orm/mikro-orm/commit/db9b0bf004f4f2775c3b611eb1600338b09b6b01)), closes [#6571](https://github.com/mikro-orm/mikro-orm/issues/6571)
* **query-builder:** ignore nested relation filters when applying filters to auto-joined relations ([b9ac04c](https://github.com/mikro-orm/mikro-orm/commit/b9ac04c3bb50e321034ecf9a2598043660824a0d)), closes [#6566](https://github.com/mikro-orm/mikro-orm/issues/6566)





## [6.4.12](https://github.com/mikro-orm/mikro-orm/compare/v6.4.11...v6.4.12) (2025-04-06)


### Bug Fixes

* **core:** clean up 1:m collections when changing the m:1 value ([a720927](https://github.com/mikro-orm/mikro-orm/commit/a720927de9abe4113a37b366a542024c3528a391))
* **core:** don't reset not selected values from existing entities ([2ebc7a8](https://github.com/mikro-orm/mikro-orm/commit/2ebc7a8972311247498b7c6030c0d5377416440a)), closes [#6558](https://github.com/mikro-orm/mikro-orm/issues/6558)
* **core:** fix populating m:n collection with custom types ([444c130](https://github.com/mikro-orm/mikro-orm/commit/444c130dd0423d03960e43843a54c149c4f525be)), closes [#6477](https://github.com/mikro-orm/mikro-orm/issues/6477)
* **core:** fix populating nested relations when parent entity is self referenced ([285a632](https://github.com/mikro-orm/mikro-orm/commit/285a63252f5e6cb7cac2158875c92b83f04b5c04)), closes [#6531](https://github.com/mikro-orm/mikro-orm/issues/6531)
* **core:** propagate composite FK values when inserting new entities ([9506cae](https://github.com/mikro-orm/mikro-orm/commit/9506cae51713c803b4848e9865361a350f4d641b)), closes [#6430](https://github.com/mikro-orm/mikro-orm/issues/6430)
* **mssql:** ensure `date` type is mapped to string instead of `Date` object ([098d71b](https://github.com/mikro-orm/mikro-orm/commit/098d71b7536b18111b73e72589e78aa34d2d26b9)), closes [#6553](https://github.com/mikro-orm/mikro-orm/issues/6553)
* **postgres:** fix schema diffing on m:1 relations targeting a native enum PK ([a76805e](https://github.com/mikro-orm/mikro-orm/commit/a76805eb3346153e4142bad5b1b8f3512010cc49)), closes [#6557](https://github.com/mikro-orm/mikro-orm/issues/6557)
* **postgres:** fix schema diffing on m:1 relations targeting a native enum PK ([e059375](https://github.com/mikro-orm/mikro-orm/commit/e05937579411828ec23dc0e787cba7efd63cca80)), closes [#6557](https://github.com/mikro-orm/mikro-orm/issues/6557)


### Features

* **core:** add `includeCount` option to `em.findByCursor` ([#6536](https://github.com/mikro-orm/mikro-orm/issues/6536)) ([eeae0d4](https://github.com/mikro-orm/mikro-orm/commit/eeae0d421d42752d52ddae62126adc25e6bf2cee)), closes [#4626](https://github.com/mikro-orm/mikro-orm/issues/4626)





## [6.4.11](https://github.com/mikro-orm/mikro-orm/compare/v6.4.10...v6.4.11) (2025-03-21)


### Bug Fixes

* **core:** fix metadata validation for polymorphic embedded properties ([61bd2c3](https://github.com/mikro-orm/mikro-orm/commit/61bd2c3da05ef43fedde579622c54dea08e1f2ac)), closes [#6522](https://github.com/mikro-orm/mikro-orm/issues/6522)
* **core:** fix wildcard schema resolution on pivot tables ([c43afa6](https://github.com/mikro-orm/mikro-orm/commit/c43afa608baf5947621b4e19c70ee864f54c54a7)), closes [#6516](https://github.com/mikro-orm/mikro-orm/issues/6516)
* **core:** respect EM schema when populating nested relations with wildcard schema ([765eb69](https://github.com/mikro-orm/mikro-orm/commit/765eb69c3941c0ec87faf9d0a9f6d8818f8134a9)), closes [#6511](https://github.com/mikro-orm/mikro-orm/issues/6511)
* **mongo:** do not create migrations collection by default ([#6517](https://github.com/mikro-orm/mikro-orm/issues/6517)) ([154dafc](https://github.com/mikro-orm/mikro-orm/commit/154dafc26d417a2ecb93c4c7081d5a05ff4ee924))
* **mssql:** fix upsert with an explicit merge array ([4b57d3a](https://github.com/mikro-orm/mikro-orm/commit/4b57d3a52aa422d1fcb671fc4805336d724a1aff)), closes [#6534](https://github.com/mikro-orm/mikro-orm/issues/6534)
* **postgres:** cockroachdb may not require `unmarshallArray` ([#6501](https://github.com/mikro-orm/mikro-orm/issues/6501)) ([0661942](https://github.com/mikro-orm/mikro-orm/commit/0661942b009d5299c0a19ed688cc461b24d988a9))
* **sqlite:** do not ensure directory exists when `dbName` is `:memory:` or URL ([b0f97ed](https://github.com/mikro-orm/mikro-orm/commit/b0f97ed9408d021046a0ee50fb5dbf9d98d72f3e)), closes [#6533](https://github.com/mikro-orm/mikro-orm/issues/6533)





## [6.4.10](https://github.com/mikro-orm/mikro-orm/compare/v6.4.9...v6.4.10) (2025-03-16)


### Bug Fixes

* **core:** fix result mapping of polymorphic embeddables which shadowed properties ([4edde4c](https://github.com/mikro-orm/mikro-orm/commit/4edde4cb8753201a85e7ac8311ef68b093144e97)), closes [#6510](https://github.com/mikro-orm/mikro-orm/issues/6510)
* **core:** improve inference of the repository type ([70cc33e](https://github.com/mikro-orm/mikro-orm/commit/70cc33e2a172910c20a938f14219c31d5a0345cf)), closes [#6497](https://github.com/mikro-orm/mikro-orm/issues/6497)
* **core:** improve TS detection logic ([#6492](https://github.com/mikro-orm/mikro-orm/issues/6492)) ([858501d](https://github.com/mikro-orm/mikro-orm/commit/858501d94b0c2f10cb53b99f44f64a6e8d98c2f6)), closes [#6491](https://github.com/mikro-orm/mikro-orm/issues/6491)
* **core:** support nested polymorphic embeddables ([18d8251](https://github.com/mikro-orm/mikro-orm/commit/18d82519ebd494dd66e54edb88a195450a078bed)), closes [#6487](https://github.com/mikro-orm/mikro-orm/issues/6487)
* **mongo:** ensure connection when using schema generator ([4abc70e](https://github.com/mikro-orm/mikro-orm/commit/4abc70e5d3950640d274a7a3c99c47748c7f6d1b)), closes [#6495](https://github.com/mikro-orm/mikro-orm/issues/6495)


### Performance Improvements

* **core:** fix consecutive metadata discovery taking too long because of STI ([f79b64b](https://github.com/mikro-orm/mikro-orm/commit/f79b64b604e1e88d92f6c1169b7f66e37b033238)), closes [#6509](https://github.com/mikro-orm/mikro-orm/issues/6509)





## [6.4.9](https://github.com/mikro-orm/mikro-orm/compare/v6.4.8...v6.4.9) (2025-03-07)


### Bug Fixes

* **core:** ensure correct alias is used in complex join conditions ([328c809](https://github.com/mikro-orm/mikro-orm/commit/328c8097f690056ec188a1e954162e04fc7bd442)), closes [#6484](https://github.com/mikro-orm/mikro-orm/issues/6484)
* **core:** fix type of virtual entity `expression` callback ([a13a8a0](https://github.com/mikro-orm/mikro-orm/commit/a13a8a0c91bc0e51125d5e39e22ec038c0c56399)), closes [#6481](https://github.com/mikro-orm/mikro-orm/issues/6481)
* **core:** skip `convertToDatabaseValueSQL` for missing values ([63b028b](https://github.com/mikro-orm/mikro-orm/commit/63b028b05bfc5810f87046947cc74da097dc01e7)), closes [#6470](https://github.com/mikro-orm/mikro-orm/issues/6470)
* **core:** skip TS support detection via `require.extensions` ([#6488](https://github.com/mikro-orm/mikro-orm/issues/6488)) ([3efdcd0](https://github.com/mikro-orm/mikro-orm/commit/3efdcd0a00d038b2eb24a668329f4b1cea46b2a2)), closes [/github.com/nodejs/node/pull/57298#issuecomment-2703430792](https://github.com//github.com/nodejs/node/pull/57298/issues/issuecomment-2703430792)
* **schema:** support indexes on inlined embeddables ([6689c02](https://github.com/mikro-orm/mikro-orm/commit/6689c02bae207a7648a4fb356cd3aa4212dd0796)), closes [#6469](https://github.com/mikro-orm/mikro-orm/issues/6469)





## [6.4.8](https://github.com/mikro-orm/mikro-orm/compare/v6.4.7...v6.4.8) (2025-03-06)


### Bug Fixes

* **core:** do not cache internal `Collection` reference to `EntityManager` ([1c07cab](https://github.com/mikro-orm/mikro-orm/commit/1c07cab0ae275db2c4a549b9da6d3d0e2ed81dda)), closes [#6453](https://github.com/mikro-orm/mikro-orm/issues/6453)
* **core:** ensure bigint types don't produce extra updates with joined strategy ([70063e0](https://github.com/mikro-orm/mikro-orm/commit/70063e00cc0fcf3e0af00c7647635f47a4f4a5b4)), closes [#6478](https://github.com/mikro-orm/mikro-orm/issues/6478)
* **core:** fix serialization of collections with composite entities via `getIdentifiers` ([4effa18](https://github.com/mikro-orm/mikro-orm/commit/4effa1879b01e2cde997725fb3cfb598359bd621)), closes [#6479](https://github.com/mikro-orm/mikro-orm/issues/6479)
* **core:** respect check constraints from child STI entities ([8cfd6e3](https://github.com/mikro-orm/mikro-orm/commit/8cfd6e3a335cdee84ce3b6f5f98ea6fde3550fd5)), closes [#6450](https://github.com/mikro-orm/mikro-orm/issues/6450)
* **core:** respect Collection property `orderBy` when dataloader is enabled ([#6467](https://github.com/mikro-orm/mikro-orm/issues/6467)) ([6322ce8](https://github.com/mikro-orm/mikro-orm/commit/6322ce8bbec4042784722e721c516f2982581461))
* **query-builder:** apply filters to auto-joined relations ([#6480](https://github.com/mikro-orm/mikro-orm/issues/6480)) ([6b1d7ee](https://github.com/mikro-orm/mikro-orm/commit/6b1d7ee63b9a28305e9465845bf445fe1f588d03)), closes [#6458](https://github.com/mikro-orm/mikro-orm/issues/6458)
* **query-builder:** do not inline PK nested in a `$not` query ([5931d28](https://github.com/mikro-orm/mikro-orm/commit/5931d2819b74ae9a5b996be404a884eeb78b0cbf)), closes [#6452](https://github.com/mikro-orm/mikro-orm/issues/6452)
* **query-builder:** revert recent changes to composite key sharing ([2bd973d](https://github.com/mikro-orm/mikro-orm/commit/2bd973dae0bc125cf43620524bd5b4f3fc327993)), closes [#6359](https://github.com/mikro-orm/mikro-orm/issues/6359)


### Features

* **entity-generator:** pass through `orderBy` option to the output ([#6466](https://github.com/mikro-orm/mikro-orm/issues/6466)) ([1142f40](https://github.com/mikro-orm/mikro-orm/commit/1142f402883c2524ca5f0fef09c3912cbd191398))





## [6.4.7](https://github.com/mikro-orm/mikro-orm/compare/v6.4.6...v6.4.7) (2025-02-22)


### Bug Fixes

* **core:** enforce selection of discriminator column when partial loading is used ([80c1b5b](https://github.com/mikro-orm/mikro-orm/commit/80c1b5b9b5b73c8b6cf51e941d2afaeac85a2809)), closes [#6436](https://github.com/mikro-orm/mikro-orm/issues/6436)
* **core:** ensure `@Check` expression callback works without explicit type ([5aa77db](https://github.com/mikro-orm/mikro-orm/commit/5aa77db3add74959551043e1fe6f7d119e5728ac)), closes [#6429](https://github.com/mikro-orm/mikro-orm/issues/6429)
* **core:** ensure partial loading allows to fetch missing values ([ecba90f](https://github.com/mikro-orm/mikro-orm/commit/ecba90f11bc68d15039f2a8b2d4e0a3e908c085f)), closes [#6395](https://github.com/mikro-orm/mikro-orm/issues/6395)
* **core:** fix extra updates with joined strategy caused by custom types ([2e1ab9a](https://github.com/mikro-orm/mikro-orm/commit/2e1ab9a1d3c5ea57be31fc341c32bdb8e48d2e6b)), closes [#6432](https://github.com/mikro-orm/mikro-orm/issues/6432)
* **core:** fix querying by a composite property with shared columns ([#6445](https://github.com/mikro-orm/mikro-orm/issues/6445)) ([396ee70](https://github.com/mikro-orm/mikro-orm/commit/396ee70dff86d3dff1928f8d61ac837f271ec3a3)), closes [#6359](https://github.com/mikro-orm/mikro-orm/issues/6359)
* **core:** fix support for custom types on PKs in `em.upsert` ([57a4549](https://github.com/mikro-orm/mikro-orm/commit/57a45498776814982afb489e254aad4b0711dc38)), closes [#6434](https://github.com/mikro-orm/mikro-orm/issues/6434)
* **core:** fix type error when getting a composite PK value ([2d4d2be](https://github.com/mikro-orm/mikro-orm/commit/2d4d2be1bd04cc2c040fa975d181d65a44aeca92)), closes [#6430](https://github.com/mikro-orm/mikro-orm/issues/6430)
* **core:** fix type resolution in `em.assign` with nullable properties ([4f13552](https://github.com/mikro-orm/mikro-orm/commit/4f1355263f9802e359d70cc1c266559e97fd8245)), closes [#6426](https://github.com/mikro-orm/mikro-orm/issues/6426)
* **mssql:** fix support for upsert on compound unique constraints ([#6447](https://github.com/mikro-orm/mikro-orm/issues/6447)) ([43d1ff5](https://github.com/mikro-orm/mikro-orm/commit/43d1ff582778555b867ba05278587fea86c98b85)), closes [#6390](https://github.com/mikro-orm/mikro-orm/issues/6390)
* **schema:** respect schema from config in `clearDatabase()` ([0ab99a1](https://github.com/mikro-orm/mikro-orm/commit/0ab99a1bcf1a2e3a6d4deb0cb2ff0012c5c7db84)), closes [#6405](https://github.com/mikro-orm/mikro-orm/issues/6405)
* **sql:** quote `raw().as()` field aliases ([d9716d7](https://github.com/mikro-orm/mikro-orm/commit/d9716d7c42ec97708378d1cc99d8bb27efd417dc))
* **sql:** respect EM schema when clearing not populated 1:m collection of wildcard entities ([12223e3](https://github.com/mikro-orm/mikro-orm/commit/12223e308ccfca0c3cc87650e2748cf035351655)), closes [#6387](https://github.com/mikro-orm/mikro-orm/issues/6387)


### Features

* **core:** add `entityName` as argument for filter `cond` callback ([#6424](https://github.com/mikro-orm/mikro-orm/issues/6424)) ([f358dbf](https://github.com/mikro-orm/mikro-orm/commit/f358dbf939fd1728aadfe2876c7edbcc0782a010))
* **core:** improve typings for `@Entity`, `@Index` and `@Unique` decorators ([#6416](https://github.com/mikro-orm/mikro-orm/issues/6416)) ([833a640](https://github.com/mikro-orm/mikro-orm/commit/833a6403ca393c341fca8e6207652d063fdb0677)), closes [/github.com/mikro-orm/mikro-orm/blob/a6c48fd1b436edcd2bcead74ebfec42bb65da043/packages/core/src/errors.ts#L214](https://github.com//github.com/mikro-orm/mikro-orm/blob/a6c48fd1b436edcd2bcead74ebfec42bb65da043/packages/core/src/errors.ts/issues/L214)


### Performance Improvements

* **reflection:** only consider entity files instead of evaluating the whole project ([#6439](https://github.com/mikro-orm/mikro-orm/issues/6439)) ([6f22fa6](https://github.com/mikro-orm/mikro-orm/commit/6f22fa660d9c90fdc38c4a447b699bc6a61c391e))





## [6.4.6](https://github.com/mikro-orm/mikro-orm/compare/v6.4.5...v6.4.6) (2025-02-12)


### Bug Fixes

* **query-builder:** fix default schema resolution when root entity has a custom schema ([#6380](https://github.com/mikro-orm/mikro-orm/issues/6380)) ([746f43f](https://github.com/mikro-orm/mikro-orm/commit/746f43fd7ac513962c23930c9fe3ad31148a2af2)), closes [#6373](https://github.com/mikro-orm/mikro-orm/issues/6373)
* **sqlite:** ensure correct order of columns in temp table ([#6391](https://github.com/mikro-orm/mikro-orm/issues/6391)) ([fc51bd5](https://github.com/mikro-orm/mikro-orm/commit/fc51bd523ba8338dec88571b93e56df70f0b8f40)), closes [#6145](https://github.com/mikro-orm/mikro-orm/issues/6145)


### Features

* **seeder:** make `.each()` function receive `index: number` argument ([#6393](https://github.com/mikro-orm/mikro-orm/issues/6393)) ([8613388](https://github.com/mikro-orm/mikro-orm/commit/86133884b2200d319a431ae04ef38acb3d306f83))
* **seeder:** pass params to `.definition()` function as argument ([#6396](https://github.com/mikro-orm/mikro-orm/issues/6396)) ([b45db20](https://github.com/mikro-orm/mikro-orm/commit/b45db205df964dd45438468775825dea1186fce7))
* **seeder:** pass params to `.definition()` function as argument ([#6396](https://github.com/mikro-orm/mikro-orm/issues/6396)) ([77468ee](https://github.com/mikro-orm/mikro-orm/commit/77468ee2832c81f7e76a495b8dfccaabcffa38e8))





## [6.4.5](https://github.com/mikro-orm/mikro-orm/compare/v6.4.4...v6.4.5) (2025-01-30)


### Bug Fixes

* **core:** allow querying by embedded instance with `em.findAndCount` ([#6370](https://github.com/mikro-orm/mikro-orm/issues/6370)) ([9e60817](https://github.com/mikro-orm/mikro-orm/commit/9e60817b41185d321b637f3161367562258e6506)), closes [#6353](https://github.com/mikro-orm/mikro-orm/issues/6353)
* **core:** ensure populating `Ref` properties do not result in `TypeError` ([7d34645](https://github.com/mikro-orm/mikro-orm/commit/7d34645805e81f2f106fd9bacf45c686b898a0f6))
* **core:** fix creating new entities with composite props that share a column ([68c79b2](https://github.com/mikro-orm/mikro-orm/commit/68c79b20781302a6aa1ba5808464797db50e43e1)), closes [#6360](https://github.com/mikro-orm/mikro-orm/issues/6360)
* **core:** fix processing of queries for composite props that share a column ([c01522d](https://github.com/mikro-orm/mikro-orm/commit/c01522dd8c72f935c2c846b3bb01bba72410bf91)), closes [#6359](https://github.com/mikro-orm/mikro-orm/issues/6359)


### Features

* **migrations:** allow returning promise from `generateMigrationFile` ([af75d06](https://github.com/mikro-orm/mikro-orm/commit/af75d06dd4dd0788b16b8b227187bc465650164a)), closes [#6364](https://github.com/mikro-orm/mikro-orm/issues/6364)





## [6.4.4](https://github.com/mikro-orm/mikro-orm/compare/v6.4.3...v6.4.4) (2025-01-23)


### Bug Fixes

* **core:** do not persist embeddables via `em.create()` ([c6ed010](https://github.com/mikro-orm/mikro-orm/commit/c6ed010159b108c4010480aab0c5b498e0c8861e))
* **core:** fix multi insert when some values of a not-null column with default are missing ([cd8f6e1](https://github.com/mikro-orm/mikro-orm/commit/cd8f6e12eb53d6e8f2ab416dc080838d10d29d5e))
* **core:** ignore partial loading hint on JSON column when pruning relations ([fbdea0a](https://github.com/mikro-orm/mikro-orm/commit/fbdea0aa43a03765a3b0234caf2e380590430bc3))
* **core:** reduce chance of collisions of internal embedded properties ([#6354](https://github.com/mikro-orm/mikro-orm/issues/6354)) ([98ab6a2](https://github.com/mikro-orm/mikro-orm/commit/98ab6a28fc6c9378ab77f523d4e48c651c5ba910)), closes [#6351](https://github.com/mikro-orm/mikro-orm/issues/6351)
* **query-builder:** process custom types in join conditions ([3a6153f](https://github.com/mikro-orm/mikro-orm/commit/3a6153f06805362cef2f74c9972cbd792fa92939)), closes [#6357](https://github.com/mikro-orm/mikro-orm/issues/6357)
* **schema:** fixed handling of check constraints on MariaDB before 10.5.10 ([#6352](https://github.com/mikro-orm/mikro-orm/issues/6352)) ([7d41e22](https://github.com/mikro-orm/mikro-orm/commit/7d41e2227780e280500104e7c2f9c8136fd6ade5)), closes [#6350](https://github.com/mikro-orm/mikro-orm/issues/6350)


### Features

* **core:** add `ignoreUndefined` flag to `assign` helper ([#6339](https://github.com/mikro-orm/mikro-orm/issues/6339)) ([bdcce17](https://github.com/mikro-orm/mikro-orm/commit/bdcce1791ad8a6c69274bc7b82aac77667329b92)), closes [#6338](https://github.com/mikro-orm/mikro-orm/issues/6338)
* **core:** allow raw query fragments in `assign()` helper data ([c47ac64](https://github.com/mikro-orm/mikro-orm/commit/c47ac645e8aa44f23c8fe22039bc7a4db4c4036c)), closes [#6346](https://github.com/mikro-orm/mikro-orm/issues/6346)
* **core:** support `disableIdentityMap` in `em.upsert/Many()` ([e8e9d4c](https://github.com/mikro-orm/mikro-orm/commit/e8e9d4cad8b1a22cee083c419714ec55d27c3e0f)), closes [#6345](https://github.com/mikro-orm/mikro-orm/issues/6345)
* **seeder:** make `Factory.em` protected ([#6340](https://github.com/mikro-orm/mikro-orm/issues/6340)) ([e66d843](https://github.com/mikro-orm/mikro-orm/commit/e66d84398cdcd1fa82d72a014f87530ebb2ff34a))





## [6.4.3](https://github.com/mikro-orm/mikro-orm/compare/v6.4.2...v6.4.3) (2025-01-08)


### Bug Fixes

* **entity-generator:** output explicit `referencedColumnNames` when sharing a column in a composite foreign key ([85db3c1](https://github.com/mikro-orm/mikro-orm/commit/85db3c1cadd13d80ebb8010c64a5d50a9024dab7)), closes [#6323](https://github.com/mikro-orm/mikro-orm/issues/6323)
* **entity-generator:** skip bidirectional relation if target metadata doesn't exist ([#6328](https://github.com/mikro-orm/mikro-orm/issues/6328)) ([c7984fe](https://github.com/mikro-orm/mikro-orm/commit/c7984fe162b635c28fdf3b8b1b365346f4f67c46))
* **query-builder:** ignore lock mode in paginate subquery and keep it only on top level ([3b7fdba](https://github.com/mikro-orm/mikro-orm/commit/3b7fdba0ce00cc6534453ff3082995b17cb22808))
* **schema:** infer `columnTypes` when sharing a column in a composite foreign key ([6781194](https://github.com/mikro-orm/mikro-orm/commit/678119475cee860dd4684c9f4d903a3d4028b8a3)), closes [#6323](https://github.com/mikro-orm/mikro-orm/issues/6323)
* **schema:** output deferrable FKs in sqlite `create table` statement ([6bbec01](https://github.com/mikro-orm/mikro-orm/commit/6bbec011de7b26a6d3771a177970f62062f178d3))
* **schema:** support `unsigned` for `decimal` and `double` types ([d3ce313](https://github.com/mikro-orm/mikro-orm/commit/d3ce313e0494d2825dfaf6fccf26ccaf4fdc78c8)), closes [#6318](https://github.com/mikro-orm/mikro-orm/issues/6318)


### Features

* **migrations:** allow configuring snapshot via env vars ([59f0593](https://github.com/mikro-orm/mikro-orm/commit/59f05935e498735ca33f82fdd61f10d23634f0cd)), closes [#6327](https://github.com/mikro-orm/mikro-orm/issues/6327)
* **mongo:** include MikroORM version in MongoDB handshake ([#6326](https://github.com/mikro-orm/mikro-orm/issues/6326)) ([f501a91](https://github.com/mikro-orm/mikro-orm/commit/f501a91b85eb73aa87c4b226e51295c3598d3d17))





## [6.4.2](https://github.com/mikro-orm/mikro-orm/compare/v6.4.1...v6.4.2) (2024-12-22)


### Bug Fixes

* **core:** correctly handle populate of `mapToPk` relations ([#6309](https://github.com/mikro-orm/mikro-orm/issues/6309)) ([61fb8f5](https://github.com/mikro-orm/mikro-orm/commit/61fb8f59245f3ccc6e325da7cf39a39dd0fd7b24)), closes [#6265](https://github.com/mikro-orm/mikro-orm/issues/6265)
* **core:** fix cursor pagination with POJO cursor and relations ([de1ae67](https://github.com/mikro-orm/mikro-orm/commit/de1ae67a62c8f14e471d34168e8e16768188d124)), closes [#6308](https://github.com/mikro-orm/mikro-orm/issues/6308)
* **core:** prevent reinsertion of an entity referenced by a formula when it is removed from a collection ([#6265](https://github.com/mikro-orm/mikro-orm/issues/6265)) ([8f45243](https://github.com/mikro-orm/mikro-orm/commit/8f45243741d469a462fc5f7a7f944ac8dc053775))
* **entity-generator:** support multi-line comments ([#6290](https://github.com/mikro-orm/mikro-orm/issues/6290)) ([4fdb169](https://github.com/mikro-orm/mikro-orm/commit/4fdb1696b5527842fa2c1975a7961b478e71dfe3)), closes [#6286](https://github.com/mikro-orm/mikro-orm/issues/6286)
* **query-builder:** combine serialization hint from managed entities and QueryBuilder result ([#6307](https://github.com/mikro-orm/mikro-orm/issues/6307)) ([7d1a0dc](https://github.com/mikro-orm/mikro-orm/commit/7d1a0dc7f69e7e63075f5e78265beb5856cd731c))
* **query-builder:** improve detection of to-many joins in `qb.getCount()` ([4e5b18b](https://github.com/mikro-orm/mikro-orm/commit/4e5b18bb713a5ae9fe939e2e300849bfa77a1ab7)), closes [#6291](https://github.com/mikro-orm/mikro-orm/issues/6291)
* **reflection:** fix source file detection after update to ts-morph v24 ([d9716a6](https://github.com/mikro-orm/mikro-orm/commit/d9716a65be0ab7f4aca369ea47c22c85352ee38d)), closes [#6297](https://github.com/mikro-orm/mikro-orm/issues/6297)


### Features

* **core:** validate missing properties in cursor ([d175c9d](https://github.com/mikro-orm/mikro-orm/commit/d175c9d4b7b870d1af2c5d5b376c4ca8111e8004)), closes [#6308](https://github.com/mikro-orm/mikro-orm/issues/6308)





## [6.4.1](https://github.com/mikro-orm/mikro-orm/compare/v6.4.0...v6.4.1) (2024-12-08)


### Bug Fixes

* **core:** consider nested queries on JSON properties as scalars ([920b019](https://github.com/mikro-orm/mikro-orm/commit/920b0196b3d6ead5aa240f72271de1779a572c83)), closes [#6246](https://github.com/mikro-orm/mikro-orm/issues/6246)
* **core:** fix upserting properties with custom types ([036b84d](https://github.com/mikro-orm/mikro-orm/commit/036b84d7c7d5203f691b60449b4f021b8c214977)), closes [#6241](https://github.com/mikro-orm/mikro-orm/issues/6241)
* **core:** improve handling of reference wrapper inside constructor parameters ([db7cb8a](https://github.com/mikro-orm/mikro-orm/commit/db7cb8ab350663c0e4db0640aee3dd8c24a5acfa)), closes [#6266](https://github.com/mikro-orm/mikro-orm/issues/6266)
* **core:** skip extra updates on properties with deferred constraints ([85a649b](https://github.com/mikro-orm/mikro-orm/commit/85a649b04059f83ab3f3e2de6da6134801877bb3)), closes [#6266](https://github.com/mikro-orm/mikro-orm/issues/6266)
* **core:** support upserting entities with FK as PK when the target entity has composite PK ([#6275](https://github.com/mikro-orm/mikro-orm/issues/6275)) ([2ae9ae7](https://github.com/mikro-orm/mikro-orm/commit/2ae9ae7176aef12d834e2c6e548f31a606781f01)), closes [#6252](https://github.com/mikro-orm/mikro-orm/issues/6252)





# [6.4.0](https://github.com/mikro-orm/mikro-orm/compare/v6.3.13...v6.4.0) (2024-11-11)


### Bug Fixes

* **core:** add missing `getterName` option ([aa18e57](https://github.com/mikro-orm/mikro-orm/commit/aa18e57c20547d0cdbda27cb2dbfb610c9591e92)), closes [#6127](https://github.com/mikro-orm/mikro-orm/issues/6127)
* **core:** allow upserting POJO with embeddded instances ([159fd4a](https://github.com/mikro-orm/mikro-orm/commit/159fd4abf3cdf6b8ee2296c71999b888b7fda96f)), closes [#6198](https://github.com/mikro-orm/mikro-orm/issues/6198)
* **core:** check that inverse side exists when mapping collection items via dataloader ([#6149](https://github.com/mikro-orm/mikro-orm/issues/6149)) ([f580598](https://github.com/mikro-orm/mikro-orm/commit/f580598a3b6350a9b850b5df1e073f708b18ee58)), closes [#6148](https://github.com/mikro-orm/mikro-orm/issues/6148)
* **core:** ensure decimal type that maps to number won't produce extra updates ([cc67ca4](https://github.com/mikro-orm/mikro-orm/commit/cc67ca47baeae504f0bd5af18603b77bba2bfdf5))
* **core:** fix double processing of custom types in `em.nativeUpdate` ([1b39846](https://github.com/mikro-orm/mikro-orm/commit/1b398465d4c9b1ef76983ebefd50cda0d344ff8e)), closes [#6206](https://github.com/mikro-orm/mikro-orm/issues/6206)
* **core:** fix explicit serialization typing via `wrap().serialize` and `BaseEntity.serialize` ([d93b325](https://github.com/mikro-orm/mikro-orm/commit/d93b3252277fb30f424bcd2e7e8228b5f5d13eeb))
* **core:** ignore collection properties when entity constructors are enforced ([78a5937](https://github.com/mikro-orm/mikro-orm/commit/78a593720a0713e5a1d414c4d816f4a29536d0ae))
* **core:** improve comparison of decimal values ([66e60cb](https://github.com/mikro-orm/mikro-orm/commit/66e60cb04463fb6163d2f0a386d9fd9be36fe257)), closes [#6194](https://github.com/mikro-orm/mikro-orm/issues/6194)
* **core:** improve error handling for comparing invalid dates ([#6120](https://github.com/mikro-orm/mikro-orm/issues/6120)) ([1aa940b](https://github.com/mikro-orm/mikro-orm/commit/1aa940bbd2b1eeddfb3d662c740b346e72e4d74b))
* **core:** pass correct values to constructor for props using custom types ([58c8ce4](https://github.com/mikro-orm/mikro-orm/commit/58c8ce4db54f497fe9f99a2edcdfcf1f2c0ced63))
* **core:** rename `tsNode` option to `preferTs` ([#6214](https://github.com/mikro-orm/mikro-orm/issues/6214)) ([194f511](https://github.com/mikro-orm/mikro-orm/commit/194f511ed2102db93ab5a437348097b2ebbd8bfd))
* **core:** revert workaround for `Date` properties in `clone()` helper ([c1af3db](https://github.com/mikro-orm/mikro-orm/commit/c1af3dbdb4be4388c9fa16a3c910b01de5c28bf3)), closes [#6118](https://github.com/mikro-orm/mikro-orm/issues/6118)
* **core:** use db value for identity map key of PKs with custom type ([aa1dd3c](https://github.com/mikro-orm/mikro-orm/commit/aa1dd3c101f187df5ca425c4b0468f65df47ffaa)), closes [#6150](https://github.com/mikro-orm/mikro-orm/issues/6150)
* **entity-generator:** output inverse sides for pure pivot tables when outputted ([#6196](https://github.com/mikro-orm/mikro-orm/issues/6196)) ([e4b048b](https://github.com/mikro-orm/mikro-orm/commit/e4b048ba7902705769662eb9fe011c0029870400)), closes [#6192](https://github.com/mikro-orm/mikro-orm/issues/6192)
* **mssql:** map property names to field names when processing composite keys ([cf687e8](https://github.com/mikro-orm/mikro-orm/commit/cf687e87479785bffb79ebe76690e0942df90d86)), closes [#6204](https://github.com/mikro-orm/mikro-orm/issues/6204)
* **postgres:** make upsert where conditions fully qualified ([b4b3cab](https://github.com/mikro-orm/mikro-orm/commit/b4b3cab7ec96479d2a9e46d5f0aebdd9f890e723)), closes [#6203](https://github.com/mikro-orm/mikro-orm/issues/6203)
* **postgres:** return all results for multi statement raw queries ([adcef5f](https://github.com/mikro-orm/mikro-orm/commit/adcef5f5ff9c9bb58edfff40564f19101092f2ae)), closes [#6009](https://github.com/mikro-orm/mikro-orm/issues/6009)
* **postgres:** support `raw` fragments in `qb.distinctOn()` ([f8580c8](https://github.com/mikro-orm/mikro-orm/commit/f8580c8c74e8d8677dfb37b67689d3a0e31a2630))
* **query-builder:** fix detection of raw fragments in update queries with not matching field names ([22b918f](https://github.com/mikro-orm/mikro-orm/commit/22b918f04dfd6868e47c5b8ebba3e5ed0160d1f2)), closes [#6177](https://github.com/mikro-orm/mikro-orm/issues/6177)
* **query-builder:** fix serialization of nested relations ([3850c1e](https://github.com/mikro-orm/mikro-orm/commit/3850c1e2b2581ea205c39e80171acb039f10561d)), closes [#6194](https://github.com/mikro-orm/mikro-orm/issues/6194)


### Features

* **core:** add `@Transactional()` decorator ([#6143](https://github.com/mikro-orm/mikro-orm/issues/6143)) ([babe4da](https://github.com/mikro-orm/mikro-orm/commit/babe4dad18d6eb7b0af154c1db2fb2d7adac3c7a))
* **core:** add `onQuery` hook ([#6200](https://github.com/mikro-orm/mikro-orm/issues/6200)) ([6f98b3c](https://github.com/mikro-orm/mikro-orm/commit/6f98b3cc14c88782f6be6cbb9979064359bfdd73))
* **core:** add `prefixMode` option to embeddables ([#6113](https://github.com/mikro-orm/mikro-orm/issues/6113)) ([5df26e1](https://github.com/mikro-orm/mikro-orm/commit/5df26e1152e060d793d1b9646ab15c8d23fc5c1f)), closes [#6112](https://github.com/mikro-orm/mikro-orm/issues/6112)
* **core:** allow defining multiple named configurations in one config file ([#6201](https://github.com/mikro-orm/mikro-orm/issues/6201)) ([cecea34](https://github.com/mikro-orm/mikro-orm/commit/cecea34c866dcb5a567a226e011b37015d7b8052)), closes [#6067](https://github.com/mikro-orm/mikro-orm/issues/6067)
* **core:** improve support for sharing columns in multiple properties ([05318c1](https://github.com/mikro-orm/mikro-orm/commit/05318c138a0ae4fdcc03e65bd50c0bd8a4e831e7))
* **core:** schedule orphan removal on old 1:1 relations regardless of their init state ([fc9a1c1](https://github.com/mikro-orm/mikro-orm/commit/fc9a1c1c0102eab2bb9fef2def7144e857cce6e8)), closes [#5213](https://github.com/mikro-orm/mikro-orm/issues/5213)
* **core:** upsert managed entities ([#6197](https://github.com/mikro-orm/mikro-orm/issues/6197)) ([a3b5e57](https://github.com/mikro-orm/mikro-orm/commit/a3b5e5704918a44c4d30b1c5a007b9cc648f6130)), closes [#6055](https://github.com/mikro-orm/mikro-orm/issues/6055)
* **core:** validate non-persistent relations are not composite ([#6216](https://github.com/mikro-orm/mikro-orm/issues/6216)) ([16c8b48](https://github.com/mikro-orm/mikro-orm/commit/16c8b48c2e44370c87c227474089b629c56f41f3))
* **entity-generator:** added support for forceUndefined being false ([#5849](https://github.com/mikro-orm/mikro-orm/issues/5849)) ([e0ce840](https://github.com/mikro-orm/mikro-orm/commit/e0ce8405e8ffb680a55b829dd80ae855fe2472dc))
* **migrations:** allow passing list of classes to `migrationsList` ([#6102](https://github.com/mikro-orm/mikro-orm/issues/6102)) ([35d84ac](https://github.com/mikro-orm/mikro-orm/commit/35d84ac7eb407d12dba5397385a0eb8135d8d4b5)), closes [#6099](https://github.com/mikro-orm/mikro-orm/issues/6099)
* **migrations:** allow subscribing to migrator events ([18a425c](https://github.com/mikro-orm/mikro-orm/commit/18a425c091af0535d6b43dfb797edade58822fd2)), closes [#5763](https://github.com/mikro-orm/mikro-orm/issues/5763)
* **mssql:** add support for smalldatetime type ([#6128](https://github.com/mikro-orm/mikro-orm/issues/6128)) ([998509b](https://github.com/mikro-orm/mikro-orm/commit/998509bf22dcd85f87e2506323ca4e3ceee052f6)), closes [#5904](https://github.com/mikro-orm/mikro-orm/issues/5904)
* **query-builder:** add `qb.andHaving()` and `qb.orHaving()` methods ([c36d4c8](https://github.com/mikro-orm/mikro-orm/commit/c36d4c846a62f5693d2050840296d7abbf8b8322)), closes [#5796](https://github.com/mikro-orm/mikro-orm/issues/5796)
* **query-builder:** allow joins on update queries ([782e227](https://github.com/mikro-orm/mikro-orm/commit/782e227515b95f2c072f93de994f21a9160fd3e3)), closes [#6150](https://github.com/mikro-orm/mikro-orm/issues/6150)
* **schema:** diff foreign keys also by the constraint name ([93ade9d](https://github.com/mikro-orm/mikro-orm/commit/93ade9d95c0476ee5543758bd145aa5367ee3fad)), closes [#6146](https://github.com/mikro-orm/mikro-orm/issues/6146)


### Performance Improvements

* **schema:** filter tables before fetching table details ([#6138](https://github.com/mikro-orm/mikro-orm/issues/6138)) ([74bf43f](https://github.com/mikro-orm/mikro-orm/commit/74bf43fa34cc129e4561f6ad5596af9ecbba32a9)), closes [#5900](https://github.com/mikro-orm/mikro-orm/issues/5900)





## [6.3.13](https://github.com/mikro-orm/mikro-orm/compare/v6.3.12...v6.3.13) (2024-10-06)


### Bug Fixes

* **core:** add child `SerializeOptions` to custom `serializer` parameters ([dbfddce](https://github.com/mikro-orm/mikro-orm/commit/dbfddceeeadeb55a95c362b79f4983f28bbb0488)), closes [#5968](https://github.com/mikro-orm/mikro-orm/issues/5968)
* **core:** fix partial loading on to-many relations ([224613f](https://github.com/mikro-orm/mikro-orm/commit/224613fdfdb2c77a57932ba2360ecd41c7a48efc)), closes [#6097](https://github.com/mikro-orm/mikro-orm/issues/6097)
* **core:** fix same-second dates diffing ([#6094](https://github.com/mikro-orm/mikro-orm/issues/6094)) ([cd7ce82](https://github.com/mikro-orm/mikro-orm/commit/cd7ce829a07c844b16430056b032db6947e07356))
* **core:** fix validation for not discovered entity trigger from `Collection` access ([4834920](https://github.com/mikro-orm/mikro-orm/commit/4834920c4f380f87124b7fd569677d1f1db82cb0))
* **core:** ignore non-persisted properties on embeddables ([#6107](https://github.com/mikro-orm/mikro-orm/issues/6107)) ([e688694](https://github.com/mikro-orm/mikro-orm/commit/e6886940b20583fd20fa220a8337fc465bb300b2)), closes [#6105](https://github.com/mikro-orm/mikro-orm/issues/6105)
* **core:** respect joined filters on `em.count()` ([#6115](https://github.com/mikro-orm/mikro-orm/issues/6115)) ([4f0bde5](https://github.com/mikro-orm/mikro-orm/commit/4f0bde5d90a11788f25becc380be396b450de8c4))
* **core:** revert making the `$and/$or` arrays `readonly` ([0e0667c](https://github.com/mikro-orm/mikro-orm/commit/0e0667cd6fea374018a0b242959110a8799b96a4)), closes [#6085](https://github.com/mikro-orm/mikro-orm/issues/6085)
* **postgres:** improve schema diffing for native enums with explicit schema ([#6114](https://github.com/mikro-orm/mikro-orm/issues/6114)) ([fa537b1](https://github.com/mikro-orm/mikro-orm/commit/fa537b128bb5236c1a0b0efb40cf1d8eb5884985)), closes [#6101](https://github.com/mikro-orm/mikro-orm/issues/6101)
* **query-builder:** fix support for update/delete with nested where conditions ([3a451e1](https://github.com/mikro-orm/mikro-orm/commit/3a451e1df531b06809f6e1ba14646943bc2d1703)), closes [#6103](https://github.com/mikro-orm/mikro-orm/issues/6103)
* **query-builder:** improve intellisense on several QB methods ([32113b0](https://github.com/mikro-orm/mikro-orm/commit/32113b0feecac2b61dbbd845cf4f473ccbd05d04))
* **query-builder:** use the correct PK field name for inserts without explicit values ([8706f04](https://github.com/mikro-orm/mikro-orm/commit/8706f0440ef18354ae0181235eaa88413e8dbc91))


### Features

* **core:** improve error message when only abstract entities are discovered ([3835e40](https://github.com/mikro-orm/mikro-orm/commit/3835e4009bc8ba5fcffb0857450572068a38fe3f))


### Performance Improvements

* **core:** simplify lookup of returned values from batch updates ([6caa82a](https://github.com/mikro-orm/mikro-orm/commit/6caa82acf3d57ab7fcd11af7f625c48d8e989222))





## [6.3.12](https://github.com/mikro-orm/mikro-orm/compare/v6.3.11...v6.3.12) (2024-10-01)


### Bug Fixes

* **core:** accept `readonly` arrays in operator where conditions ([#6085](https://github.com/mikro-orm/mikro-orm/issues/6085)) ([1ab24fe](https://github.com/mikro-orm/mikro-orm/commit/1ab24fea1bf8682323f43a835661fd9541512af6))
* **mongo:** ensure `Date` properties are correctly cloned and persisted ([8d81985](https://github.com/mikro-orm/mikro-orm/commit/8d819856d488668b81a187d6335997baab2e075c)), closes [#6078](https://github.com/mikro-orm/mikro-orm/issues/6078)
* **mongo:** fix persisting objects like `ObjectID` in JSON properties ([#6091](https://github.com/mikro-orm/mikro-orm/issues/6091)) ([c28f06f](https://github.com/mikro-orm/mikro-orm/commit/c28f06fbe85b00b0dc03fd3c2c066f000fe81a90))
* **mongo:** fix populating lazy M:N owning sides ([f7e90cb](https://github.com/mikro-orm/mikro-orm/commit/f7e90cb24b128b0edb4bac696dc06d2b4043cba8)), closes [#6079](https://github.com/mikro-orm/mikro-orm/issues/6079)
* **query-builder:** ensure cached `execute('get')` returns a single result instead of an array ([#6084](https://github.com/mikro-orm/mikro-orm/issues/6084)) ([d2da8d0](https://github.com/mikro-orm/mikro-orm/commit/d2da8d0670407fa4fb0e0df9db329b8237016d11)), closes [#6083](https://github.com/mikro-orm/mikro-orm/issues/6083)
* **query-builder:** ensure correct return type for `qb.execute()` ([f48e544](https://github.com/mikro-orm/mikro-orm/commit/f48e5443f3fe3539d24a53dcb6a82f280e3999ee)), closes [#6089](https://github.com/mikro-orm/mikro-orm/issues/6089)


### Features

* **core:** prevent conversion of `many` entities in `oneToMany` from `extractConstructorParams` ([#6093](https://github.com/mikro-orm/mikro-orm/issues/6093)) ([8ba8d7a](https://github.com/mikro-orm/mikro-orm/commit/8ba8d7a77ba42dc762c405ed6f422909db405f1f)), closes [#6092](https://github.com/mikro-orm/mikro-orm/issues/6092)





## [6.3.11](https://github.com/mikro-orm/mikro-orm/compare/v6.3.10...v6.3.11) (2024-09-26)


### Bug Fixes

* **core:** fix diffing of object properties ([55df57f](https://github.com/mikro-orm/mikro-orm/commit/55df57ff1aa84e5d45188d849ba09e91ae6d3642)), closes [#6050](https://github.com/mikro-orm/mikro-orm/issues/6050)
* **core:** fix partial loading with `*` on joined strategy ([1f0dbd4](https://github.com/mikro-orm/mikro-orm/commit/1f0dbd4efdd47875368e31db10e4e6f981adc323)), closes [#6045](https://github.com/mikro-orm/mikro-orm/issues/6045)
* **core:** properly detect when Windows imports need patching ([#6035](https://github.com/mikro-orm/mikro-orm/issues/6035)) ([a6c4dea](https://github.com/mikro-orm/mikro-orm/commit/a6c4deaa6eab58a5b4581d4b2cdef34c358d0a21))
* **core:** skip extra query when loading inverse side of 1:1 relation with a filter ([ccf099f](https://github.com/mikro-orm/mikro-orm/commit/ccf099f117a9a30a548b135189bd87bf51fd7ac5))
* **core:** support atomic updates on properties with custom types ([951284b](https://github.com/mikro-orm/mikro-orm/commit/951284bd66457a74ae7c2eca5a87f7918a0ecd13)), closes [#6030](https://github.com/mikro-orm/mikro-orm/issues/6030)
* **core:** support multi update on mixed STI entities ([e1deb0d](https://github.com/mikro-orm/mikro-orm/commit/e1deb0d8b6de995898132764ad3448d3d0f1a3ba)), closes [#6069](https://github.com/mikro-orm/mikro-orm/issues/6069)
* **migrations:** use ORM logger and respect `loggerFactory` ([e845c26](https://github.com/mikro-orm/mikro-orm/commit/e845c26b74a85948249e72dc75817a58e0cf7fd6)), closes [#6039](https://github.com/mikro-orm/mikro-orm/issues/6039)
* **postgres:** improve timezone handling for negative timezone offsets ([52a503c](https://github.com/mikro-orm/mikro-orm/commit/52a503c8314222835a3b61e3e37325a15c3014b8))
* **postgres:** set max identifier length to 63 characters ([5b866fa](https://github.com/mikro-orm/mikro-orm/commit/5b866fabb3de4a7c573051e22dda1a2723a5b94e)), closes [#6042](https://github.com/mikro-orm/mikro-orm/issues/6042)
* **schema:** ensure `CREATE TABLE` DDL for `tinyint/smallint/mediumint` primary keys ([#6065](https://github.com/mikro-orm/mikro-orm/issues/6065)) ([e2738cc](https://github.com/mikro-orm/mikro-orm/commit/e2738cc889b0798a18961d0d9424a14148256efa))
* **schema:** ensure `unsigned: false` works for primary keys ([#6063](https://github.com/mikro-orm/mikro-orm/issues/6063)) ([f14a6b4](https://github.com/mikro-orm/mikro-orm/commit/f14a6b412f4a2b855e1db80048196c1498f6f85b)), closes [#6057](https://github.com/mikro-orm/mikro-orm/issues/6057)
* **schema:** resolve missing auto_increment for PK in `MySQL/MariaDB` update DDL ([#6073](https://github.com/mikro-orm/mikro-orm/issues/6073)) ([984758f](https://github.com/mikro-orm/mikro-orm/commit/984758fdb6aaf3744f96a22c5a8e5f7db2d16850)), closes [#6072](https://github.com/mikro-orm/mikro-orm/issues/6072)


### Features

* **core:** load root entities via `em.populate()` ([b7c3f69](https://github.com/mikro-orm/mikro-orm/commit/b7c3f695fe4e900d0fecd5f7f4b8261847a2964e)), closes [#6032](https://github.com/mikro-orm/mikro-orm/issues/6032)
* **mongo:** improve error logging for `ensureIndexes` ([faa2a00](https://github.com/mikro-orm/mikro-orm/commit/faa2a0066f017082a508fe5ccd4a8d4d519ef280)), closes [#4486](https://github.com/mikro-orm/mikro-orm/issues/4486)


### Performance Improvements

* **core:** reduce nesting of `toPOJO()` serializer ([4b263f3](https://github.com/mikro-orm/mikro-orm/commit/4b263f33215c9761263a1b51d87d1be7aa36ba40))





## [6.3.10](https://github.com/mikro-orm/mikro-orm/compare/v6.3.9...v6.3.10) (2024-09-15)


### Bug Fixes

* **core:** allow accessing PK props on `Ref` properties with partial loading ([32d588d](https://github.com/mikro-orm/mikro-orm/commit/32d588d779c1773e571637fc89cc86a2ece0054c))
* **core:** fix dynamic imports on Windows ([#6020](https://github.com/mikro-orm/mikro-orm/issues/6020)) ([e697ec2](https://github.com/mikro-orm/mikro-orm/commit/e697ec298fd37c6db7d3a425a7f6bd4b1a2163fc))
* **core:** fix mapping of version properties from batch updates ([ec521c9](https://github.com/mikro-orm/mikro-orm/commit/ec521c9792b0a96dd98cfe36fc6c5d77de525b15)), closes [#6016](https://github.com/mikro-orm/mikro-orm/issues/6016) [#6022](https://github.com/mikro-orm/mikro-orm/issues/6022)
* **core:** respect context name in `@EnsureRequestContext()` ([4574831](https://github.com/mikro-orm/mikro-orm/commit/457483166cf1f57e17a8218965590389706a2b20))
* **core:** support dynamic discovery via `EntitySchema` ([3fde7d4](https://github.com/mikro-orm/mikro-orm/commit/3fde7d42a6bc2cac4374d07d22019135fa4963d9)), closes [#6026](https://github.com/mikro-orm/mikro-orm/issues/6026)
* **migrations:** support multiline strings in `addSql()` ([#6017](https://github.com/mikro-orm/mikro-orm/issues/6017)) ([bc14925](https://github.com/mikro-orm/mikro-orm/commit/bc149258495939e638a8f5b360782b144244c25c)), closes [#6015](https://github.com/mikro-orm/mikro-orm/issues/6015)
* **mongo:** support partial loading of M:N owning sides ([#6027](https://github.com/mikro-orm/mikro-orm/issues/6027)) ([e53a7d9](https://github.com/mikro-orm/mikro-orm/commit/e53a7d937d50309bafb9113681ca0d7afdbe9485))





## [6.3.9](https://github.com/mikro-orm/mikro-orm/compare/v6.3.8...v6.3.9) (2024-09-09)


### Bug Fixes

* **core:** allow proper select with embedded many to many ([#5997](https://github.com/mikro-orm/mikro-orm/issues/5997)) ([8b30ae2](https://github.com/mikro-orm/mikro-orm/commit/8b30ae2a301c2e147d90983f4eaa08eb722e118f)), closes [#5992](https://github.com/mikro-orm/mikro-orm/issues/5992)
* **core:** fix expansion of array conditions to `$in` operator for raw values ([59c627e](https://github.com/mikro-orm/mikro-orm/commit/59c627e92226e4745c5fc81b4c4b6e4fb59d75d2))
* **core:** fix hydration of datetime when provided a ISO string value via `em.create()` ([2992046](https://github.com/mikro-orm/mikro-orm/commit/2992046a8cc64cf2995637cb158d332e326a0822))
* **core:** implement joined filters via `populateFilter` option, separately from `populateWhere` ([#6003](https://github.com/mikro-orm/mikro-orm/issues/6003)) ([9d0a022](https://github.com/mikro-orm/mikro-orm/commit/9d0a0227e474d0bcdf5e4757d2be13595df669c7)), closes [#5893](https://github.com/mikro-orm/mikro-orm/issues/5893)
* **mongo:** allow ordering by object embedded properties ([2a9ffa3](https://github.com/mikro-orm/mikro-orm/commit/2a9ffa3a3d58ae7cf01a644277aa15cee0967fb7)), closes [#6002](https://github.com/mikro-orm/mikro-orm/issues/6002)
* **postgres:** fix casting of JSON values when used with `$in` operator ([840d3cd](https://github.com/mikro-orm/mikro-orm/commit/840d3cdc220e1e70e2090951106862238ba4a096)), closes [#6000](https://github.com/mikro-orm/mikro-orm/issues/6000)
* **postgres:** fix diffing vector columns without length ([2f7a7fb](https://github.com/mikro-orm/mikro-orm/commit/2f7a7fb1dc07cc65c54e4501249fca3a478fc0f5)), closes [#6008](https://github.com/mikro-orm/mikro-orm/issues/6008)





## [6.3.8](https://github.com/mikro-orm/mikro-orm/compare/v6.3.7...v6.3.8) (2024-09-04)


### Bug Fixes

* **core:** check proptotype chain while cloning ([#5979](https://github.com/mikro-orm/mikro-orm/issues/5979)) ([d5eeee5](https://github.com/mikro-orm/mikro-orm/commit/d5eeee5322abf13f47f29d32cf70a75348db0fe1)), closes [/github.com/reforms/ts-jenum/blob/e1a45f54537ec5bd6abc258391e656e8c6339595/src/ts/jenum.ts#L181-L184](https://github.com//github.com/reforms/ts-jenum/blob/e1a45f54537ec5bd6abc258391e656e8c6339595/src/ts/jenum.ts/issues/L181-L184) [/github.com/mikro-orm/mikro-orm/blob/c0dacd8964786118d094fb6f88c3c136bcfa7115/packages/core/src/utils/clone.ts#L123](https://github.com//github.com/mikro-orm/mikro-orm/blob/c0dacd8964786118d094fb6f88c3c136bcfa7115/packages/core/src/utils/clone.ts/issues/L123)
* **core:** fix populating lazy scalar properties inside embeddables ([ffcd0e0](https://github.com/mikro-orm/mikro-orm/commit/ffcd0e03387591d3a81f7f0da6f8e9dc80283a43)), closes [#5956](https://github.com/mikro-orm/mikro-orm/issues/5956)
* **core:** improve support for embeddables in `em.upsert()` ([78dbeed](https://github.com/mikro-orm/mikro-orm/commit/78dbeed02155ac0e28307a6bbeb64765902e24b4)), closes [#5969](https://github.com/mikro-orm/mikro-orm/issues/5969)
* **core:** infer runtime type based on `new Date()` property initializer ([ed0560b](https://github.com/mikro-orm/mikro-orm/commit/ed0560b8f761a0b326be062f6f40b6fabaabaac7))
* **core:** support collection operators with non-standard primary keys ([171793f](https://github.com/mikro-orm/mikro-orm/commit/171793f81b9c8c5db3cc86ba50ae97897465bf25)), closes [#5989](https://github.com/mikro-orm/mikro-orm/issues/5989)
* **postgres:** fix parsing of `timestamptz` values with negative timezone ([8ccc925](https://github.com/mikro-orm/mikro-orm/commit/8ccc925cefe85655199c5f5f83006e69500cb6c1))
* **schema:** change default of `disableForeignKeys` to false ([#5993](https://github.com/mikro-orm/mikro-orm/issues/5993)) ([8a8aa2d](https://github.com/mikro-orm/mikro-orm/commit/8a8aa2de479c75cb91c60854450f1d487707db3d))





## [6.3.7](https://github.com/mikro-orm/mikro-orm/compare/v6.3.6...v6.3.7) (2024-08-28)


### Bug Fixes

* **core:** don't double encode JSON properties inside object/array embeddables ([f3321f9](https://github.com/mikro-orm/mikro-orm/commit/f3321f95974b8cf50286f4cce81b49807b3c24a5)), closes [#5963](https://github.com/mikro-orm/mikro-orm/issues/5963)
* **core:** fix hydration of collections with `forceEntityConstructor` enabled ([d4d8506](https://github.com/mikro-orm/mikro-orm/commit/d4d850645a54e1decae227dfcfb7547486f83889)), closes [#5972](https://github.com/mikro-orm/mikro-orm/issues/5972)
* **core:** provide entity instance in object constructor params for m:1/1:1 properties ([fe2d129](https://github.com/mikro-orm/mikro-orm/commit/fe2d129fb1c8e2c28124022f6cd920bc7553dabc))
* **core:** respect context in EM transaction methods ([8912185](https://github.com/mikro-orm/mikro-orm/commit/8912185048a88f145f1c64d5f8fe6e7526e633ff))
* **core:** respect entity level `forceConstructor` option ([c642a49](https://github.com/mikro-orm/mikro-orm/commit/c642a495bf1a3afefbd6f1174f1f3763382934dd))
* **query-builder:** ensure the correct order of parameters when handing nested joins ([10a858d](https://github.com/mikro-orm/mikro-orm/commit/10a858debff566e9a64f698f0ad3610d89e777df)), closes [#5955](https://github.com/mikro-orm/mikro-orm/issues/5955)
* **sql:** correct cursor conditions application on virtual entities ([#5973](https://github.com/mikro-orm/mikro-orm/issues/5973)) ([fc782d3](https://github.com/mikro-orm/mikro-orm/commit/fc782d3512d302330e9b79924317219954f4b190))





## [6.3.6](https://github.com/mikro-orm/mikro-orm/compare/v6.3.5...v6.3.6) (2024-08-14)


### Bug Fixes

* **core:** ensure other conditions do not override collection operator conditions ([97cdc9d](https://github.com/mikro-orm/mikro-orm/commit/97cdc9db96a37630736cafb5f901b22a6f348f65))
* **core:** fix hydration of polymorphic embeddables with overlapping property names ([ab5c595](https://github.com/mikro-orm/mikro-orm/commit/ab5c595e3fb97e95a6e86d4d8c32d4e030a84ba4)), closes [#5935](https://github.com/mikro-orm/mikro-orm/issues/5935)
* **postgres:** do not cast `json` columns to `text` ([574390b](https://github.com/mikro-orm/mikro-orm/commit/574390b32488757364fc5d3be3488f585421d461)), closes [#5936](https://github.com/mikro-orm/mikro-orm/issues/5936)
* **schema:** recreate FKs when changing column type ([8797c64](https://github.com/mikro-orm/mikro-orm/commit/8797c64330ce07e6a38e508dc5ab3e6faa9e2be3))





## [6.3.5](https://github.com/mikro-orm/mikro-orm/compare/v6.3.4...v6.3.5) (2024-08-11)


### Bug Fixes

* **core:** track changes on non-scalar properties ([a02c727](https://github.com/mikro-orm/mikro-orm/commit/a02c727233fab72a23f0fd4c4419f17ab552fd5d)), closes [#5750](https://github.com/mikro-orm/mikro-orm/issues/5750)
* **entity-generator:** ensure `columnType` is emitted correctly and when necessary ([#5930](https://github.com/mikro-orm/mikro-orm/issues/5930)) ([72333ad](https://github.com/mikro-orm/mikro-orm/commit/72333ad506129834185f39d44457fdfb947df35c)), closes [#5928](https://github.com/mikro-orm/mikro-orm/issues/5928)
* **entity-generator:** fix the search for FK indexes to only match exact columns, not "at least" ([#5924](https://github.com/mikro-orm/mikro-orm/issues/5924)) ([05a8808](https://github.com/mikro-orm/mikro-orm/commit/05a88084b93ca2d63dc8ee2adfaae50f8357de1d)), closes [#5912](https://github.com/mikro-orm/mikro-orm/issues/5912)
* **entity-generator:** unknown type defaults always use default/defaultRaw, never runtime ([#5927](https://github.com/mikro-orm/mikro-orm/issues/5927)) ([dcc8227](https://github.com/mikro-orm/mikro-orm/commit/dcc8227e2623d47ea4562c9c575e5ab9c3d2417f))
* **postgres:** allow string value for `$overlap/$contains/$contained` operators ([6c1b12a](https://github.com/mikro-orm/mikro-orm/commit/6c1b12af7c04414b156180e72c95118f8a5858fb))
* **postgres:** detect native enums with same name but different schema ([31735e5](https://github.com/mikro-orm/mikro-orm/commit/31735e5df428205ffc53cee3e36a6b56d1caa17f)), closes [#5905](https://github.com/mikro-orm/mikro-orm/issues/5905)
* **postgres:** do not produce extra updates for fulltext properties ([d18e5ed](https://github.com/mikro-orm/mikro-orm/commit/d18e5ede53886abdf32ac036e41a3bc4e8f293cf)), closes [#5908](https://github.com/mikro-orm/mikro-orm/issues/5908)
* **postgres:** respect `timezone` option and interpret `timestamp` columns in UTC by default ([#5916](https://github.com/mikro-orm/mikro-orm/issues/5916)) ([1da0722](https://github.com/mikro-orm/mikro-orm/commit/1da07220ea5ac3f70b9244605b5e6367cf8f8d0c)), closes [#5591](https://github.com/mikro-orm/mikro-orm/issues/5591)
* **sql:** support cursor-based pagination on virtual entities ([b86799c](https://github.com/mikro-orm/mikro-orm/commit/b86799c8d30ef2c93b80e8c69b4dcbe5b3d67d9f)), closes [#5922](https://github.com/mikro-orm/mikro-orm/issues/5922)


### Features

* **cli:** detect `bun` when checking for TS support ([e87ebc9](https://github.com/mikro-orm/mikro-orm/commit/e87ebc92e6cf59af65303b21ee38a675ce608d64))
* **core:** add `RequestContext.enter()` which uses `ALS.enterWith()` ([dc06f60](https://github.com/mikro-orm/mikro-orm/commit/dc06f60cc42f4359a5c7a06248767d86cd9c84e9))





## [6.3.4](https://github.com/mikro-orm/mikro-orm/compare/v6.3.3...v6.3.4) (2024-08-06)


### Bug Fixes

* **core:** adjust collection owner's serialization context when lazy-loading ([#5903](https://github.com/mikro-orm/mikro-orm/issues/5903)) ([57f234b](https://github.com/mikro-orm/mikro-orm/commit/57f234bae7ecb212f19f85de78234280f6d35f3a)), closes [#5559](https://github.com/mikro-orm/mikro-orm/issues/5559)
* **core:** do not convert bigints with mapping to `number` to `string` on serialization ([ee24f1f](https://github.com/mikro-orm/mikro-orm/commit/ee24f1f0f017d8e7b4544f6cb1a39eab29dfb413)), closes [#5839](https://github.com/mikro-orm/mikro-orm/issues/5839)
* **core:** fix populating lazy properties inside inlined embeddables ([8d1e925](https://github.com/mikro-orm/mikro-orm/commit/8d1e9252771c9d6069afd3a227fdb38cf3d0d86a)), closes [#5848](https://github.com/mikro-orm/mikro-orm/issues/5848)
* **core:** merge enum items from STI entities with the same name ([06fffbd](https://github.com/mikro-orm/mikro-orm/commit/06fffbd1e1fb5097d2b6affb4f5b216ccb391093)), closes [#5807](https://github.com/mikro-orm/mikro-orm/issues/5807)
* **migrations:** use `override` keyword in TS migration files ([d2f7b83](https://github.com/mikro-orm/mikro-orm/commit/d2f7b83557431da53c0fe0c2011cddee67ceac05)), closes [#5634](https://github.com/mikro-orm/mikro-orm/issues/5634)
* **mssql:** convert tuple comparison queries to simple `and/or` conditions ([#5906](https://github.com/mikro-orm/mikro-orm/issues/5906)) ([c3c3519](https://github.com/mikro-orm/mikro-orm/commit/c3c3519db72ab15810fcb65d764541ab1fcc0130))
* **query-builder:** do not return itself from `qb.applyFilters()` ([6be2603](https://github.com/mikro-orm/mikro-orm/commit/6be2603b27eb861bdbc90a1c29000a160d523aaf))
* **schema:** respect check constraints from base entities ([22b7e97](https://github.com/mikro-orm/mikro-orm/commit/22b7e97040792d7b56676daab99de69a5ae58b6c))
* **sqlite:** allow tuple comparison ([3caa50a](https://github.com/mikro-orm/mikro-orm/commit/3caa50a6cd84c3ae153d38781c999a871a642b40))





## [6.3.3](https://github.com/mikro-orm/mikro-orm/compare/v6.3.2...v6.3.3) (2024-08-03)


### Bug Fixes

* **core:** ensure `@CreateRequestContext()` works when invoked from explicit transaction ([de0b515](https://github.com/mikro-orm/mikro-orm/commit/de0b51526e8e5e58b73069a3e53083f5f5139aed))
* **core:** fix unnecessary populate query when partial loading via joined strategy ([33da574](https://github.com/mikro-orm/mikro-orm/commit/33da5747b5b52ccdd36ec3aced707a6a90423f47)), closes [#5889](https://github.com/mikro-orm/mikro-orm/issues/5889)
* **knex:** update `PoolConfig` interface to match what knex supports ([#5892](https://github.com/mikro-orm/mikro-orm/issues/5892)) ([eb5d4a1](https://github.com/mikro-orm/mikro-orm/commit/eb5d4a1d065b4028e0ba211a6783014a645e50cc))
* **knex:** use nested join for `populateWhere` condition ([#5893](https://github.com/mikro-orm/mikro-orm/issues/5893)) ([24e82c7](https://github.com/mikro-orm/mikro-orm/commit/24e82c7a990ba1ebb37ff26f85e66283f3c65a1b)), closes [#5872](https://github.com/mikro-orm/mikro-orm/issues/5872)
* **query-builder:** fix processing of nested condition when there is a collection in embedded field names ([6bf635b](https://github.com/mikro-orm/mikro-orm/commit/6bf635b0944949f37a7bfdf22a6934dc958d08b6)), closes [#5894](https://github.com/mikro-orm/mikro-orm/issues/5894)
* **reflection:** respect `outDir` when finding the source file in production build ([fe54d45](https://github.com/mikro-orm/mikro-orm/commit/fe54d45a659c81bb2b8793085c7b005478c12a97)), closes [#5536](https://github.com/mikro-orm/mikro-orm/issues/5536)


### Features

* **query-builder:** add `qb.applyFilters()` method ([0aaaa4f](https://github.com/mikro-orm/mikro-orm/commit/0aaaa4fe7087e874cdb97b81ddf6c9da90def259)), closes [#4876](https://github.com/mikro-orm/mikro-orm/issues/4876)





## [6.3.2](https://github.com/mikro-orm/mikro-orm/compare/v6.3.1...v6.3.2) (2024-08-01)


### Bug Fixes

* **core:** fix cancelling orphan removal on m:1 relations ([7b30844](https://github.com/mikro-orm/mikro-orm/commit/7b30844d8046bfd74d6c346b3bcd566b2f879a10)), closes [#5884](https://github.com/mikro-orm/mikro-orm/issues/5884)
* **core:** fix overriding not initialized 1:m collection without orphan removal ([517108b](https://github.com/mikro-orm/mikro-orm/commit/517108bd5a2defd15a2b6d677429e0b4d06d5422)), closes [#5883](https://github.com/mikro-orm/mikro-orm/issues/5883)
* **reflection:** fix type inference when intersecting with `Opt` or `Hidden` ([951c805](https://github.com/mikro-orm/mikro-orm/commit/951c805eb6c26239e2868a84c7e25c031cb26aaa)), closes [#5881](https://github.com/mikro-orm/mikro-orm/issues/5881)





## [6.3.1](https://github.com/mikro-orm/mikro-orm/compare/v6.3.0...v6.3.1) (2024-07-25)


### Bug Fixes

* **core:** always check TS config files if TS support is detected ([eb100fe](https://github.com/mikro-orm/mikro-orm/commit/eb100fec7b06deb1e653b594f730c901ec8ce8e7)), closes [#5852](https://github.com/mikro-orm/mikro-orm/issues/5852)
* **core:** discover base entities first to fix detection of STI when root entity not explicitly listed ([7c1976f](https://github.com/mikro-orm/mikro-orm/commit/7c1976f0d03fcef2012fbf3e87158cae4cfee81a))
* **core:** fix CreateRequestContext not working with callback returning EntityManager ([#5873](https://github.com/mikro-orm/mikro-orm/issues/5873)) ([3de546d](https://github.com/mikro-orm/mikro-orm/commit/3de546d9c972c6c351db6dceed7a86dec6fac3b2)), closes [1#L132](https://github.com/1/issues/L132)
* **mssql:** do not escape charecters that don't need escaping ([#5860](https://github.com/mikro-orm/mikro-orm/issues/5860)) ([6730978](https://github.com/mikro-orm/mikro-orm/commit/6730978b6c7003e45ed97f9d2d7c5c0bc9262e26)), closes [mikro-orm#5811](https://github.com/mikro-orm/issues/5811)
* **mssql:** do not escape new line character ([97919ce](https://github.com/mikro-orm/mikro-orm/commit/97919ce479fc5e2e00a3bf24a511ec29a2279d1b)), closes [#5811](https://github.com/mikro-orm/mikro-orm/issues/5811)
* **schema:** skip db default inference only for polymorphic embeddables ([925c69e](https://github.com/mikro-orm/mikro-orm/commit/925c69ef6c406fb73acada47484b9e74fe796520)), closes [#5847](https://github.com/mikro-orm/mikro-orm/issues/5847)


### Features

* **core:** support `Date` type on primary keys ([#5855](https://github.com/mikro-orm/mikro-orm/issues/5855)) ([f91d57c](https://github.com/mikro-orm/mikro-orm/commit/f91d57c4a82754dfe0c055bcc6813cbec8ac9c1b)), closes [#5842](https://github.com/mikro-orm/mikro-orm/issues/5842)





# [6.3.0](https://github.com/mikro-orm/mikro-orm/compare/v6.2.9...v6.3.0) (2024-07-18)


### Bug Fixes

* **cli:** enforce `moduleResolution: 'nodenext'` for CLI context ([d5d7f38](https://github.com/mikro-orm/mikro-orm/commit/d5d7f381363ab776b3c3af04a925a5547dbcdb65)), closes [#5514](https://github.com/mikro-orm/mikro-orm/issues/5514)
* **core:** allow `em.transactional` handler to be synchronous ([#5696](https://github.com/mikro-orm/mikro-orm/issues/5696)) ([fd56714](https://github.com/mikro-orm/mikro-orm/commit/fd56714e06e39c2724a3193b8b07279b8fb6c91f))
* **core:** allow passing `null` to optional properties in `em.create()` ([df0db99](https://github.com/mikro-orm/mikro-orm/commit/df0db996aad03a1ad98bf4c45dbb4832cd50a1d8)), closes [#5827](https://github.com/mikro-orm/mikro-orm/issues/5827)
* **core:** ensure correct identity when upserting without primary key ([cdbab12](https://github.com/mikro-orm/mikro-orm/commit/cdbab12977cd9b6709442bb4b0838326b2501e98)), closes [#5702](https://github.com/mikro-orm/mikro-orm/issues/5702)
* **core:** ensure correct mapping of related columns to owning entity fields for complex relations ([#5630](https://github.com/mikro-orm/mikro-orm/issues/5630)) ([302600e](https://github.com/mikro-orm/mikro-orm/commit/302600e1fe670b562fa926c7239451a510808b24)), closes [#5629](https://github.com/mikro-orm/mikro-orm/issues/5629)
* **core:** ensure correct mapping to native bigint in sqlite and mysql ([a16b801](https://github.com/mikro-orm/mikro-orm/commit/a16b801f1f4ed8bfa01cf236a25c391c70a3cbba)), closes [#5737](https://github.com/mikro-orm/mikro-orm/issues/5737)
* **core:** fix auto flush mode for `em.count()` ([62db127](https://github.com/mikro-orm/mikro-orm/commit/62db127f343f366d7aca5293aa718ca63d265369))
* **core:** fix auto flush mode for `em.findAndCount()` ([a572869](https://github.com/mikro-orm/mikro-orm/commit/a572869316660d26645d04f748cdf653b0989924))
* **core:** fix batch update of nullable embedded arrays ([c1ea284](https://github.com/mikro-orm/mikro-orm/commit/c1ea284bb78f16b56278cd4a4b219516fc9681e7)), closes [#5723](https://github.com/mikro-orm/mikro-orm/issues/5723)
* **core:** fix detection of constructor parameters with default object value ([58e8c2a](https://github.com/mikro-orm/mikro-orm/commit/58e8c2afea24dbd45428b83343e6a344a6ae302d)), closes [#5710](https://github.com/mikro-orm/mikro-orm/issues/5710)
* **core:** fix handling of pivot entities with M:N relations ([fa89731](https://github.com/mikro-orm/mikro-orm/commit/fa8973166373b45ceeebeb9279786498ce24362e)), closes [#5774](https://github.com/mikro-orm/mikro-orm/issues/5774)
* **core:** fix handling of raw query key of where condition with `[]` on right side ([1e76509](https://github.com/mikro-orm/mikro-orm/commit/1e76509792d4f1b0172c77b2d6204b283d101cc2)), closes [#5825](https://github.com/mikro-orm/mikro-orm/issues/5825)
* **core:** fix populating entity graph with cycles ([6505510](https://github.com/mikro-orm/mikro-orm/commit/6505510f56cab1b2f09edb02e488782ef160ebd7))
* **core:** fix processing of nullable embedded arrays ([01612a1](https://github.com/mikro-orm/mikro-orm/commit/01612a15b3dee19fc603c8fcc7f65d4c4948e5a2)), closes [#5715](https://github.com/mikro-orm/mikro-orm/issues/5715)
* **core:** ignore existing contexts in `@CreateRequestContext()` ([1bb4e22](https://github.com/mikro-orm/mikro-orm/commit/1bb4e22e17537600ef7f10f02aa638c3b9ce609e)), closes [#5801](https://github.com/mikro-orm/mikro-orm/issues/5801)
* **core:** improve handling of JSON properties to support numeric strings in all drivers ([#5780](https://github.com/mikro-orm/mikro-orm/issues/5780)) ([fc50c5f](https://github.com/mikro-orm/mikro-orm/commit/fc50c5f5f28f0764115631900edac24bc734afa4)), closes [#5773](https://github.com/mikro-orm/mikro-orm/issues/5773)
* **core:** make `raw()` accept readonly params ([#5832](https://github.com/mikro-orm/mikro-orm/issues/5832)) ([7f9daf7](https://github.com/mikro-orm/mikro-orm/commit/7f9daf76907b1832a52caf9b909516746bfe9c4d))
* **core:** respect `populate` option in `Reference.load` for loaded relations ([04fb826](https://github.com/mikro-orm/mikro-orm/commit/04fb826ba96426eb700284d923887594f3f7f09e)), closes [#5711](https://github.com/mikro-orm/mikro-orm/issues/5711)
* **core:** respect `populateOrderBy` with `select-in` strategy ([3b83d29](https://github.com/mikro-orm/mikro-orm/commit/3b83d29783266e86e711440ad8f9725710ca205d)), closes [#5693](https://github.com/mikro-orm/mikro-orm/issues/5693)
* **core:** respect nullability of wrapped types for ScalarReference's ([#5722](https://github.com/mikro-orm/mikro-orm/issues/5722)) ([a1b8f07](https://github.com/mikro-orm/mikro-orm/commit/a1b8f075e6c71d45e764cc9342058d3bfd2d2406))
* **core:** respect parent property prefix when child has `prefix: false` ([94367b8](https://github.com/mikro-orm/mikro-orm/commit/94367b80543a0efdd8225b897a2255f976bbe2cc)), closes [#5642](https://github.com/mikro-orm/mikro-orm/issues/5642)
* **core:** support for TS 5.5 ([2fd7359](https://github.com/mikro-orm/mikro-orm/commit/2fd7359467ed2e5d8409b342a4bc2b2d52a1bb7c))
* **core:** support overloading embedded properties ([#5784](https://github.com/mikro-orm/mikro-orm/issues/5784)) ([c57b528](https://github.com/mikro-orm/mikro-orm/commit/c57b528645042876d71d5816156679a31bdbf215)), closes [#2987](https://github.com/mikro-orm/mikro-orm/issues/2987)
* **core:** use `NonNullable` instead of the internal `Defined` type ([8ef28c4](https://github.com/mikro-orm/mikro-orm/commit/8ef28c4f34eacce23a5958be9e04d6f3bdcb1029))
* **core:** use the same transaction context in `em.refresh()` ([dd17706](https://github.com/mikro-orm/mikro-orm/commit/dd177066d61f9d2ca6c9a7fc9611d8a5477487dc)), closes [#5753](https://github.com/mikro-orm/mikro-orm/issues/5753)
* **core:** using `EntityData<Entity, true>` now works with `IType` ([#5810](https://github.com/mikro-orm/mikro-orm/issues/5810)) ([f339ef5](https://github.com/mikro-orm/mikro-orm/commit/f339ef561285576a032bb12c1236bbe77888bce0))
* **entity-generator:** correctly serialize string prefixes in embedded references ([#5826](https://github.com/mikro-orm/mikro-orm/issues/5826)) ([7882bca](https://github.com/mikro-orm/mikro-orm/commit/7882bca1f029f331ea4af4e52e7f76c02ede0c84))
* **entity-generator:** fix handling of primary keys that are foreign keys or enums ([#5673](https://github.com/mikro-orm/mikro-orm/issues/5673)) ([b10413f](https://github.com/mikro-orm/mikro-orm/commit/b10413f3b1b5548118b02aa90e39bb69d8473d4f))
* **entity-generator:** fixed default values for enums ([#5765](https://github.com/mikro-orm/mikro-orm/issues/5765)) ([58d914d](https://github.com/mikro-orm/mikro-orm/commit/58d914db32c8a06727fd9087bbcc4fda1117d086))
* **entity-generator:** generate all bidirectional relations in case of conflicts ([#5779](https://github.com/mikro-orm/mikro-orm/issues/5779)) ([af845f1](https://github.com/mikro-orm/mikro-orm/commit/af845f1aee8b8925498b2bb53fbf74e522efc2cc)), closes [#5738](https://github.com/mikro-orm/mikro-orm/issues/5738)
* **entity-generator:** include all entity options in EntitySchema definitions ([#5674](https://github.com/mikro-orm/mikro-orm/issues/5674)) ([94ef44e](https://github.com/mikro-orm/mikro-orm/commit/94ef44e28aa3420e0ba2f83d9f6830dcb3e56302))
* **entity-generator:** output all DB related info even for virtual properties ([#5817](https://github.com/mikro-orm/mikro-orm/issues/5817)) ([845b75c](https://github.com/mikro-orm/mikro-orm/commit/845b75ce3b23fc9957edd4db0a19774ca648fdf5))
* **entity-generator:** output entity and prop comments ([#5699](https://github.com/mikro-orm/mikro-orm/issues/5699)) ([4ef21c4](https://github.com/mikro-orm/mikro-orm/commit/4ef21c4388c488fdb4db1f159f0d8250fd620fc6))
* **entity-generator:** support complex enum names and values ([#5670](https://github.com/mikro-orm/mikro-orm/issues/5670)) ([7dcb7be](https://github.com/mikro-orm/mikro-orm/commit/7dcb7beff1a74606831f073549b530ba0e1bb7a1))
* **entity-generator:** when using esmImport, FKs are now wrapped with Rel ([#5771](https://github.com/mikro-orm/mikro-orm/issues/5771)) ([c28ab16](https://github.com/mikro-orm/mikro-orm/commit/c28ab16810bb62aa6dd20dd8442eef902cd68a4d))
* **mssql:** add proper support for MSSQL's native "varchar" type ([#5685](https://github.com/mikro-orm/mikro-orm/issues/5685)) ([0b514ce](https://github.com/mikro-orm/mikro-orm/commit/0b514ce7378df21ef414027f993267f2ecbe681a))
* **mssql:** fix handling of non-UTC timezones ([e78696c](https://github.com/mikro-orm/mikro-orm/commit/e78696c548e14be3e00ba5595697816db4c9dd52)), closes [#5695](https://github.com/mikro-orm/mikro-orm/issues/5695)
* **mssql:** only escape strings and unicode strings when necessary ([#5786](https://github.com/mikro-orm/mikro-orm/issues/5786)) ([b4e0914](https://github.com/mikro-orm/mikro-orm/commit/b4e0914772356285bcbb9362a4df2044438b4cd7)), closes [#5811](https://github.com/mikro-orm/mikro-orm/issues/5811)
* **mysql:** fix support for older MySQL versions than v8.0.13 when reading indexes ([#5654](https://github.com/mikro-orm/mikro-orm/issues/5654)) ([3c4f665](https://github.com/mikro-orm/mikro-orm/commit/3c4f6658d05d2b71c79ba672e1f20c44f43da1f2)), closes [#5653](https://github.com/mikro-orm/mikro-orm/issues/5653)
* **postgres:** implement diffing support for `vector` type ([9eadac1](https://github.com/mikro-orm/mikro-orm/commit/9eadac187eb92d6ef098a0552e2c94967ebf2a60)), closes [#5739](https://github.com/mikro-orm/mikro-orm/issues/5739)
* **postgres:** put new native enum values into the correct position ([f79e3bc](https://github.com/mikro-orm/mikro-orm/commit/f79e3bc9063ce34e6fc5ad1c3a9abc3630c1cabe)), closes [#5791](https://github.com/mikro-orm/mikro-orm/issues/5791)
* **postgresql:** ignore tables that use inheritance during schema diffing ([#5648](https://github.com/mikro-orm/mikro-orm/issues/5648)) ([55f452a](https://github.com/mikro-orm/mikro-orm/commit/55f452a7d9061d04244178f87b21df3e0d32f6f4))
* **postgres:** respect empty string in enum items ([c02f12e](https://github.com/mikro-orm/mikro-orm/commit/c02f12e3d835101041fe62a92fd32908d346b789)), closes [#5751](https://github.com/mikro-orm/mikro-orm/issues/5751)
* **postgres:** support enum arrays with special characters ([54b30cb](https://github.com/mikro-orm/mikro-orm/commit/54b30cb8e043cd9cc5d960a609363cc7d5c4ba5a)), closes [#5781](https://github.com/mikro-orm/mikro-orm/issues/5781)
* **query-builder:** don't use alias in more complex queries when not needed ([#5679](https://github.com/mikro-orm/mikro-orm/issues/5679)) ([ad347e7](https://github.com/mikro-orm/mikro-orm/commit/ad347e797a48aef8f91c66ddf67dcf9b3332ed75)), closes [#5676](https://github.com/mikro-orm/mikro-orm/issues/5676)
* **query-builder:** interpolate raw query params early to ensure the correct binding position ([9bd0fe9](https://github.com/mikro-orm/mikro-orm/commit/9bd0fe90c0649d0342de5eca7c19fc48de9ba65f)), closes [#5706](https://github.com/mikro-orm/mikro-orm/issues/5706)
* **query-builder:** process raw query fragments under operator value ([98510a3](https://github.com/mikro-orm/mikro-orm/commit/98510a357590c734e185be939d0e0a30c8e2a41c)), closes [#5724](https://github.com/mikro-orm/mikro-orm/issues/5724)
* **query-builder:** quote alias in formulas when joining virtual relations ([68b64ec](https://github.com/mikro-orm/mikro-orm/commit/68b64ece8f61acbe33bee347c06108bc959b1caa)), closes [#5705](https://github.com/mikro-orm/mikro-orm/issues/5705)
* **query-builder:** skip inner select for properties that map to a raw query fragment during pagination ([1c5154a](https://github.com/mikro-orm/mikro-orm/commit/1c5154ab389ff9daff38f61f9e407969a5de6f83)), closes [#5709](https://github.com/mikro-orm/mikro-orm/issues/5709)
* **schema:** always prefer index/unique expression ([96dff53](https://github.com/mikro-orm/mikro-orm/commit/96dff537486359d968bb4da5e0e8d73ccdd89ad9)), closes [#5668](https://github.com/mikro-orm/mikro-orm/issues/5668)
* **schema:** do not drop FKs in down migrations when they are disabled ([0dcfa80](https://github.com/mikro-orm/mikro-orm/commit/0dcfa800528700799bb07971e25b09063a1563eb)), closes [#4993](https://github.com/mikro-orm/mikro-orm/issues/4993)
* **schema:** skip implicit FK index when defined explicitly by user on entity level ([ff6bfdc](https://github.com/mikro-orm/mikro-orm/commit/ff6bfdcf6e89b68875cf7f5c6a02a915344f6de5)), closes [#5725](https://github.com/mikro-orm/mikro-orm/issues/5725)
* **sql:** fix ordering by m:1 and 1:1 relations with joined strategy ([28119c6](https://github.com/mikro-orm/mikro-orm/commit/28119c649c61f070fbe396c4a879f9d071d9aabd))
* **sql:** ignore generated columns when computing changesets ([55dfbf9](https://github.com/mikro-orm/mikro-orm/commit/55dfbf900911f32068096e412191d2d25415ed80)), closes [#5660](https://github.com/mikro-orm/mikro-orm/issues/5660)
* **sqlite:** fix altering tables via malformed temp table ([#5683](https://github.com/mikro-orm/mikro-orm/issues/5683)) ([1b9087c](https://github.com/mikro-orm/mikro-orm/commit/1b9087ce3a0002d41a6722e22ad789cc67f9d362)), closes [#5672](https://github.com/mikro-orm/mikro-orm/issues/5672)
* **sql:** rework detection of problematic batch updates and split more aggressively ([b045033](https://github.com/mikro-orm/mikro-orm/commit/b0450338f16bda43f986f07715d2e51516ac580b)), closes [#5656](https://github.com/mikro-orm/mikro-orm/issues/5656)


### Features

* **cli:** always check TS files regardless of `useTsNode` ([#5650](https://github.com/mikro-orm/mikro-orm/issues/5650)) ([7c34416](https://github.com/mikro-orm/mikro-orm/commit/7c34416d61d5c2d3e63dbb7725774e04e6de604d))
* **core:** addz `Platform.getDefaultVarcharLength` and optional `Type.getDefaultLength` ([#5749](https://github.com/mikro-orm/mikro-orm/issues/5749)) ([29dcdeb](https://github.com/mikro-orm/mikro-orm/commit/29dcdeb5e4c3f84e43c154fe3eb81a113c6d1470))
* **core:** allow passing `raw()` into `onConflictFields` of upsert methods ([#5691](https://github.com/mikro-orm/mikro-orm/issues/5691)) ([bff90f2](https://github.com/mikro-orm/mikro-orm/commit/bff90f2353a411a7cb0c6d838da12118147cef21)), closes [#5668](https://github.com/mikro-orm/mikro-orm/issues/5668)
* **core:** allow upserting without a unique value ([#5726](https://github.com/mikro-orm/mikro-orm/issues/5726)) ([75a4706](https://github.com/mikro-orm/mikro-orm/commit/75a470629c9eb7aaa25415cd54dc1b4148f2ac97))
* **core:** check for ORM extensions dynamically ([#5651](https://github.com/mikro-orm/mikro-orm/issues/5651)) ([68a3c1f](https://github.com/mikro-orm/mikro-orm/commit/68a3c1fe0b84cf1646501025b948de58911293f6))
* **core:** implement "character" type (DB type "char") ([#5684](https://github.com/mikro-orm/mikro-orm/issues/5684)) ([9fa5fad](https://github.com/mikro-orm/mikro-orm/commit/9fa5fad5e3955cdcdee89aa12c8b3dd4841b2045))
* **entity-generator:** add a coreImportsPrefix option ([#5669](https://github.com/mikro-orm/mikro-orm/issues/5669)) ([b9ab69a](https://github.com/mikro-orm/mikro-orm/commit/b9ab69a5e86ce118cb209d2fdc5a76f2c4b80620))
* **entity-generator:** added option to output pure pivot tables ([#5809](https://github.com/mikro-orm/mikro-orm/issues/5809)) ([832a626](https://github.com/mikro-orm/mikro-orm/commit/832a62612d6cf3cc8a44f0c0c7ad6b1cec1bf402))
* **entity-generator:** added the ability to add extra names to be imported ([#5797](https://github.com/mikro-orm/mikro-orm/issues/5797)) ([82696b3](https://github.com/mikro-orm/mikro-orm/commit/82696b30c2a14cd68879c421ab4a8b182c3093ab))
* **entity-generator:** allow custom types for scalar relations ([#5435](https://github.com/mikro-orm/mikro-orm/issues/5435)) ([a8a9126](https://github.com/mikro-orm/mikro-orm/commit/a8a9126ebdfb57cce14d1931b5cce5dfb1ade27f))
* **entity-generator:** enable the generator to dictate import specs via `extraImport` ([#5772](https://github.com/mikro-orm/mikro-orm/issues/5772)) ([effd9fb](https://github.com/mikro-orm/mikro-orm/commit/effd9fbc9426bc49a2acb3bed1b982eed4f38b3e))
* **entity-generator:** repository class reference can be added from hooks ([#5785](https://github.com/mikro-orm/mikro-orm/issues/5785)) ([44a49a9](https://github.com/mikro-orm/mikro-orm/commit/44a49a9aad455db59e08e48ef2ce58f112671f97))
* **entity-generator:** support adding groups through metadata hooks ([#5793](https://github.com/mikro-orm/mikro-orm/issues/5793)) ([a756271](https://github.com/mikro-orm/mikro-orm/commit/a756271a94af3806a38111d301fd907f870dd057))
* **libsql:** support connecting to remote turso database ([#5764](https://github.com/mikro-orm/mikro-orm/issues/5764)) ([6255a33](https://github.com/mikro-orm/mikro-orm/commit/6255a3302890a02c501357426937d29e393c02f9))
* **migrations:** allow initial migration to be blank if no entities are defined ([#5802](https://github.com/mikro-orm/mikro-orm/issues/5802)) ([a8f6864](https://github.com/mikro-orm/mikro-orm/commit/a8f68645727103b7af0cfe59c33ac199fa28e1de))
* **migrations:** make `--blank` also generate a `down` migration ([#5657](https://github.com/mikro-orm/mikro-orm/issues/5657)) ([056d336](https://github.com/mikro-orm/mikro-orm/commit/056d3360e8c338b8a5431533fd9e12a5e5206fef))
* **postgres:** allow specifying deferred mode on unique constraints ([#5537](https://github.com/mikro-orm/mikro-orm/issues/5537)) ([7672b56](https://github.com/mikro-orm/mikro-orm/commit/7672b56b0efaed26d87651e256866c8ac8ca72ed))
* **postgres:** support `on delete set null/default` with subset of columns ([5353e6a](https://github.com/mikro-orm/mikro-orm/commit/5353e6a97cdea224ce19fe3b5745951411a12282)), closes [#5568](https://github.com/mikro-orm/mikro-orm/issues/5568)
* **postresql:** add support for varchar with unlimited length ([#5707](https://github.com/mikro-orm/mikro-orm/issues/5707)) ([c22e971](https://github.com/mikro-orm/mikro-orm/commit/c22e97147877d0081b7310452b19acbd4609b2a2))
* **query-builder:** infer `Loaded` hint based on `joinAndSelect` calls ([#5482](https://github.com/mikro-orm/mikro-orm/issues/5482)) ([d18da6b](https://github.com/mikro-orm/mikro-orm/commit/d18da6b8cfce84ffaf480a27b869b79efbc70fb6))


### Performance Improvements

* **core:** improve serialization speed ([136f704](https://github.com/mikro-orm/mikro-orm/commit/136f70455c7965a4363a69d95092300cfd906cce))
* **core:** rework `EntityKey` type to improve tsserver performance ([#5762](https://github.com/mikro-orm/mikro-orm/issues/5762)) ([dabe734](https://github.com/mikro-orm/mikro-orm/commit/dabe734274b5e2663bf45482e5e81897b0a8a456)), closes [#5708](https://github.com/mikro-orm/mikro-orm/issues/5708)





## [6.2.9](https://github.com/mikro-orm/mikro-orm/compare/v6.2.8...v6.2.9) (2024-05-31)


### Bug Fixes

* **cli:** use `module: 'nodenext'` when registering ts-node ([#5514](https://github.com/mikro-orm/mikro-orm/issues/5514)) ([8695524](https://github.com/mikro-orm/mikro-orm/commit/869552411c65e5a42362277555f71549a64fccc7)), closes [#5427](https://github.com/mikro-orm/mikro-orm/issues/5427)
* **core:** detect path from decorator for each class only once ([#5545](https://github.com/mikro-orm/mikro-orm/issues/5545)) ([9af0e38](https://github.com/mikro-orm/mikro-orm/commit/9af0e3815c9e8200ace3e6a09e5ebd23c6f768f8))
* **core:** improve support for `clientUrl` with additional query parameters ([1472705](https://github.com/mikro-orm/mikro-orm/commit/1472705bc1e974b09aa00a495b79f07cb776f5b8)), closes [#5608](https://github.com/mikro-orm/mikro-orm/issues/5608)
* **core:** improve support for sharing columns in composite PK and FK ([#5623](https://github.com/mikro-orm/mikro-orm/issues/5623)) ([7190879](https://github.com/mikro-orm/mikro-orm/commit/7190879bdf64e51d31b61b275b98df84de02004e)), closes [#5622](https://github.com/mikro-orm/mikro-orm/issues/5622)
* **core:** improve validation for missing `dbName` when `clientUrl` is provided ([c21359e](https://github.com/mikro-orm/mikro-orm/commit/c21359efe92c7abb22f706b00ac1aa1da38cffdf))
* **core:** respect `ignoreNestedTransactions` from upper context ([eab4df6](https://github.com/mikro-orm/mikro-orm/commit/eab4df67b22d636c0a76703c6f48dc0c76cc2433)), closes [#5585](https://github.com/mikro-orm/mikro-orm/issues/5585)
* **core:** use explicit `NoInfer` type helper to support TS\<5.4 ([c38b366](https://github.com/mikro-orm/mikro-orm/commit/c38b36609a5264a2b2a49a87a89091003fcf6f42)), closes [#5613](https://github.com/mikro-orm/mikro-orm/issues/5613)
* **knex:** explicitly declare all the extended drivers as optional peer dependencies ([#5647](https://github.com/mikro-orm/mikro-orm/issues/5647)) ([64045ad](https://github.com/mikro-orm/mikro-orm/commit/64045adadae9f6c98e205927210de62ebb095adb))
* **mssql:** account for quotes in table names ([#5637](https://github.com/mikro-orm/mikro-orm/issues/5637)) ([0343609](https://github.com/mikro-orm/mikro-orm/commit/0343609c3e99d1fe5e4024a7afe0aaa2b2d6d980))
* **mssql:** fix creating migrations due to a missing helper method ([#5644](https://github.com/mikro-orm/mikro-orm/issues/5644)) ([90e27c2](https://github.com/mikro-orm/mikro-orm/commit/90e27c275d7db46269ee721e049dcfe09b274abe)), closes [#5633](https://github.com/mikro-orm/mikro-orm/issues/5633)
* **mssql:** fix creating schema for migrations table ([fe1be6f](https://github.com/mikro-orm/mikro-orm/commit/fe1be6f099888ad9e289f091d53428a4498f4b0d)), closes [#5644](https://github.com/mikro-orm/mikro-orm/issues/5644)
* **mssql:** fix ensuring the database exists on older SQL Server versions ([f0a5790](https://github.com/mikro-orm/mikro-orm/commit/f0a5790de0b08978983a3af82122e0f5045531dc)), closes [#5638](https://github.com/mikro-orm/mikro-orm/issues/5638)
* **postgres:** respect `deferMode` option in 1:1 relations ([#5641](https://github.com/mikro-orm/mikro-orm/issues/5641)) ([101c0a8](https://github.com/mikro-orm/mikro-orm/commit/101c0a85cacfd20e7d4857646d7c7242e4ec1cd1))
* **reflection:** detect complex runtime types and don't use them as column types ([0c8a587](https://github.com/mikro-orm/mikro-orm/commit/0c8a58726c0a69f91c1494570029e36c89d1a64a)), closes [#5601](https://github.com/mikro-orm/mikro-orm/issues/5601)
* **reflection:** support entities compiled by babel ([#5628](https://github.com/mikro-orm/mikro-orm/issues/5628)) ([26f627e](https://github.com/mikro-orm/mikro-orm/commit/26f627e3df2b66782e446de2419c350cf17c74ac)), closes [#5610](https://github.com/mikro-orm/mikro-orm/issues/5610)
* **schema:** fix diffing renamed indexes and columns when the names are not lowercase ([4019dc3](https://github.com/mikro-orm/mikro-orm/commit/4019dc336f24bd79daeb8fd7997c06d055d23933)), closes [#5617](https://github.com/mikro-orm/mikro-orm/issues/5617)
* **sql:** implement batching of M:N collection update queries ([d97979b](https://github.com/mikro-orm/mikro-orm/commit/d97979b236b8a7e40f64848e88602c531b8ebb84)), closes [#5627](https://github.com/mikro-orm/mikro-orm/issues/5627)


### Features

* **core:** allow overriding the `--config` argument name ([8b304ab](https://github.com/mikro-orm/mikro-orm/commit/8b304abecad740ac6b7f7820dafc6e7f8d6f5e6f))


### Performance Improvements

* **sql:** optimize diffing M:N collection state ([f46e7c8](https://github.com/mikro-orm/mikro-orm/commit/f46e7c86e29727b57f3220901ac5b14a6f1719c1)), closes [#5627](https://github.com/mikro-orm/mikro-orm/issues/5627)





## [6.2.8](https://github.com/mikro-orm/mikro-orm/compare/v6.2.7...v6.2.8) (2024-05-21)


### Bug Fixes

* **cli:** disable eager connection when creating the ORM instance ([ef5d14a](https://github.com/mikro-orm/mikro-orm/commit/ef5d14ad0f0ccf153c373991e2545851d10566cf)), closes [#5030](https://github.com/mikro-orm/mikro-orm/issues/5030)
* **core:** allow hydration of non persistent embedded properties ([#5579](https://github.com/mikro-orm/mikro-orm/issues/5579)) ([e8c0c3f](https://github.com/mikro-orm/mikro-orm/commit/e8c0c3fe1d539d363f254ba039182eca4f15d39c)), closes [#5578](https://github.com/mikro-orm/mikro-orm/issues/5578)
* **core:** always use root entity when computing M:N field names with STI ([568e57f](https://github.com/mikro-orm/mikro-orm/commit/568e57f7b513c2af774d74492474a6d5183d7658)), closes [#5586](https://github.com/mikro-orm/mikro-orm/issues/5586)
* **core:** map embedded constructor parameters ([24f3ee6](https://github.com/mikro-orm/mikro-orm/commit/24f3ee6acfd7636102f1d438c19472374d5c6ca7))
* **postgres:** support `lockTableAliases` with explicit schema name in config ([3fdb077](https://github.com/mikro-orm/mikro-orm/commit/3fdb077893144111cf4d8b2ea5a22271d0f405df)), closes [#5125](https://github.com/mikro-orm/mikro-orm/issues/5125) [#5404](https://github.com/mikro-orm/mikro-orm/issues/5404)
* **schema:** use `type` as `columnType` when no matching mapping found ([cd7f85c](https://github.com/mikro-orm/mikro-orm/commit/cd7f85c576f3424479bb161972a7152b84dbf2f8)), closes [#5587](https://github.com/mikro-orm/mikro-orm/issues/5587)
* **sql:** respect `timezone` when mapping joined properties to `Date` ([7f9bb0b](https://github.com/mikro-orm/mikro-orm/commit/7f9bb0be291088b0098b839753bc7ca65fed1e99)), closes [#5577](https://github.com/mikro-orm/mikro-orm/issues/5577)





## [6.2.7](https://github.com/mikro-orm/mikro-orm/compare/v6.2.6...v6.2.7) (2024-05-18)


### Bug Fixes

* **core:** fix ordering by joined embedded object properties ([cbd7c3e](https://github.com/mikro-orm/mikro-orm/commit/cbd7c3eaac520fdd9eda61fcb7321fea87bb9bdf)), closes [#5560](https://github.com/mikro-orm/mikro-orm/issues/5560)
* **mongo:** ensure JSON values are properly diffed ([577166a](https://github.com/mikro-orm/mikro-orm/commit/577166abb18ed1e6bc11c973fc774cc1e7a95fd7)), closes [#5572](https://github.com/mikro-orm/mikro-orm/issues/5572)
* **query-builder:** improve handling of nested `$and/$or` queries ([567d65a](https://github.com/mikro-orm/mikro-orm/commit/567d65ae27ea3627518d8d06119ac4b412d6e622))
* **schema:** revert the `dbName` after dropping the database ([725f7e9](https://github.com/mikro-orm/mikro-orm/commit/725f7e9e0940bfd60a6cd9992f567b21fb7c96fa)), closes [#5583](https://github.com/mikro-orm/mikro-orm/issues/5583)





## [6.2.6](https://github.com/mikro-orm/mikro-orm/compare/v6.2.5...v6.2.6) (2024-05-14)


### Bug Fixes

* **core:** fix mapping of `Date` properties from `bigint` values ([05c802b](https://github.com/mikro-orm/mikro-orm/commit/05c802b5c33ed87cf57c119208dd34294c09c8b5)), closes [#5540](https://github.com/mikro-orm/mikro-orm/issues/5540)
* **core:** quote column name for the returning statement when using `convertToJSValueSQL` ([4783945](https://github.com/mikro-orm/mikro-orm/commit/4783945b22ab3acb0893df52e4534963269444cf)), closes [#5563](https://github.com/mikro-orm/mikro-orm/issues/5563)
* **core:** respect `runtimeType` override with reflect-metadata provider ([f1c9740](https://github.com/mikro-orm/mikro-orm/commit/f1c9740d940af0f2c09af1464fa8f6e7caef0ba3))
* **query-builder:** don't remove joins used by other joins during pagination ([#5566](https://github.com/mikro-orm/mikro-orm/issues/5566)) ([b05c434](https://github.com/mikro-orm/mikro-orm/commit/b05c434485d3a85dd775d6c084faafb8899ac6c3)), closes [#5565](https://github.com/mikro-orm/mikro-orm/issues/5565)
* **reflection:** allow inference of `Ref<boolean> & Opt` ([534f088](https://github.com/mikro-orm/mikro-orm/commit/534f0883667a126fd06e7c9ba4da44883f1996a6)), closes [#5557](https://github.com/mikro-orm/mikro-orm/issues/5557)
* **sqlite:** fix mapping of joined results with `DateTimeType` properties ([4001d2b](https://github.com/mikro-orm/mikro-orm/commit/4001d2b4e50efe9ecdcb95c114ddd5c1bb9ccb9c)), closes [#5550](https://github.com/mikro-orm/mikro-orm/issues/5550)





## [6.2.5](https://github.com/mikro-orm/mikro-orm/compare/v6.2.4...v6.2.5) (2024-05-05)


### Bug Fixes

* **core:** fix extra updates on embedded array properties ([48fde11](https://github.com/mikro-orm/mikro-orm/commit/48fde11a78f9566885881c0f55fb4085896bfb26)), closes [#5530](https://github.com/mikro-orm/mikro-orm/issues/5530)
* **core:** fix hydration of relations with custom types via joined strategy ([07f10c8](https://github.com/mikro-orm/mikro-orm/commit/07f10c83606e71ff59f94884a8d1402d17ff8efd)), closes [#5518](https://github.com/mikro-orm/mikro-orm/issues/5518)
* **core:** improve support for mapping `DecimalType` to `number` ([5a3e30e](https://github.com/mikro-orm/mikro-orm/commit/5a3e30e526f66d8ee7ae6ba323c6737050661bae))
* **core:** limit depth in custom `inspect` methods to get around debugging issues in vscode ([f706c06](https://github.com/mikro-orm/mikro-orm/commit/f706c06ff0219093644d90934d0b342ec4cbd075)), closes [#5525](https://github.com/mikro-orm/mikro-orm/issues/5525)
* **core:** support path detection from decorators in bun ([6683bcc](https://github.com/mikro-orm/mikro-orm/commit/6683bcc13561f009189e78325b9e9e476f452524)), closes [#5496](https://github.com/mikro-orm/mikro-orm/issues/5496)
* **mongo:** support cursor pagination on `Date` properties ([4281320](https://github.com/mikro-orm/mikro-orm/commit/4281320f233efb56d012da4fe60d380e8aa701a3)), closes [#5496](https://github.com/mikro-orm/mikro-orm/issues/5496)
* **mysql:** infer unsigned value for FKs based on the target PK ([b7ae145](https://github.com/mikro-orm/mikro-orm/commit/b7ae1450121b4e6a024ce4069f4f378e36064016)), closes [#5485](https://github.com/mikro-orm/mikro-orm/issues/5485)
* **query-builder:** do not reset join conditions when paginating ([0b851e5](https://github.com/mikro-orm/mikro-orm/commit/0b851e50b1fa64c76ead91c046aa5d3e231cfab4)), closes [#5538](https://github.com/mikro-orm/mikro-orm/issues/5538)
* **schema:** skip extra columns in nested pivot entities ([f34e4d7](https://github.com/mikro-orm/mikro-orm/commit/f34e4d77fa75e842b898ee1a554d1bc6fd960aac)), closes [#5276](https://github.com/mikro-orm/mikro-orm/issues/5276)


### Features

* **core:** allow specifying the `runtimeType` explicitly ([e9c0c07](https://github.com/mikro-orm/mikro-orm/commit/e9c0c0758dd20c7674ed5df421bc3795212068a8))





## [6.2.4](https://github.com/mikro-orm/mikro-orm/compare/v6.2.3...v6.2.4) (2024-05-02)


### Bug Fixes

* **core:** do not issue extra updates when there are no matching changesets ([03934d0](https://github.com/mikro-orm/mikro-orm/commit/03934d072d545f4f6b01754eec9120b55dfbfc0a)), closes [#5510](https://github.com/mikro-orm/mikro-orm/issues/5510)
* **core:** fix extra updates with `forceEntityConstructor` and JSON properties ([5ef57b6](https://github.com/mikro-orm/mikro-orm/commit/5ef57b684bf19c5ed7abed66e2a07cab1e5e655a)), closes [#5499](https://github.com/mikro-orm/mikro-orm/issues/5499)
* **core:** keep transaction context when forking for `disableIdentityMap` ([ed88a02](https://github.com/mikro-orm/mikro-orm/commit/ed88a02470f3da101db4abfae125b318da8bc8c2)), closes [#5527](https://github.com/mikro-orm/mikro-orm/issues/5527)
* **core:** keep transaction context when forking for `disableIdentityMap` ([8d4fe98](https://github.com/mikro-orm/mikro-orm/commit/8d4fe985bdd2aa331415fa0e9fa0c62295b41921)), closes [#5528](https://github.com/mikro-orm/mikro-orm/issues/5528)
* **core:** support `onCreate` with `ScalarReference` properties ([09e5ca8](https://github.com/mikro-orm/mikro-orm/commit/09e5ca89e7eeedfed3f4d155bf4844ee99f1d2a8)), closes [#5506](https://github.com/mikro-orm/mikro-orm/issues/5506)





## [6.2.3](https://github.com/mikro-orm/mikro-orm/compare/v6.2.2...v6.2.3) (2024-04-24)


### Bug Fixes

* **core:** fix handling of `first/last: 0` with cursor-based pagination ([508389e](https://github.com/mikro-orm/mikro-orm/commit/508389ea71cf63f4965d42b74a993572f388092b)), closes [#5501](https://github.com/mikro-orm/mikro-orm/issues/5501)
* **core:** ignore upsert with inlined embedded properties ([7d2bed6](https://github.com/mikro-orm/mikro-orm/commit/7d2bed627ef0ed65206b59c4d5143eff9fe0326b)), closes [#5500](https://github.com/mikro-orm/mikro-orm/issues/5500)
* **migrations:** fix reading migration snapshot ([096dcee](https://github.com/mikro-orm/mikro-orm/commit/096dcee04994d9c53f7e1bef6a6edf16589dddd4)), closes [#5497](https://github.com/mikro-orm/mikro-orm/issues/5497)
* **query-builder:** do not prune join branches when paginating and there are raw fragments in select clause ([4d0fe15](https://github.com/mikro-orm/mikro-orm/commit/4d0fe152c1ca9479668b6a8bf9a5019575388917)), closes [#5490](https://github.com/mikro-orm/mikro-orm/issues/5490)





## [6.2.2](https://github.com/mikro-orm/mikro-orm/compare/v6.2.1...v6.2.2) (2024-04-20)


### Bug Fixes

* **core:** do not enforce `require()` when running via ts-jest or on JSON imports ([7e8409b](https://github.com/mikro-orm/mikro-orm/commit/7e8409bb86ca6a35c755700b77e17b425c5ab186)), closes [#5461](https://github.com/mikro-orm/mikro-orm/issues/5461)
* **core:** fix folder-based discovery for multiple entities in single file ([#5464](https://github.com/mikro-orm/mikro-orm/issues/5464)) ([d64be7e](https://github.com/mikro-orm/mikro-orm/commit/d64be7ef5ba7c2a655ea014992905d8afde3c231))
* **core:** ignore serialization options when using `toPOJO()` ([#5481](https://github.com/mikro-orm/mikro-orm/issues/5481)) ([46d6eb4](https://github.com/mikro-orm/mikro-orm/commit/46d6eb4248903f6729b6263dbafd171b8782178c)), closes [#5479](https://github.com/mikro-orm/mikro-orm/issues/5479)
* **migrator:** store snapshot only after migration is generated ([#5470](https://github.com/mikro-orm/mikro-orm/issues/5470)) ([65ec57c](https://github.com/mikro-orm/mikro-orm/commit/65ec57cb441820c3db468869ab2ed9ce84aa9c5d))
* **mssql:** declare `import` types explicitly ([02494bf](https://github.com/mikro-orm/mikro-orm/commit/02494bf129e15261ba17218288a840120fedb089)), closes [#5462](https://github.com/mikro-orm/mikro-orm/issues/5462)
* **mysql:** fix reading `auto_increment_increment` value ([1da88af](https://github.com/mikro-orm/mikro-orm/commit/1da88af065d17e7550d12b67bfac715a7041e9f9)), closes [#5460](https://github.com/mikro-orm/mikro-orm/issues/5460)
* **postgres:** support wildcard native enums ([e183de3](https://github.com/mikro-orm/mikro-orm/commit/e183de3588437db2c41c9fb9d18940116f591a25)), closes [#5456](https://github.com/mikro-orm/mikro-orm/issues/5456)


### Features

* **entity-generator:** extend filtering options for EntityGenerator ([#5473](https://github.com/mikro-orm/mikro-orm/issues/5473)) ([0894ac9](https://github.com/mikro-orm/mikro-orm/commit/0894ac963bc3886e7a52596b4627c08627877afd)), closes [#5469](https://github.com/mikro-orm/mikro-orm/issues/5469)
* **query-builder:** allow returning promise from virtual entity `expression` ([ee98412](https://github.com/mikro-orm/mikro-orm/commit/ee9841287c2fe312ef342e16d1396f620e575d3e)), closes [#5475](https://github.com/mikro-orm/mikro-orm/issues/5475)





## [6.2.1](https://github.com/mikro-orm/mikro-orm/compare/v6.2.0...v6.2.1) (2024-04-12)


### Bug Fixes

* **core:** skip 1:1 owner auto-joins for lazy properties ([6442e57](https://github.com/mikro-orm/mikro-orm/commit/6442e5739fb8e3ed8284ec3bba64c7ee14808b97))
* **knex:** rework postgres and mysql dialect imports to fix compilation errors ([ffdca15](https://github.com/mikro-orm/mikro-orm/commit/ffdca15b5aa897f07988eb2218be893301636a5f))
* **mssql:** support instance names in `host` ([dc7dc4c](https://github.com/mikro-orm/mikro-orm/commit/dc7dc4cecfc8e3c426ce8c679365c8efa7705370)), closes [#5441](https://github.com/mikro-orm/mikro-orm/issues/5441)
* **query-builder:** do not ignore unmatching partial loading hints in `qb.joinAndSelect` ([ccdf018](https://github.com/mikro-orm/mikro-orm/commit/ccdf018efd879419729b3fab4d08b2d4c6b29140)), closes [#5445](https://github.com/mikro-orm/mikro-orm/issues/5445)
* **query-builder:** fix partial loading via `qb.joinAndSelect` with explicit aliasing ([da68503](https://github.com/mikro-orm/mikro-orm/commit/da6850329b93a5e6104acd2aa3ab946a805f045c)), closes [#5445](https://github.com/mikro-orm/mikro-orm/issues/5445)
* **query-builder:** generate join on condition for subquery joins with known property name ([3dfbbde](https://github.com/mikro-orm/mikro-orm/commit/3dfbbde23b576aec2a0c8ed455627e2ee5e78749)), closes [#5445](https://github.com/mikro-orm/mikro-orm/issues/5445)
* **query-builder:** respect collection property where conditions (declarative partial loading) ([3b4fc41](https://github.com/mikro-orm/mikro-orm/commit/3b4fc417c9f85f7309d78faddcf11985667c5c20)), closes [#5445](https://github.com/mikro-orm/mikro-orm/issues/5445)





## [6.2.0](https://github.com/mikro-orm/mikro-orm/compare/v6.1.12...v6.2.0) (2024-04-09)


### Bug Fixes

* **core:** do not select 1:1 owning FK twice ([fa69276](https://github.com/mikro-orm/mikro-orm/commit/fa6927617f490c272ba2c7fe30d8bac688c6b613))
* **core:** fix querying by embedded properties inside relations ([2e74699](https://github.com/mikro-orm/mikro-orm/commit/2e746991f964072d3afcad621b10424485e8466e)), closes [#5391](https://github.com/mikro-orm/mikro-orm/issues/5391)
* **core:** fix support for custom repositories in `@CreateRequestContext` on type level ([aacac83](https://github.com/mikro-orm/mikro-orm/commit/aacac830e7185fb923ad287bfd485fcc04fe0c4a))
* **core:** fix TypeError when ordering by embedded populating properties ([2c472ab](https://github.com/mikro-orm/mikro-orm/commit/2c472abaeb033347bca2cddd8820d0c97201a91d)), closes [#5389](https://github.com/mikro-orm/mikro-orm/issues/5389)
* **core:** ignore current context when creating repository instance ([4c12fc5](https://github.com/mikro-orm/mikro-orm/commit/4c12fc5bd3b8d3dbad6711eaeaf839cf3470dcc8)), closes [#5395](https://github.com/mikro-orm/mikro-orm/issues/5395)
* **core:** prefer entity type inference from the first parameter of entity manager methods ([523963b](https://github.com/mikro-orm/mikro-orm/commit/523963b459c0f5af4d9d0d78c03be9487efc9e9a))
* **core:** respect custom `EntityManager` type in `em.fork()` ([bb1a3f9](https://github.com/mikro-orm/mikro-orm/commit/bb1a3f917d9ed56aa274c9f3baf4d69aa893051e)), closes [#5415](https://github.com/mikro-orm/mikro-orm/issues/5415)
* **core:** support passing `Configuration` instance to `MikroORM.init` ([54a37d0](https://github.com/mikro-orm/mikro-orm/commit/54a37d016755f989545145e43abb56771b1e19ba)), closes [#5413](https://github.com/mikro-orm/mikro-orm/issues/5413)
* **entity-generator:** allow arbitrary class and prop names as identifiers ([#5359](https://github.com/mikro-orm/mikro-orm/issues/5359)) ([b0c0236](https://github.com/mikro-orm/mikro-orm/commit/b0c0236ac8a2154e7181ac737baccbe95782f337))
* **mariadb:** rework pagination mechanism to fix extra results ([a57cb19](https://github.com/mikro-orm/mikro-orm/commit/a57cb198654c541968e0c90d89d7186e7bb71b1a))
* **mysql:** support `order by nulls first/last` for raw query fragments in order by keys ([a2a8f0d](https://github.com/mikro-orm/mikro-orm/commit/a2a8f0df09c5e6f5420ecc352d1d034d84816a37))
* **postgres:** drop text enum check constraints only when necessary ([#5414](https://github.com/mikro-orm/mikro-orm/issues/5414)) ([5162345](https://github.com/mikro-orm/mikro-orm/commit/516234542373b6d62135b88e45df17d4e41cdf08)), closes [#4112](https://github.com/mikro-orm/mikro-orm/issues/4112)
* **postgres:** removed erroneous duplicates in FK discovery query ([#5376](https://github.com/mikro-orm/mikro-orm/issues/5376)) ([eec2b38](https://github.com/mikro-orm/mikro-orm/commit/eec2b387f165b5390185887b695e219c09bd9b60))
* **query-builder:** fix serialization hint of nested `qb.joinAndSelect()` calls ([c2843b9](https://github.com/mikro-orm/mikro-orm/commit/c2843b9fc5598b5f3af57cbf9f6105a35b0d3536))
* **schema:** improve detection of renamed columns ([4d13c58](https://github.com/mikro-orm/mikro-orm/commit/4d13c585e0b0ea5552eba606897370c8aeab4b57))
* **schema:** rework dropping columns to support custom schemas and merge drop column queries ([255f425](https://github.com/mikro-orm/mikro-orm/commit/255f42594652453ba39676ff22af88dbb5f1990d))


### Features

* **core:** add support for serialization groups ([#5416](https://github.com/mikro-orm/mikro-orm/issues/5416)) ([818c290](https://github.com/mikro-orm/mikro-orm/commit/818c29001a448e3d06fdc88e71f6a65ce9ff8b45))
* **core:** allow better type-safety for custom types via `IType` ([#5383](https://github.com/mikro-orm/mikro-orm/issues/5383)) ([0e18346](https://github.com/mikro-orm/mikro-orm/commit/0e183461026efb6d20c71623f366e7baa8041c40))
* **core:** allow configuring `driverOptions` on replica level ([05e81f8](https://github.com/mikro-orm/mikro-orm/commit/05e81f893a32b990d8bc0bebd22d86603242f156))
* **core:** include all dirty collections to `UoW.getCollectionUpdates()` ([e7bd66f](https://github.com/mikro-orm/mikro-orm/commit/e7bd66f523f6a12d89e16b4480a76321018c7e8b))
* **core:** make `assign` options configurable globally ([bc9f6f5](https://github.com/mikro-orm/mikro-orm/commit/bc9f6f5bbecac302f0beb227703a9654f71d967b)), closes [#5410](https://github.com/mikro-orm/mikro-orm/issues/5410)
* **libsql:** add libSQL driver ([#5417](https://github.com/mikro-orm/mikro-orm/issues/5417)) ([6c63e4b](https://github.com/mikro-orm/mikro-orm/commit/6c63e4bd45c81b3a09b668f13dc0ce240e85107c)), closes [#5283](https://github.com/mikro-orm/mikro-orm/issues/5283)
* **mssql:** add MS SQL Server driver ([#1375](https://github.com/mikro-orm/mikro-orm/issues/1375)) ([eeaad45](https://github.com/mikro-orm/mikro-orm/commit/eeaad45a60b3ef4732d5ba9eafc8719998e52181)), closes [#771](https://github.com/mikro-orm/mikro-orm/issues/771)
* **postgres:** allow defining deferred FK constraints ([#5384](https://github.com/mikro-orm/mikro-orm/issues/5384)) ([f42d171](https://github.com/mikro-orm/mikro-orm/commit/f42d171f8bc7604c7b36f15f680f37402990bf9e)), closes [#5306](https://github.com/mikro-orm/mikro-orm/issues/5306)
* **query-builder:** add `limit 1` when executing query via `getSingleResult()` or `execute('get')` ([c2b22e8](https://github.com/mikro-orm/mikro-orm/commit/c2b22e80c47eabd2284dca41cedd7c871a78eac4)), closes [#5379](https://github.com/mikro-orm/mikro-orm/issues/5379)
* **query-builder:** add `qb.getLoggerContext()` and `qb.setLoggerContext()` ([779fa15](https://github.com/mikro-orm/mikro-orm/commit/779fa15ac762a9bae843a8b2f009e1861527469f)), closes [#5358](https://github.com/mikro-orm/mikro-orm/issues/5358)
* **schema:** allow configuring `updateRule` and `deleteRule` for pivot tables ([cc69c3c](https://github.com/mikro-orm/mikro-orm/commit/cc69c3c391259c6160b3522c89b0852b3366921a))
* **schema:** improve `orm.schema.execute()` to support executing batches ([3c5a347](https://github.com/mikro-orm/mikro-orm/commit/3c5a347d0ce277dc8b33ed6f3dd6e6e4315aa4eb))
* **schema:** support recreating the whole database via `orm.schema.refreshDatabase()` ([2e4ab49](https://github.com/mikro-orm/mikro-orm/commit/2e4ab49e5abbb3ee6a6f19fd028cbce6d93e4aa0))


### Performance Improvements

* **core:** optimize metadata discovery ([c322f9b](https://github.com/mikro-orm/mikro-orm/commit/c322f9bcca087180a77c5ed006b1624dd4879790))
* **query-builder:** remove unnecessary join branches when pagination is applied ([d228976](https://github.com/mikro-orm/mikro-orm/commit/d228976d9ca4b8a2e69361ad31f63ef88977ee9e))





## [6.1.12](https://github.com/mikro-orm/mikro-orm/compare/v6.1.11...v6.1.12) (2024-03-24)


### Bug Fixes

* **core:** fix assignability of partially loaded entities ([9de4965](https://github.com/mikro-orm/mikro-orm/commit/9de4965dc1ec952b3addc2d902ee5587c2f38f05)), closes [#5374](https://github.com/mikro-orm/mikro-orm/issues/5374)
* **core:** fix inlining of `$and` conditions ([8ddb3e4](https://github.com/mikro-orm/mikro-orm/commit/8ddb3e4f5166a0e425c4a895fde003e80e0c6bdb)), closes [#5368](https://github.com/mikro-orm/mikro-orm/issues/5368)
* **entity-generator:** try to resolve errors for foreign keys without indexes ([f2094ab](https://github.com/mikro-orm/mikro-orm/commit/f2094ab3383bc7de9da892b8d259c67b1144c741)), closes [#5364](https://github.com/mikro-orm/mikro-orm/issues/5364)
* **postgres:** fix query for loading all foreign keys from existing schema ([2eb85d5](https://github.com/mikro-orm/mikro-orm/commit/2eb85d501727601ee86eba8c2c1a11d994cce8cf)), closes [#5364](https://github.com/mikro-orm/mikro-orm/issues/5364)
* **reflection:** fallback to not proving path to tsconfig if not found ([a24d80d](https://github.com/mikro-orm/mikro-orm/commit/a24d80dc3353a6a84c9c6f1ac26b3c7e3e824901))


### Features

* **cli:** add reason for failed connection check in `debug` command ([d61e248](https://github.com/mikro-orm/mikro-orm/commit/d61e248688676a875cdd16c9d780fe8485687c09))
* **core:** allow passing `EntityManager` or `EntityRepository` to `@CreateRequestContext` decorator ([184cdd4](https://github.com/mikro-orm/mikro-orm/commit/184cdd43ce4dcee5288b3297719914e9f25e50cb))
* **postgres:** add `?`, `?|` and `?&` json operators ([#5366](https://github.com/mikro-orm/mikro-orm/issues/5366)) ([6418872](https://github.com/mikro-orm/mikro-orm/commit/641887245abbded5df2d984fc24c6fe3cea80c9b)), closes [#4678](https://github.com/mikro-orm/mikro-orm/issues/4678)


### Performance Improvements

* **postgres:** try to optimize loading of foreign keys ([2dff96b](https://github.com/mikro-orm/mikro-orm/commit/2dff96bc48c6a84bc1fc213e8044b0ac722d4792)), closes [#5364](https://github.com/mikro-orm/mikro-orm/issues/5364)





## [6.1.11](https://github.com/mikro-orm/mikro-orm/compare/v6.1.10...v6.1.11) (2024-03-18)


### Bug Fixes

* **core:** improve serialization of lazily partially loaded entities ([1c7b446](https://github.com/mikro-orm/mikro-orm/commit/1c7b44652100aa4e940787b3ee7ca4e208039984)), closes [#5139](https://github.com/mikro-orm/mikro-orm/issues/5139)
* **core:** support unsetting composite FKs via flush ([64f2afd](https://github.com/mikro-orm/mikro-orm/commit/64f2afd1a899b86e54eef6e58d6f475b28f67c6f))
* **migrator:** type mismatch between Migration interface and class ([#5343](https://github.com/mikro-orm/mikro-orm/issues/5343)) ([2fba5ee](https://github.com/mikro-orm/mikro-orm/commit/2fba5eebbc118c98a890b3083d521b52b263ba30)), closes [#5340](https://github.com/mikro-orm/mikro-orm/issues/5340)
* **query-builder:** fix aliasing of FK when used in deeply nested and/or conditions ([ebb966c](https://github.com/mikro-orm/mikro-orm/commit/ebb966caae9f06a8c4a9fec7a642e678ddfebb66)), closes [#5086](https://github.com/mikro-orm/mikro-orm/issues/5086)
* **reflection:** respect custom tsconfig options ([e8cfdc0](https://github.com/mikro-orm/mikro-orm/commit/e8cfdc04cb5beed30f3ce144d7d57ee6d95e0c60))
* **sql:** fix aliasing of nested composite FK queries ([60b2c91](https://github.com/mikro-orm/mikro-orm/commit/60b2c9197249c8f982423ef320463cc8357b6542))





## [6.1.10](https://github.com/mikro-orm/mikro-orm/compare/v6.1.9...v6.1.10) (2024-03-14)


### Bug Fixes

* **core:** detect `ts-node` when using esm loader ([#5332](https://github.com/mikro-orm/mikro-orm/issues/5332)) ([23cc880](https://github.com/mikro-orm/mikro-orm/commit/23cc8803d22d90868e3411e77d5c81b04e7bc651))
* **core:** don't alias formulas in update/delete queries ([9e35642](https://github.com/mikro-orm/mikro-orm/commit/9e3564234ba80546df162b628bfebadad6b5c036)), closes [#5334](https://github.com/mikro-orm/mikro-orm/issues/5334)
* **core:** fix populating references for 1:m collections ([9b9027d](https://github.com/mikro-orm/mikro-orm/commit/9b9027d65a3dff6822b3463871e6571b3aa22a76)), closes [#5336](https://github.com/mikro-orm/mikro-orm/issues/5336)
* **core:** fix value of `hasPrev[/Next]Page` when paginating backwards ([#5320](https://github.com/mikro-orm/mikro-orm/issues/5320)) ([00239eb](https://github.com/mikro-orm/mikro-orm/commit/00239ebe97d65aef520c39fdc6121fc138ebb8ce))
* **postgres:** fix diffing of native enums (create/remove via `schema:update`) ([7c8be79](https://github.com/mikro-orm/mikro-orm/commit/7c8be795e5c5b365dbb03ecadc7709cc42794b12)), closes [#5322](https://github.com/mikro-orm/mikro-orm/issues/5322)
* **query-builder:** allow joining object/array properties ([fd90bae](https://github.com/mikro-orm/mikro-orm/commit/fd90bae88e02cda9f1f8fcb6246c723464209a00)), closes [#5325](https://github.com/mikro-orm/mikro-orm/issues/5325)
* **query-builder:** fix `join on` conditions where `or` operator ([92936ef](https://github.com/mikro-orm/mikro-orm/commit/92936efd8ba5aa97c5c204127116f48133d63f90))
* **schema:** support compound index over JSON property and a regular column ([319df49](https://github.com/mikro-orm/mikro-orm/commit/319df499742475c68df3581f4863be649aa564d7)), closes [#5333](https://github.com/mikro-orm/mikro-orm/issues/5333)
* **sql:** allow creating query builder from a global context ([9217bb3](https://github.com/mikro-orm/mikro-orm/commit/9217bb3fefe3bfa4570160b46f8475f2148bde97))
* **sql:** override FK value when it's disallowed by query condition ([0d20847](https://github.com/mikro-orm/mikro-orm/commit/0d20847ad10ba29f8bcab1c033400f6a2bf7b43a))


### Features

* **core:** add `onlyOwnProperties` option to `assign` helper ([#5330](https://github.com/mikro-orm/mikro-orm/issues/5330)) ([a081bea](https://github.com/mikro-orm/mikro-orm/commit/a081bea80d17c01213c26a9cf7ad4b89e05ab33a)), closes [#5327](https://github.com/mikro-orm/mikro-orm/issues/5327)
* **postgres:** provide more details in driver exceptions ([e782d06](https://github.com/mikro-orm/mikro-orm/commit/e782d0686e45ddfd1e91e613ed83b0b5a046dc6f))


### Performance Improvements

* **core:** disable change tracking on scalars when `flushMode: auto` ([fc30bfe](https://github.com/mikro-orm/mikro-orm/commit/fc30bfe13888293a9ac9b91d8bbc874eb3c98e31))





## [6.1.9](https://github.com/mikro-orm/mikro-orm/compare/v6.1.8...v6.1.9) (2024-03-10)


### Bug Fixes

* **core:** don't propagate changes from `em.transactional()` to upper context if its global ([7ac9a19](https://github.com/mikro-orm/mikro-orm/commit/7ac9a1945469264ea32727c2e63fd89d9f2d7ec8)), closes [#5309](https://github.com/mikro-orm/mikro-orm/issues/5309)
* **core:** ignore filters on relations inside embedded properties ([1e4b2ce](https://github.com/mikro-orm/mikro-orm/commit/1e4b2ce41d66e1686aac0d28bf8b6a06b2cbf9b4)), closes [#5310](https://github.com/mikro-orm/mikro-orm/issues/5310)
* **core:** improve checks for generated columns ([0396e1e](https://github.com/mikro-orm/mikro-orm/commit/0396e1e8c0cd65f1dcd4ea4d29419ed2b5e7446a))
* **core:** map virtual relations with `persist: false` as formulas to preserve aliasing ([20a4cfb](https://github.com/mikro-orm/mikro-orm/commit/20a4cfb005fed168786d0da806d1c89e29b6f4ab))
* **entity-generator:** emit missing imports in `EntitySchema` generated files ([#5311](https://github.com/mikro-orm/mikro-orm/issues/5311)) ([f680d66](https://github.com/mikro-orm/mikro-orm/commit/f680d66d8da08f0c6c898c3dd300bf1e920439b4))
* **entity-generator:** output type import statements for type only core imports ([#5317](https://github.com/mikro-orm/mikro-orm/issues/5317)) ([bd3f160](https://github.com/mikro-orm/mikro-orm/commit/bd3f160988ac48c9d1a0b591f5674f9b8f5e16e7))
* **migrator:** allow `up` and `down` methods to be synchronous ([#5316](https://github.com/mikro-orm/mikro-orm/issues/5316)) ([dd6daf9](https://github.com/mikro-orm/mikro-orm/commit/dd6daf9fb212c643bb1cc7679e47ed027847b656))


### Features

* **postgres:** add support for native enum arrays ([c2e362b](https://github.com/mikro-orm/mikro-orm/commit/c2e362bc6fe19ec792d13f475a11cf2290b94fde)), closes [#5322](https://github.com/mikro-orm/mikro-orm/issues/5322)





## [6.1.8](https://github.com/mikro-orm/mikro-orm/compare/v6.1.7...v6.1.8) (2024-03-06)


### Bug Fixes

* **core:** allow setting values to `null` on unloaded references ([1cbead6](https://github.com/mikro-orm/mikro-orm/commit/1cbead6eec839777e5f8f00e9fcdfe7a9a8088bf)), closes [#5274](https://github.com/mikro-orm/mikro-orm/issues/5274)
* **core:** fix bulk-inserting entities with nullable embedded arrays ([f16551e](https://github.com/mikro-orm/mikro-orm/commit/f16551ec37e4a12b29c7ada2427a29b81d15996e))
* **core:** skip STI discriminator condition when bulk-deleting entities ([fa712ca](https://github.com/mikro-orm/mikro-orm/commit/fa712ca134d16334aaba275779df14970ed8bfb8)), closes [#5303](https://github.com/mikro-orm/mikro-orm/issues/5303)
* **query-builder:** fix `qb.getResultAndCount()` when pagination is triggered ([67444c0](https://github.com/mikro-orm/mikro-orm/commit/67444c08a27af1a2d6d65ee061a4e54f1dac0734))





## [6.1.7](https://github.com/mikro-orm/mikro-orm/compare/v6.1.6...v6.1.7) (2024-03-04)


### Bug Fixes

* **core:** add `em.addFilter()` fallback signature that allows more than 3 types ([b6efd44](https://github.com/mikro-orm/mikro-orm/commit/b6efd4470e9c060c3611c1e3395bd9f500cd0376))
* **core:** fix aliasing of queries with collection operators ([0435faf](https://github.com/mikro-orm/mikro-orm/commit/0435faf712783c89ed8b9de456c8da1c4f551c91)), closes [#5301](https://github.com/mikro-orm/mikro-orm/issues/5301)
* **core:** ignore collection operators in `populateWhere` conditions ([7b6b363](https://github.com/mikro-orm/mikro-orm/commit/7b6b3634301469cd39fa18f39e6761f01a0d94bb))
* **query-builder:** check for duplicate selects when wrapping pagination query ([e005cc2](https://github.com/mikro-orm/mikro-orm/commit/e005cc22ef4e247f9741bdcaf1af012337977b7e))
* **query-builder:** fix cloning of alias map ([50d8fb9](https://github.com/mikro-orm/mikro-orm/commit/50d8fb9b1b3f9b59768badd70138c4b83e516bf1))


### Features

* **core:** validate wrong placement of collection operators ([c35e705](https://github.com/mikro-orm/mikro-orm/commit/c35e705714f2f88b8da8a0264b5517d6f991274f))





## [6.1.6](https://github.com/mikro-orm/mikro-orm/compare/v6.1.5...v6.1.6) (2024-02-28)


### Bug Fixes

* **core:** don't refresh collection state via `Collection.load()` ([f5be639](https://github.com/mikro-orm/mikro-orm/commit/f5be6393a272b7d2d6d4083361573b574d865ae6)), closes [#5268](https://github.com/mikro-orm/mikro-orm/issues/5268)
* **core:** fix type of `options` parameter in `repository.upsert/Many()` ([4c12e7f](https://github.com/mikro-orm/mikro-orm/commit/4c12e7f202ce93e884b4da87a8b3a5a42ee63216))
* **core:** support raw fragments in `orderBy` of 1:m and m:n relations ([ed80163](https://github.com/mikro-orm/mikro-orm/commit/ed801634b6677da9f123f7033f27452a40558602)), closes [#5277](https://github.com/mikro-orm/mikro-orm/issues/5277)
* **mysql:** apply current context when fetching `auto_increment_increment` ([#5280](https://github.com/mikro-orm/mikro-orm/issues/5280)) ([c8021da](https://github.com/mikro-orm/mikro-orm/commit/c8021da020d7afa0f338319811a72ef4c1877d12)), closes [#5279](https://github.com/mikro-orm/mikro-orm/issues/5279)


### Performance Improvements

* **core:** improve composite PK hashing ([73094ef](https://github.com/mikro-orm/mikro-orm/commit/73094efb8f140f57bf6e1f160edf209812182eab))
* **core:** improve hydration of simple FKs ([c4bd1f0](https://github.com/mikro-orm/mikro-orm/commit/c4bd1f0317a481df6fc55625353dd79f8dd056c4))
* **core:** optimize adding entities to large collections ([8a960d5](https://github.com/mikro-orm/mikro-orm/commit/8a960d571fc9c245d5dd10e5973e5b83ce454d92))





## [6.1.5](https://github.com/mikro-orm/mikro-orm/compare/v6.1.4...v6.1.5) (2024-02-21)


### Bug Fixes

* **core:** allow serializing raw SQL fragments outside of entity serialization ([9158f51](https://github.com/mikro-orm/mikro-orm/commit/9158f515e513310f593aade04e6bedaa29cd6459)), closes [#5257](https://github.com/mikro-orm/mikro-orm/issues/5257)
* **core:** ensure missing type validation ignores enums ([a916710](https://github.com/mikro-orm/mikro-orm/commit/a916710dfb48156976c45fb824f95fb958c87409)), closes [#5255](https://github.com/mikro-orm/mikro-orm/issues/5255)
* **core:** fix `orderBy` option on to-many properties with arrays ([fae2302](https://github.com/mikro-orm/mikro-orm/commit/fae2302bdfdc28629a8c21a6d53782d7d61b6240)), closes [#5265](https://github.com/mikro-orm/mikro-orm/issues/5265)
* **core:** ignore virtual properties in partial loading hint ([d327db5](https://github.com/mikro-orm/mikro-orm/commit/d327db528529298dd23d8eb089a67a5b5e96a7fb)), closes [#5261](https://github.com/mikro-orm/mikro-orm/issues/5261)
* **entity-generator:** fixed generation of unsigned columns ([#5254](https://github.com/mikro-orm/mikro-orm/issues/5254)) ([d78da29](https://github.com/mikro-orm/mikro-orm/commit/d78da297c701a319ea704847e97c2186934831bc))
* **entity-generator:** optional and hidden properties get type option + string defaults ([#5264](https://github.com/mikro-orm/mikro-orm/issues/5264)) ([12d3b54](https://github.com/mikro-orm/mikro-orm/commit/12d3b54118035195f5ee0ee5665e37a7f2e37164)), closes [#5260](https://github.com/mikro-orm/mikro-orm/issues/5260)
* **schema:** allow 1:m properties in pivot entities ([c370578](https://github.com/mikro-orm/mikro-orm/commit/c37057808aca5b6a4ac190d38374405edc833762))





## [6.1.4](https://github.com/mikro-orm/mikro-orm/compare/v6.1.3...v6.1.4) (2024-02-16)


### Bug Fixes

* **core:** fix populating 1:1 inverse sides when virtual FK is not selected ([46cb6a1](https://github.com/mikro-orm/mikro-orm/commit/46cb6a1ec91fe2b11dc6c8a0045c36ed194cabc8)), closes [#5245](https://github.com/mikro-orm/mikro-orm/issues/5245)
* **entity-generator:** use `Ref` wrapper on all lazy properties ([#5252](https://github.com/mikro-orm/mikro-orm/issues/5252)) ([50311cb](https://github.com/mikro-orm/mikro-orm/commit/50311cbdd66d289e7048c8d77b395a541a9f2605))
* **query-builder:** fix caching of raw query fragments when `qb.getQuery()` is called ([f79a752](https://github.com/mikro-orm/mikro-orm/commit/f79a752eee23b555927610cf9d75739294302029)), closes [#5247](https://github.com/mikro-orm/mikro-orm/issues/5247)


### Features

* **entity-generator:** added support for generated columns ([#5250](https://github.com/mikro-orm/mikro-orm/issues/5250)) ([d2186da](https://github.com/mikro-orm/mikro-orm/commit/d2186da4ed3265d8667069c3ac0514843987cb2b))





## [6.1.3](https://github.com/mikro-orm/mikro-orm/compare/v6.1.2...v6.1.3) (2024-02-13)


### Bug Fixes

* **core:** fix extra updates when embedded property name matches inner field name ([e008dab](https://github.com/mikro-orm/mikro-orm/commit/e008dabc3d22c011a67ac0d0004e67c200410557)), closes [#5240](https://github.com/mikro-orm/mikro-orm/issues/5240)
* **core:** fix validation for removing items from 1:m collections ([34b8473](https://github.com/mikro-orm/mikro-orm/commit/34b8473d7056b864f0b4c7825f784368299edcfa)), closes [#5243](https://github.com/mikro-orm/mikro-orm/issues/5243)
* **postgres:** implement casting for JSON queries on types like `double` or `bigint` ([b00eae6](https://github.com/mikro-orm/mikro-orm/commit/b00eae695aae3258e68799dc4e2101123eeac866)), closes [#5239](https://github.com/mikro-orm/mikro-orm/issues/5239)


### Features

* **entity-generator:** support `mapToPk` option ([#5241](https://github.com/mikro-orm/mikro-orm/issues/5241)) ([3afaa29](https://github.com/mikro-orm/mikro-orm/commit/3afaa29704c5889e24806a6f2027a465c53e0f2e))





## [6.1.2](https://github.com/mikro-orm/mikro-orm/compare/v6.1.1...v6.1.2) (2024-02-11)


### Bug Fixes

* **core:** allow multiple abstract levels for STI entities ([0c56118](https://github.com/mikro-orm/mikro-orm/commit/0c56118603c25a471a0c636912b976a4291290b3)), closes [#3745](https://github.com/mikro-orm/mikro-orm/issues/3745)
* **core:** respect user provided env vars over those from `.env` file ([e25ca11](https://github.com/mikro-orm/mikro-orm/commit/e25ca11c20ebbf83946c9e29b9beee8d08cd97e3))


### Features

* **entity-generator:** add the ability to use custom and/or core base entity ([#5232](https://github.com/mikro-orm/mikro-orm/issues/5232)) ([066dac1](https://github.com/mikro-orm/mikro-orm/commit/066dac1828802dca82361146b6eae012386baeff))





## [6.1.1](https://github.com/mikro-orm/mikro-orm/compare/v6.1.0...v6.1.1) (2024-02-10)


### Bug Fixes

* **core:** consider star populates on nested positions only for one level ([65d1575](https://github.com/mikro-orm/mikro-orm/commit/65d15753774aa5e61fbefaf86d9004ac206bec19)), closes [#5213](https://github.com/mikro-orm/mikro-orm/issues/5213)
* **core:** do not enforce `discriminatorColumn` type ([d2a016e](https://github.com/mikro-orm/mikro-orm/commit/d2a016eccceec59de5b9ee62e6905110951f4d92)), closes [#5224](https://github.com/mikro-orm/mikro-orm/issues/5224)
* **core:** fix change detection on STI entities ([3c43251](https://github.com/mikro-orm/mikro-orm/commit/3c43251d900f2b7bccd4117fd8cd57b1904232c8)), closes [#5224](https://github.com/mikro-orm/mikro-orm/issues/5224)
* **core:** fix optimistic locking on STI entities ([36ad806](https://github.com/mikro-orm/mikro-orm/commit/36ad8066858ad8cbfd6af5fc3bcf6e0c87dbf020)), closes [#5224](https://github.com/mikro-orm/mikro-orm/issues/5224)
* **core:** respect star in `parent.*` populate hints ([39910ab](https://github.com/mikro-orm/mikro-orm/commit/39910abb4d263c614868fcd4edc91cf12042ae32)), closes [#5213](https://github.com/mikro-orm/mikro-orm/issues/5213)
* **postgres:** declare dependency on `postgres-array` ([e73fd1a](https://github.com/mikro-orm/mikro-orm/commit/e73fd1a2ec92534c2889255132fb95129de1bb23))
* **postgres:** fix parsing of date properties inside object emebddables ([760ec77](https://github.com/mikro-orm/mikro-orm/commit/760ec77b1f852103f878998bb2c76edce1fb5c77)), closes [#5216](https://github.com/mikro-orm/mikro-orm/issues/5216)
* **reflection:** only validate known types to allow using type aliases ([d6b93be](https://github.com/mikro-orm/mikro-orm/commit/d6b93bee537e3e1b05756fda39c9bc320c93d4c1)), closes [#5221](https://github.com/mikro-orm/mikro-orm/issues/5221)


### Features

* **entity-generator:** support functions in extension hooks ([#5218](https://github.com/mikro-orm/mikro-orm/issues/5218)) ([b28321c](https://github.com/mikro-orm/mikro-orm/commit/b28321c14a848dcc5528044d5a4c0fe2a5bab6ba))





## [6.1.0](https://github.com/mikro-orm/mikro-orm/compare/v6.0.7...v6.1.0) (2024-02-04)


### Bug Fixes

* **core:** allow `CacheAdapter.get` to return `Promise<undefined>` ([#5200](https://github.com/mikro-orm/mikro-orm/issues/5200)) ([98ce1e5](https://github.com/mikro-orm/mikro-orm/commit/98ce1e5509e5f97f1ab7568593ee973b1ed49eb5)), closes [#5199](https://github.com/mikro-orm/mikro-orm/issues/5199)
* **core:** fix broken inference of `AutoPath` in TS 5.4 ([#5197](https://github.com/mikro-orm/mikro-orm/issues/5197)) ([8bbc252](https://github.com/mikro-orm/mikro-orm/commit/8bbc252cf1639a7653119bbc84bdf1a04e0410e1))
* **core:** handle possible match between virtual property name and another property's field name ([7fc779f](https://github.com/mikro-orm/mikro-orm/commit/7fc779f9b19271b12d2822ae754e80b309d361a9)), closes [#5191](https://github.com/mikro-orm/mikro-orm/issues/5191)
* **core:** make `wrap(e, true).__em` correctly typed to `EntityManager` ([35d607c](https://github.com/mikro-orm/mikro-orm/commit/35d607cba16d551a36085d93f68acb8ec693ee60))
* **core:** process upsert data to allow using entity instances in place of relations ([9305653](https://github.com/mikro-orm/mikro-orm/commit/930565364dbf9aee4a7f79034768ce0f665e731c)), closes [#5165](https://github.com/mikro-orm/mikro-orm/issues/5165)
* **core:** respect `upsertMany` options when batching ([d6d1381](https://github.com/mikro-orm/mikro-orm/commit/d6d138179f4f60071ce5efafc7a84e2befdae604)), closes [#5209](https://github.com/mikro-orm/mikro-orm/issues/5209)
* **core:** respect hidden properties of composite PKs during serialization ([3d1cba3](https://github.com/mikro-orm/mikro-orm/commit/3d1cba32dfbed2094943091a8b25e186b24d2b1d)), closes [#5203](https://github.com/mikro-orm/mikro-orm/issues/5203)
* **postgres:** improve diffing of native postgres enums ([49d6b4d](https://github.com/mikro-orm/mikro-orm/commit/49d6b4d561196c7c1e0c6f94e6cc1ee1966b9178)), closes [#5108](https://github.com/mikro-orm/mikro-orm/issues/5108)
* **query-builder:** support `convertToJSValueSQL` on returning statement of update queries ([2e1d6c8](https://github.com/mikro-orm/mikro-orm/commit/2e1d6c80d108b2b736a44fba87592604127ed266)), closes [#5176](https://github.com/mikro-orm/mikro-orm/issues/5176)


### Features

* **core:** add second EM parameter to `onCreate` and `onUpdate` callback ([a964aeb](https://github.com/mikro-orm/mikro-orm/commit/a964aeb54bd4082f3fcbb8848739223bcdbc1c05)), closes [#5201](https://github.com/mikro-orm/mikro-orm/issues/5201)
* **core:** allow declarative partial loading of collection items ([#5210](https://github.com/mikro-orm/mikro-orm/issues/5210)) ([5e4fa60](https://github.com/mikro-orm/mikro-orm/commit/5e4fa6024d803a410fa8cc3bb8ff9fd451e26ea2)), closes [#4963](https://github.com/mikro-orm/mikro-orm/issues/4963)
* **core:** allow mapping array columns to arrays of objects via `ArrayType` ([#5204](https://github.com/mikro-orm/mikro-orm/issues/5204)) ([42cc9cc](https://github.com/mikro-orm/mikro-orm/commit/42cc9ccf4639d430d8d1cc60bb5c3385b0e501f2)), closes [#5188](https://github.com/mikro-orm/mikro-orm/issues/5188)
* **entity-generator:** allow post processing the metadata ([#5113](https://github.com/mikro-orm/mikro-orm/issues/5113)) ([e82058f](https://github.com/mikro-orm/mikro-orm/commit/e82058f173f7f8404828b5974884b06d83f2b1eb)), closes [#5010](https://github.com/mikro-orm/mikro-orm/issues/5010)
* **knex:** add `loggerContext` parameter to `em.execute` ([b6d46df](https://github.com/mikro-orm/mikro-orm/commit/b6d46dfa779462a630e12983454f83bfdd409b58))





## [6.0.7](https://github.com/mikro-orm/mikro-orm/compare/v6.0.6...v6.0.7) (2024-01-30)


### Bug Fixes

* **core:** consider `PrimaryKeyProp` as optional properties for `em.create()` ([69522f2](https://github.com/mikro-orm/mikro-orm/commit/69522f2e7bee589cf3363bae9e65f5d1ed498405)), closes [#5187](https://github.com/mikro-orm/mikro-orm/issues/5187)
* **core:** do not add `undefined` to `null` types in `EntityDTO` ([d661c68](https://github.com/mikro-orm/mikro-orm/commit/d661c68dd8f529e92fc2275ce72fda0341d4e7bb)), closes [#5186](https://github.com/mikro-orm/mikro-orm/issues/5186)
* **core:** fix ignoring function properties when they are optional ([fb33934](https://github.com/mikro-orm/mikro-orm/commit/fb339341661afa3d8fde8f357028f05e64ae846f))
* **reflection:** fix validation of string enums when loading via `QueryBuilder` ([908864c](https://github.com/mikro-orm/mikro-orm/commit/908864c741b3cd42498852f926253b6dbc523530)), closes [#5185](https://github.com/mikro-orm/mikro-orm/issues/5185)


### Features

* **postgres:** add support for `interval` type ([659a613](https://github.com/mikro-orm/mikro-orm/commit/659a613f802b7c47f94ee2729425c8576b20146a)), closes [#5181](https://github.com/mikro-orm/mikro-orm/issues/5181)





## [6.0.6](https://github.com/mikro-orm/mikro-orm/compare/v6.0.5...v6.0.6) (2024-01-29)


### Bug Fixes

* **core:** ensure `em.insertMany` returns array of PKs for a single item too ([#5180](https://github.com/mikro-orm/mikro-orm/issues/5180)) ([0d58aaf](https://github.com/mikro-orm/mikro-orm/commit/0d58aaf77400638471f369406485fb3f42349ca6)), closes [#5179](https://github.com/mikro-orm/mikro-orm/issues/5179)
* **core:** fix TypeError caused by validation of duplicate field names ([01d8c26](https://github.com/mikro-orm/mikro-orm/commit/01d8c261b9a92e9e0b067e2f38875ac5c419bf86)), closes [#5163](https://github.com/mikro-orm/mikro-orm/issues/5163)
* **core:** make PK properties non-nullable in `EntityDTO` ([dc4fc6f](https://github.com/mikro-orm/mikro-orm/commit/dc4fc6f265ca0eb96fe647c16c3018014b91e5dc))
* **core:** respect optionality in `EntityDTO` type ([1691a79](https://github.com/mikro-orm/mikro-orm/commit/1691a799ff762e1ecde15388433cd2544e42fc5e))
* **core:** validate missing populate hint for cursor based pagination on relation properties ([ea48db0](https://github.com/mikro-orm/mikro-orm/commit/ea48db0c258080e6e98242a684122ba436c3cc04)), closes [#5155](https://github.com/mikro-orm/mikro-orm/issues/5155)
* **mongo:** ensure `assign` on object properties won't ignore changes ([a360300](https://github.com/mikro-orm/mikro-orm/commit/a360300d64b7de1bb31b281949f64180f412ac66)), closes [#5158](https://github.com/mikro-orm/mikro-orm/issues/5158)
* **query-builder:** only map the first result with `qb.getSingleResult()` ([0e56fe1](https://github.com/mikro-orm/mikro-orm/commit/0e56fe134775ed800bea99752a98ecd615c9d4a6)), closes [#5182](https://github.com/mikro-orm/mikro-orm/issues/5182)





## [6.0.5](https://github.com/mikro-orm/mikro-orm/compare/v6.0.4...v6.0.5) (2024-01-18)


### Bug Fixes

* **cli:** try to respect windows ESM binary ([57e91e2](https://github.com/mikro-orm/mikro-orm/commit/57e91e2d9a2ac6fbe51e503e9208fc300e6b0d13)), closes [#5147](https://github.com/mikro-orm/mikro-orm/issues/5147)
* **core:** do not infer `populate: ['*']` from `fields: ['*']` ([f658376](https://github.com/mikro-orm/mikro-orm/commit/f658376c81ad4636efbe21ee03df58bf5bf7d471)), closes [#5139](https://github.com/mikro-orm/mikro-orm/issues/5139)
* **core:** do not mutate data provided to `em.upsert/Many` ([3d8c242](https://github.com/mikro-orm/mikro-orm/commit/3d8c242f6576c234c9d6b1eabbebe510039e3099)), closes [#5136](https://github.com/mikro-orm/mikro-orm/issues/5136)
* **core:** don't convert mapped types for constructor parameters when creating new entity ([37befd3](https://github.com/mikro-orm/mikro-orm/commit/37befd30e7125a4248600b0324109664729ef75f)), closes [#5150](https://github.com/mikro-orm/mikro-orm/issues/5150)
* **core:** fix bigint mode detection when hydrating new entity from returning statement ([a42321d](https://github.com/mikro-orm/mikro-orm/commit/a42321d422b6a2f86e6e6e319627dba13f2d7461)), closes [#5146](https://github.com/mikro-orm/mikro-orm/issues/5146)
* **core:** merge serialization hints when lazy populating ([f1d2487](https://github.com/mikro-orm/mikro-orm/commit/f1d2487c690da948cedd77bcfd0e82048b8592b4)), closes [#5138](https://github.com/mikro-orm/mikro-orm/issues/5138)
* **query-builder:** cache knex QB instance to get around issues with raw fragments ([f6e76d8](https://github.com/mikro-orm/mikro-orm/commit/f6e76d858e1b4869a8f9a93a518df4837d294df1))
* **reflection:** improve detection of `Ref` types with FK as PK ([c8858d2](https://github.com/mikro-orm/mikro-orm/commit/c8858d225f514957fc13591bb8806dbba2227e45)), closes [#5144](https://github.com/mikro-orm/mikro-orm/issues/5144)





## [6.0.4](https://github.com/mikro-orm/mikro-orm/compare/v6.0.3...v6.0.4) (2024-01-15)


### Bug Fixes

* **core:** respect reloaded properties of partially loaded entity during serialization ([f7b6497](https://github.com/mikro-orm/mikro-orm/commit/f7b649738a484cbe87c908ca42ec1fa53d963de5)), closes [#5128](https://github.com/mikro-orm/mikro-orm/issues/5128)


### Features

* **core:** allow reusing single `raw` fragment in multiple keys ([fc967e2](https://github.com/mikro-orm/mikro-orm/commit/fc967e23f40c5201125ad3ab43be6bece4573862)), closes [#5129](https://github.com/mikro-orm/mikro-orm/issues/5129)





## [6.0.3](https://github.com/mikro-orm/mikro-orm/compare/v6.0.2...v6.0.3) (2024-01-13)


### Bug Fixes

* **core:** allow raw fragments as keys with multiple conditions ([d0d5de8](https://github.com/mikro-orm/mikro-orm/commit/d0d5de8cc0b0f290a75dbd5962953b8e4065d02e)), closes [#5112](https://github.com/mikro-orm/mikro-orm/issues/5112)
* **core:** fix leaking raw fragments cache ([9638410](https://github.com/mikro-orm/mikro-orm/commit/9638410583fb660de807dd1e18777d26bec9bfd6))
* **core:** respect raw fragments in `orderBy` and `populateOrderBy` ([7bf986c](https://github.com/mikro-orm/mikro-orm/commit/7bf986cebba090207f7d42f1c1d66fed919e7c77)), closes [#5110](https://github.com/mikro-orm/mikro-orm/issues/5110)
* **core:** support raw fragments in order by with pagination ([67ee6f5](https://github.com/mikro-orm/mikro-orm/commit/67ee6f59d5f26d283080a686a001ab6dfa8ea515)), closes [#5110](https://github.com/mikro-orm/mikro-orm/issues/5110)


### Features

* **core:** do not map array types as `Loaded` when partially loaded ([75d035d](https://github.com/mikro-orm/mikro-orm/commit/75d035dbb56dfe4aec78db39a7dfbc99e1d372a2)), closes [#5123](https://github.com/mikro-orm/mikro-orm/issues/5123)
* **core:** export `AutoPath` and `UnboxArray` types ([000c50c](https://github.com/mikro-orm/mikro-orm/commit/000c50c2dd1e6c8d74ee4994633c65192f420105)), closes [#5124](https://github.com/mikro-orm/mikro-orm/issues/5124)
* **core:** map double and decimal properties to `number` or `string` based on the runtime type ([312f293](https://github.com/mikro-orm/mikro-orm/commit/312f293cb9a23115da440c64e0a8ff7e21ae13c2)), closes [#5120](https://github.com/mikro-orm/mikro-orm/issues/5120)
* **core:** provide mapped custom types into constructor with `forceEntityConstructor` ([b293789](https://github.com/mikro-orm/mikro-orm/commit/b293789441ee179dcfac4016774bfd2ccb6f830b)), closes [#5118](https://github.com/mikro-orm/mikro-orm/issues/5118)





## [6.0.2](https://github.com/mikro-orm/mikro-orm/compare/v6.0.1...v6.0.2) (2024-01-09)


### Bug Fixes

* **core:** allow calling `em.remove` with not managed entity ([88e055e](https://github.com/mikro-orm/mikro-orm/commit/88e055e09b2b2c9ef0abe192dbec7f175fe9fd4e)), closes [#5103](https://github.com/mikro-orm/mikro-orm/issues/5103)
* **core:** respect `logging` options in `em.count` ([3b94bf9](https://github.com/mikro-orm/mikro-orm/commit/3b94bf957243e8ded787c853915c84cfc94832d7)), closes [#5085](https://github.com/mikro-orm/mikro-orm/issues/5085)
* **core:** respect `logging` options in `em.count` ([481d02e](https://github.com/mikro-orm/mikro-orm/commit/481d02ed393a582856404be6cdf86ae028b5ba34)), closes [#5085](https://github.com/mikro-orm/mikro-orm/issues/5085)
* **core:** support `$some/$none/$every` on nested relations ([2b3bd4d](https://github.com/mikro-orm/mikro-orm/commit/2b3bd4d15c9daac2cb2ba058bca3e74be8ca9cbc)), closes [#5099](https://github.com/mikro-orm/mikro-orm/issues/5099)
* **reflection:** fix processing of `Opt` and `Hidden` types when used in intersection ([2bd612e](https://github.com/mikro-orm/mikro-orm/commit/2bd612ec70d73bf7f5e6e5d70e2c7259e8d9c90b))


### Features

* **core:** add `wrap(entity).isManaged()` ([5931649](https://github.com/mikro-orm/mikro-orm/commit/59316495304199b93685324d0077b22fec502fb6)), closes [#5082](https://github.com/mikro-orm/mikro-orm/issues/5082)
* **entity-generator:** allow customizing entity name based on schema name ([1e5afb8](https://github.com/mikro-orm/mikro-orm/commit/1e5afb8acbb7a8f06da1245d419074272d685f0f)), closes [#5084](https://github.com/mikro-orm/mikro-orm/issues/5084)





## [6.0.1](https://github.com/mikro-orm/mikro-orm/compare/v6.0.0...v6.0.1) (2024-01-08)

**Note:** Version bump only for package @mikro-orm/root





## [6.0.0](https://github.com/mikro-orm/mikro-orm/compare/v5.9.7...v6.0.0) (2024-01-08)


### Bug Fixes

* **core:** allow using classes with private constructor with `EntitySchema` ([d4d5b5e](https://github.com/mikro-orm/mikro-orm/commit/d4d5b5e9ca58d8c8b9be1acfc76c40d79e55622c))
* **core:** collection.loadItems() should respect wildcard populate ([7f3065f](https://github.com/mikro-orm/mikro-orm/commit/7f3065ff0b20cf3280f201119d3c9cdd632953ef)), closes [#4977](https://github.com/mikro-orm/mikro-orm/issues/4977)
* **core:** do not load all env vars from `.env` files automatically ([09e60f7](https://github.com/mikro-orm/mikro-orm/commit/09e60f7e1ccce96c98edcbef32ea005e2b957564))
* **core:** ensure correct serialization of not fully populated collections ([a39a850](https://github.com/mikro-orm/mikro-orm/commit/a39a850ee6b7d9173dadb654a1718d374783f38c))
* **core:** ensure propagation and change-tracking works with `useDefineForClassFields` ([#4730](https://github.com/mikro-orm/mikro-orm/issues/4730)) ([83f24aa](https://github.com/mikro-orm/mikro-orm/commit/83f24aa3fc065fdfa50ae3df6af5ea14516018e1)), closes [#4216](https://github.com/mikro-orm/mikro-orm/issues/4216)
* **core:** fix automatic calling of `ensureDatabase` on `init` ([827b1f1](https://github.com/mikro-orm/mikro-orm/commit/827b1f1e5fb25b8b29a75a5877c23806bf6dbc33))
* **core:** fix hydration of complex FKs with joined strategy ([a4f30ac](https://github.com/mikro-orm/mikro-orm/commit/a4f30ac14d75c73d78eac6039dc544083d1eddee))
* **core:** fix hydration of object embeddables via joined strategy ([b3e3e55](https://github.com/mikro-orm/mikro-orm/commit/b3e3e555758ab250f6d1ba478b596f9eb5cbb6bd)), closes [#5020](https://github.com/mikro-orm/mikro-orm/issues/5020)
* **core:** ignore SQL converter on object embeddables with custom types ([83b989e](https://github.com/mikro-orm/mikro-orm/commit/83b989ebdb2adc27c2f42f717f5d95abd01c109c)), closes [#5074](https://github.com/mikro-orm/mikro-orm/issues/5074)
* **core:** improve `EntitySchema` typing for `repository` option ([37ee42e](https://github.com/mikro-orm/mikro-orm/commit/37ee42e1db019cfaae3f7ff743377c7596b594f9)), closes [#5006](https://github.com/mikro-orm/mikro-orm/issues/5006)
* **core:** make `em.create` strictly typed for relations too ([#4752](https://github.com/mikro-orm/mikro-orm/issues/4752)) ([3535cc0](https://github.com/mikro-orm/mikro-orm/commit/3535cc05fc87bb46bfac46b91465587f08328153)), closes [#4748](https://github.com/mikro-orm/mikro-orm/issues/4748)
* **core:** make `Loaded` type more flexible ([c95e3b6](https://github.com/mikro-orm/mikro-orm/commit/c95e3b635f70bfecbef31ec1a416c5f7014f3ade)), closes [#3277](https://github.com/mikro-orm/mikro-orm/issues/3277)
* **core:** mark `Reference.set()` as private ([#5017](https://github.com/mikro-orm/mikro-orm/issues/5017)) ([5aebf0b](https://github.com/mikro-orm/mikro-orm/commit/5aebf0bddfdef41edbce737286faa52dd7783cd1)), closes [#5003](https://github.com/mikro-orm/mikro-orm/issues/5003)
* **core:** refactor mapping of `Date` properties ([#4391](https://github.com/mikro-orm/mikro-orm/issues/4391)) ([3a80369](https://github.com/mikro-orm/mikro-orm/commit/3a8036928ce36d31a2005b7e5133cf825b84a1b5)), closes [#4362](https://github.com/mikro-orm/mikro-orm/issues/4362) [#4360](https://github.com/mikro-orm/mikro-orm/issues/4360) [#1476](https://github.com/mikro-orm/mikro-orm/issues/1476)
* **core:** respect `@Index` and `@Unique` decorators on embeddables ([#4736](https://github.com/mikro-orm/mikro-orm/issues/4736)) ([c3d7717](https://github.com/mikro-orm/mikro-orm/commit/c3d77178f50d0b162baa95cf3dedb9065666e582))
* **core:** respect global `schema` option in first level cache ([1833455](https://github.com/mikro-orm/mikro-orm/commit/18334552e69d39d5e344bbf62a95888c24ff7349))
* **core:** respect schema option for entity instances in `em.insert/Many` ([7eae031](https://github.com/mikro-orm/mikro-orm/commit/7eae031a6b31eb29f38afb0d3359fec5116685c7)), closes [#4424](https://github.com/mikro-orm/mikro-orm/issues/4424)
* **core:** return managed entity from `em.refresh()` ([0bf5363](https://github.com/mikro-orm/mikro-orm/commit/0bf5363ef8fff4b3b965d744d18d51af55eb45cf))
* **core:** return managed entity from `em.refresh()` ([55815f4](https://github.com/mikro-orm/mikro-orm/commit/55815f4511750dbac4da8358bff115a54221425a))
* **core:** rework `Collection` initialization to use `em.populate()` ([#4571](https://github.com/mikro-orm/mikro-orm/issues/4571)) ([7495142](https://github.com/mikro-orm/mikro-orm/commit/749514234752274212203b18189ba72494cd246e)), closes [#4464](https://github.com/mikro-orm/mikro-orm/issues/4464)
* **core:** rework pivot table joining ([#4438](https://github.com/mikro-orm/mikro-orm/issues/4438)) ([0506d36](https://github.com/mikro-orm/mikro-orm/commit/0506d36dc1e5bad16aeefee8419717e0054c6764)), closes [#4423](https://github.com/mikro-orm/mikro-orm/issues/4423)
* **core:** support embedded properties with conflicting property names ([b43ef63](https://github.com/mikro-orm/mikro-orm/commit/b43ef6334b28cf8a128260886c3453bac8c510ff)), closes [#5065](https://github.com/mikro-orm/mikro-orm/issues/5065)
* **core:** use `join on` conditions for `populateWhere` ([#4025](https://github.com/mikro-orm/mikro-orm/issues/4025)) ([a03e57c](https://github.com/mikro-orm/mikro-orm/commit/a03e57c5c70ed08de9626e454e1b8d0d17df574a)), closes [#3871](https://github.com/mikro-orm/mikro-orm/issues/3871)
* **entity-generator:** use index expressions for complex indexes (e.g. conditional) ([64a39f8](https://github.com/mikro-orm/mikro-orm/commit/64a39f82c7d391d28e28c639512a810c516f08a9)), closes [#4911](https://github.com/mikro-orm/mikro-orm/issues/4911)
* **knex:** respect connection type in `em.getKnex()` ([46957ba](https://github.com/mikro-orm/mikro-orm/commit/46957ba7a7a89004fe6cd40ebc226911fca9ca89))
* **mongo:** don't rename `id` to `_id` for embeddables and entities without serialized PK ([0cee82d](https://github.com/mikro-orm/mikro-orm/commit/0cee82d1806456443ec5d096a574f856c7d1102e)), closes [#4960](https://github.com/mikro-orm/mikro-orm/issues/4960)
* **postgres:** allow postgres array operators on embedded array properties ([ecf1f0c](https://github.com/mikro-orm/mikro-orm/commit/ecf1f0c96484178a4d7fc8228c2a41198d20ec30)), closes [#4930](https://github.com/mikro-orm/mikro-orm/issues/4930)
* **postgres:** parse timestamp dates less than year 100 ([e774d40](https://github.com/mikro-orm/mikro-orm/commit/e774d4092eb13d81772701f7d8e35ada55fb4d45)), closes [#5071](https://github.com/mikro-orm/mikro-orm/issues/5071)
* respect postgresql no timestamptz precision default ([#3832](https://github.com/mikro-orm/mikro-orm/issues/3832)) ([9fd7e26](https://github.com/mikro-orm/mikro-orm/commit/9fd7e2610912971ae5cccf307fc97dc2a02706fa))
* **sql:** do not alias conditions for update queries with collection operators ([5820d66](https://github.com/mikro-orm/mikro-orm/commit/5820d66cc7a81a357d6397f1e234a5485f2054d5)), closes [#4956](https://github.com/mikro-orm/mikro-orm/issues/4956)
* **sql:** do not branch to-many joins for `$and` with a single item ([a737b20](https://github.com/mikro-orm/mikro-orm/commit/a737b207744a85b2034a5e4a2b362e4aaefea570))
* **test:** fixed seed-manager.test.js on windows ([#4924](https://github.com/mikro-orm/mikro-orm/issues/4924)) ([27a4504](https://github.com/mikro-orm/mikro-orm/commit/27a4504e2984393b8c0065b4adab4ebe913fa222))


### Code Refactoring

* remove `JavaScriptMetadataProvider` ([4e337cb](https://github.com/mikro-orm/mikro-orm/commit/4e337cb55f765196c31f93a01bb6380708f63a0b))
* remove `Reference.load(prop: keyof T)` signature ([#5015](https://github.com/mikro-orm/mikro-orm/issues/5015)) ([32b48f7](https://github.com/mikro-orm/mikro-orm/commit/32b48f7ea959880bd6b61720c83515f2bfcb8822))


### Features

* **core:** add `@EnsureRequestContext` decorator + rename `@UseRequestContext` ([5e088ae](https://github.com/mikro-orm/mikro-orm/commit/5e088ae837f4c91ae5c5a27964b7ee94db82fc48)), closes [#4009](https://github.com/mikro-orm/mikro-orm/issues/4009)
* **core:** add `Collection.load()` method ([8aa1ad1](https://github.com/mikro-orm/mikro-orm/commit/8aa1ad1fef91869b43ec17cc36bbe627d6bb9b7a))
* **core:** add `EagerProps` symbol to respect eager props on type level ([dfcf1f8](https://github.com/mikro-orm/mikro-orm/commit/dfcf1f88be79f855a45e5d5545118d6e541dc1a3))
* **core:** add `em.findAll()` with optional `where` option ([#4946](https://github.com/mikro-orm/mikro-orm/issues/4946)) ([23b0551](https://github.com/mikro-orm/mikro-orm/commit/23b05510b833c970e3af3930dcb82fe74f61a798)), closes [#3982](https://github.com/mikro-orm/mikro-orm/issues/3982)
* **core:** add `FindOptions.exclude` ([#5024](https://github.com/mikro-orm/mikro-orm/issues/5024)) ([fe239cf](https://github.com/mikro-orm/mikro-orm/commit/fe239cf1c273af0e0128b38b7bd6d47064081194))
* **core:** add `GeneratedCacheAdapter` for production usage ([#4167](https://github.com/mikro-orm/mikro-orm/issues/4167)) ([bd478af](https://github.com/mikro-orm/mikro-orm/commit/bd478affd81f61f9aab8b94752d897ef871e1f0a)), closes [#4164](https://github.com/mikro-orm/mikro-orm/issues/4164)
* **core:** add `Hidden`type as an alternative to `HiddenProps` symbol ([#5009](https://github.com/mikro-orm/mikro-orm/issues/5009)) ([c047bb1](https://github.com/mikro-orm/mikro-orm/commit/c047bb1e702a1a59fb6bf5efff26cbb41c2b6cdc))
* **core:** add `HiddenProps` symbol as type-level companion for `hidden: true` ([7984769](https://github.com/mikro-orm/mikro-orm/commit/79847697d8a93ca5ea967d34ace81719e621ae4e)), closes [#4093](https://github.com/mikro-orm/mikro-orm/issues/4093)
* **core:** add `MikroORM.initSync()` helper ([#4166](https://github.com/mikro-orm/mikro-orm/issues/4166)) ([8b1a1fa](https://github.com/mikro-orm/mikro-orm/commit/8b1a1fa324db9227f5caae35fb2d8ab6a2b76e8a)), closes [#4164](https://github.com/mikro-orm/mikro-orm/issues/4164)
* **core:** add `Opt` type as an alternative to `OptionalProps` symbol ([#4753](https://github.com/mikro-orm/mikro-orm/issues/4753)) ([8853904](https://github.com/mikro-orm/mikro-orm/commit/8853904e8f09a96cb0b66fdb4f4f658a60a1c8ba))
* **core:** add `orm.checkConnection()` helper ([#4961](https://github.com/mikro-orm/mikro-orm/issues/4961)) ([b868f02](https://github.com/mikro-orm/mikro-orm/commit/b868f02870c116315513188d4bf24bee5c362d24)), closes [#4959](https://github.com/mikro-orm/mikro-orm/issues/4959)
* **core:** add `ScalarRef` and `EntityRef` types to allow explicit control ([1ef7856](https://github.com/mikro-orm/mikro-orm/commit/1ef7856a1cdf8d327765fc86e450b06c9ddd97c9)), closes [#4907](https://github.com/mikro-orm/mikro-orm/issues/4907)
* **core:** add `sql.now()`, `sql.lower()` and `sql.upper()` functions ([#5044](https://github.com/mikro-orm/mikro-orm/issues/5044)) ([016fe63](https://github.com/mikro-orm/mikro-orm/commit/016fe63e0e0db448a31da00c4690fc5c5ae59069))
* **core:** add `sql.ref()` helper ([#4402](https://github.com/mikro-orm/mikro-orm/issues/4402)) ([b695811](https://github.com/mikro-orm/mikro-orm/commit/b6958115a52c500c2b61b6a91b8ef3a9abb2a8e9))
* **core:** add cursor-based pagination via `em.findByCursor()` ([#3975](https://github.com/mikro-orm/mikro-orm/issues/3975)) ([1e6825f](https://github.com/mikro-orm/mikro-orm/commit/1e6825f2ff5a7d505b73225b1696b44629a7eebb))
* **core:** add customizable `LoggerContext` with labeling support ([#4233](https://github.com/mikro-orm/mikro-orm/issues/4233)) ([b985646](https://github.com/mikro-orm/mikro-orm/commit/b985646d77590c7b36757381aff5da5256b5bc12)), closes [#4230](https://github.com/mikro-orm/mikro-orm/issues/4230)
* **core:** add discovery hooks `onMetadata` and `afterDiscovered` ([#4799](https://github.com/mikro-orm/mikro-orm/issues/4799)) ([5f6c4f8](https://github.com/mikro-orm/mikro-orm/commit/5f6c4f8b5af2586e0d01af7014e6f1f614fd8b02))
* **core:** add entity to identity map on `em.persist()` ([1b09d26](https://github.com/mikro-orm/mikro-orm/commit/1b09d263f94f4c216936f6f85673810f7c6f9099)), closes [#4905](https://github.com/mikro-orm/mikro-orm/issues/4905)
* **core:** add global `serialization.forceObject` option ([731087d](https://github.com/mikro-orm/mikro-orm/commit/731087def690418b39089a1e08d982d16004ed94)), closes [#4881](https://github.com/mikro-orm/mikro-orm/issues/4881)
* **core:** add optional `Type.compareValues` method to allow custom comparators ([732307a](https://github.com/mikro-orm/mikro-orm/commit/732307a1ec9a6ab7309ba43c7f835c067079c7cd)), closes [#4870](https://github.com/mikro-orm/mikro-orm/issues/4870)
* **core:** add support for indexes on JSON properties ([#4735](https://github.com/mikro-orm/mikro-orm/issues/4735)) ([82c8629](https://github.com/mikro-orm/mikro-orm/commit/82c8629d5e96a8552890cd17eb485ca3020156dc)), closes [#1230](https://github.com/mikro-orm/mikro-orm/issues/1230)
* **core:** allow all `CountOptions` in `Collection.loadCount()` ([25d1851](https://github.com/mikro-orm/mikro-orm/commit/25d18512d44ca1d57514d6df235db650045253a7))
* **core:** allow auto-discovery of base classes with `EntitySchema` ([10cfd28](https://github.com/mikro-orm/mikro-orm/commit/10cfd28785b01cebdbf80686debec8567ee1ba30))
* **core:** allow class references in `subscribers` array ([7c8f776](https://github.com/mikro-orm/mikro-orm/commit/7c8f776c70450319d8d3e47902cf7ce67fc046d6)), closes [#4231](https://github.com/mikro-orm/mikro-orm/issues/4231)
* **core:** allow configuring filters in `Reference.load()` and `Collection.load()` ([#5025](https://github.com/mikro-orm/mikro-orm/issues/5025)) ([06012f7](https://github.com/mikro-orm/mikro-orm/commit/06012f79f06d1f7378da1c5083d17c20ebf0839a)), closes [#4975](https://github.com/mikro-orm/mikro-orm/issues/4975)
* **core:** allow defining `serialization.forceObject: true` on type level ([#5045](https://github.com/mikro-orm/mikro-orm/issues/5045)) ([88eb3e5](https://github.com/mikro-orm/mikro-orm/commit/88eb3e5a24284b523437de55e7f019689cf65c3d))
* **core:** allow disabling colors via `colors` ORM config option ([1bcaf09](https://github.com/mikro-orm/mikro-orm/commit/1bcaf0954292e952bf5413466bb33b8ac1595cdd)), closes [#5037](https://github.com/mikro-orm/mikro-orm/issues/5037)
* **core:** allow extending `EntityManager` ([#5064](https://github.com/mikro-orm/mikro-orm/issues/5064)) ([6c363e7](https://github.com/mikro-orm/mikro-orm/commit/6c363e7666ddf713ae601d1c9325c5b7f4523fbe))
* **core:** allow inferring populate hint from filter via `populate: ['$infer']` ([#4939](https://github.com/mikro-orm/mikro-orm/issues/4939)) ([080fdbb](https://github.com/mikro-orm/mikro-orm/commit/080fdbb7cde3a1c5d158330eeef0b6b855712c9d)), closes [#1309](https://github.com/mikro-orm/mikro-orm/issues/1309)
* **core:** allow M:1 and 1:1 relations in virtual entities ([#4932](https://github.com/mikro-orm/mikro-orm/issues/4932)) ([164a69e](https://github.com/mikro-orm/mikro-orm/commit/164a69eaa13a66805423071f7ccd4ddbe8a15c59))
* **core:** allow mapping database defaults from inline embeddables ([#4384](https://github.com/mikro-orm/mikro-orm/issues/4384)) ([22ad61e](https://github.com/mikro-orm/mikro-orm/commit/22ad61e5b6487947c60334739db3e197a9934417)), closes [#3887](https://github.com/mikro-orm/mikro-orm/issues/3887)
* **core:** allow overriding global logging options on per-query basis ([#4273](https://github.com/mikro-orm/mikro-orm/issues/4273)) ([51b6250](https://github.com/mikro-orm/mikro-orm/commit/51b62507e2bbed5f9fbc07c02451aadb49d5cd88)), closes [#4223](https://github.com/mikro-orm/mikro-orm/issues/4223)
* **core:** allow overriding ORM config path via `--config` ([#3924](https://github.com/mikro-orm/mikro-orm/issues/3924)) ([2c929e0](https://github.com/mikro-orm/mikro-orm/commit/2c929e06ffab996fa23664a19c7429305868b5c1))
* **core:** allow passing string values for `PopulateHint` enum (`populateWhere`) ([2bd21eb](https://github.com/mikro-orm/mikro-orm/commit/2bd21ebc431ba7ff0e9cf0d488ff5455aa707203))
* **core:** allow populating collections with references ([#4776](https://github.com/mikro-orm/mikro-orm/issues/4776)) ([3da6c39](https://github.com/mikro-orm/mikro-orm/commit/3da6c39aeef295aa63eed7ce52630c9c5840e158)), closes [#1158](https://github.com/mikro-orm/mikro-orm/issues/1158)
* **core:** allow setting logger context on EM level ([#5023](https://github.com/mikro-orm/mikro-orm/issues/5023)) ([7e56104](https://github.com/mikro-orm/mikro-orm/commit/7e5610400ba30623f31c56ffd480de1bbe37b9c6)), closes [#5022](https://github.com/mikro-orm/mikro-orm/issues/5022)
* **core:** allow type-safe populate all via `populate: ['*']` ([#4927](https://github.com/mikro-orm/mikro-orm/issues/4927)) ([7780f34](https://github.com/mikro-orm/mikro-orm/commit/7780f34fae2a34b38f9e291b302b1e38ece447a6)), closes [#4920](https://github.com/mikro-orm/mikro-orm/issues/4920)
* **core:** allow using `Ref` wrapper on scalar properties ([#4358](https://github.com/mikro-orm/mikro-orm/issues/4358)) ([f9c30f1](https://github.com/mikro-orm/mikro-orm/commit/f9c30f1f6ea5788f72cc50b37411de6ea31068e5))
* **core:** allow using dataloader for references and collections ([#4321](https://github.com/mikro-orm/mikro-orm/issues/4321)) ([8f4790f](https://github.com/mikro-orm/mikro-orm/commit/8f4790f01b0704cb18d31ff89686ec2eb80b6537)), closes [#266](https://github.com/mikro-orm/mikro-orm/issues/266)
* **core:** allow using string values for `loadStrategy` and `flushMode` ([f4e4e3b](https://github.com/mikro-orm/mikro-orm/commit/f4e4e3b8fd9e7e13796a000008d88eab789605de))
* **core:** auto-join M:1 and 1:1 relations with filters ([#5063](https://github.com/mikro-orm/mikro-orm/issues/5063)) ([66a6b75](https://github.com/mikro-orm/mikro-orm/commit/66a6b75632d6df46445898233e2dd28067497e98)), closes [#4975](https://github.com/mikro-orm/mikro-orm/issues/4975)
* **core:** improve validation of bidirectional 1:1 relations ([7eb6ee6](https://github.com/mikro-orm/mikro-orm/commit/7eb6ee62095b1a985db57786aef9e81744cef50f))
* **core:** infer property type from default value ([#4150](https://github.com/mikro-orm/mikro-orm/issues/4150)) ([38be986](https://github.com/mikro-orm/mikro-orm/commit/38be986876df7e4fec5d93a8028e8ff48222e4c0)), closes [#4060](https://github.com/mikro-orm/mikro-orm/issues/4060)
* **core:** make `em.insert/Many` strictly typed (require all properties) ([01935e6](https://github.com/mikro-orm/mikro-orm/commit/01935e6ffad670d36e9905efe11e2f0eeff52beb))
* **core:** native `BigInt` support ([#4719](https://github.com/mikro-orm/mikro-orm/issues/4719)) ([31a905c](https://github.com/mikro-orm/mikro-orm/commit/31a905cf84e9abfd823cfb160276a96467a6ea7f))
* **core:** re-export the core package from all drivers ([#3816](https://github.com/mikro-orm/mikro-orm/issues/3816)) ([175c059](https://github.com/mikro-orm/mikro-orm/commit/175c05912d3f53eac0788ecd32002cb9a30e7cfa))
* **core:** remove static require calls ([#3814](https://github.com/mikro-orm/mikro-orm/issues/3814)) ([b58f476](https://github.com/mikro-orm/mikro-orm/commit/b58f4763995738cad11d08665b239443f9fb4499)), closes [#3743](https://github.com/mikro-orm/mikro-orm/issues/3743)
* **core:** require `mappedBy` option for 1:m properties ([716aa76](https://github.com/mikro-orm/mikro-orm/commit/716aa76111c07c9a25ddf601c3fe1f3d2edcc81f))
* **core:** require explicitly marked raw queries via `raw()` helper ([#4197](https://github.com/mikro-orm/mikro-orm/issues/4197)) ([9c1b205](https://github.com/mikro-orm/mikro-orm/commit/9c1b205f4cb9fede6330360982f23cf6ef37f346))
* **core:** respect `ignoreFields` on type level in `wrap().toObject()` ([15de7a0](https://github.com/mikro-orm/mikro-orm/commit/15de7a0249d4bdc5485b43815e2c6c0d269a33aa)), closes [#4198](https://github.com/mikro-orm/mikro-orm/issues/4198)
* **core:** respect `schema` parameter in `clientUrl` ([#4998](https://github.com/mikro-orm/mikro-orm/issues/4998)) ([9176ee0](https://github.com/mikro-orm/mikro-orm/commit/9176ee080fc4051c4b149a8c8ba2b83ed1794446)), closes [#4997](https://github.com/mikro-orm/mikro-orm/issues/4997)
* **core:** respect naming strategy and explicit field names on embedded properties ([#4866](https://github.com/mikro-orm/mikro-orm/issues/4866)) ([6151f3b](https://github.com/mikro-orm/mikro-orm/commit/6151f3b96ce478de81d697c658bcccf89cfee669)), closes [#4371](https://github.com/mikro-orm/mikro-orm/issues/4371) [#2165](https://github.com/mikro-orm/mikro-orm/issues/2165) [#2361](https://github.com/mikro-orm/mikro-orm/issues/2361)
* **core:** respect updates to M:N inverse sides and batch them ([#4798](https://github.com/mikro-orm/mikro-orm/issues/4798)) ([ec65001](https://github.com/mikro-orm/mikro-orm/commit/ec650013f3486a89a12c105ea49a8fc28b1f8072)), closes [#4564](https://github.com/mikro-orm/mikro-orm/issues/4564)
* **core:** return `Loaded` type from `Ref.load()` ([bc3ffa9](https://github.com/mikro-orm/mikro-orm/commit/bc3ffa9b650366bac2a00b50ab6f7657fbe01505)), closes [#3755](https://github.com/mikro-orm/mikro-orm/issues/3755)
* **core:** return single entity from `em.populate()` when called on single entity ([4c4ec23](https://github.com/mikro-orm/mikro-orm/commit/4c4ec2312ea9d6930b342c3707c54d6fa7c26ab7))
* **core:** rework serialization rules to always respect populate hint ([#4203](https://github.com/mikro-orm/mikro-orm/issues/4203)) ([32d7c5f](https://github.com/mikro-orm/mikro-orm/commit/32d7c5f79fc7c8796e5ad24d3f89484a0a5d537a)), closes [#4138](https://github.com/mikro-orm/mikro-orm/issues/4138) [#4199](https://github.com/mikro-orm/mikro-orm/issues/4199)
* **core:** strict partial loading ([#4092](https://github.com/mikro-orm/mikro-orm/issues/4092)) ([d5d8c2d](https://github.com/mikro-orm/mikro-orm/commit/d5d8c2d487f7f676b1a237042c57aa323e29fbab)), closes [#3443](https://github.com/mikro-orm/mikro-orm/issues/3443)
* **core:** support atomic updates via `raw()` helper ([#4094](https://github.com/mikro-orm/mikro-orm/issues/4094)) ([1cd0d1e](https://github.com/mikro-orm/mikro-orm/commit/1cd0d1ed7fe4b434402230f0af5f1c176e44086c)), closes [#3657](https://github.com/mikro-orm/mikro-orm/issues/3657)
* **core:** support mapping one column to different STI properties ([#4769](https://github.com/mikro-orm/mikro-orm/issues/4769)) ([e8d391b](https://github.com/mikro-orm/mikro-orm/commit/e8d391bb6814de6b2fb94d504e249a1ed2f5a40e)), closes [#2388](https://github.com/mikro-orm/mikro-orm/issues/2388) [#4440](https://github.com/mikro-orm/mikro-orm/issues/4440)
* **core:** throw when trying to iterate on a not initialized collection ([2a3fd27](https://github.com/mikro-orm/mikro-orm/commit/2a3fd273980e9948458e2ac7e7dc7f6fd5bfda76)), closes [#3750](https://github.com/mikro-orm/mikro-orm/issues/3750)
* **core:** validate abstract target in relation decorators ([dddb901](https://github.com/mikro-orm/mikro-orm/commit/dddb9015d8dee5a56e680b3fcd75c0a3ec1c298e))
* **core:** validate duplicate field names ([#4968](https://github.com/mikro-orm/mikro-orm/issues/4968)) ([71fead4](https://github.com/mikro-orm/mikro-orm/commit/71fead4577d89e4ef39e9b1d17c8069c0b33ce6c)), closes [#4359](https://github.com/mikro-orm/mikro-orm/issues/4359)
* **core:** validate missing relation decorator ([af31b3b](https://github.com/mikro-orm/mikro-orm/commit/af31b3b9c52c4c3e9c404d17f174863218ff5ce0)), closes [#3807](https://github.com/mikro-orm/mikro-orm/issues/3807)
* **entity-generator:** added ability to output type option in decorator ([#4935](https://github.com/mikro-orm/mikro-orm/issues/4935)) ([2d1936a](https://github.com/mikro-orm/mikro-orm/commit/2d1936a80f948e0fd83b8fc89bb48feb132537d6))
* **entity-generator:** allow generating scalar properties for FKs ([#4892](https://github.com/mikro-orm/mikro-orm/issues/4892)) ([abad6ca](https://github.com/mikro-orm/mikro-orm/commit/abad6ca9dcafaaf9319261b4ac116ef5ad6485b3)), closes [#4898](https://github.com/mikro-orm/mikro-orm/issues/4898)
* **entity-generator:** allow local and global configuration of all options ([#4965](https://github.com/mikro-orm/mikro-orm/issues/4965)) ([2876b8a](https://github.com/mikro-orm/mikro-orm/commit/2876b8a74560e60605ff0de2feaba0d29c28d4aa))
* **entity-generator:** allow overriding generated entity file name ([4ebc8e3](https://github.com/mikro-orm/mikro-orm/commit/4ebc8e3665d7c75788b51a6da59575ccff19f612)), closes [#5026](https://github.com/mikro-orm/mikro-orm/issues/5026)
* **entity-generator:** detect more ManyToMany relations ([#4974](https://github.com/mikro-orm/mikro-orm/issues/4974)) ([d0e3ac9](https://github.com/mikro-orm/mikro-orm/commit/d0e3ac97d6443c050ce4c9a1a4fab6a20edaf9c0))
* **entity-generator:** generate `OptionalProps` and other symbols for `EntitySchema` ([00f0a34](https://github.com/mikro-orm/mikro-orm/commit/00f0a3465808670a79d47ea345dfd50706f843b7))
* **mysql:** support `order by nulls first/last` ([#5021](https://github.com/mikro-orm/mikro-orm/issues/5021)) ([df75b24](https://github.com/mikro-orm/mikro-orm/commit/df75b2452a72adfc473772c37342c75e7e731d50)), closes [#5004](https://github.com/mikro-orm/mikro-orm/issues/5004)
* **postgres:** add support for native enums ([#4296](https://github.com/mikro-orm/mikro-orm/issues/4296)) ([8515380](https://github.com/mikro-orm/mikro-orm/commit/8515380b7d54aabdef89098139d533ae15adc91b)), closes [#2764](https://github.com/mikro-orm/mikro-orm/issues/2764)
* **postgres:** add support for weighted tsvectors and a custom regconfig ([#3805](https://github.com/mikro-orm/mikro-orm/issues/3805)) ([a0e2c7f](https://github.com/mikro-orm/mikro-orm/commit/a0e2c7f4063d0774afd608a178b0e1edc220c3d5)), closes [#3317](https://github.com/mikro-orm/mikro-orm/pull/3317)
* **query-builder:** add support for lateral sub-query joins ([99f87c4](https://github.com/mikro-orm/mikro-orm/commit/99f87c487d1d23f772562eb7e243b160e6a2cfda)), closes [#624](https://github.com/mikro-orm/mikro-orm/issues/624)
* **query-builder:** allow joining sub-queries ([#4747](https://github.com/mikro-orm/mikro-orm/issues/4747)) ([613332c](https://github.com/mikro-orm/mikro-orm/commit/613332c1664648a0f7d90f4e6cb1966a8e510fc9)), closes [#4429](https://github.com/mikro-orm/mikro-orm/issues/4429) [#4549](https://github.com/mikro-orm/mikro-orm/issues/4549)
* **query-builder:** respect discriminator column when joining STI relation ([57b7094](https://github.com/mikro-orm/mikro-orm/commit/57b7094b40e5d2ff2d1c2eaa8da36064fe6da1b4)), closes [#4351](https://github.com/mikro-orm/mikro-orm/issues/4351)
* **query-builder:** support virtual entities ([27f0c83](https://github.com/mikro-orm/mikro-orm/commit/27f0c83e11ea74513279c05b84c81707a1e7e8c3)), closes [#5069](https://github.com/mikro-orm/mikro-orm/issues/5069)
* **schema:** add options to `schema.ensureDatabase()` method to create/clear ([6a12fe1](https://github.com/mikro-orm/mikro-orm/commit/6a12fe18b0713cc8161318764badd6b00271382f))
* **sql:** add native support for generated columns ([#4884](https://github.com/mikro-orm/mikro-orm/issues/4884)) ([a928291](https://github.com/mikro-orm/mikro-orm/commit/a928291335f6867e02ed948afb5c9abd17975dba))
* **sql:** print number of affected rows for insert and update queries ([36336d9](https://github.com/mikro-orm/mikro-orm/commit/36336d9e17a4bf67d8f78fa00feb777fb9ea00f0))
* **sql:** rework joined strategy to support the default `populateWhere: 'all'` ([#4957](https://github.com/mikro-orm/mikro-orm/issues/4957)) ([e5dbc24](https://github.com/mikro-orm/mikro-orm/commit/e5dbc245d0a3eebc5013321345d2d5d7630cc312))
* **sql:** support `$some`, `$none` and `$every` subquery operators ([#4917](https://github.com/mikro-orm/mikro-orm/issues/4917)) ([50d2265](https://github.com/mikro-orm/mikro-orm/commit/50d2265507e5add684317e2722666ac817bae804)), closes [#2916](https://github.com/mikro-orm/mikro-orm/issues/2916)
* **sql:** use joined strategy as default for SQL drivers ([#4958](https://github.com/mikro-orm/mikro-orm/issues/4958)) ([90ec766](https://github.com/mikro-orm/mikro-orm/commit/90ec7663d01ea0bd577b15051f7bfb02afc687e2))
* **sql:** use returning statements for reloading version fields on update ([0a3abd7](https://github.com/mikro-orm/mikro-orm/commit/0a3abd7d9142377fc823dfadcccf6b365f3f53a7))


### Performance Improvements

* **core:** cache if entity has event listeners ([cfa8d52](https://github.com/mikro-orm/mikro-orm/commit/cfa8d52fa0c3e783ae7842ef7932cc1f73663942))
* **core:** optimize handling of FK value propagation ([f3d0ec5](https://github.com/mikro-orm/mikro-orm/commit/f3d0ec5b19a0d9b3fb4db051eaa9d5e3ac439c01))
* **core:** speed up detection of constructor/toJSON parameters during discovery ([a1288de](https://github.com/mikro-orm/mikro-orm/commit/a1288deb5e58805c6d0af3604d24f19837d57282))


### BREAKING CHANGES

Please see the [upgrading guide](https://mikro-orm.io/docs/upgrading-v5-to-v6).


## [5.9.7](https://github.com/mikro-orm/mikro-orm/compare/v5.9.5...v5.9.7) (2023-12-30)


### Bug Fixes

* **core:** check for root entity properties in `em.canPopulate()` when using STI ([b8fcf45](https://github.com/mikro-orm/mikro-orm/commit/b8fcf45932e5021541b4782b39b139bccd09cae6)), closes [#5043](https://github.com/mikro-orm/mikro-orm/issues/5043)
* **core:** fix eager loading detection with multiple populate hints for one property ([da1daf5](https://github.com/mikro-orm/mikro-orm/commit/da1daf5c416684fd49c5fd0261732dd6faa77b60)), closes [#5057](https://github.com/mikro-orm/mikro-orm/issues/5057)
* **core:** support pivot entities with autoincrement PK ([e250634](https://github.com/mikro-orm/mikro-orm/commit/e250634e1d4bc18b8e0f47cbed17b4d3bef78787)), closes [#4988](https://github.com/mikro-orm/mikro-orm/issues/4988)
* **postgres:** respect column length in down migrations ([222e2b8](https://github.com/mikro-orm/mikro-orm/commit/222e2b8a25692535490b8bc8dd700b23f931b474)), closes [#5048](https://github.com/mikro-orm/mikro-orm/issues/5048)


## [5.9.6](https://github.com/mikro-orm/mikro-orm/compare/v5.9.5...v5.9.6) (2023-12-21)


### Bug Fixes

* **core:** fix `assign` on collections of unloaded entities ([b60e4ee](https://github.com/mikro-orm/mikro-orm/commit/b60e4ee207849425b6faf7c8fa677388e16bb22e))
* **core:** fix extra updates with select-in strategy and composite FKs ([c848f8c](https://github.com/mikro-orm/mikro-orm/commit/c848f8c840cd2c4690e5852e06d36dc5b2393d9b))


## [5.9.5](https://github.com/mikro-orm/mikro-orm/compare/v5.9.4...v5.9.5) (2023-12-15)


### Bug Fixes

* **core:** ensure eager loading on deeper levels work with joined strategy ([cc5f476](https://github.com/mikro-orm/mikro-orm/commit/cc5f476ad481097e392b75e3507a17b6b9171432))
* **core:** fix extra updates for composite FKs that share a column ([78772fb](https://github.com/mikro-orm/mikro-orm/commit/78772fb3173822facd8a94c1e9d224130a41d8d9))
* **core:** fix infinite loop with `populate: true` and `refresh: true` ([#5001](https://github.com/mikro-orm/mikro-orm/issues/5001)) ([9f63378](https://github.com/mikro-orm/mikro-orm/commit/9f63378ee7896c04cb5f727e9e6d827f5a9c3117))
* **core:** fix returning statement hydration after `em.upsert` ([a7e9a82](https://github.com/mikro-orm/mikro-orm/commit/a7e9a82710b3b1451dba5d60add87c85393ec74b)), closes [#4945](https://github.com/mikro-orm/mikro-orm/issues/4945)
* **core:** respect context in virtual entity expression callback ([84d42a7](https://github.com/mikro-orm/mikro-orm/commit/84d42a73fb26170ffe9fe97ca15bfb7b3897e313))
* **postgres:** allow using array operators (e.g. `@>`) with object arrays ([6a5a1ef](https://github.com/mikro-orm/mikro-orm/commit/6a5a1efe9c7266ffd80c77c956433bc5345fa543)), closes [#4973](https://github.com/mikro-orm/mikro-orm/issues/4973)
* **schema:** improve json default diffing for down migrations ([5bc19ba](https://github.com/mikro-orm/mikro-orm/commit/5bc19baf5ee4808c9f20806ebe0946f3fd43f83d))
* **sql:** deduplicate keys in batch update queries ([7de7a48](https://github.com/mikro-orm/mikro-orm/commit/7de7a48b555f5059fb5eb8d29e22c241a7fb61ca))


## [5.9.4](https://github.com/mikro-orm/mikro-orm/compare/v5.9.3...v5.9.4) (2023-11-17)


### Bug Fixes

* **cli:** support `mikro-orm-esm` on windows ([c491af9](https://github.com/mikro-orm/mikro-orm/commit/c491af9113eed8d274c2ec1f2a736a4cfbaa81f7))
* **core:** fix auto-refresh detection in `em.find` for inlined embedded properties ([759b7b8](https://github.com/mikro-orm/mikro-orm/commit/759b7b8b5aa95bea8c6b1074ec1f5c2c9ffc5286)), closes [#4904](https://github.com/mikro-orm/mikro-orm/issues/4904)
* **core:** support composite PKs in `em.upsertMany()` ([85c38d4](https://github.com/mikro-orm/mikro-orm/commit/85c38d4465bf37b8448522c835ad77ce6300e317)), closes [#4923](https://github.com/mikro-orm/mikro-orm/issues/4923)
* **mysql:** improve diffing of defaults for JSON columns ([d92a440](https://github.com/mikro-orm/mikro-orm/commit/d92a44059b3b6dc8eeb107e8bd6fd4644f18383a)), closes [#4926](https://github.com/mikro-orm/mikro-orm/issues/4926)
* **schema:** do not inherit schema for FKs if not a wildcard entity ([cc7fed9](https://github.com/mikro-orm/mikro-orm/commit/cc7fed9fcdf62e6ff76f4fa9d2b65192d6ca5f46)), closes [#4918](https://github.com/mikro-orm/mikro-orm/issues/4918)
* **schema:** respect explicit schema in FKs to STI entities ([cc19ebb](https://github.com/mikro-orm/mikro-orm/commit/cc19ebb3addf6e68891e78c36b8857280ddae4a5)), closes [#4933](https://github.com/mikro-orm/mikro-orm/issues/4933)
* **schema:** respect up migration when detecting column renaming in down migration ([d5af5bd](https://github.com/mikro-orm/mikro-orm/commit/d5af5bdd3a709212edb9aa0127d29d8bd9610f25)), closes [#4919](https://github.com/mikro-orm/mikro-orm/issues/4919)


## [5.9.3](https://github.com/mikro-orm/mikro-orm/compare/v5.9.2...v5.9.3) (2023-11-06)


### Bug Fixes

* **core:** only check the same entity type when detecting early update/delete ([fef7a1b](https://github.com/mikro-orm/mikro-orm/commit/fef7a1b5f0dc6a013134ae43d7b2de32418ec26c)), closes [#4895](https://github.com/mikro-orm/mikro-orm/issues/4895)
* **core:** return `DriverException` from `em.upsertMany()` ([1ebfbdd](https://github.com/mikro-orm/mikro-orm/commit/1ebfbdd3eaec3910c44eb5c6d4ef8d25eae6031b)), closes [#4897](https://github.com/mikro-orm/mikro-orm/issues/4897)
* **core:** fix populating relations with cycles via select-in strategy ([d0b35da](https://github.com/mikro-orm/mikro-orm/commit/d0b35da672bb8f367346bbb2f2b15a6ab851485e)), closes [#4899](https://github.com/mikro-orm/mikro-orm/issues/4899)


## [5.9.2](https://github.com/mikro-orm/mikro-orm/compare/v5.9.1...v5.9.2) (2023-11-02)


### Bug Fixes

* **core:** fix partial loading of embedded properties with joined strategy ([f887e77](https://github.com/mikro-orm/mikro-orm/commit/f887e77686635c9a9d8928c528bbea4bad5254af))
* **core:** ignore limit, offset and order in `em.count` on virtual entity ([03a7b86](https://github.com/mikro-orm/mikro-orm/commit/03a7b86106f0ec600365504ffa6f6707a6dcd1d6))
* **mongo:** fix support for `ignoreUndefinedInQuery` ([cef26c5](https://github.com/mikro-orm/mikro-orm/commit/cef26c5e32ef09fd6be8262ef691f50d4832e0c6)), closes [#4891](https://github.com/mikro-orm/mikro-orm/issues/4891)





## [5.9.1](https://github.com/mikro-orm/mikro-orm/compare/v5.9.0...v5.9.1) (2023-10-31)


### Bug Fixes

* **core:** propagate to owning side of 1:1 relation even if not initialized ([9b2c9fe](https://github.com/mikro-orm/mikro-orm/commit/9b2c9fe89b67f3f1190dc0cdd7bab9911c2f9efa)), closes [#4879](https://github.com/mikro-orm/mikro-orm/issues/4879)
* **postgres:** fix hydrating of serial properties via returning statement ([620309c](https://github.com/mikro-orm/mikro-orm/commit/620309cbf3db0a97280c894c24647cfbe242dd5e))





## [5.9.0](https://github.com/mikro-orm/mikro-orm/compare/v5.8.10...v5.9.0) (2023-10-24)


### Bug Fixes

* **core:** apply `convertToJSValueSQL` on composite FKs too ([41425cb](https://github.com/mikro-orm/mikro-orm/commit/41425cbad836a9e81ffa09c5d9ef881a7e7e8b9d)), closes [#4843](https://github.com/mikro-orm/mikro-orm/issues/4843)
* **core:** clean up removed entities from relations in identity map ([1e3bb0e](https://github.com/mikro-orm/mikro-orm/commit/1e3bb0e1e7b8e76fa42fa1573d0f5265f83508aa)), closes [#4863](https://github.com/mikro-orm/mikro-orm/issues/4863)
* **core:** infer property type from `columnType` for non-inferrable types (e.g. unions with `null`) ([6bc116a](https://github.com/mikro-orm/mikro-orm/commit/6bc116aabdc9ca958238faaa7ac4a44cf3c71c08)), closes [#4833](https://github.com/mikro-orm/mikro-orm/issues/4833)
* **core:** remove some computed properties from metadata cache ([eb138ad](https://github.com/mikro-orm/mikro-orm/commit/eb138adb74237f98cf001b4b84e13e7f2636fb61))
* **core:** use write connection for fetching changes after upsert/upsertMany ([#4872](https://github.com/mikro-orm/mikro-orm/issues/4872)) ([6b444ed](https://github.com/mikro-orm/mikro-orm/commit/6b444edef5333265ad4f20154a6151f6f0f3a1b5)), closes [#4868](https://github.com/mikro-orm/mikro-orm/issues/4868)
* **query-builder:** do not alias formula expressions used in `qb.groupBy()` ([e27e4b9](https://github.com/mikro-orm/mikro-orm/commit/e27e4b907154933feba985badd4f6a60dee06317)), closes [#2929](https://github.com/mikro-orm/mikro-orm/issues/2929)
* **query-builder:** respect `preferReadReplicas` in `QueryBuilder` ([22e140e](https://github.com/mikro-orm/mikro-orm/commit/22e140e986420105c1b5941aae92a7bca1be6fef)), closes [#4847](https://github.com/mikro-orm/mikro-orm/issues/4847)
* **serialization:** run custom serializer on getters ([#4860](https://github.com/mikro-orm/mikro-orm/issues/4860)) ([e76836e](https://github.com/mikro-orm/mikro-orm/commit/e76836e75fbb9b9226078496d59e251baaced074)), closes [#4859](https://github.com/mikro-orm/mikro-orm/issues/4859)


### Features

* **core:** allow ignoring `undefined` values in `em.find` queries ([#4875](https://github.com/mikro-orm/mikro-orm/issues/4875)) ([e163bfb](https://github.com/mikro-orm/mikro-orm/commit/e163bfb43c64ff8fa356c30e1523334e06e5e1aa)), closes [#4873](https://github.com/mikro-orm/mikro-orm/issues/4873)
* **core:** create context from async orm instance ([#4812](https://github.com/mikro-orm/mikro-orm/issues/4812)) ([fbf3a4d](https://github.com/mikro-orm/mikro-orm/commit/fbf3a4dca6767e74579620b6aec020ac1cc07c0d)), closes [#4805](https://github.com/mikro-orm/mikro-orm/issues/4805)
* **query-builder:** respect `EntityManager` schema ([#4849](https://github.com/mikro-orm/mikro-orm/issues/4849)) ([5bc12a9](https://github.com/mikro-orm/mikro-orm/commit/5bc12a9e53f27f4e5b89b39bae5d5aaa00b12936))





## [5.8.10](https://github.com/mikro-orm/mikro-orm/compare/v5.8.9...v5.8.10) (2023-10-18)


### Bug Fixes

* **knex:** fix populating M:N from inverse side with joined strategy ([9f82e95](https://github.com/mikro-orm/mikro-orm/commit/9f82e95b3353be2ef476dc3ce129674e863b44b8))
* **reflection:** ensure complete stripping of relative paths with multiple leading slashes ([#4844](https://github.com/mikro-orm/mikro-orm/issues/4844)) ([8a635c7](https://github.com/mikro-orm/mikro-orm/commit/8a635c79d8939251545f02f3e569a0589c64f33a))





## [5.8.9](https://github.com/mikro-orm/mikro-orm/compare/v5.8.8...v5.8.9) (2023-10-15)


### Bug Fixes

* **core:** ignore SQL convertor methods on object embeddables ([92e1d6f](https://github.com/mikro-orm/mikro-orm/commit/92e1d6f663cf44a52db21b105ed0ffbca59cdf59)), closes [#4824](https://github.com/mikro-orm/mikro-orm/issues/4824)
* **core:** respect database name in `clientUrl` of read replicas ([015d4f4](https://github.com/mikro-orm/mikro-orm/commit/015d4f4b96ca5329f89df4b8666e9781efbba96c)), closes [#4813](https://github.com/mikro-orm/mikro-orm/issues/4813)
* **query-builder:** merge raw join results in `qb.execute()` ([#4825](https://github.com/mikro-orm/mikro-orm/issues/4825)) ([5a28e9b](https://github.com/mikro-orm/mikro-orm/commit/5a28e9b4d7fd627e1a1689d16e877740ca2a3d2d)), closes [#4816](https://github.com/mikro-orm/mikro-orm/issues/4816) [#4741](https://github.com/mikro-orm/mikro-orm/issues/4741)
* **schema:** skip changes of enum items on enum arrays ([9accdf6](https://github.com/mikro-orm/mikro-orm/commit/9accdf60fbed330a039d013495b5b4f44c181657)), closes [#476](https://github.com/mikro-orm/mikro-orm/issues/476)





## [5.8.8](https://github.com/mikro-orm/mikro-orm/compare/v5.8.7...v5.8.8) (2023-10-11)


### Bug Fixes

* **core:** do not rehydrate values provided to constructor ([8ff3f65](https://github.com/mikro-orm/mikro-orm/commit/8ff3f65907e37f971edd0cc7542d62b7646ec958)), closes [#4790](https://github.com/mikro-orm/mikro-orm/issues/4790)
* **core:** hydrate relations with `mapToPk` as scalars to support custom types ([4118076](https://github.com/mikro-orm/mikro-orm/commit/4118076d985191f8c57f66042e71e835616e4931)), closes [#4803](https://github.com/mikro-orm/mikro-orm/issues/4803)
* **postgres:** escape array literal values containing backslash ([#4797](https://github.com/mikro-orm/mikro-orm/issues/4797)) ([20179ec](https://github.com/mikro-orm/mikro-orm/commit/20179ec839def5f8144e56f3a6bc89131f7e72a4)), closes [#4796](https://github.com/mikro-orm/mikro-orm/issues/4796)


### Performance Improvements

* **core:** fix duplicate processing of collection items when flushing ([a8a1021](https://github.com/mikro-orm/mikro-orm/commit/a8a1021a423ba0d17a16848f51b54360241eb3d5)), closes [#4807](https://github.com/mikro-orm/mikro-orm/issues/4807)





## [5.8.7](https://github.com/mikro-orm/mikro-orm/compare/v5.8.6...v5.8.7) (2023-10-05)


### Bug Fixes

* **core:** ensure virtual relation properties have no effect on commit order ([606d633](https://github.com/mikro-orm/mikro-orm/commit/606d63315cde1fc1ae409c816f81882713e515cf)), closes [#4781](https://github.com/mikro-orm/mikro-orm/issues/4781)
* **core:** fix conditions in `em.upsertMany` with composite keys ([2f58556](https://github.com/mikro-orm/mikro-orm/commit/2f58556023c3f4777b4bccb2242ad6286dca22c4)), closes [#4786](https://github.com/mikro-orm/mikro-orm/issues/4786)
* **core:** fix extra updates when nullable embedded properties contain FK ([77ffa4f](https://github.com/mikro-orm/mikro-orm/commit/77ffa4f46c06425e25761e936679d8f2e455921b)), closes [#4788](https://github.com/mikro-orm/mikro-orm/issues/4788)
* **core:** improve handling of nullable embedded properties ([eae7e38](https://github.com/mikro-orm/mikro-orm/commit/eae7e3856a3eb2a5cc8889162fd3e090a2ff3b81)), closes [#4787](https://github.com/mikro-orm/mikro-orm/issues/4787)
* **schema:** respect length of default value of datetime columns ([cbc0c50](https://github.com/mikro-orm/mikro-orm/commit/cbc0c50d8b4ec9b31b29ff825c32b0ee828ec846)), closes [#4782](https://github.com/mikro-orm/mikro-orm/issues/4782)





## [5.8.6](https://github.com/mikro-orm/mikro-orm/compare/v5.8.5...v5.8.6) (2023-10-02)


### Bug Fixes

* **core:** alias joins on non persistent properties ([d70d323](https://github.com/mikro-orm/mikro-orm/commit/d70d3237fd653b2675fe869c42bdec0a4f06a3cd)), closes [#4773](https://github.com/mikro-orm/mikro-orm/issues/4773)
* **core:** respect `disableContextResolution` option when forking ([5964e52](https://github.com/mikro-orm/mikro-orm/commit/5964e5276e30543f9be5c3f0309f057301dc2d70)), closes [#4717](https://github.com/mikro-orm/mikro-orm/issues/4717) [#3338](https://github.com/mikro-orm/mikro-orm/issues/3338)
* **migrations:** allow running migrations outside of main transaction ([e0dfb0c](https://github.com/mikro-orm/mikro-orm/commit/e0dfb0c07f4cad5dc428132cdcf65f6570caad1a)), closes [#4775](https://github.com/mikro-orm/mikro-orm/issues/4775)





## [5.8.5](https://github.com/mikro-orm/mikro-orm/compare/v5.8.4...v5.8.5) (2023-09-30)


### Bug Fixes

* **core:** allow joining a formula property ([1200e5b](https://github.com/mikro-orm/mikro-orm/commit/1200e5b3e30361ec225bfa56a2f37b23dd58dfbc)), closes [#4759](https://github.com/mikro-orm/mikro-orm/issues/4759)
* **core:** map virtual properties that shadow a regular property from joined results ([d0b3698](https://github.com/mikro-orm/mikro-orm/commit/d0b3698eebbbd2a74809b70f7aa37c82cee0359e)), closes [#4764](https://github.com/mikro-orm/mikro-orm/issues/4764)
* **core:** pin all internal dependencies ([f4868ed](https://github.com/mikro-orm/mikro-orm/commit/f4868edec97457e7c4548d887fb3ba23cf266c59)), closes [#4764](https://github.com/mikro-orm/mikro-orm/issues/4764)
* **core:** support overlapping composite FKs with different nullability ([208fbaa](https://github.com/mikro-orm/mikro-orm/commit/208fbaac0fbead9c0122f410d93289d7fe822013)), closes [#4478](https://github.com/mikro-orm/mikro-orm/issues/4478)
* **mongo:** fix querying object embedded JSON properties ([b38a327](https://github.com/mikro-orm/mikro-orm/commit/b38a327d852597cda9105f299e329c27a5222d1e)), closes [#4755](https://github.com/mikro-orm/mikro-orm/issues/4755)
* **reflection:** detect JSON properties defined with `Record` or `Dictionary` types ([62740d1](https://github.com/mikro-orm/mikro-orm/commit/62740d187e16c2d22140ec5649c19af6964951f8)), closes [#4755](https://github.com/mikro-orm/mikro-orm/issues/4755)





## [5.8.4](https://github.com/mikro-orm/mikro-orm/compare/v5.8.3...v5.8.4) (2023-09-27)


### Bug Fixes

* **core:** fix recomputing of changesets when entity has unique properties ([d03afad](https://github.com/mikro-orm/mikro-orm/commit/d03afad05327d66edee48186313589ee4b975ea5)), closes [#4749](https://github.com/mikro-orm/mikro-orm/issues/4749)
* **query-builder:** fix mapping of complex joined results with cycles ([a9846dd](https://github.com/mikro-orm/mikro-orm/commit/a9846dda01c4cdcf584452add15a4dea70c805a3)), closes [#4741](https://github.com/mikro-orm/mikro-orm/issues/4741)


### Features

* **core:** add `EntityRepository.getEntityName()` method ([#4745](https://github.com/mikro-orm/mikro-orm/issues/4745)) ([47bfedd](https://github.com/mikro-orm/mikro-orm/commit/47bfeddc282580dc90d61cffa68c32e50ecf11db))
* **core:** allow setting default `schema` on `EntityManager` ([#4717](https://github.com/mikro-orm/mikro-orm/issues/4717)) ([f7c1ef2](https://github.com/mikro-orm/mikro-orm/commit/f7c1ef24076ef760cabe3e73356d7f35999ddf6f))
* **core:** deprecate `UseRequestContext` decorator ([#4744](https://github.com/mikro-orm/mikro-orm/issues/4744)) ([280733f](https://github.com/mikro-orm/mikro-orm/commit/280733f46ae48bf6c2ceb2c847f3e3fb106ca116))





## [5.8.3](https://github.com/mikro-orm/mikro-orm/compare/v5.8.2...v5.8.3) (2023-09-24)


### Bug Fixes

* **core:** do not skip `cjs/mjs/cts/mts` extensions during folder-based discovery ([ce574a4](https://github.com/mikro-orm/mikro-orm/commit/ce574a4f2c861b1953c9ae37f79ad7308101f9d0)), closes [#4727](https://github.com/mikro-orm/mikro-orm/issues/4727)
* **core:** ensure no duplicates exist in checks/indexes/hooks ([fb523c8](https://github.com/mikro-orm/mikro-orm/commit/fb523c8a4e684dbd6ab32086059d15f765d3aaca)), closes [#4733](https://github.com/mikro-orm/mikro-orm/issues/4733)
* **core:** fix updating complex composite key entities via UoW ([#4739](https://github.com/mikro-orm/mikro-orm/issues/4739)) ([898dcda](https://github.com/mikro-orm/mikro-orm/commit/898dcda9680e03c882910d3ee2980ff7ee664ff5)), closes [#4720](https://github.com/mikro-orm/mikro-orm/issues/4720)
* **knex:** allow using knex query builder as virtual entity expression ([#4740](https://github.com/mikro-orm/mikro-orm/issues/4740)) ([427cc88](https://github.com/mikro-orm/mikro-orm/commit/427cc88e4c428709e8643bed6b6914585dd57c85)), closes [#4628](https://github.com/mikro-orm/mikro-orm/issues/4628)
* **knex:** hydrate nullable relations with joined strategy ([8ddaa93](https://github.com/mikro-orm/mikro-orm/commit/8ddaa93f1401d86e05b8b839b9456ae3623ff250)), closes [#4675](https://github.com/mikro-orm/mikro-orm/issues/4675)
* **mongo-migrations:** fix logging of executed migrations ([8ae7eeb](https://github.com/mikro-orm/mikro-orm/commit/8ae7eebe9b04f1514e881c004b31f55a03bd4eab)), closes [#4698](https://github.com/mikro-orm/mikro-orm/issues/4698)





## [5.8.2](https://github.com/mikro-orm/mikro-orm/compare/v5.8.1...v5.8.2) (2023-09-20)


### Bug Fixes

* **core:** fix query processing when PK is falsy ([#4713](https://github.com/mikro-orm/mikro-orm/issues/4713)) ([3624cb7](https://github.com/mikro-orm/mikro-orm/commit/3624cb7e3362a2625076072a7150f60e625b9100))
* **mongo-migrations:** fix logging of executed migrations ([2d9fc86](https://github.com/mikro-orm/mikro-orm/commit/2d9fc86ccdbcf31efffff4a05df0e31a21e9534f)), closes [#4698](https://github.com/mikro-orm/mikro-orm/issues/4698)
* **query-builder:** fix aliasing of joined embedded properties ([24c4ece](https://github.com/mikro-orm/mikro-orm/commit/24c4ece2775c0dbfc4e53ffbc3f33ec5524e5760)), closes [#4711](https://github.com/mikro-orm/mikro-orm/issues/4711)


### Features

* **core:** allow to use `.ts` files as configuration without `ts-node` ([#4702](https://github.com/mikro-orm/mikro-orm/issues/4702)) ([bda7eca](https://github.com/mikro-orm/mikro-orm/commit/bda7eca955124e13f68aaf1fecdb993f0f3eb8b1)), closes [#4701](https://github.com/mikro-orm/mikro-orm/issues/4701)
* **entity-generator:** generate `PrimaryKeyProp` and `PrimaryKeyType` symbols ([605446a](https://github.com/mikro-orm/mikro-orm/commit/605446a5f9f19fc9c67e7dd758132e487c28a29a))





## [5.8.1](https://github.com/mikro-orm/mikro-orm/compare/v5.8.0...v5.8.1) (2023-09-12)


### Bug Fixes

* **core:** ensure entity is not in persist stack after `em.insert/Many()` is called ([94eed5e](https://github.com/mikro-orm/mikro-orm/commit/94eed5e1aa7192d1b0658eb5b0cc3589cfaacff5)), closes [#4692](https://github.com/mikro-orm/mikro-orm/issues/4692)
* **core:** ensure merging of data to already loaded entities won't fail in some cases ([f6e8204](https://github.com/mikro-orm/mikro-orm/commit/f6e8204f6c4fbafe882c0cb0b475dd45e19a4777)), closes [#4688](https://github.com/mikro-orm/mikro-orm/issues/4688)
* **core:** fix merging of collections loaded via joined strategy ([b4a0260](https://github.com/mikro-orm/mikro-orm/commit/b4a0260afb3c41da4c15a8f69b09c228303b7a3f)), closes [#4694](https://github.com/mikro-orm/mikro-orm/issues/4694)
* **core:** try to fix merging of large collections loaded via joined strategy ([faae84e](https://github.com/mikro-orm/mikro-orm/commit/faae84e19b40f0a5fcbf057cce5370602b34ec80)), closes [#4694](https://github.com/mikro-orm/mikro-orm/issues/4694)





## [5.8.0](https://github.com/mikro-orm/mikro-orm/compare/v5.7.14...v5.8.0) (2023-09-10)


### Bug Fixes

* **core:** default baseUrl value to '.' when registering ts-node ([#4680](https://github.com/mikro-orm/mikro-orm/issues/4680)) ([cc0fc5f](https://github.com/mikro-orm/mikro-orm/commit/cc0fc5f8e4190270c197c3f0c1d2f326fd133212)), closes [#4679](https://github.com/mikro-orm/mikro-orm/issues/4679)
* **core:** ensure partial loading respects advanced mapped type methods ([72554fd](https://github.com/mikro-orm/mikro-orm/commit/72554fddf8fae907c47fed2e22820960bee296fa)), closes [#4622](https://github.com/mikro-orm/mikro-orm/issues/4622)
* **core:** fix assigning collection items with `updateNestedEntities: false` ([e1bfd20](https://github.com/mikro-orm/mikro-orm/commit/e1bfd20502d22d4760e3edebc142f356ab4043f3))
* **core:** fix metadata cache for `@Check()` with callback signature ([44d973e](https://github.com/mikro-orm/mikro-orm/commit/44d973e2e041440bbca69978a3e8e0409862ed5b)), closes [#4505](https://github.com/mikro-orm/mikro-orm/issues/4505)
* **core:** fix removing entity that has an inverse relation with M:1 `owner` property ([fbed4a6](https://github.com/mikro-orm/mikro-orm/commit/fbed4a67d56301e90b85eb7c09423532e12dcb6f)), closes [#4578](https://github.com/mikro-orm/mikro-orm/issues/4578)
* **core:** ignore null values of unknown properties in `assign()` ([a600f55](https://github.com/mikro-orm/mikro-orm/commit/a600f55c0c75400c33dffd845feb4938f256a86e)), closes [#4566](https://github.com/mikro-orm/mikro-orm/issues/4566)
* **core:** map property names to column names in `qb.onConflict()` ([e38d126](https://github.com/mikro-orm/mikro-orm/commit/e38d126b219d5b004a3dfeb777a0c9cad59e0502)), closes [#4483](https://github.com/mikro-orm/mikro-orm/issues/4483)
* **core:** remove old items from 1:m collections via `set()` even if not initialized ([b03e165](https://github.com/mikro-orm/mikro-orm/commit/b03e1656d6bf0a626bdca2f4395ef3a221acfcbf))
* **core:** respect explicit schema name of pivot tables ([af74491](https://github.com/mikro-orm/mikro-orm/commit/af74491aaa3706d205fa3526d4eff4eb31ecd9ee)), closes [#4516](https://github.com/mikro-orm/mikro-orm/issues/4516)
* **core:** respect filters with joined loading strategy ([#4683](https://github.com/mikro-orm/mikro-orm/issues/4683)) ([847c35a](https://github.com/mikro-orm/mikro-orm/commit/847c35a5ae263ea876012747308994d458b1a5f0)), closes [#704](https://github.com/mikro-orm/mikro-orm/issues/704) [#2440](https://github.com/mikro-orm/mikro-orm/issues/2440)
* **core:** support calling `em.findAndCount()` on virtual entities with `orderBy` ([7f328ac](https://github.com/mikro-orm/mikro-orm/commit/7f328acd733460709df9101248488fd7adfdf1f4)), closes [#4628](https://github.com/mikro-orm/mikro-orm/issues/4628)
* **core:** support calling `em.insertMany()` with empty array ([2f65bc8](https://github.com/mikro-orm/mikro-orm/commit/2f65bc8f71d776b8b38658edf23d37cc5f5daabc)), closes [#4640](https://github.com/mikro-orm/mikro-orm/issues/4640)
* **core:** use join on conditions for `populateWhere` ([#4682](https://github.com/mikro-orm/mikro-orm/issues/4682)) ([99177cc](https://github.com/mikro-orm/mikro-orm/commit/99177cc94f9b0347c2e0a5e41dcbe347936e74b3)), closes [#3871](https://github.com/mikro-orm/mikro-orm/issues/3871)
* **entity-generator:** respect `precision` and `scale` in numeric column type ([3a52c39](https://github.com/mikro-orm/mikro-orm/commit/3a52c399ce5188125704c29417f8587a02c05637))
* **mysql:** fix extra updates on entities with non-primary autoincrement property ([5d6ebe3](https://github.com/mikro-orm/mikro-orm/commit/5d6ebe326a3e26343c268f55806a9aa97d66f439)), closes [#4577](https://github.com/mikro-orm/mikro-orm/issues/4577)
* **query-builder:** apply join condition to the target entity in M:N relations ([c78d812](https://github.com/mikro-orm/mikro-orm/commit/c78d812e53f4ac6b12ad186e327f1e9fbcaf30b6)), closes [#4644](https://github.com/mikro-orm/mikro-orm/issues/4644)
* **query-builder:** make `QBFilterQuery` type more strict ([755ef67](https://github.com/mikro-orm/mikro-orm/commit/755ef67fd6fa8a3764314c4c7d3fe70b53d9330d))
* **schema:** respect `columnType` on enum properties ([#4601](https://github.com/mikro-orm/mikro-orm/issues/4601)) ([0eae590](https://github.com/mikro-orm/mikro-orm/commit/0eae5900f42d6c7394dfc57422c84975cc7127fb))


### Features

* **cli:** add `--drop-db` flag to `migration:fresh` and `schema:fresh` ([cf1db80](https://github.com/mikro-orm/mikro-orm/commit/cf1db80b26a2f4e9f6fd917ee78a0925bebc215d)), closes [#4569](https://github.com/mikro-orm/mikro-orm/issues/4569)
* **core:** add `clear` option to `em.transactional()` ([01d1ad7](https://github.com/mikro-orm/mikro-orm/commit/01d1ad7a3fc4d07c7605b34609c60ae8dce000d8))
* **core:** add `Collection.isEmpty()` method ([#4599](https://github.com/mikro-orm/mikro-orm/issues/4599)) ([2d8d506](https://github.com/mikro-orm/mikro-orm/commit/2d8d506f9ea689ddbde41dafc454bbd59fe6f7e9))
* **core:** add `Collection.slice()` method ([#4608](https://github.com/mikro-orm/mikro-orm/issues/4608)) ([7c99c37](https://github.com/mikro-orm/mikro-orm/commit/7c99c37faec3f0c77fb897b0853930a75c2cd760))
* **core:** add `Collection` helpers `map/filter/reduce/exists/findFirst/indexBy` ([3ba33ac](https://github.com/mikro-orm/mikro-orm/commit/3ba33aca5a73649a7290d5daf9c6d85af3c33d93)), closes [#4592](https://github.com/mikro-orm/mikro-orm/issues/4592)
* **core:** allow disabling duplicate entities discovery validation ([#4618](https://github.com/mikro-orm/mikro-orm/issues/4618)) ([3ff0dda](https://github.com/mikro-orm/mikro-orm/commit/3ff0ddae5d56ad36009531cafedaab931c522300))
* **core:** allow enabling result cache globally ([5876c99](https://github.com/mikro-orm/mikro-orm/commit/5876c99e398919ca63ce105c644a8621813ffffa)), closes [#4656](https://github.com/mikro-orm/mikro-orm/issues/4656)
* **core:** allow fine-grained control over `em.upsert()` ([#4669](https://github.com/mikro-orm/mikro-orm/issues/4669)) ([ab0ddee](https://github.com/mikro-orm/mikro-orm/commit/ab0ddee271149dd201e5661fa38f6d7b1b9054ef)), closes [#4325](https://github.com/mikro-orm/mikro-orm/issues/4325) [#4602](https://github.com/mikro-orm/mikro-orm/issues/4602)
* **core:** allow global config option for `disableIdentityMap` ([ef32b14](https://github.com/mikro-orm/mikro-orm/commit/ef32b14111245caba8cc9f7298eb8f81a88488a6)), closes [#4653](https://github.com/mikro-orm/mikro-orm/issues/4653)
* **core:** respect `batchSize` in `em.upsertMany()` ([4a21c33](https://github.com/mikro-orm/mikro-orm/commit/4a21c33954649a031460fa474539f54b81eec5a0)), closes [#4421](https://github.com/mikro-orm/mikro-orm/issues/4421)
* **entity-generator:** allow skipping some tables or columns ([e603108](https://github.com/mikro-orm/mikro-orm/commit/e603108445ed97b05cb48dd60830bb04cb095d57)), closes [#4584](https://github.com/mikro-orm/mikro-orm/issues/4584)
* **migrations:** add `Migration.getEntityManager()` helper ([79af75c](https://github.com/mikro-orm/mikro-orm/commit/79af75ceac90f1acb48628d1a2d987261f72a550)), closes [#4605](https://github.com/mikro-orm/mikro-orm/issues/4605)
* **mongo:** support indexes on embedded properties ([040896e](https://github.com/mikro-orm/mikro-orm/commit/040896e43664507d010692649d6b331567150e23)), closes [#2129](https://github.com/mikro-orm/mikro-orm/issues/2129)
* **sql:** add `readOnly` option to `em.begin()` and `em.transactional()` ([86bb7d4](https://github.com/mikro-orm/mikro-orm/commit/86bb7d4f99f37409180274c4e13c0bac82d4f334))
* **sql:** allow specifying query comments ([06d4d20](https://github.com/mikro-orm/mikro-orm/commit/06d4d203cc28e33d664b48b907d3e372fc90f516))





## [5.7.14](https://github.com/mikro-orm/mikro-orm/compare/v5.7.13...v5.7.14) (2023-07-27)


### Bug Fixes

* **core:** ensure JSON arrays are correctly handled ([5327bcc](https://github.com/mikro-orm/mikro-orm/commit/5327bccd52596fe1368f2766e38300b0d4cda03c)), closes [#4555](https://github.com/mikro-orm/mikro-orm/issues/4555)
* **core:** inferring JSON type based on `columnType` when mapping to array ([96d87ba](https://github.com/mikro-orm/mikro-orm/commit/96d87ba50b0e31dd66ae194caab70f41c0747e73)), closes [#4548](https://github.com/mikro-orm/mikro-orm/issues/4548)
* **entity-generator:** use ref instead of wrappedReference ([#4559](https://github.com/mikro-orm/mikro-orm/issues/4559)) ([be02aa4](https://github.com/mikro-orm/mikro-orm/commit/be02aa4eba3706023eb474e8cfa222f31a95a494))
* **mongo:** do not create collections for embeddable entities ([0759df0](https://github.com/mikro-orm/mikro-orm/commit/0759df0f463a575940d3f8514291c59c8482b4d9)), closes [#4495](https://github.com/mikro-orm/mikro-orm/issues/4495)
* **seeder:** allow run method to return without promise ([#4541](https://github.com/mikro-orm/mikro-orm/issues/4541)) ([8012507](https://github.com/mikro-orm/mikro-orm/commit/80125071510ace0c0376d026065b607f9e7b33bd))





## [5.7.13](https://github.com/mikro-orm/mikro-orm/compare/v5.7.12...v5.7.13) (2023-07-16)


### Bug Fixes

* **core:** deprecate `wrappedReference` on m:1 decorator options ([d7f362e](https://github.com/mikro-orm/mikro-orm/commit/d7f362eae354437e0d2427f680420f370c6038fd))
* **core:** do not fail when detecting mapped type for enum columns ([b94048b](https://github.com/mikro-orm/mikro-orm/commit/b94048bc2aa8cd537edd9bf34333996f2c4bef7c)), closes [#2323](https://github.com/mikro-orm/mikro-orm/issues/2323)
* **core:** fix handling shared columns in composite foreign keys ([fbb6958](https://github.com/mikro-orm/mikro-orm/commit/fbb6958944998ca1abee331002e5aedd8bfa9c37))
* **core:** fix multiple `?` in fulltext fields updates ([9c9915e](https://github.com/mikro-orm/mikro-orm/commit/9c9915eb54b3d6989ea05938498f6e0b84397e5f)), closes [#4484](https://github.com/mikro-orm/mikro-orm/issues/4484)
* **core:** fix updating composite key entities via flush ([733cb80](https://github.com/mikro-orm/mikro-orm/commit/733cb80918fa83a2d028b59ee807e0a3bb9b72b7)), closes [#4533](https://github.com/mikro-orm/mikro-orm/issues/4533)
* **core:** respect `persist: false` on relations ([a127fff](https://github.com/mikro-orm/mikro-orm/commit/a127fff66914add81a6f54fd1f8f9f5ae56366ee)), closes [#4504](https://github.com/mikro-orm/mikro-orm/issues/4504)
* **migrations:** support reverting migrations that had extenion in the database ([72df9ad](https://github.com/mikro-orm/mikro-orm/commit/72df9ad3dfa497111fa7c949ae1a0d60e5cca6d0)), closes [#4528](https://github.com/mikro-orm/mikro-orm/issues/4528)
* **mongo:** drop migrations table when requested ([278ba3a](https://github.com/mikro-orm/mikro-orm/commit/278ba3a36b087fc1e8a65a1b9114a7a21c8da76c)), closes [#4513](https://github.com/mikro-orm/mikro-orm/issues/4513)
* **postgres:** fix hydration of 1:1 properties when entity has version fields ([474eb73](https://github.com/mikro-orm/mikro-orm/commit/474eb73c1551a3a9ee05170760b9f377fe10d749)), closes [#4497](https://github.com/mikro-orm/mikro-orm/issues/4497)
* **sqlite:** allow using `clientUrl` without a `host` ([#4447](https://github.com/mikro-orm/mikro-orm/issues/4447)) ([9a01bbd](https://github.com/mikro-orm/mikro-orm/commit/9a01bbd5f535a4c31520bce3c27eb8fb2b461283))
* **sqlite:** fix processing queries with large parameters ([48ee8c2](https://github.com/mikro-orm/mikro-orm/commit/48ee8c28ecb7664c0cd3d8540162687ec96c4bd1)), closes [#4526](https://github.com/mikro-orm/mikro-orm/issues/4526)
* **sql:** schema not inherited in query with relations ([#4477](https://github.com/mikro-orm/mikro-orm/issues/4477)) ([b680477](https://github.com/mikro-orm/mikro-orm/commit/b680477ddda430b443c1127ab4a9c91ec4c96a5f)), closes [#4472](https://github.com/mikro-orm/mikro-orm/issues/4472)





## [5.7.12](https://github.com/mikro-orm/mikro-orm/compare/v5.7.11...v5.7.12) (2023-06-10)


### Bug Fixes

* **core:** allow async filter callbacks in `em.addFilter()` on type level ([308c45b](https://github.com/mikro-orm/mikro-orm/commit/308c45bcdc0ae88b263cf6f35f7ab66f91cf97df))
* **core:** fallback to direct property access ([320c52f](https://github.com/mikro-orm/mikro-orm/commit/320c52f8066bb5471a72c70e6bb87aa9b562e17f)), closes [#4434](https://github.com/mikro-orm/mikro-orm/issues/4434) [#4216](https://github.com/mikro-orm/mikro-orm/issues/4216)
* **core:** fix extra updates when `forceEntityConstructor` enabled ([41874eb](https://github.com/mikro-orm/mikro-orm/commit/41874eb8c8c5ec3f62894d0b79e66df2ef799b56)), closes [#4426](https://github.com/mikro-orm/mikro-orm/issues/4426)
* **core:** fix returning clause for upsert with embeddables ([#4427](https://github.com/mikro-orm/mikro-orm/issues/4427)) ([b9682f0](https://github.com/mikro-orm/mikro-orm/commit/b9682f03b34dc028cc593f8a3ffbd672d3e9bcee))
* **core:** respect `undefined` when assigning to object properties ([217ff8f](https://github.com/mikro-orm/mikro-orm/commit/217ff8f7321b6ed2551df5214f9f5934bb6d8896)), closes [#4428](https://github.com/mikro-orm/mikro-orm/issues/4428)
* **core:** respect falsy values in `em.upsert` ([ef22b21](https://github.com/mikro-orm/mikro-orm/commit/ef22b21ad853c020fcd1c149d61714b40d7d390a)), closes [#4420](https://github.com/mikro-orm/mikro-orm/issues/4420)
* **mongo:** allow saving self-references inside M:N properties in one flush ([c1b5fc4](https://github.com/mikro-orm/mikro-orm/commit/c1b5fc49de2b962e4d44b5673a8df1437f0f71ab)), closes [#4431](https://github.com/mikro-orm/mikro-orm/issues/4431)


### Features

* **core:** add `em.getMetadata(Entity)` shortcut ([e5834b4](https://github.com/mikro-orm/mikro-orm/commit/e5834b4314c190c1557aeddf31c88131ea855d89))
* **core:** support Uint8Array ([#4419](https://github.com/mikro-orm/mikro-orm/issues/4419)) ([01a9c59](https://github.com/mikro-orm/mikro-orm/commit/01a9c5973d723827e485ce0f9a36ea03b24db676)), closes [#4418](https://github.com/mikro-orm/mikro-orm/issues/4418)





## [5.7.11](https://github.com/mikro-orm/mikro-orm/compare/v5.7.10...v5.7.11) (2023-06-01)


### Bug Fixes

* **cli:** expose missing `migration:check` command ([#4388](https://github.com/mikro-orm/mikro-orm/issues/4388)) ([79e128e](https://github.com/mikro-orm/mikro-orm/commit/79e128e34fd1587e345716174fcb7c11ce983568))
* **core:** fix change tracking of optional properties with `forceUndefined` ([9303c3f](https://github.com/mikro-orm/mikro-orm/commit/9303c3f58c05b266307c774134cb0057e03d29fa)), closes [#4412](https://github.com/mikro-orm/mikro-orm/issues/4412)
* **core:** fix populating relations in parallel via `Promise.all` ([#4415](https://github.com/mikro-orm/mikro-orm/issues/4415)) ([f4127a7](https://github.com/mikro-orm/mikro-orm/commit/f4127a7e9f28151c1043a0463c17cc0480ee3e90)), closes [#4213](https://github.com/mikro-orm/mikro-orm/issues/4213) [#4343](https://github.com/mikro-orm/mikro-orm/issues/4343)





## [5.7.10](https://github.com/mikro-orm/mikro-orm/compare/v5.7.9...v5.7.10) (2023-05-23)


### Bug Fixes

* **core:** exclude collections from `returning` clause from `em.upsert` ([e342449](https://github.com/mikro-orm/mikro-orm/commit/e342449c1c291b74de8821afc43236f217260165)), closes [#4382](https://github.com/mikro-orm/mikro-orm/issues/4382)
* **core:** re-export `Reference` class as `Ref` ([50eea37](https://github.com/mikro-orm/mikro-orm/commit/50eea370a43d70366643c8578c51ea427b79a64c)), closes [#4161](https://github.com/mikro-orm/mikro-orm/issues/4161)
* **core:** respect `skipNull` when serializing object properties/embeddables ([f27ee9a](https://github.com/mikro-orm/mikro-orm/commit/f27ee9a6dcaf4b9ad72c4aba652c1afb23b74577)), closes [#4383](https://github.com/mikro-orm/mikro-orm/issues/4383)


### Features

* **core:** add `meta` to `EventArgs` to the upsert events ([ed431ea](https://github.com/mikro-orm/mikro-orm/commit/ed431eaba1c62aa9d3cc5e664c1ec73eef59fceb))


### Performance Improvements

* **core:** set `Collection._property` early for managed entities ([23ca682](https://github.com/mikro-orm/mikro-orm/commit/23ca682ad8792de145a5c4c7e32c8ff226c0cae1)), closes [#4376](https://github.com/mikro-orm/mikro-orm/issues/4376)





## [5.7.9](https://github.com/mikro-orm/mikro-orm/compare/v5.7.8...v5.7.9) (2023-05-22)


### Bug Fixes

* **core:** fix mapping of results from partial loading ([541c449](https://github.com/mikro-orm/mikro-orm/commit/541c449e00d49c42e57ca0be536f26a4799bfa3c)), closes [#4377](https://github.com/mikro-orm/mikro-orm/issues/4377)


### Performance Improvements

* **core:** don't double clone when merging data to exiting entity ([c175652](https://github.com/mikro-orm/mikro-orm/commit/c175652445a58e26fac79eb6e7546a5397f2ee4c)), closes [#4376](https://github.com/mikro-orm/mikro-orm/issues/4376)





## [5.7.8](https://github.com/mikro-orm/mikro-orm/compare/v5.7.7...v5.7.8) (2023-05-21)


### Bug Fixes

* **core:** ensure `em.upsert` returns initialized entity ([#4370](https://github.com/mikro-orm/mikro-orm/issues/4370)) ([bad0b37](https://github.com/mikro-orm/mikro-orm/commit/bad0b37b83552cf6da6606b547ccb19d91062acc)), closes [#4242](https://github.com/mikro-orm/mikro-orm/issues/4242)
* **core:** ensure correct number of results is logged in SQL drivers ([e3cd184](https://github.com/mikro-orm/mikro-orm/commit/e3cd1845365c59fc3e8cdabd97a6be74c6374d79))
* **core:** ensure strict type-checking of enum queries ([8f8464a](https://github.com/mikro-orm/mikro-orm/commit/8f8464a53cb8125b8fe7f9cf11c4962b435c9f24))
* **query-builder:** `qb.clone()` shouldn't ignore `groupBy` and `having` clauses ([7127ff6](https://github.com/mikro-orm/mikro-orm/commit/7127ff623b1f64940e9f24d658a2f2a258227c19))


### Features

* **query-builder:** add `qb.returning()` ([b5ab66b](https://github.com/mikro-orm/mikro-orm/commit/b5ab66bccf4dc3867194a6ba50626d4891646fe1))
* **query-builder:** allow partial loading via `qb.(left/inner)JoinAndSelect()` ([22c8c84](https://github.com/mikro-orm/mikro-orm/commit/22c8c84d9852008522e21389b2304f7f646cdb99)), closes [#4364](https://github.com/mikro-orm/mikro-orm/issues/4364)





## [5.7.7](https://github.com/mikro-orm/mikro-orm/compare/v5.7.6...v5.7.7) (2023-05-14)


### Bug Fixes

* **core:** deprecate `@Subscriber()` decorator ([033b71d](https://github.com/mikro-orm/mikro-orm/commit/033b71d8ecb3313a51fb042b088c886f303c72f0))
* **core:** revert the `const enums` as they break projects with `isolatedModules` ([8b23674](https://github.com/mikro-orm/mikro-orm/commit/8b2367401d055590e402241a46a996c2b026e873)), closes [#4350](https://github.com/mikro-orm/mikro-orm/issues/4350)
* **knex:** remove constraints from knex's peer dependencies ([ce81071](https://github.com/mikro-orm/mikro-orm/commit/ce8107169d817f794766f1470cb3eabb19de3cd7))
* **query-builder:** do not enable query pagination when explicit `groupBy` is set ([921251a](https://github.com/mikro-orm/mikro-orm/commit/921251a5d9cfdeefb0adabddcd889c305b1ef696)), closes [#4353](https://github.com/mikro-orm/mikro-orm/issues/4353)


### Features

* **core:** add `options` argument to filter callback ([c57ee5e](https://github.com/mikro-orm/mikro-orm/commit/c57ee5e3efda1d1516a0295a5b395f01dccdcad3)), closes [#4352](https://github.com/mikro-orm/mikro-orm/issues/4352)
* **query-builder:** validate unknown alias when explicitly joining ([8d4a83a](https://github.com/mikro-orm/mikro-orm/commit/8d4a83a08aee3e280356a8321f78085ff36bea5c)), closes [#4353](https://github.com/mikro-orm/mikro-orm/issues/4353)





## [5.7.6](https://github.com/mikro-orm/mikro-orm/compare/v5.7.5...v5.7.6) (2023-05-13)


### Bug Fixes

* **core:** allow `em.populate()` on lazy formula properties ([5c6bb13](https://github.com/mikro-orm/mikro-orm/commit/5c6bb13fd92ad941f1f8de1982544620bb3e1547))
* **core:** ensure database values are used in the identity map keys ([46b5e3a](https://github.com/mikro-orm/mikro-orm/commit/46b5e3ab50e8347fa6af0ca4289bf7d7ed7653d3)), closes [#4335](https://github.com/mikro-orm/mikro-orm/issues/4335)
* **core:** fix re-populating relations with `refresh: true` ([74b6a98](https://github.com/mikro-orm/mikro-orm/commit/74b6a98d1157a27ee57c7233c92cd460d787adb8)), closes [#4339](https://github.com/mikro-orm/mikro-orm/issues/4339)


### Features

* **core:** add `wrap(entity).populate([...])` shortcut ([6b519c4](https://github.com/mikro-orm/mikro-orm/commit/6b519c4a7336ba0df023e0067701f4b46dc15343))
* **core:** log number of results ([261b3d9](https://github.com/mikro-orm/mikro-orm/commit/261b3d95ac225b819a26b67a65f4c32c3e34e52f))


### Performance Improvements

* **core:** define some enums as const enums, so they get inlined ([3cb43ba](https://github.com/mikro-orm/mikro-orm/commit/3cb43baf14e4aa9b23d6085756198b6dbc796fb9))





## [5.7.5](https://github.com/mikro-orm/mikro-orm/compare/v5.7.4...v5.7.5) (2023-05-09)


### Bug Fixes

* **core:** deprecate `wrappedReference` and `IdentifiedReference` ([ab79832](https://github.com/mikro-orm/mikro-orm/commit/ab79832a8f119bc5c473ee8fb749ba1c9e4d01b3))
* **core:** detect early deletes for compound unique constraints ([f9530e4](https://github.com/mikro-orm/mikro-orm/commit/f9530e4b24bd806e33f1997d4e1ef548e02b6b90)), closes [#4305](https://github.com/mikro-orm/mikro-orm/issues/4305)
* **core:** fix extra updates caused by bigint type ([2acd25e](https://github.com/mikro-orm/mikro-orm/commit/2acd25e1dfd2eb7764e38c4ff224a84e52d5ed0f)), closes [#4249](https://github.com/mikro-orm/mikro-orm/issues/4249)
* **core:** fix extra updates caused by property initializers when `forceEntityConstructor` is enabled ([7ee883d](https://github.com/mikro-orm/mikro-orm/commit/7ee883df04be893a1c01b3ef0b41a736f5d6b3b9)), closes [#4323](https://github.com/mikro-orm/mikro-orm/issues/4323)
* **core:** respect schema name when checking duplicate table names ([5b89b00](https://github.com/mikro-orm/mikro-orm/commit/5b89b0056b6f87e6d5f4960bb2395d37bb9b3c28)), closes [#4332](https://github.com/mikro-orm/mikro-orm/issues/4332)
* **mongo:** sorting with UnderscoreNamingStrategy ([#4314](https://github.com/mikro-orm/mikro-orm/issues/4314)) ([a5b0f94](https://github.com/mikro-orm/mikro-orm/commit/a5b0f94895a1485249156d26290f60cc7080b65a)), closes [#4313](https://github.com/mikro-orm/mikro-orm/issues/4313)
* **postgres:** improve enum/check constraint inspection in schema diffing ([6c44b42](https://github.com/mikro-orm/mikro-orm/commit/6c44b4277976c2c4bd79818d997a1a6bff861d7c)), closes [#4312](https://github.com/mikro-orm/mikro-orm/issues/4312)





## [5.7.4](https://github.com/mikro-orm/mikro-orm/compare/v5.7.3...v5.7.4) (2023-05-01)


### Bug Fixes

* **core:** expand PK conditions inside top level operators ([305ce5d](https://github.com/mikro-orm/mikro-orm/commit/305ce5d6eef0971440f8bf7b01106f2da6fcfccc)), closes [#4222](https://github.com/mikro-orm/mikro-orm/issues/4222)
* **core:** fix extra updates when caching inlined embedded entities ([3dc3b32](https://github.com/mikro-orm/mikro-orm/commit/3dc3b3267ea7a2c4cbc9835214b84165d816adb2)), closes [#4295](https://github.com/mikro-orm/mikro-orm/issues/4295)
* **core:** fix object merging in `assign` helper when current value is scalar ([c012f95](https://github.com/mikro-orm/mikro-orm/commit/c012f95cfe0e4cd312652ff2d541a09b6ddfcde6)), closes [#4290](https://github.com/mikro-orm/mikro-orm/issues/4290)
* **core:** only consider valid query as tuple comparison ([7212a53](https://github.com/mikro-orm/mikro-orm/commit/7212a53fddc8c7712d7b2ec1eba8df41ccdab0eb)), closes [#4220](https://github.com/mikro-orm/mikro-orm/issues/4220)
* **migrations:** respect custom migration name in migration class names ([#4294](https://github.com/mikro-orm/mikro-orm/issues/4294)) ([c402a99](https://github.com/mikro-orm/mikro-orm/commit/c402a993b75a09a78f8fb9ea3de44f5298729689))





## [5.7.3](https://github.com/mikro-orm/mikro-orm/compare/v5.7.2...v5.7.3) (2023-04-28)


### Bug Fixes

* **core:** merge returned values to the initial entity snapshot ([e123076](https://github.com/mikro-orm/mikro-orm/commit/e1230764633ecdc906f3b1a4073f1dc44100e5a1)), closes [#4284](https://github.com/mikro-orm/mikro-orm/issues/4284)
* **postgres:** do not convert `date` column type to `Date` object automatically ([a7d1d09](https://github.com/mikro-orm/mikro-orm/commit/a7d1d09e710497d08d2c12346a76c664ed2d67e5)), closes [#4194](https://github.com/mikro-orm/mikro-orm/issues/4194) [#4276](https://github.com/mikro-orm/mikro-orm/issues/4276)


### Features

* **core:** add `beforeUpsert` and `afterUpsert` events ([db9ff09](https://github.com/mikro-orm/mikro-orm/commit/db9ff0974c0c51450729aec81436bacffb2362f6)), closes [#4282](https://github.com/mikro-orm/mikro-orm/issues/4282)
* **core:** allow creating DELETE changesets via `uow.computeChangeSet()` ([61479b6](https://github.com/mikro-orm/mikro-orm/commit/61479b642751f9bc347ae2ab6f0bbf630d6a6295)), closes [#4280](https://github.com/mikro-orm/mikro-orm/issues/4280)
* **core:** allow disabling validation for duplicate `tableName` ([dfb87bf](https://github.com/mikro-orm/mikro-orm/commit/dfb87bf96d801666edb30a35da41a6cf9e2369d9))





## [5.7.2](https://github.com/mikro-orm/mikro-orm/compare/v5.7.1...v5.7.2) (2023-04-25)


### Bug Fixes

* **cli:** await the yargs.parse call in esm.ts ([#4272](https://github.com/mikro-orm/mikro-orm/issues/4272)) ([dcdf70a](https://github.com/mikro-orm/mikro-orm/commit/dcdf70a537eb733d7b4f0dea054bbef0b72b48a0))
* **core:** don't skip updates from propagation triggered via `em.create()` ([30778c3](https://github.com/mikro-orm/mikro-orm/commit/30778c35667d275bf4407a762feb1a92d91f7fe2)), closes [#4209](https://github.com/mikro-orm/mikro-orm/issues/4209)
* **core:** quote JSON property paths if they contain special characters ([a94bbce](https://github.com/mikro-orm/mikro-orm/commit/a94bbcec526fd372ef4d34be06fb7b79197e3878)), closes [#4264](https://github.com/mikro-orm/mikro-orm/issues/4264)
* **core:** respect `forceUndefined` in the original entity data ([d2d9cc0](https://github.com/mikro-orm/mikro-orm/commit/d2d9cc0bd45dd775aa0e951578b6f9f88fd01cec)), closes [#4262](https://github.com/mikro-orm/mikro-orm/issues/4262) [#4266](https://github.com/mikro-orm/mikro-orm/issues/4266)
* **core:** respect `serialize()` `skipNull` option inside embeddables ([4cf7669](https://github.com/mikro-orm/mikro-orm/commit/4cf766932e902cc96d56b2a9aa9d1215785c8ad6)), closes [#4263](https://github.com/mikro-orm/mikro-orm/issues/4263)
* **migrations:** allow generating named initial migration ([01d6a39](https://github.com/mikro-orm/mikro-orm/commit/01d6a39b22885ffa16332122d6279911440448dc)), closes [#4271](https://github.com/mikro-orm/mikro-orm/issues/4271)





## [5.7.1](https://github.com/mikro-orm/mikro-orm/compare/v5.7.0...v5.7.1) (2023-04-25)


### Bug Fixes

* **cli:** await the `yargs.parse` call ([3757472](https://github.com/mikro-orm/mikro-orm/commit/37574723d0ce37a8d0d3284124d836a517f451a7)), closes [#4265](https://github.com/mikro-orm/mikro-orm/issues/4265)





## [5.7.0](https://github.com/mikro-orm/mikro-orm/compare/v5.6.16...v5.7.0) (2023-04-23)


### Bug Fixes

* **core:** clean up bidirectional references after removal of entity ([bfd3840](https://github.com/mikro-orm/mikro-orm/commit/bfd3840a81ae01cc9f2b8fce77edf2f7e814d5fa)), closes [#4234](https://github.com/mikro-orm/mikro-orm/issues/4234)
* **core:** detect `JsonType` based on `columnType` ([#4252](https://github.com/mikro-orm/mikro-orm/issues/4252)) ([2e01622](https://github.com/mikro-orm/mikro-orm/commit/2e01622963c8b22c6468b93a9cd3bc4d8e13bada)), closes [#4229](https://github.com/mikro-orm/mikro-orm/issues/4229)
* **core:** do not try to propagate changes to `mapToPk` relations ([7028890](https://github.com/mikro-orm/mikro-orm/commit/7028890a3c902ed042e89da10168572544f0e595)), closes [#4254](https://github.com/mikro-orm/mikro-orm/issues/4254)
* **core:** fix mapping of joined relations with buffer PKs ([8e9e7ee](https://github.com/mikro-orm/mikro-orm/commit/8e9e7ee5fc4cbea0225113b735628a1f0298c5f5)), closes [#4219](https://github.com/mikro-orm/mikro-orm/issues/4219)
* **core:** merge env vars with explicit configuration recursively ([392a623](https://github.com/mikro-orm/mikro-orm/commit/392a623a9602eb42e8215dd71381c215d4ac1503)), closes [#4235](https://github.com/mikro-orm/mikro-orm/issues/4235)
* **core:** prevent tuple type properties from being converted to array when serializing entities ([#4205](https://github.com/mikro-orm/mikro-orm/issues/4205)) ([04ad72e](https://github.com/mikro-orm/mikro-orm/commit/04ad72e968b997fdc113b11db605fbb119a52f77))
* **core:** propagate changes from extra updates back to the original changeset ([77f5c14](https://github.com/mikro-orm/mikro-orm/commit/77f5c147efc5e96007908a481cf2d3c34ac321fa)), closes [#4245](https://github.com/mikro-orm/mikro-orm/issues/4245)
* **core:** rework JSON value processing ([#4194](https://github.com/mikro-orm/mikro-orm/issues/4194)) ([5594c46](https://github.com/mikro-orm/mikro-orm/commit/5594c469f05d2c1fc76f3cc1a388f5e7162f4e72)), closes [#4193](https://github.com/mikro-orm/mikro-orm/issues/4193)
* **mariadb:** use `json_extract` when querying JSON fields ([ca96acc](https://github.com/mikro-orm/mikro-orm/commit/ca96acc640ae36a1b9d5992b248a8d32f019e18c))
* **query-builder:** fix pagination when PK uses `BigIntType` ([b789031](https://github.com/mikro-orm/mikro-orm/commit/b789031300e752cfd9565371e7989776b18bd3a0)), closes [#4227](https://github.com/mikro-orm/mikro-orm/issues/4227)
* **query-builder:** support `onConflict().ignore()` without parameters ([3a3b0bd](https://github.com/mikro-orm/mikro-orm/commit/3a3b0bd956354917f31481582cc2e6381951a7c5)), closes [#4224](https://github.com/mikro-orm/mikro-orm/issues/4224)
* **schema:** fix comparing default value of JSON properties ([41277a1](https://github.com/mikro-orm/mikro-orm/commit/41277a1376904b197851bbc3a6cb7692187d90d0)), closes [#4212](https://github.com/mikro-orm/mikro-orm/issues/4212)


### Features

* **core:** allow disabling transactions ([#4260](https://github.com/mikro-orm/mikro-orm/issues/4260)) ([8e8bc38](https://github.com/mikro-orm/mikro-orm/commit/8e8bc38d7d4056d59dc7058b0f2d2c3827588bc0)), closes [#3747](https://github.com/mikro-orm/mikro-orm/issues/3747) [#3992](https://github.com/mikro-orm/mikro-orm/issues/3992)
* **core:** deprecate `persist/flush/remove` methods from `EntityRepository` ([#4259](https://github.com/mikro-orm/mikro-orm/issues/4259)) ([eba4563](https://github.com/mikro-orm/mikro-orm/commit/eba45635c61c13f3646a19e640522bce09f5a24a)), closes [#3989](https://github.com/mikro-orm/mikro-orm/issues/3989)
* **core:** validate repository type in `repo.populate()` and `repo.assign()` ([301bdf8](https://github.com/mikro-orm/mikro-orm/commit/301bdf881b56ffb373c168f7be9af71a061466da)), closes [#3989](https://github.com/mikro-orm/mikro-orm/issues/3989)
* **core:** validate unique `tableName` ([0693029](https://github.com/mikro-orm/mikro-orm/commit/069302936bfa1fd10aeb2636ccdc3ca6ea021c4b)), closes [#4149](https://github.com/mikro-orm/mikro-orm/issues/4149)
* **migrations:** add support for custom migration names ([#4250](https://github.com/mikro-orm/mikro-orm/issues/4250)) ([fb2879e](https://github.com/mikro-orm/mikro-orm/commit/fb2879e21575a54d1b05c7d1fc250d5f713d9b44))
* **mongo:** allow setting weights on index ([299b188](https://github.com/mikro-orm/mikro-orm/commit/299b18861339a8e7d5ebb5ac06a9350d0983a1a7)), closes [#4172](https://github.com/mikro-orm/mikro-orm/issues/4172)


### Performance Improvements

* **core:** fix eager loading of multiple properties causing a cycles ([ecbecfc](https://github.com/mikro-orm/mikro-orm/commit/ecbecfc9b46ea7402024e7fd31e3f818b361d860)), closes [#4213](https://github.com/mikro-orm/mikro-orm/issues/4213)





## [5.6.16](https://github.com/mikro-orm/mikro-orm/compare/v5.6.15...v5.6.16) (2023-04-04)


### Bug Fixes

* **core:** don't override discovery options when `alwaysAnalyseProperties` is used ([f4acc91](https://github.com/mikro-orm/mikro-orm/commit/f4acc918ad25af3a97c2673de36922d5ce90eccf)), closes [#4181](https://github.com/mikro-orm/mikro-orm/issues/4181)
* **core:** ensure correct FK as PK identity map key ([475e2a3](https://github.com/mikro-orm/mikro-orm/commit/475e2a33d1a2682cc9168269e36f14b10b6fe7fd))
* **core:** fix hydration of 1:1 FK as PK property via joined strategy ([75653f0](https://github.com/mikro-orm/mikro-orm/commit/75653f0d857e74ab83f06290ffc8ed59f7e91f3c)), closes [#4160](https://github.com/mikro-orm/mikro-orm/issues/4160)
* **core:** hydrate collection items when merging data in `factory.create` ([493d653](https://github.com/mikro-orm/mikro-orm/commit/493d653d84442cd854f3c6d1e67ce92d688f5924)), closes [#4173](https://github.com/mikro-orm/mikro-orm/issues/4173)
* **core:** normalize zero in bigint type to string ([78a8e48](https://github.com/mikro-orm/mikro-orm/commit/78a8e48bec188fbe17d8b9deb4b623a4d1810a3b)), closes [#4159](https://github.com/mikro-orm/mikro-orm/issues/4159)
* **core:** use JsonType automatically when `type: 'jsonb'` ([43cb6d7](https://github.com/mikro-orm/mikro-orm/commit/43cb6d70ed38694424fcc6a218a1a3063991de8a))
* **migrations:** do not interact with the database when snapshot exists ([48df462](https://github.com/mikro-orm/mikro-orm/commit/48df46219811e33c296ad3bd182a95702d3a2007))
* **mysql:** fix mapping of PK in `upsertMany` ([0f4cf85](https://github.com/mikro-orm/mikro-orm/commit/0f4cf85f8655326727f6fd27c6dbb66c606e922a)), closes [#4153](https://github.com/mikro-orm/mikro-orm/issues/4153)


### Features

* **migrator:** allow disabling logging via `migrations.silent` ([#4182](https://github.com/mikro-orm/mikro-orm/issues/4182)) ([4b778bf](https://github.com/mikro-orm/mikro-orm/commit/4b778bf2db55bdc678a13c7dd6c27c3d72fde97d)), closes [#4124](https://github.com/mikro-orm/mikro-orm/issues/4124)


### Performance Improvements

* **core:** populating many large 1:M collections ([875d966](https://github.com/mikro-orm/mikro-orm/commit/875d966db9b4d4ea313709e0f1382f025599edbf)), closes [#4171](https://github.com/mikro-orm/mikro-orm/issues/4171)





## [5.6.15](https://github.com/mikro-orm/mikro-orm/compare/v5.6.14...v5.6.15) (2023-03-18)


### Bug Fixes

* **core:** deduplicate columns in insert queries ([db734d6](https://github.com/mikro-orm/mikro-orm/commit/db734d69b23a97f1cca186dba6629b112d788b16))
* **core:** fix nested inlined embedded property hydration ([2bbcb47](https://github.com/mikro-orm/mikro-orm/commit/2bbcb477890fc87cb2a349922d83bfdb54f68b59)), closes [#4145](https://github.com/mikro-orm/mikro-orm/issues/4145)
* **core:** fix snapshot of relation properties loaded via joined strategy ([6015f3f](https://github.com/mikro-orm/mikro-orm/commit/6015f3fb2b09ca920d0fbe3329733d3d5f8d134e)), closes [#4129](https://github.com/mikro-orm/mikro-orm/issues/4129)
* **core:** respect explicit `unsigned` option ([#4126](https://github.com/mikro-orm/mikro-orm/issues/4126)) ([846a57d](https://github.com/mikro-orm/mikro-orm/commit/846a57dc3baffe8897065710a6368efd91985401))
* **sqlite:** fix detecting multi-line `returning` queries ([ba1a5fc](https://github.com/mikro-orm/mikro-orm/commit/ba1a5fc95c611ffd2c393e7dc8763255fa0ca6c7)), closes [#4133](https://github.com/mikro-orm/mikro-orm/issues/4133)





## [5.6.14](https://github.com/mikro-orm/mikro-orm/compare/v5.6.13...v5.6.14) (2023-03-12)


### Bug Fixes

* **core:** allow comparing `{}` with `Object.create(null)` ([955895e](https://github.com/mikro-orm/mikro-orm/commit/955895ec9b29caf4172852efd3da90cef8d7d0f5)), closes [#4109](https://github.com/mikro-orm/mikro-orm/issues/4109)
* **core:** assigning to reference properties inside embeddables ([ede04e6](https://github.com/mikro-orm/mikro-orm/commit/ede04e6d9c77f064268eb94937a64bfd4666e42c)), closes [#4106](https://github.com/mikro-orm/mikro-orm/issues/4106)
* **core:** discover pivot entities automatically when specified by reference ([3ea4776](https://github.com/mikro-orm/mikro-orm/commit/3ea47760faa1bb1092be374105fe85f0ffb2408d))
* **core:** ensure `populate: true` supports nested relations inside M:N ([b42f0f3](https://github.com/mikro-orm/mikro-orm/commit/b42f0f3a54cb3e3f7146584caf4d34f200ccc195))
* **core:** extra update on a reference with 1:1 self-reference ([f2fa2bd](https://github.com/mikro-orm/mikro-orm/commit/f2fa2bd5c30d70f511009a8cbc20966587be46c5)), closes [#4121](https://github.com/mikro-orm/mikro-orm/issues/4121)
* **core:** fix nested object merging in JSON properties ([694ef28](https://github.com/mikro-orm/mikro-orm/commit/694ef281abf970434f42c7b620bfb81b1c794815)), closes [#4101](https://github.com/mikro-orm/mikro-orm/issues/4101)
* **core:** improve handling of complex pivot table entities ([45449c4](https://github.com/mikro-orm/mikro-orm/commit/45449c4fd263198fb6220267ab1070a38ca3ef03)), closes [#4083](https://github.com/mikro-orm/mikro-orm/issues/4083)
* **postgres:** use explicit schema in table identifier when altering comments ([#4123](https://github.com/mikro-orm/mikro-orm/issues/4123)) ([60d96de](https://github.com/mikro-orm/mikro-orm/commit/60d96de64de7f01a4d9baab485046c7f7f43ee7c)), closes [#4108](https://github.com/mikro-orm/mikro-orm/issues/4108)
* **query-builder:** ensure inner paginate query selects sub-queries used in orderBy ([22b7146](https://github.com/mikro-orm/mikro-orm/commit/22b7146cae14a3e153ed4d144f18de1fb6b8cc45)), closes [#4104](https://github.com/mikro-orm/mikro-orm/issues/4104)
* **query-builder:** fix update query with auto-join of 1:1 owner ([0a053fe](https://github.com/mikro-orm/mikro-orm/commit/0a053fe8854a088be8262291f51697749e89cd05)), closes [#4122](https://github.com/mikro-orm/mikro-orm/issues/4122)


### Features

* **core:** allow skipping `convertToDatabaseValue` during hydration ([d1ce240](https://github.com/mikro-orm/mikro-orm/commit/d1ce2408306a9bdd805077ef1a3f9c561eefe982)), closes [#4120](https://github.com/mikro-orm/mikro-orm/issues/4120)
* **migrations:** add `params` to the `Migration.execute` method ([f280e6d](https://github.com/mikro-orm/mikro-orm/commit/f280e6d0d39dcd5a087497c7d533bec79b32f7cb)), closes [#4099](https://github.com/mikro-orm/mikro-orm/issues/4099)





## [5.6.13](https://github.com/mikro-orm/mikro-orm/compare/v5.6.12...v5.6.13) (2023-03-01)


### Bug Fixes

* **core:** fix deep assigning of collection items with complex composite keys ([95631f4](https://github.com/mikro-orm/mikro-orm/commit/95631f4234cfc943c215c11097a21df325a1709d)), closes [#4074](https://github.com/mikro-orm/mikro-orm/issues/4074)
* **core:** fix diffing of JSON properties ([2e9a026](https://github.com/mikro-orm/mikro-orm/commit/2e9a02689adb7129f9671aa4038076d3504fa986)), closes [#4078](https://github.com/mikro-orm/mikro-orm/issues/4078)
* **core:** log abstract entity names during discovery ([e721ad7](https://github.com/mikro-orm/mikro-orm/commit/e721ad757ecf6df7da466c589bce772f4589fc72)), closes [#4080](https://github.com/mikro-orm/mikro-orm/issues/4080)
* **postgres:** use quoted schema+table name when dropping constraints ([#4079](https://github.com/mikro-orm/mikro-orm/issues/4079)) ([ff1dfb6](https://github.com/mikro-orm/mikro-orm/commit/ff1dfb69ff9841d45cb9ce78c37341748df47c08))





## [5.6.12](https://github.com/mikro-orm/mikro-orm/compare/v5.6.11...v5.6.12) (2023-02-26)


### Bug Fixes

* **core:** enforce select-in strategy for self-referencing eager relations ([cc07c6b](https://github.com/mikro-orm/mikro-orm/commit/cc07c6b3393e220da8afb7bec615b2fd553921ed)), closes [#4061](https://github.com/mikro-orm/mikro-orm/issues/4061)
* **core:** ensure custom types are processed in `em.upsert/upsertMany/insertMany` ([53a08ac](https://github.com/mikro-orm/mikro-orm/commit/53a08acfa285edb0c9da7185a3de9c763361245d)), closes [#4070](https://github.com/mikro-orm/mikro-orm/issues/4070)
* **core:** move repository cache to the EM fork ([05fabb9](https://github.com/mikro-orm/mikro-orm/commit/05fabb9c3b06fa8a811a9ef475281c0df5836ee2)), closes [#3074](https://github.com/mikro-orm/mikro-orm/issues/3074)
* **mongo:** move $fulltext from $and to top level ([#4066](https://github.com/mikro-orm/mikro-orm/issues/4066)) ([680a99c](https://github.com/mikro-orm/mikro-orm/commit/680a99c19a5636e9cdb3ec06ec5d4b185f077eeb)), closes [#4065](https://github.com/mikro-orm/mikro-orm/issues/4065)
* **mysql:** fix reloading of db defaults for complex composite PKs ([8dcc1bd](https://github.com/mikro-orm/mikro-orm/commit/8dcc1bd5a9039475f97d1d817e13d1d32af5271d)), closes [#4062](https://github.com/mikro-orm/mikro-orm/issues/4062)





## [5.6.11](https://github.com/mikro-orm/mikro-orm/compare/v5.6.10...v5.6.11) (2023-02-17)


### Bug Fixes

* **core:** do not process custom types twice in `em.upsertMany` ([3928e78](https://github.com/mikro-orm/mikro-orm/commit/3928e789d9efec0def8fd62f24d11b020a70ca25)), closes [#3787](https://github.com/mikro-orm/mikro-orm/issues/3787)
* **core:** fix mapping of `null` in datetime columns ([73e483a](https://github.com/mikro-orm/mikro-orm/commit/73e483ae7bb821a6abd188803765ed3ff0b25775)), closes [#4057](https://github.com/mikro-orm/mikro-orm/issues/4057)
* **core:** infer custom type even if there is explicit `columnType` option ([a901112](https://github.com/mikro-orm/mikro-orm/commit/a9011124fbcc5b5e1db9a655fa37f290a2d7771f))
* **schema:** fix merging of primary keys from base entity ([c40e15c](https://github.com/mikro-orm/mikro-orm/commit/c40e15ca5c500878acd047a2f22adbe3e83d50a9)), closes [#4051](https://github.com/mikro-orm/mikro-orm/issues/4051)





## [5.6.10](https://github.com/mikro-orm/mikro-orm/compare/v5.6.9...v5.6.10) (2023-02-17)


### Bug Fixes

* **core:** convert custom types in delete queries from orphan removal ([b32df88](https://github.com/mikro-orm/mikro-orm/commit/b32df88db95e4aa3da703026b25d9dc7b78eca3f)), closes [#4033](https://github.com/mikro-orm/mikro-orm/issues/4033)
* **core:** convert custom types when snapshotting scalar composite keys ([391732e](https://github.com/mikro-orm/mikro-orm/commit/391732ee9fd35d1f245f2420f99d58bc986a6375)), closes [#3988](https://github.com/mikro-orm/mikro-orm/issues/3988)
* **core:** map returned values correctly after batch insert ([a61a84f](https://github.com/mikro-orm/mikro-orm/commit/a61a84f82caa0185bdc809fb7c76854bdf259811))
* **core:** map values from returning statement in `em.upsert` ([bed72fe](https://github.com/mikro-orm/mikro-orm/commit/bed72fe20ff236a059756a6b20f21fc13bed7d2a)), closes [#4020](https://github.com/mikro-orm/mikro-orm/issues/4020)
* **core:** use types from `discovery.getMappedType` on runtime too ([2f682e3](https://github.com/mikro-orm/mikro-orm/commit/2f682e33587bf31c5020d66b1d963d60cbc39cac)), closes [#4042](https://github.com/mikro-orm/mikro-orm/issues/4042)


### Performance Improvements

* **core:** improve result mapping and snapshotting ([#4053](https://github.com/mikro-orm/mikro-orm/issues/4053)) ([8bb0268](https://github.com/mikro-orm/mikro-orm/commit/8bb0268a6d67143b0aa4dd0a5c6a6fb1bd0f8374))





## [5.6.9](https://github.com/mikro-orm/mikro-orm/compare/v5.6.8...v5.6.9) (2023-02-10)


### Bug Fixes

* **core:** add missing `repo.upsertMany` shortcut ([c101d51](https://github.com/mikro-orm/mikro-orm/commit/c101d51dcb550acb4705653a42bfd3066b2fd347))
* **core:** do not serialize JSON values twice ([f06eeb0](https://github.com/mikro-orm/mikro-orm/commit/f06eeb02a9e9038f107a338b1a51a5db1973e83d))
* **core:** do not snapshot missing embedded properties as `undefined` ([4ad4cdf](https://github.com/mikro-orm/mikro-orm/commit/4ad4cdf7a8a081b4bfa1e14695bd446dac49d9e1))
* **core:** ensure json type is recognized with `type: 'jsonb'` ([e1f82bc](https://github.com/mikro-orm/mikro-orm/commit/e1f82bc5b63ea7547685244fa42a7f612250b909)), closes [#3998](https://github.com/mikro-orm/mikro-orm/issues/3998)
* **core:** improve handling of not managed references created via `ref()/rel()` ([2e814e8](https://github.com/mikro-orm/mikro-orm/commit/2e814e89e78a3ac0d5dcedf88d9acdb1be06e287)), closes [#4027](https://github.com/mikro-orm/mikro-orm/issues/4027)
* **query-builder:** respect `qb.joinAndSelect` when serializing ([4025869](https://github.com/mikro-orm/mikro-orm/commit/4025869c5183899b459c6dc7a88d8b60cd4e2689)), closes [#4034](https://github.com/mikro-orm/mikro-orm/issues/4034) [#3812](https://github.com/mikro-orm/mikro-orm/issues/3812)


### Features

* **core:** optionally log if entity is managed or not ([68e073b](https://github.com/mikro-orm/mikro-orm/commit/68e073bc07281ebbfe0cef4008a3c2ff0006d953))
* **migrations:** add `cjs` option for emit ([#4016](https://github.com/mikro-orm/mikro-orm/issues/4016)) ([d5cfa22](https://github.com/mikro-orm/mikro-orm/commit/d5cfa2239e7a2686b6d820371e9dd06920cf75fd)), closes [#4005](https://github.com/mikro-orm/mikro-orm/issues/4005)





## [5.6.8](https://github.com/mikro-orm/mikro-orm/compare/v5.6.7...v5.6.8) (2023-01-25)


### Bug Fixes

* **mysql:** fix reloading of database defaults for complex composite PKs ([d36af00](https://github.com/mikro-orm/mikro-orm/commit/d36af00514d96d1060fb18e68ac66b1117e706cb)), closes [#3965](https://github.com/mikro-orm/mikro-orm/issues/3965)
* **reflection:** do not rehydrate metadata cache for enum items unless needed ([e4761b6](https://github.com/mikro-orm/mikro-orm/commit/e4761b66f556476544ebbed240178e6cfc582a99)), closes [#3955](https://github.com/mikro-orm/mikro-orm/issues/3955)


### Features

* **core:** add `forceConstructor` option to `@Entity()` decorator ([c89b4af](https://github.com/mikro-orm/mikro-orm/commit/c89b4af628e8fc895f4dfd49a8ccb53692979808))
* **core:** add `hydrate` option to `@Property()` decorator ([f4ba092](https://github.com/mikro-orm/mikro-orm/commit/f4ba0928d8cf6109b9c88b2220ec8eac8cb6981c)), closes [#3936](https://github.com/mikro-orm/mikro-orm/issues/3936)
* **core:** allow filtering in `Collection.loadCount()` ([#3958](https://github.com/mikro-orm/mikro-orm/issues/3958)) ([08ea320](https://github.com/mikro-orm/mikro-orm/commit/08ea320f3c13e73db9e995eaf5b9b22a45f33fe9)), closes [#3527](https://github.com/mikro-orm/mikro-orm/issues/3527)
* **migrations-mongo:** replace backslash in the glob to fix windows support ([d904ba0](https://github.com/mikro-orm/mikro-orm/commit/d904ba0039847638dd8f1b3ecb33b594fdddd812)), closes [#3957](https://github.com/mikro-orm/mikro-orm/issues/3957)
* **mongo:** add missing `MongoEntityRepository.getCollection()` shortcut ([5e4e126](https://github.com/mikro-orm/mikro-orm/commit/5e4e1266eb704d458c98bed902c6424d2e358b70)), closes [#3951](https://github.com/mikro-orm/mikro-orm/issues/3951)





## [5.6.7](https://github.com/mikro-orm/mikro-orm/compare/v5.6.6...v5.6.7) (2023-01-13)


### Bug Fixes

* **core:** ensure propagation during hydration dont produce extra updates ([88595bd](https://github.com/mikro-orm/mikro-orm/commit/88595bdf450d2b93fd9a1c18449fc27ee7229738)), closes [#3941](https://github.com/mikro-orm/mikro-orm/issues/3941)
* **core:** propagate ManyToOne only to matching collections (STI) ([#3940](https://github.com/mikro-orm/mikro-orm/issues/3940)) ([8ff7ed1](https://github.com/mikro-orm/mikro-orm/commit/8ff7ed193738cf518b54995eeb1f6a5bd59f052f)), closes [#3939](https://github.com/mikro-orm/mikro-orm/issues/3939)
* **core:** respect `mapToPk` during hydration with custom type FK ([75d05ee](https://github.com/mikro-orm/mikro-orm/commit/75d05ee7ed57107072a44c29be24a64ff27e6db0)), closes [#3921](https://github.com/mikro-orm/mikro-orm/issues/3921)


### Features

* **seeder:** expose `Factory.makeEntity` method that does not call `em.persist()` ([bb8f1b0](https://github.com/mikro-orm/mikro-orm/commit/bb8f1b03f7c25811f87311e997646bf793b52a13)), closes [#3932](https://github.com/mikro-orm/mikro-orm/issues/3932)





## [5.6.6](https://github.com/mikro-orm/mikro-orm/compare/v5.6.5...v5.6.6) (2023-01-10)


### Bug Fixes

* **core:** do not allow functions and symbols in `FilterQuery` ([85b1fc1](https://github.com/mikro-orm/mikro-orm/commit/85b1fc13399a04539f8dcfa31ef12aaef540aa95)), closes [#3928](https://github.com/mikro-orm/mikro-orm/issues/3928)
* **core:** make `FilterQuery` strict again! ([5427097](https://github.com/mikro-orm/mikro-orm/commit/5427097c9987e3d428c43df12373dcc4496b38f8))





## [5.6.5](https://github.com/mikro-orm/mikro-orm/compare/v5.6.4...v5.6.5) (2023-01-09)


### Bug Fixes

* **core:** do not fail on serialization when POJO instead of embeddable instance found ([c8de84b](https://github.com/mikro-orm/mikro-orm/commit/c8de84babe28c13eaf3efb62e27a0fea3337f9ac))
* **core:** make serialization of embedded properties support `null` instead of value ([3006507](https://github.com/mikro-orm/mikro-orm/commit/3006507132b7ba465430af6e0f918179f08ab5c6)), closes [#3906](https://github.com/mikro-orm/mikro-orm/issues/3906)
* **entity-generator:** use table name instead of class name in `EntitySchema` ([#3916](https://github.com/mikro-orm/mikro-orm/issues/3916)) ([84d9407](https://github.com/mikro-orm/mikro-orm/commit/84d9407b75137b1e69d66d257fb0a72ab2229558)), closes [#3915](https://github.com/mikro-orm/mikro-orm/issues/3915)


### Features

* **cli:** add check for migrations command ([#3923](https://github.com/mikro-orm/mikro-orm/issues/3923)) ([a0ac946](https://github.com/mikro-orm/mikro-orm/commit/a0ac946be35e6dd5bebd263036ce10c068a81af6))
* **core:** add `em.insertMany()` ([5d1565d](https://github.com/mikro-orm/mikro-orm/commit/5d1565dca46f91058720b6ad8df1b373bdb8ff65))





## [5.6.4](https://github.com/mikro-orm/mikro-orm/compare/v5.6.3...v5.6.4) (2023-01-04)


### Bug Fixes

* **core:** improve inference of driver exported `MikroORM.init()` ([497f274](https://github.com/mikro-orm/mikro-orm/commit/497f27451bbca37c7dd9222716257692724d3a0d))
* **core:** respect transaction context in `em.execute()` ([832105d](https://github.com/mikro-orm/mikro-orm/commit/832105d23de63df29010ccf62f4ec7a67955a47f)), closes [#3896](https://github.com/mikro-orm/mikro-orm/issues/3896)
* **mongo:** register serialized PK get/set pair only when explicitly requested ([7004100](https://github.com/mikro-orm/mikro-orm/commit/700410075e0ff83207c17fe6a0413cd534208472)), closes [#3900](https://github.com/mikro-orm/mikro-orm/issues/3900)
* **mongo:** respect field names in batch update conditions ([3466c86](https://github.com/mikro-orm/mikro-orm/commit/3466c86e9bf6bbffea1f661186c854b9d1c976e9)), closes [#3897](https://github.com/mikro-orm/mikro-orm/issues/3897)


### Features

* **cli:** check database connection in debug command ([#3875](https://github.com/mikro-orm/mikro-orm/issues/3875)) ([3523410](https://github.com/mikro-orm/mikro-orm/commit/35234100b68cc1e56e4149821f2cd664f09eb32a)), closes [#3855](https://github.com/mikro-orm/mikro-orm/issues/3855)
* **core:** add getResultAndCount() ([#3891](https://github.com/mikro-orm/mikro-orm/issues/3891)) ([11956c8](https://github.com/mikro-orm/mikro-orm/commit/11956c8bc31e140ba73353eb1057d91e001986c5)), closes [#3885](https://github.com/mikro-orm/mikro-orm/issues/3885)





## [5.6.3](https://github.com/mikro-orm/mikro-orm/compare/v5.6.2...v5.6.3) (2022-12-28)


### Bug Fixes

* **core:** delay snapshotting of entity state to fix differences with joined strategy ([cbf62fa](https://github.com/mikro-orm/mikro-orm/commit/cbf62faa61c376c9065ff30005ada442c90fb158)), closes [#3876](https://github.com/mikro-orm/mikro-orm/issues/3876)
* **core:** do not convert custom mapped type twice in `Reference.createFromPK` ([7dfff45](https://github.com/mikro-orm/mikro-orm/commit/7dfff45cb09cedee994070fe432f1b4821b73494)), closes [#3878](https://github.com/mikro-orm/mikro-orm/issues/3878)





## [5.6.2](https://github.com/mikro-orm/mikro-orm/compare/v5.6.1...v5.6.2) (2022-12-25)


### Bug Fixes

* **core:** fix assignability of `Loaded` type to naked entity ([e574924](https://github.com/mikro-orm/mikro-orm/commit/e574924fa6a1559d1dd5a7331c29e5205b77921f)), closes [#3865](https://github.com/mikro-orm/mikro-orm/issues/3865)
* **core:** respect `*` in partial loading with joined strategy ([7781f84](https://github.com/mikro-orm/mikro-orm/commit/7781f84537eac9a53d16ff2514bcaa051ece23c5)), closes [#3868](https://github.com/mikro-orm/mikro-orm/issues/3868)


### Features

* **core:** validate bidirectional M:N with `pivotEntity` ([5e793a2](https://github.com/mikro-orm/mikro-orm/commit/5e793a2ef956ea9bf324c950c5e975f5d75ceb99)), closes [#3860](https://github.com/mikro-orm/mikro-orm/issues/3860)
* **core:** validate FK as PK is always an owning side ([330c4e2](https://github.com/mikro-orm/mikro-orm/commit/330c4e28b14df245d189d0e558cc5d68cfa348f2)), closes [#3869](https://github.com/mikro-orm/mikro-orm/issues/3869)





## [5.6.1](https://github.com/mikro-orm/mikro-orm/compare/v5.6.0...v5.6.1) (2022-12-20)


### Bug Fixes

* **core:** allow adding array of refs to collection ([#3859](https://github.com/mikro-orm/mikro-orm/issues/3859)) ([0ce85e9](https://github.com/mikro-orm/mikro-orm/commit/0ce85e92caa9d115956237281f7bfaf43dd54139))
* **core:** clone event manager when forking in `em.transactional` ([0e523b3](https://github.com/mikro-orm/mikro-orm/commit/0e523b3fa59a7e26faad9393465c6b2b609f9643)), closes [#3857](https://github.com/mikro-orm/mikro-orm/issues/3857)
* **core:** do not unset non-null relations when propagating remove operation ([69a7f94](https://github.com/mikro-orm/mikro-orm/commit/69a7f9469250f2951e8e19b66bb92b444f2dd7fe)), closes [#3854](https://github.com/mikro-orm/mikro-orm/issues/3854)
* **core:** fix compiled functions when relation property uses hyphens ([22350bd](https://github.com/mikro-orm/mikro-orm/commit/22350bdb1ce70163de8fe6dbd6a34cb3e372a2cc)), closes [#3813](https://github.com/mikro-orm/mikro-orm/issues/3813)
* **core:** fix populating relation with composite FK as primary key ([b27578f](https://github.com/mikro-orm/mikro-orm/commit/b27578ffd1f6185022f249a69e33b86791809aaf)), closes [#3844](https://github.com/mikro-orm/mikro-orm/issues/3844)
* **core:** improve inference in `em.findX()` methods ([fcb1739](https://github.com/mikro-orm/mikro-orm/commit/fcb17392ca8270926b6f725010c0f181243fb018))
* **core:** propagation with nullable 1:1 relation ([#3851](https://github.com/mikro-orm/mikro-orm/issues/3851)) ([d77c370](https://github.com/mikro-orm/mikro-orm/commit/d77c3704561ee0e2a4cb01f40e1cb36f2e1f89e4)), closes [#3850](https://github.com/mikro-orm/mikro-orm/issues/3850)
* **core:** remove `readonly` modifier from `Populate` type ([7b2dfb9](https://github.com/mikro-orm/mikro-orm/commit/7b2dfb91cd791fe3f3bcfc1d18520804dafe2907))
* **mariadb:** do not force date strings ([8861354](https://github.com/mikro-orm/mikro-orm/commit/8861354ca378a70ec6ff2f1bf926c5fb110a7643)), closes [#3853](https://github.com/mikro-orm/mikro-orm/issues/3853)
* **postgres:** compare only simplified versions of check constraints ([0fd8530](https://github.com/mikro-orm/mikro-orm/commit/0fd853001334032b71a0ff42fbdb585655717216)), closes [#3827](https://github.com/mikro-orm/mikro-orm/issues/3827)
* **postgres:** ignore internal timescale schemas automatically ([85d9083](https://github.com/mikro-orm/mikro-orm/commit/85d9083766ccff50680517289c2a28e0512e02e5))





## [5.6.0](https://github.com/mikro-orm/mikro-orm/compare/v5.5.3...v5.6.0) (2022-12-09)


### Bug Fixes

* **core:** deprecate `type` option in favour of driver exports ([7180f23](https://github.com/mikro-orm/mikro-orm/commit/7180f23e2d97a0f1d9d208a91e5b0230d1712acd)), closes [#3743](https://github.com/mikro-orm/mikro-orm/issues/3743)
* **core:** do not mark entities as populated via `em.merge()` ([bfa4962](https://github.com/mikro-orm/mikro-orm/commit/bfa4962764b2e65cb9ee559e98e38035063c1e43)), closes [#3812](https://github.com/mikro-orm/mikro-orm/issues/3812)
* **core:** do not process mapped types twice in `em.upsert()` ([434d417](https://github.com/mikro-orm/mikro-orm/commit/434d417b6a38a4cd8293882061067cf6d89ba003)), closes [#3787](https://github.com/mikro-orm/mikro-orm/issues/3787)
* **core:** ensure correct result in `ChangeSet.getPrimaryKey(true)` ([2e74a34](https://github.com/mikro-orm/mikro-orm/commit/2e74a3445e5e42d4fb1a11bc1b1212b5099f58c3)), closes [#3737](https://github.com/mikro-orm/mikro-orm/issues/3737)
* **core:** fix query execution inside hooks sometimes hanging ([d68b9bd](https://github.com/mikro-orm/mikro-orm/commit/d68b9bd6721b7e2a715cea65b20c7db03b51ff93))
* **core:** make `ChangeSet.getPrimaryKey()` response stable ([d32c956](https://github.com/mikro-orm/mikro-orm/commit/d32c956aa3ff66796e4b48b060242195b223c162))
* **core:** remove `readonly` from properties of `FilterQuery` ([2a2a13d](https://github.com/mikro-orm/mikro-orm/commit/2a2a13d96a443f1b3165d6c43a61fba9e3b019e7)), closes [#3836](https://github.com/mikro-orm/mikro-orm/issues/3836)
* **core:** return `Ref & LoadedReference` from `ref()` ([c85e507](https://github.com/mikro-orm/mikro-orm/commit/c85e5070e6aeabea457c22d3cc95e0cb5270f062)), closes [#3840](https://github.com/mikro-orm/mikro-orm/issues/3840)
* **core:** serialize not managed relations as populated ([89b4dab](https://github.com/mikro-orm/mikro-orm/commit/89b4dab31bdac52e1a6a4a281dd3bbd50b3745ec)), closes [#3788](https://github.com/mikro-orm/mikro-orm/issues/3788)
* **core:** support `hidden` flag on primary keys ([4935505](https://github.com/mikro-orm/mikro-orm/commit/49355058b1032f217292a88c3109cd746b52e9e2))
* **embeddables:** respect explicit `null` only for object embeddables ([6e0bedf](https://github.com/mikro-orm/mikro-orm/commit/6e0bedf5610b6e423605d250ed2ac1a15a63381e)), closes [#3772](https://github.com/mikro-orm/mikro-orm/issues/3772)
* **mysql:** ensure bigint columns are mapped to string ([d3d50ba](https://github.com/mikro-orm/mikro-orm/commit/d3d50ba6da8d4c244bc45387f56a97b7706ef6b1)), closes [#3739](https://github.com/mikro-orm/mikro-orm/issues/3739)
* **mysql:** respect `auto_increment_increment` when batch inserting ([516db6d](https://github.com/mikro-orm/mikro-orm/commit/516db6d3e97b6309d55e8a73a73bb85144af1196)), closes [#3828](https://github.com/mikro-orm/mikro-orm/issues/3828)
* **postgres:** quote array literal items containing a comma ([5ffa81c](https://github.com/mikro-orm/mikro-orm/commit/5ffa81c02ac01cc3420ca345b05835e331c879e9)), closes [#3810](https://github.com/mikro-orm/mikro-orm/issues/3810)
* **postgres:** use `postgres` as the management db name + allow override ([eab1668](https://github.com/mikro-orm/mikro-orm/commit/eab16681681b13b40f183dc8ec6b26e3171edc11)), closes [#3769](https://github.com/mikro-orm/mikro-orm/issues/3769)
* **query-builder:** fix cloning QB in some cases ([c3b4c20](https://github.com/mikro-orm/mikro-orm/commit/c3b4c2089d80a2d1431cc663e767b01be6fe891b)), closes [#3720](https://github.com/mikro-orm/mikro-orm/issues/3720)
* **query-builder:** fix querying for a composite FK when target is joined ([dec4c9c](https://github.com/mikro-orm/mikro-orm/commit/dec4c9c46b1ecf3105f78b77a698c30ef8670c14)), closes [#3738](https://github.com/mikro-orm/mikro-orm/issues/3738)
* **query-builder:** respect case-insensitive regexp flag ([1a1d381](https://github.com/mikro-orm/mikro-orm/commit/1a1d381cfe30bd97a038109e7d2e5ea9ce660062)), closes [#3801](https://github.com/mikro-orm/mikro-orm/issues/3801)
* **query-build:** fix query execution inside hooks sometimes hanging ([dba6ce2](https://github.com/mikro-orm/mikro-orm/commit/dba6ce299341d4345243083313f129e8a3da43ac))
* **schema:** do not cache knex instance ([dc00374](https://github.com/mikro-orm/mikro-orm/commit/dc00374585a0ff3f7686a422143c5c128ddbb87f)), closes [#3713](https://github.com/mikro-orm/mikro-orm/issues/3713)
* **schema:** ensure database exists before dropping schema ([fd4c416](https://github.com/mikro-orm/mikro-orm/commit/fd4c416472ca5b25dd353f324e86fd9ce59521db)), closes [#3713](https://github.com/mikro-orm/mikro-orm/issues/3713)
* **ts:** allow string dates in `em.create()` ([d0607d5](https://github.com/mikro-orm/mikro-orm/commit/d0607d50899fc90c899f28941f5b41c0b3bc8ace))


### Features

* **cli:** added option to generate cache via ts-node ([#3796](https://github.com/mikro-orm/mikro-orm/issues/3796)) ([268bd68](https://github.com/mikro-orm/mikro-orm/commit/268bd681993edd5a8fd754658a96c26d5c970350)), closes [#3795](https://github.com/mikro-orm/mikro-orm/discussions/3795)
* **core:** add `em.upsertMany` ([#3825](https://github.com/mikro-orm/mikro-orm/issues/3825)) ([83ac12a](https://github.com/mikro-orm/mikro-orm/commit/83ac12a4d517b199a2efd364f61356cc6b08407a))
* **core:** add `serialize()` helper for explicit serialization ([#3728](https://github.com/mikro-orm/mikro-orm/issues/3728)) ([f22cd6f](https://github.com/mikro-orm/mikro-orm/commit/f22cd6f77c20c044b1ece0b988ea6055a917eece))
* **core:** allow creating entity from PK via `rel()` and `ref()` ([#3837](https://github.com/mikro-orm/mikro-orm/issues/3837)) ([72ca8e7](https://github.com/mikro-orm/mikro-orm/commit/72ca8e77cb3239e561d7ab187be0c149792a8c80)), closes [#3835](https://github.com/mikro-orm/mikro-orm/issues/3835)
* **core:** ensure database exists automatically ([#3830](https://github.com/mikro-orm/mikro-orm/issues/3830)) ([f92da01](https://github.com/mikro-orm/mikro-orm/commit/f92da01101fbb212dec5d8648a51068da7122ea8))
* **core:** introduce ORM extensions ([#3773](https://github.com/mikro-orm/mikro-orm/issues/3773)) ([0f36967](https://github.com/mikro-orm/mikro-orm/commit/0f36967d3c227465ea9c23aa8f290cd8fe383bad))


### Performance Improvements

* **core:** never clone Platform and EntityMetadata instances ([9e05104](https://github.com/mikro-orm/mikro-orm/commit/9e051043fafdbc415d7f6f1306261b351397a086)), closes [#3720](https://github.com/mikro-orm/mikro-orm/issues/3720)



## [5.5.3](https://github.com/mikro-orm/mikro-orm/compare/v5.5.2...v5.5.3) (2022-11-10)


### Bug Fixes

* **core:** respect filters when loading m:n relations ([#3716](https://github.com/mikro-orm/mikro-orm/issues/3716)) ([86a65a7](https://github.com/mikro-orm/mikro-orm/commit/86a65a77cbfb8909511cb3bf269517feb2921e06))
* **postgres:** fix ensuring database exists ([d23dde0](https://github.com/mikro-orm/mikro-orm/commit/d23dde098b691741f76b17176d97a057d22c4c8a)), closes [#3713](https://github.com/mikro-orm/mikro-orm/issues/3713)


### Features

* **mongo:** allow passing transaction options to the mongo client ([d52c747](https://github.com/mikro-orm/mikro-orm/commit/d52c747156b59f14f0b2883ac9615c5b1a85bea0)), closes [#3703](https://github.com/mikro-orm/mikro-orm/issues/3703)


### Performance Improvements

* **core:** redefine the internal `__helper` getter with a static value ([77d0549](https://github.com/mikro-orm/mikro-orm/commit/77d05495478705b8b5b15bbc6fbb9080361899ab))





## [5.5.2](https://github.com/mikro-orm/mikro-orm/compare/v5.5.1...v5.5.2) (2022-11-07)


### Bug Fixes

* **core:** prefer custom pivot entity for inference of FK names ([08a7dc2](https://github.com/mikro-orm/mikro-orm/commit/08a7dc2ed8f64ede8217b6f46ff22c166c488d92)), closes [#3626](https://github.com/mikro-orm/mikro-orm/issues/3626)
* **knex:** always skip virtual properties in returning clause ([#3699](https://github.com/mikro-orm/mikro-orm/issues/3699)) ([c084dde](https://github.com/mikro-orm/mikro-orm/commit/c084dde32860485f6d63872effcaa76b2d35aed1))





## [5.5.1](https://github.com/mikro-orm/mikro-orm/compare/v5.5.0...v5.5.1) (2022-11-05)


### Bug Fixes

* **core:** compare original entity data when checking for unique props ([53ff984](https://github.com/mikro-orm/mikro-orm/commit/53ff984723c905a0f7dc5d27b2941b663d9d41cc)), closes [#3644](https://github.com/mikro-orm/mikro-orm/issues/3644)
* **core:** fix `em.upsert()` when entity is already in context ([f590b79](https://github.com/mikro-orm/mikro-orm/commit/f590b796684cca88c055c8fd3234f3cb9ca85a10)), closes [#3667](https://github.com/mikro-orm/mikro-orm/issues/3667)
* **core:** fix comparing empty arrays ([be4cdf3](https://github.com/mikro-orm/mikro-orm/commit/be4cdf312f25a01df686f5137340726e92924a0e)), closes [#3694](https://github.com/mikro-orm/mikro-orm/issues/3694)
* **core:** fix orphan removal for collections of complex/nested composite keys ([925c1d2](https://github.com/mikro-orm/mikro-orm/commit/925c1d23ada128a8429223c14811d5357f43f2dc)), closes [#3666](https://github.com/mikro-orm/mikro-orm/issues/3666)
* **core:** fix querying for a complex composite key via inverse side ([b99e7bb](https://github.com/mikro-orm/mikro-orm/commit/b99e7bb4d6dd1c0657ea0ddf28fb0c3a1986e5b7)), closes [#3669](https://github.com/mikro-orm/mikro-orm/issues/3669)
* **core:** handle `$fulltext` search correctly in nested queries ([9a2f535](https://github.com/mikro-orm/mikro-orm/commit/9a2f5350df3101f67c5609aaf4bde0cc6cd17a61)), closes [#3696](https://github.com/mikro-orm/mikro-orm/issues/3696)
* **core:** improve detection of entity file path via stack trace ([d329d32](https://github.com/mikro-orm/mikro-orm/commit/d329d322f4264f5e97ddc658fdc4ce240f8c7526)), closes [#3668](https://github.com/mikro-orm/mikro-orm/issues/3668)
* **core:** improve propagation of changes to 1:1 relations ([389b4a2](https://github.com/mikro-orm/mikro-orm/commit/389b4a2a750a45ecb9806640613de016132d2dfa)), closes [#3614](https://github.com/mikro-orm/mikro-orm/issues/3614)
* **embeddables:** support partial loading hints ([0c33e00](https://github.com/mikro-orm/mikro-orm/commit/0c33e000082dc9f6c585648da3156825c38790cc)), closes [#3673](https://github.com/mikro-orm/mikro-orm/issues/3673)
* **knex:** ensure virtual properties are never part of `returning` clause ([35d51fe](https://github.com/mikro-orm/mikro-orm/commit/35d51fecff9479f3d704bfcffa90d4fd5dcaf21a)), closes [#3664](https://github.com/mikro-orm/mikro-orm/issues/3664)
* **postgres:** fix ensuring database exists when `postgres` database does not exist ([b1a867d](https://github.com/mikro-orm/mikro-orm/commit/b1a867d27697f0f2cf4d1a747c15d1773b8a0f86)), closes [#3671](https://github.com/mikro-orm/mikro-orm/issues/3671)
* **reflection:** fix reflection of embedded array types ([786ba42](https://github.com/mikro-orm/mikro-orm/commit/786ba4281b12ebe089394ec64b32653bfaae5013)), closes [#3690](https://github.com/mikro-orm/mikro-orm/issues/3690)
* **reflection:** improve detection of array properties ([8f8f820](https://github.com/mikro-orm/mikro-orm/commit/8f8f820ca6e60937e4da82825f9afba9087459ee)), closes [#3690](https://github.com/mikro-orm/mikro-orm/issues/3690)


### Features

* **core:** add `em.repo()` shortcut ([feebd7c](https://github.com/mikro-orm/mikro-orm/commit/feebd7c80096a0b497f025f4f909eccd0ae05e4c))
* **core:** add `EntityOptions.repository` shortcut ([2cbb129](https://github.com/mikro-orm/mikro-orm/commit/2cbb129f5efab59d607908c891b55cc5e03f8020))
* **core:** add `EntityRepository.upsert()` shortcut ([31d6d77](https://github.com/mikro-orm/mikro-orm/commit/31d6d77c65dcf9ad3bb782af59f3a919845e531c))
* **core:** add `ref` alias for `wrappedReference` relation property option ([249a407](https://github.com/mikro-orm/mikro-orm/commit/249a4074e3367213898ed8c6fd26cc874ae1d7cf))
* **core:** add `Rel<T>` and `Ref<T>` relation types ([44acefb](https://github.com/mikro-orm/mikro-orm/commit/44acefb6ca538788f2c8d89e43755571ad747cfd))
* **core:** add context param to `Type.convertToDatabaseValue()` ([a933e98](https://github.com/mikro-orm/mikro-orm/commit/a933e98e98f366014e1a5af2c1444aaf330a09a0)), closes [#3567](https://github.com/mikro-orm/mikro-orm/issues/3567)
* **core:** allow using second argument of `@OneToOne` as options ([115462d](https://github.com/mikro-orm/mikro-orm/commit/115462db343276fa3ae4ddcd68f8e27c2647b737))
* **core:** propagate parent entity to collection item payload in `assign` ([6045511](https://github.com/mikro-orm/mikro-orm/commit/6045511700321d953035ddab21ac98b96640358f)), closes [#3654](https://github.com/mikro-orm/mikro-orm/issues/3654)
* **core:** propagate parent entity to collection item payload in `create` ([bb9f8d9](https://github.com/mikro-orm/mikro-orm/commit/bb9f8d90ec695a941cc12382e43b3d5510be5fe0)), closes [#3654](https://github.com/mikro-orm/mikro-orm/issues/3654)
* **core:** support composite unique keys in `em.upsert()` ([3cf79d6](https://github.com/mikro-orm/mikro-orm/commit/3cf79d6e583fc8c10549af0237d4d77e3eaa404d)), closes [#3656](https://github.com/mikro-orm/mikro-orm/issues/3656)





## [5.5.0](https://github.com/mikro-orm/mikro-orm/compare/v5.4.2...v5.5.0) (2022-10-23)


### Bug Fixes

* **cli:** fix using `npx --workspace` with `mikro-orm-esm` ([#3560](https://github.com/mikro-orm/mikro-orm/issues/3560)) ([64777af](https://github.com/mikro-orm/mikro-orm/commit/64777af47619435808dfe3aeb492cb97701d1b74))
* **cli:** improve success message of `schema:update/drop` commands ([11d0fd9](https://github.com/mikro-orm/mikro-orm/commit/11d0fd961b98db14517aae53d8d82756b0b54312))
* **core:** always compare boolean properties as booleans ([c30c680](https://github.com/mikro-orm/mikro-orm/commit/c30c68054268bce87a8ec55e39d392d1c153edfd)), closes [#3576](https://github.com/mikro-orm/mikro-orm/issues/3576)
* **core:** do not ignore `default` option in version properties ([1572008](https://github.com/mikro-orm/mikro-orm/commit/1572008ed78e645d303583a0b0820f913a711f52))
* **core:** do not ignore falsy version values like `0` ([754d672](https://github.com/mikro-orm/mikro-orm/commit/754d67271f2333e2dd9912c3c9f3aac53b4ed3d6))
* **core:** fix assigning objects to collections ([#3628](https://github.com/mikro-orm/mikro-orm/issues/3628)) ([82a9708](https://github.com/mikro-orm/mikro-orm/commit/82a9708090df7b9c9b07fa663b2e75e9b4ac2afe))
* **core:** fix changing 1:1 relations value ([7b6e6f7](https://github.com/mikro-orm/mikro-orm/commit/7b6e6f799fbf6a4915ffc5fbf873382f6d9baf8b)), closes [#3614](https://github.com/mikro-orm/mikro-orm/issues/3614)
* **core:** fix removing entities with complex composite keys ([6d6e9f4](https://github.com/mikro-orm/mikro-orm/commit/6d6e9f43d0f7ba6ef0e507ce08151d905e8470c4)), closes [#3543](https://github.com/mikro-orm/mikro-orm/issues/3543)
* **core:** fix validation of EM param in `assign` ([6572a59](https://github.com/mikro-orm/mikro-orm/commit/6572a5946dd2c85124d934b8bd4de33751fdd680)), closes [#3571](https://github.com/mikro-orm/mikro-orm/issues/3571)
* **core:** hydrate `mapToPk` properties with the PK value ([559ae28](https://github.com/mikro-orm/mikro-orm/commit/559ae2840ea023853a04ca507274d1cea68c1b5c))
* **core:** improve entity path detection with SWC 1.3.4+ ([#3568](https://github.com/mikro-orm/mikro-orm/issues/3568)) ([9a2cb8c](https://github.com/mikro-orm/mikro-orm/commit/9a2cb8c8446937e78c822c8c42f02dee726b775f))
* **core:** merge entity automatically via `em.create(E, {}, { managed: true })` ([24d206f](https://github.com/mikro-orm/mikro-orm/commit/24d206fab5d9c226273bb155e55bbfec83130f2d)), closes [#3571](https://github.com/mikro-orm/mikro-orm/issues/3571)
* **core:** propagate entity removal to collection properties ([25c1c06](https://github.com/mikro-orm/mikro-orm/commit/25c1c06c13c66cb5743c45a9f554d8977057c935))
* **core:** rework handling of orphan removal for 1:m collections ([925c798](https://github.com/mikro-orm/mikro-orm/commit/925c7989bbc2adf4b7fb2c0f41dff580046e86eb)), closes [#3564](https://github.com/mikro-orm/mikro-orm/issues/3564)
* **core:** serialize embedded JSON properties correctly when used in inline embeddable ([feef8b3](https://github.com/mikro-orm/mikro-orm/commit/feef8b3a0ef3aafb140becfb68bfa73f20b326e8)), closes [#3519](https://github.com/mikro-orm/mikro-orm/issues/3519)
* **mongo:** fix populating 1:1 owners from inverse side ([25ee03a](https://github.com/mikro-orm/mikro-orm/commit/25ee03a4da35949db5b6e63288133aac6411342c))
* **query-builder:** support top level `$not` operator in join condition ([#3609](https://github.com/mikro-orm/mikro-orm/issues/3609)) ([047504f](https://github.com/mikro-orm/mikro-orm/commit/047504f2404194ea969cca4f600005103c855e58))


### Features

* **core:** add `defineConfig` helper ([#3500](https://github.com/mikro-orm/mikro-orm/issues/3500)) ([67d3c68](https://github.com/mikro-orm/mikro-orm/commit/67d3c682bf11d8e9369e351da6e4ee20958b9581))
* **core:** add `em.refresh(entity)` method ([#3522](https://github.com/mikro-orm/mikro-orm/issues/3522)) ([dbe8aa4](https://github.com/mikro-orm/mikro-orm/commit/dbe8aa417abd1849fa9fe4ece72ca0760d3bbd4d))
* **core:** add `em.upsert()` method ([#3525](https://github.com/mikro-orm/mikro-orm/issues/3525)) ([3285cdb](https://github.com/mikro-orm/mikro-orm/commit/3285cdb6a615420bb7e079e17f945007e0b07a46)), closes [#3515](https://github.com/mikro-orm/mikro-orm/issues/3515)
* **core:** add `MikroORM` and `Options` exports to each driver package ([#3499](https://github.com/mikro-orm/mikro-orm/issues/3499)) ([b68ed47](https://github.com/mikro-orm/mikro-orm/commit/b68ed47acac2da8b845ec33d6f30692b88c04acd))
* **core:** add the `offset` into `FindOneOptions` ([#3574](https://github.com/mikro-orm/mikro-orm/issues/3574)) ([9d5d457](https://github.com/mikro-orm/mikro-orm/commit/9d5d457e4bcf67b03c4c0982b838163b382bf3b8))
* **core:** automatically detect `src/dist/build` folders and adjust configuration ([#3497](https://github.com/mikro-orm/mikro-orm/issues/3497)) ([a8c8baf](https://github.com/mikro-orm/mikro-orm/commit/a8c8baf558267a1c2440adad4ec756fb19559241))
* **core:** enable `persistOnCreate` by default ([8424976](https://github.com/mikro-orm/mikro-orm/commit/8424976b512b1e9aee010ce623545947fbdc229a))
* **core:** maintain identity for the `Reference` wrapper ([da1a0ef](https://github.com/mikro-orm/mikro-orm/commit/da1a0effcc35d0a6613f9ca4455717b22927e192)), closes [#3582](https://github.com/mikro-orm/mikro-orm/issues/3582)
* **core:** provide `meta` and `prop` on custom mapped type instance ([c1251d0](https://github.com/mikro-orm/mikro-orm/commit/c1251d0e64fad974cfb9c83c01c5d288faf2cbd5)), closes [#3538](https://github.com/mikro-orm/mikro-orm/issues/3538)
* **core:** track changes on entity references ([#3521](https://github.com/mikro-orm/mikro-orm/issues/3521)) ([0fb17bb](https://github.com/mikro-orm/mikro-orm/commit/0fb17bbb4ff3af3eac3edd89e549fe1673b20448))
* **core:** validate missing items in enum definition ([659c2de](https://github.com/mikro-orm/mikro-orm/commit/659c2dec3209f6ed4eaef05ccf244bbc87a4a54e))
* **core:** validate missing types in `EntitySchema` definition ([0716566](https://github.com/mikro-orm/mikro-orm/commit/0716566788eb231c78b5ed5bd04f8e007d860e88)), closes [#3603](https://github.com/mikro-orm/mikro-orm/issues/3603)
* **migrations:** allow configuring snapshot name ([4bbe355](https://github.com/mikro-orm/mikro-orm/commit/4bbe355a56a53eba285470eab178087b8ba9487d)), closes [#3562](https://github.com/mikro-orm/mikro-orm/issues/3562)
* **mongo:** do not expand array queries to `$in` operator when nested inside `$eq` ([e25d28e](https://github.com/mikro-orm/mikro-orm/commit/e25d28e7c12a655d2373e14fd74e9cc68c2b1c5d))
* **postgres:** add `qb.distinctOn()` support ([307d3a1](https://github.com/mikro-orm/mikro-orm/commit/307d3a1dae1ababbb47595fe70b0888de3b9a557))
* **query-builder:** validate modification of finalized QB ([b23f015](https://github.com/mikro-orm/mikro-orm/commit/b23f01526a9287dd07f9eb42e1b68e41cf568f40)), closes [#3534](https://github.com/mikro-orm/mikro-orm/issues/3534)
* **schema:** add ability to ignore specific column changes ([#3503](https://github.com/mikro-orm/mikro-orm/issues/3503)) ([05fb1ce](https://github.com/mikro-orm/mikro-orm/commit/05fb1ce56fd53a5263967d600027f077ae2e10ea)), closes [#1904](https://github.com/mikro-orm/mikro-orm/issues/1904) [#1904](https://github.com/mikro-orm/mikro-orm/issues/1904)
* **schema:** try to infer runtime default values automatically ([#3529](https://github.com/mikro-orm/mikro-orm/issues/3529)) ([d035781](https://github.com/mikro-orm/mikro-orm/commit/d035781bc64f935d09b82660f67604e986df1c53))
* **sqlite:** enable returning statements in both SQLite drivers ([eaf83c8](https://github.com/mikro-orm/mikro-orm/commit/eaf83c83d8f102f3da62e134959fac2afc3671f1))


### Performance Improvements

* **core:** don't propagate serialization context to hidden relations ([#3592](https://github.com/mikro-orm/mikro-orm/issues/3592)) ([e706ba2](https://github.com/mikro-orm/mikro-orm/commit/e706ba276159a547dcfa855801ea7e46abf13212))
* **core:** improve support for large collections ([#3573](https://github.com/mikro-orm/mikro-orm/issues/3573)) ([ea3f6fd](https://github.com/mikro-orm/mikro-orm/commit/ea3f6fd5db55d9959d70afde77c1873f0a453323))
* **schema:** improve schema inspection speed in SQL drivers ([#3549](https://github.com/mikro-orm/mikro-orm/issues/3549)) ([74dc3b1](https://github.com/mikro-orm/mikro-orm/commit/74dc3b1aba07666911fb6fc74b55f6547b2c5b4b))





## [5.4.2](https://github.com/mikro-orm/mikro-orm/compare/v5.4.1...v5.4.2) (2022-09-12)


### Bug Fixes

* **core:** do not double serialize nested JSON properties in embedded arrays ([11112c6](https://github.com/mikro-orm/mikro-orm/commit/11112c6662925fc88e88699273bf0653aa6b627a)), closes [#3327](https://github.com/mikro-orm/mikro-orm/issues/3327)
* **core:** fix dynamic loading of entities with default export ([14f88cc](https://github.com/mikro-orm/mikro-orm/commit/14f88ccbe1da7666c203ff26d54818fce0689dc9)), closes [#3491](https://github.com/mikro-orm/mikro-orm/issues/3491)
* **core:** fix extracting entity reference for constructor params in `em.create()` ([797cc3a](https://github.com/mikro-orm/mikro-orm/commit/797cc3add4aec590a5ff03b7e042af008a0788ba))
* **core:** fix populating of self referencing relationships ([e3c835a](https://github.com/mikro-orm/mikro-orm/commit/e3c835a67a39f5bc085733b131be0729bc73903c)), closes [#3490](https://github.com/mikro-orm/mikro-orm/issues/3490)
* **core:** fix serialization of virtual entities ([a15fc13](https://github.com/mikro-orm/mikro-orm/commit/a15fc1355bc2dbb131fc12f4eec01db544d323a4)), closes [#3493](https://github.com/mikro-orm/mikro-orm/issues/3493)
* **core:** ignore `*` populate hints inferred from `fields` ([c11bda6](https://github.com/mikro-orm/mikro-orm/commit/c11bda61e1ac7114fa351b5e711aa24558f3c136))
* **core:** omit internal symbols from logged entities ([29c430c](https://github.com/mikro-orm/mikro-orm/commit/29c430c3f158af22d897caa32ae3e12bf1426edd))
* **core:** respect serialization flags on embedded properties ([8e9f6d9](https://github.com/mikro-orm/mikro-orm/commit/8e9f6d9820bb5d48b715862b920d9735659839c4)), closes [#3429](https://github.com/mikro-orm/mikro-orm/issues/3429)


### Features

* **cli:** add `mikro-orm-esm` CLI script with registered ts-node/esm loader ([443f0c8](https://github.com/mikro-orm/mikro-orm/commit/443f0c81f1a882cbba944522eb77d10c946f5e4b)), closes [#3485](https://github.com/mikro-orm/mikro-orm/issues/3485)
* **entity-generator:** generate `OptionalProps` symbols ([#3482](https://github.com/mikro-orm/mikro-orm/issues/3482)) ([6ba3d40](https://github.com/mikro-orm/mikro-orm/commit/6ba3d4004deef00b754a4ca2011cf64e44a4a3a3))
* **knex:** allow changing `FROM` clause using `QueryBuilder` ([#3378](https://github.com/mikro-orm/mikro-orm/issues/3378)) ([df7d939](https://github.com/mikro-orm/mikro-orm/commit/df7d939f5cc28716dc556074563c8b56d32fb371))





## [5.4.1](https://github.com/mikro-orm/mikro-orm/compare/v5.4.0...v5.4.1) (2022-09-08)


### Bug Fixes

* **cli:** only use dynamic imports for ESM projects ([b3e43d0](https://github.com/mikro-orm/mikro-orm/commit/b3e43d0fd98c090a47059597b719924260573e3b)), closes [#3442](https://github.com/mikro-orm/mikro-orm/issues/3442)
* **core:** add missing `MIKRO_ORM_SCHEMA` env var ([#3464](https://github.com/mikro-orm/mikro-orm/issues/3464)) ([47fccac](https://github.com/mikro-orm/mikro-orm/commit/47fccacfbeab319d60d0ef7b53b9d7694d1e7d0f))
* **core:** allow symbol as propertyKey in `@UseRequestContext` decorator ([#3444](https://github.com/mikro-orm/mikro-orm/issues/3444)) ([6a60295](https://github.com/mikro-orm/mikro-orm/commit/6a60295235dfcf417d1b3381c1570ae4d47c7d97))
* **core:** change internal dependencies to use `~` instead of `^` ([fdbf67c](https://github.com/mikro-orm/mikro-orm/commit/fdbf67c53055a6a4b455208dec3b815736a55e3b)), closes [#3468](https://github.com/mikro-orm/mikro-orm/issues/3468)
* **core:** support partial loading of inlined embeddables ([9654e6e](https://github.com/mikro-orm/mikro-orm/commit/9654e6e9685afb686eacda9ea84916e9ca0962c5)), closes [#3365](https://github.com/mikro-orm/mikro-orm/issues/3365)
* **migrations:** replace backslash in the `glob` to fix windows support ([9e2b549](https://github.com/mikro-orm/mikro-orm/commit/9e2b549f071b112df0fb473ac194ef5118e99496)), closes [#2243](https://github.com/mikro-orm/mikro-orm/issues/2243)
* **postgres:** fix inserting values with `?` into `FullTextType` properties ([5095ddb](https://github.com/mikro-orm/mikro-orm/commit/5095ddb2a95cf4183e08a6a9f509ca442783136e)), closes [#3457](https://github.com/mikro-orm/mikro-orm/issues/3457)
* **postgres:** fix parsing enum definition when one of the items has comma ([c8062cb](https://github.com/mikro-orm/mikro-orm/commit/c8062cb11d80161d8a2db4a3dfec09e199a99f5f)), closes [#3460](https://github.com/mikro-orm/mikro-orm/issues/3460)
* **reflection:** fix inference of nullability ([5f57ee1](https://github.com/mikro-orm/mikro-orm/commit/5f57ee1c8b15940d208c0d3b84955561b38f9889)), closes [#3447](https://github.com/mikro-orm/mikro-orm/issues/3447)


### Features

* **core:** allow custom ORM prop name in `@UseRequestContext()` ([#3475](https://github.com/mikro-orm/mikro-orm/issues/3475)) ([d87219e](https://github.com/mikro-orm/mikro-orm/commit/d87219e04a359cafa2223e8e1f6bdb2ee2cfff72))





## [5.4.0](https://github.com/mikro-orm/mikro-orm/compare/v5.3.1...v5.4.0) (2022-09-01)


### Bug Fixes

* **cli:** allow working with mongo migrations via CLI ([14a07df](https://github.com/mikro-orm/mikro-orm/commit/14a07df05a3431ca8a81d8ddca30214533af6a25))
* **core:** allow embedded properties inside virtual entities ([541d62d](https://github.com/mikro-orm/mikro-orm/commit/541d62d45f297790cbbf911e7b9d6a18a3950ef5))
* **core:** allow using `$ne` operator on embedded properties ([89706b6](https://github.com/mikro-orm/mikro-orm/commit/89706b66ea6c8fb96768814a50987fc46bb5681d)), closes [#3430](https://github.com/mikro-orm/mikro-orm/issues/3430)
* **core:** always use dynamic import, don't depend on `MIKRO_ORM_DYNAMIC_IMPORTS` ([ba7eac6](https://github.com/mikro-orm/mikro-orm/commit/ba7eac6c7a60c2b70a02e7dedeaa0e0b76c6fe78))
* **core:** compile with `module: 'Node16'` to have real dynamic imports ([#3439](https://github.com/mikro-orm/mikro-orm/issues/3439)) ([50347ef](https://github.com/mikro-orm/mikro-orm/commit/50347efd909dafd0bceae09dc35019010cab8329))
* **core:** fix optimistic locking for entities with custom type on PK ([e36bac5](https://github.com/mikro-orm/mikro-orm/commit/e36bac52969b6ee329c8c0c46e43be1132235848)), closes [#3440](https://github.com/mikro-orm/mikro-orm/issues/3440)
* **core:** lock entities in `flush()` to get around race conditions with `Promise.all` ([b62799a](https://github.com/mikro-orm/mikro-orm/commit/b62799a2ee4e0b1dc57207c4fe2700a70e3eb0dc)), closes [#2934](https://github.com/mikro-orm/mikro-orm/issues/2934) [#3383](https://github.com/mikro-orm/mikro-orm/issues/3383)
* **core:** respect serialization options like `hidden` on embeddables ([d198e44](https://github.com/mikro-orm/mikro-orm/commit/d198e44a243bda8dec3d58e9f21d8194570a67d6)), closes [#3429](https://github.com/mikro-orm/mikro-orm/issues/3429)
* **core:** support result caching on virtual entities ([ce2b051](https://github.com/mikro-orm/mikro-orm/commit/ce2b05123ee7b27a6f9d3a3ee7706b0df36cf06a))
* **core:** update to TypeScript 4.8 and improve `EntityDTO` type ([#3389](https://github.com/mikro-orm/mikro-orm/issues/3389)) ([f2957fb](https://github.com/mikro-orm/mikro-orm/commit/f2957fb14141294cfdffebf6cce6eaa937538cfb))
* **core:** use acorn instead of escaya for extraction of method params ([c5c09c5](https://github.com/mikro-orm/mikro-orm/commit/c5c09c57016158d6e7f09410d2ab67adbadbd0ce))
* **knex:** support `em.count()` on virtual entities ([5bb4ebe](https://github.com/mikro-orm/mikro-orm/commit/5bb4ebedfcb5df4d2e27dce66bcdc644e6d7d611))
* **postgres:** fix escaping of special chars in string arrays ([#3405](https://github.com/mikro-orm/mikro-orm/issues/3405)) ([cd7c42f](https://github.com/mikro-orm/mikro-orm/commit/cd7c42f242c5c957e5e81e406881ddcc0a17e5d0))
* **query-builder:** allow using alias for delete queries ([aa19a85](https://github.com/mikro-orm/mikro-orm/commit/aa19a8561cff5e4765c060e86d860635458b2ed5)), closes [#3366](https://github.com/mikro-orm/mikro-orm/issues/3366)
* **query-builder:** support more operators in join conditions ([#3399](https://github.com/mikro-orm/mikro-orm/issues/3399)) ([af885c8](https://github.com/mikro-orm/mikro-orm/commit/af885c8884dc10dcc1ee61bc3eeb0a9922708e52))
* **reflection:** do not override user defined `nullable` attribute ([75a6487](https://github.com/mikro-orm/mikro-orm/commit/75a6487cc45eefd5ca7e4bd530b0522222e632ee))
* **reflection:** fix array property type inference ([4a69871](https://github.com/mikro-orm/mikro-orm/commit/4a6987127c3fd487d9b4c4b1db597fac17a41fd8))


### Features

* **core:** add `MikroORM.reconnect()` method ([53b836e](https://github.com/mikro-orm/mikro-orm/commit/53b836e75b21b42935f0ced9dfa30d350b1a5b71))
* **core:** add `schema/migrator/seeder` shortcuts to `MikroORM` class ([95c8dd5](https://github.com/mikro-orm/mikro-orm/commit/95c8dd5ca4f795c7be5950c4ce02b0cf725a49ff))
* **entity-generator:** add import extension for referenced entities ([#3420](https://github.com/mikro-orm/mikro-orm/issues/3420)) ([f80809a](https://github.com/mikro-orm/mikro-orm/commit/f80809a7bade25f30c8ae1aff3aa85d04249d853))
* **knex:** add options params to `create` + `assign` methods within EntityRepository ([#3431](https://github.com/mikro-orm/mikro-orm/issues/3431)) ([cf7e9e1](https://github.com/mikro-orm/mikro-orm/commit/cf7e9e15bb29c762844b6167c54cb1200f9e4f9e))





## [5.3.1](https://github.com/mikro-orm/mikro-orm/compare/v5.3.0...v5.3.1) (2022-08-04)


### Bug Fixes

* **core:** copy orphan removal stack to forks when `clear: false` ([ab72144](https://github.com/mikro-orm/mikro-orm/commit/ab721442ad089bafd518bc442d04269a0717c44c)), closes [#3360](https://github.com/mikro-orm/mikro-orm/issues/3360)
* **core:** improve check for global context usage ([6c906bf](https://github.com/mikro-orm/mikro-orm/commit/6c906bf3e66efdbb849c860ca31f0523c5cd61b8)), closes [#3361](https://github.com/mikro-orm/mikro-orm/issues/3361)
* **core:** improve cycle detection when serializing (mainly via `toPOJO`) ([aa10802](https://github.com/mikro-orm/mikro-orm/commit/aa10802e53e0d6500a02230b01292de08f9fb9bc)), closes [#3354](https://github.com/mikro-orm/mikro-orm/issues/3354)
* **core:** respect `contextName` in `TransactionContext` ([b2b6a7d](https://github.com/mikro-orm/mikro-orm/commit/b2b6a7d468431ff0a661fb081086f64cb70eac31)), closes [#3362](https://github.com/mikro-orm/mikro-orm/issues/3362)





## [5.3.0](https://github.com/mikro-orm/mikro-orm/compare/v5.2.4...v5.3.0) (2022-08-01)


### Bug Fixes

* **core:** do not trigger auto flush from inside flush hooks ([e3f34aa](https://github.com/mikro-orm/mikro-orm/commit/e3f34aa52f7d76f12e51065f589f03454fba48f4)), closes [#3345](https://github.com/mikro-orm/mikro-orm/issues/3345)
* **entity-generator:** ensure stable order of generated entities ([06e0e05](https://github.com/mikro-orm/mikro-orm/commit/06e0e05bf91d111a231a5d135add496928468498))
* **postgres:** fix having non-PK serial column next to a non-serial PK ([6c589b0](https://github.com/mikro-orm/mikro-orm/commit/6c589b0c534b8fa5994363f5ed718b9be8840e8d)), closes [#3350](https://github.com/mikro-orm/mikro-orm/issues/3350)
* **query-builder:** fix `qb.insert()/update()` on embeddables in inline mode ([#3340](https://github.com/mikro-orm/mikro-orm/issues/3340)) ([e611fa0](https://github.com/mikro-orm/mikro-orm/commit/e611fa060f392f60f239d53788d24b1ca7c36d7c))
* **schema:** ensure stable order queries ([e56a259](https://github.com/mikro-orm/mikro-orm/commit/e56a259e5d7e2c29858a2c1568d7b901a923867a)), closes [#3330](https://github.com/mikro-orm/mikro-orm/issues/3330)
* **schema:** respect explicit `columnType` when comparing columns ([f0a20fa](https://github.com/mikro-orm/mikro-orm/commit/f0a20fafa1425ca20f4f6fb2977eae7773d6ac6a)), closes [#3317](https://github.com/mikro-orm/mikro-orm/issues/3317)
* **schema:** respect schema when renaming columns in postgres ([#3344](https://github.com/mikro-orm/mikro-orm/issues/3344)) ([f905336](https://github.com/mikro-orm/mikro-orm/commit/f9053368c0c3b2c771f1a3a273a19a4b8d374556))
* **sqlite:** throw `ForeignKeyConstraintViolationException` where appropriate ([#3343](https://github.com/mikro-orm/mikro-orm/issues/3343)) ([508e262](https://github.com/mikro-orm/mikro-orm/commit/508e262abcb5302cb6831d3fab6920798a4f5477))


### Features

* add support for full text searches ([#3317](https://github.com/mikro-orm/mikro-orm/issues/3317)) ([8b8f140](https://github.com/mikro-orm/mikro-orm/commit/8b8f14071b92e91161a32aa272315a0ecce1bc0b))
* **core:** add `$exists` mongodb operator with SQL fallback to `is not null` ([112f2be](https://github.com/mikro-orm/mikro-orm/commit/112f2be85fabefc8e9562962945d3bd13b64025e)), closes [#3295](https://github.com/mikro-orm/mikro-orm/issues/3295)
* **core:** add `disableContextResolution` option to `em.fork()` ([94442f9](https://github.com/mikro-orm/mikro-orm/commit/94442f9a96d8a71f68d447f9e2018dd4bb84da4b)), closes [#3338](https://github.com/mikro-orm/mikro-orm/issues/3338)
* **core:** add support for virtual entities ([#3351](https://github.com/mikro-orm/mikro-orm/issues/3351)) ([dcd62ac](https://github.com/mikro-orm/mikro-orm/commit/dcd62ac1155e20e7e58d7de4c5fe1a22a422e201))
* **core:** add validation when using non-discovered entities in `em.populate()` ([ab93106](https://github.com/mikro-orm/mikro-orm/commit/ab93106fd104be3ae12efb7c2fa680ad6f348d27))
* **core:** improve autocomplete for `columnType` ([6bf616d](https://github.com/mikro-orm/mikro-orm/commit/6bf616dd824bbd61831e74a901af29ff91eae61d))
* **core:** improve autocomplete for `type`, `onUpdateIntegrity` and `onDelete` ([7ee2dcb](https://github.com/mikro-orm/mikro-orm/commit/7ee2dcb500db3fa22dac83e38831920056fa6ff4))
* **entity-generator:** allow defining entities with `EntitySchema` instead of decorators ([b423c10](https://github.com/mikro-orm/mikro-orm/commit/b423c104d942bfdb4a875a64c52f98ec85899c6c))
* **mongo:** add support for migrations in mongo driver ([#3347](https://github.com/mikro-orm/mikro-orm/issues/3347)) ([c5c6115](https://github.com/mikro-orm/mikro-orm/commit/c5c61152e0ad1b98fe9b00875ce0da9039b34d4a))
* **mongo:** allow reusing mongo client via `driverOptions` ([df59ebf](https://github.com/mikro-orm/mikro-orm/commit/df59ebf6cc46121a81c008a0d174b1dff7256997)), closes [#3352](https://github.com/mikro-orm/mikro-orm/issues/3352)





## [5.2.4](https://github.com/mikro-orm/mikro-orm/compare/v5.2.3...v5.2.4) (2022-07-25)


### Bug Fixes

* **core:** do not allow passing `null` to required properties in `em.create()` ([e7843fb](https://github.com/mikro-orm/mikro-orm/commit/e7843fbe2f02ee8922d99a2f0209e4e261898a66)), closes [#3289](https://github.com/mikro-orm/mikro-orm/issues/3289)
* **core:** do not run `onUpdate` before we know something changed ([6faa367](https://github.com/mikro-orm/mikro-orm/commit/6faa3673266abd2f6fec5620e4e3e9e32e223ffc)), closes [#3328](https://github.com/mikro-orm/mikro-orm/issues/3328)
* **core:** ensure m:n collection is not dirty after hydration ([66e0a21](https://github.com/mikro-orm/mikro-orm/commit/66e0a21bb12a716afd2b0ba700ff7df14a5f0dc0)), closes [#3323](https://github.com/mikro-orm/mikro-orm/issues/3323) [#3287](https://github.com/mikro-orm/mikro-orm/issues/3287)
* **core:** hidden properties are included in cache ([#3300](https://github.com/mikro-orm/mikro-orm/issues/3300)) ([f0bc261](https://github.com/mikro-orm/mikro-orm/commit/f0bc2610ee5b041fee9fc85e6cc5101169629298))
* **core:** respect schema when lazy loading reference via `init` ([c876c9f](https://github.com/mikro-orm/mikro-orm/commit/c876c9f6b2c970530a8890fa14397c423d602c81)), closes [#3318](https://github.com/mikro-orm/mikro-orm/issues/3318)
* **knex:** fix $or over 1:m and m:1 auto-joined relations ([#3307](https://github.com/mikro-orm/mikro-orm/issues/3307)) ([b6f12b2](https://github.com/mikro-orm/mikro-orm/commit/b6f12b21d04d5974e6fd082b4d9984c80129b9cc))


### Features

* **knex:** allow partial loading of 1:1 owner property from inverse side ([d642018](https://github.com/mikro-orm/mikro-orm/commit/d64201835362a42768562891663c3dda1745bda0)), closes [#3324](https://github.com/mikro-orm/mikro-orm/issues/3324)





## [5.2.3](https://github.com/mikro-orm/mikro-orm/compare/v5.2.2...v5.2.3) (2022-07-08)


### Bug Fixes

* **core:** ensure M:N collections are not dirty after populating of inverse side ([21ba9b2](https://github.com/mikro-orm/mikro-orm/commit/21ba9b212473a9347b2bd38a048710a9628c05ee)), closes [#3287](https://github.com/mikro-orm/mikro-orm/issues/3287)
* **mariadb:** backport some fixes from the mysql driver ([9a57386](https://github.com/mikro-orm/mikro-orm/commit/9a57386af03a268302b88aa70b20038911bd0cc3))
* **mariadb:** fix inference of nullable columns when generating entities ([4bd606a](https://github.com/mikro-orm/mikro-orm/commit/4bd606ace99cfa5c2216aac5880128bb736dd199)), closes [#3285](https://github.com/mikro-orm/mikro-orm/issues/3285)
* **mongo:** fix wrog filter of entity name ([#3276](https://github.com/mikro-orm/mikro-orm/issues/3276)) ([da20e1f](https://github.com/mikro-orm/mikro-orm/commit/da20e1f74329f6fe6913e4a483bde7e71bfec17b))





## [5.2.2](https://github.com/mikro-orm/mikro-orm/compare/v5.2.1...v5.2.2) (2022-07-03)


### Bug Fixes

* **core:** consider two `NaN` as equal when computing changesets ([#3250](https://github.com/mikro-orm/mikro-orm/issues/3250)) ([95116a0](https://github.com/mikro-orm/mikro-orm/commit/95116a05bb142ed90f5b572e109d6740900c5cf1))
* **core:** ensure correct context usage in all `EntityManager` public methods ([cc6d59b](https://github.com/mikro-orm/mikro-orm/commit/cc6d59b9a96fbfd4106e37c21814ded84b56588a)), closes [#3271](https://github.com/mikro-orm/mikro-orm/issues/3271)
* **core:** ensure FK as PK is not marked as initialized too early ([f12f92f](https://github.com/mikro-orm/mikro-orm/commit/f12f92f185eb78fc1471c5ec1411cd2bf5d11308)), closes [#3269](https://github.com/mikro-orm/mikro-orm/issues/3269)
* **core:** fix populating of 1:m collections between wildcard schema entities ([69c06aa](https://github.com/mikro-orm/mikro-orm/commit/69c06aa5b3ac553bb6c1438a7143d56d18fcf894)), closes [#3270](https://github.com/mikro-orm/mikro-orm/issues/3270)
* **core:** fix populating of relations in `afterFlush` hook ([26ab686](https://github.com/mikro-orm/mikro-orm/commit/26ab6861ba0c0b64563c69d91f85e17776a58e71)), closes [#3005](https://github.com/mikro-orm/mikro-orm/issues/3005)
* **core:** fix querying JSON properties with operators directly ([077ca62](https://github.com/mikro-orm/mikro-orm/commit/077ca623e6d8f0faff8e6af9ea468cf9b525d61a)), closes [#3246](https://github.com/mikro-orm/mikro-orm/issues/3246)
* **mongo:** persist explicit `null` value on object embeddable as `null` ([1c56e7a](https://github.com/mikro-orm/mikro-orm/commit/1c56e7ab1b2d5325588b444998ffa53adce6f699)), closes [#3258](https://github.com/mikro-orm/mikro-orm/issues/3258)
* **mongo:** retry only 3 times if ensuring indexes fails ([#3272](https://github.com/mikro-orm/mikro-orm/issues/3272)) ([299a028](https://github.com/mikro-orm/mikro-orm/commit/299a028739879d87e5b16a497d3333780502a112))
* **seeder:** fs-extra dep ([#3268](https://github.com/mikro-orm/mikro-orm/issues/3268)) ([972e5ba](https://github.com/mikro-orm/mikro-orm/commit/972e5bac8d679303422a07a19b07a352529c4ff6))
* **sql:** fix prefixing of JSON queries nested on relations ([847ff46](https://github.com/mikro-orm/mikro-orm/commit/847ff468f48dbb99e06ffe713e5d66a461e524b2)), closes [#3242](https://github.com/mikro-orm/mikro-orm/issues/3242)


### Features

* **core:** propagate add operation to m:n owner even if not initialized ([#3273](https://github.com/mikro-orm/mikro-orm/issues/3273)) ([dc9255c](https://github.com/mikro-orm/mikro-orm/commit/dc9255cb4c26291c7e33a7c38da0475fb20f3832))





## [5.2.1](https://github.com/mikro-orm/mikro-orm/compare/v5.2.0...v5.2.1) (2022-06-21)


### Bug Fixes

* **core:** fix reloading version values with custom types on PKs ([ebd7888](https://github.com/mikro-orm/mikro-orm/commit/ebd78882cc910f3cd965ec2299a8b67958d36747)), closes [#3209](https://github.com/mikro-orm/mikro-orm/issues/3209)
* **core:** fix serialization of entities wrapped in POJOs ([af4fadf](https://github.com/mikro-orm/mikro-orm/commit/af4fadffe9fb78341e45c016836be0824aaaac8d)), closes [#3221](https://github.com/mikro-orm/mikro-orm/issues/3221)
* **core:** ignore `undefined` values during options merge ([9e0f559](https://github.com/mikro-orm/mikro-orm/commit/9e0f559c3c265540e89ca6eeafe5a3b836c01fba)), closes [#3234](https://github.com/mikro-orm/mikro-orm/issues/3234)
* **core:** prefer current schema for loading wild card pivot table entities ([f40cafa](https://github.com/mikro-orm/mikro-orm/commit/f40cafa6ec81263ccbd94b9367bff7662333e67c)), closes [#3177](https://github.com/mikro-orm/mikro-orm/issues/3177)
* **mongo:** recreate indexes when they differ ([60fc7f6](https://github.com/mikro-orm/mikro-orm/commit/60fc7f65b52a503abb3ccf7d99766ca4d4ba820c)), closes [#3118](https://github.com/mikro-orm/mikro-orm/issues/3118)
* **mongo:** use `$unset` when property value is `undefined` ([f059811](https://github.com/mikro-orm/mikro-orm/commit/f05981135d984b73b5f8144758ab7055c533d3cc)), closes [#3233](https://github.com/mikro-orm/mikro-orm/issues/3233)
* **mysql:** handle mediumint PKs correctly ([0bbbe5c](https://github.com/mikro-orm/mikro-orm/commit/0bbbe5c7827875a88a199b94add9ae81776dce42)), closes [#3230](https://github.com/mikro-orm/mikro-orm/issues/3230)
* **types:** fix inference of optional PKs ([424e0bb](https://github.com/mikro-orm/mikro-orm/commit/424e0bb5c50248ac2d45da55dd1a451663944d31)), closes [#3230](https://github.com/mikro-orm/mikro-orm/issues/3230)


### Features

* **core:** allow to adjust default type mapping ([ca8ce57](https://github.com/mikro-orm/mikro-orm/commit/ca8ce5721f0d547ceec1cf645443b6ae00deaf09)), closes [#3066](https://github.com/mikro-orm/mikro-orm/issues/3066)


### Performance Improvements

* **core:** allow disabling change tracking on property level ([7d5e32d](https://github.com/mikro-orm/mikro-orm/commit/7d5e32d8eb7ec25ace2336e1bd4da5d97d015c08)), closes [#3019](https://github.com/mikro-orm/mikro-orm/issues/3019)
* **core:** make `Collection.add` on not managed entities much faster ([75adda9](https://github.com/mikro-orm/mikro-orm/commit/75adda9b9a714b7918ec76fb7d5cd50f084cd6ba)), closes [#3211](https://github.com/mikro-orm/mikro-orm/issues/3211)





## [5.2.0](https://github.com/mikro-orm/mikro-orm/compare/v5.1.5...v5.2.0) (2022-06-10)


### Bug Fixes

* **core:** allow changing PK via UoW ([32ab215](https://github.com/mikro-orm/mikro-orm/commit/32ab21583d2718ab874ff71b3f13c9e6a9e5faf0)), closes [#3184](https://github.com/mikro-orm/mikro-orm/issues/3184)
* **core:** ensure correct cached value in `loadCount` ([4471bb8](https://github.com/mikro-orm/mikro-orm/commit/4471bb8b59151e8e450ab8f557a5337862aa88fc))
* **query-builder:** fix calling `qb.count('id', true).getCount()` ([a97324a](https://github.com/mikro-orm/mikro-orm/commit/a97324a2b85dd8463f300004bee82b906a68251d)), closes [#3182](https://github.com/mikro-orm/mikro-orm/issues/3182)
* **query-builder:** fix processing of custom types in explicitly aliased queries ([db137a6](https://github.com/mikro-orm/mikro-orm/commit/db137a6cdbe182363d0e4a743b8b8f915e324b09)), closes [#3172](https://github.com/mikro-orm/mikro-orm/issues/3172)
* **schema:** do not consider autoincrement columns as primary automatically ([088afdb](https://github.com/mikro-orm/mikro-orm/commit/088afdb96ef8fd20a3868c050bb749a4e825fd19)), closes [#3187](https://github.com/mikro-orm/mikro-orm/issues/3187)
* **ts-morph:** use module: 'node16' for reflection ([024d9d9](https://github.com/mikro-orm/mikro-orm/commit/024d9d997728b91c7530280ccf4f49bf154a4330)), closes [#3168](https://github.com/mikro-orm/mikro-orm/issues/3168)
* typing detection with typescript 4.7 node16 ([#3163](https://github.com/mikro-orm/mikro-orm/issues/3163)) ([08322fa](https://github.com/mikro-orm/mikro-orm/commit/08322fa90112534629e4d2327991519e0b3e01c4))


### Features

* **core:** automatically discover target embeddables and relationships ([#3190](https://github.com/mikro-orm/mikro-orm/issues/3190)) ([8624dc5](https://github.com/mikro-orm/mikro-orm/commit/8624dc5228e63cdadf38a13ee29a554d844ef4ac))
* **entity-generator:** allow generating bidirectional relations ([8b93400](https://github.com/mikro-orm/mikro-orm/commit/8b93400f2bc3569375d7316cf5b995fc1c6821c6)), closes [#3181](https://github.com/mikro-orm/mikro-orm/issues/3181)
* **entity-generator:** allow generating identified references ([1fbf5ac](https://github.com/mikro-orm/mikro-orm/commit/1fbf5ac1ab2334c7e7ccbe190ded411a9490431c))
* **knex:** allow reusing existing knex client via `driverOptions` ([c169eda](https://github.com/mikro-orm/mikro-orm/commit/c169eda1907f3af217ed77fecce8df1f20c45872)), closes [#3167](https://github.com/mikro-orm/mikro-orm/issues/3167)
* **schema:** add logging to schema comparator ([f96eaaf](https://github.com/mikro-orm/mikro-orm/commit/f96eaaf52a02c14e5413cbd25267a272bfeee92f))





## [5.1.5](https://github.com/mikro-orm/mikro-orm/compare/v5.1.4...v5.1.5) (2022-05-29)


### Bug Fixes

* **cli:** disable TS mode when we fail to register ts-node ([457d9d3](https://github.com/mikro-orm/mikro-orm/commit/457d9d32d78ed34b254aae3b2b2f29b382e7175e)), closes [#3152](https://github.com/mikro-orm/mikro-orm/issues/3152)
* **core:** assign new embeddable entity only when it is null or undefined ([#3135](https://github.com/mikro-orm/mikro-orm/issues/3135)) ([4f870fb](https://github.com/mikro-orm/mikro-orm/commit/4f870fb4a650ad7a00524424494ea31cd484af60))
* **core:** support TypeScript 4.7 ([06b6e4e](https://github.com/mikro-orm/mikro-orm/commit/06b6e4ead56ce8a8429e707492a1e190291d7f2c))
* **query-builder:** fix aliasing of relations with composite PK ([095e241](https://github.com/mikro-orm/mikro-orm/commit/095e2416026b926edd07da2eb694b31101e873c3)), closes [#3053](https://github.com/mikro-orm/mikro-orm/issues/3053)


### Performance Improvements

* **query-builder:** use distinct counts only when joining to-many relations ([eebe34d](https://github.com/mikro-orm/mikro-orm/commit/eebe34d8a11725c35b9e857f1ff4a1967cc6c1f8)), closes [#3044](https://github.com/mikro-orm/mikro-orm/issues/3044)





## [5.1.4](https://github.com/mikro-orm/mikro-orm/compare/v5.1.3...v5.1.4) (2022-05-19)


### Bug Fixes

* **core:** allow asterisk in `FindOptions.fields` on TS level ([43e1d0b](https://github.com/mikro-orm/mikro-orm/commit/43e1d0b765e3c6346340e6c734af7826d3ab3486)), closes [#3127](https://github.com/mikro-orm/mikro-orm/issues/3127)
* **core:** fix aliasing of formula properties in complex conditions ([#3130](https://github.com/mikro-orm/mikro-orm/issues/3130)) ([071846e](https://github.com/mikro-orm/mikro-orm/commit/071846ee77ae453a3e26a244ea8c2f0966ab6942))
* **core:** improve type of `em.getContext()` ([158f077](https://github.com/mikro-orm/mikro-orm/commit/158f077d1d0fbe4fd0edcf736a2f6a49a336fb14)), closes [#3120](https://github.com/mikro-orm/mikro-orm/issues/3120)
* **core:** improve validation of wrong entity references ([#3085](https://github.com/mikro-orm/mikro-orm/issues/3085)) ([f5de135](https://github.com/mikro-orm/mikro-orm/commit/f5de135b5eff3d0ad1b26de7a2af5925c3ef7f37))
* **core:** wrap relations in `Reference` wrapper when assigning entity instance ([97f1f59](https://github.com/mikro-orm/mikro-orm/commit/97f1f59f29522074b5cd5f86579dc1dd6a1b4c9d)), closes [#3092](https://github.com/mikro-orm/mikro-orm/issues/3092)
* **mongo:** support queries with mongo specific operators on embeddables ([2fb9002](https://github.com/mikro-orm/mikro-orm/commit/2fb900294acef87bc939e0417ec3fd720f806ffd))
* **postgres:** do not try to create schema for migrations when it exists ([d6af811](https://github.com/mikro-orm/mikro-orm/commit/d6af81160b4099436237dc312f7dbb4bbffc4378)), closes [#3106](https://github.com/mikro-orm/mikro-orm/issues/3106)
* **postgres:** fix resolving knex when other version is explicitly installed ([41f5665](https://github.com/mikro-orm/mikro-orm/commit/41f5665bcf234cdccf5a466173b7937acd3c9a1a)), closes [#3129](https://github.com/mikro-orm/mikro-orm/issues/3129)
* **postgres:** ignore schemas prefixed with `crdb_` too ([049fea3](https://github.com/mikro-orm/mikro-orm/commit/049fea3f77063f504a617e32cb9a4e303fbbf0be)), closes [#3021](https://github.com/mikro-orm/mikro-orm/issues/3021)
* **schema:** always ignore PostGIS schemas when diffing ([#3096](https://github.com/mikro-orm/mikro-orm/issues/3096)) ([626e3db](https://github.com/mikro-orm/mikro-orm/commit/626e3dbe1edeb2b43bbe08aa2a025524da65a790))
* **ts-morph:** do not mark properties as enums automatically based on type ([c3923df](https://github.com/mikro-orm/mikro-orm/commit/c3923dffd98d651abef4008d1078b512540b80f0)), closes [#3099](https://github.com/mikro-orm/mikro-orm/issues/3099)


### Features

* **core:** add `strict` option to `em.findOneOrFail()` ([#3088](https://github.com/mikro-orm/mikro-orm/issues/3088)) ([d38242a](https://github.com/mikro-orm/mikro-orm/commit/d38242aba2d669355522fff57e30c10f64427173))
* **postgres:** allow ignoring specified schemas ([3f1d2da](https://github.com/mikro-orm/mikro-orm/commit/3f1d2da742bc1301d4ab89d42be37a694a69edcd))





## [5.1.3](https://github.com/mikro-orm/mikro-orm/compare/v5.1.2...v5.1.3) (2022-04-27)


### Bug Fixes

* **core:** allow replacing target entity in relations with `assign` ([90ec83f](https://github.com/mikro-orm/mikro-orm/commit/90ec83fc01296dc6f3560df00e637b050852b7f2)), closes [#3026](https://github.com/mikro-orm/mikro-orm/issues/3026)
* **core:** do not inline query for JSON properties that match PK names ([e6005d8](https://github.com/mikro-orm/mikro-orm/commit/e6005d838f6faccb56f2082ecf93c23f74cbc08a)), closes [#3054](https://github.com/mikro-orm/mikro-orm/issues/3054)
* **core:** fix serialization when using partial loading for nested relations ([00be9f1](https://github.com/mikro-orm/mikro-orm/commit/00be9f1e0cefad70e70a66859c0466c3fd60fade)), closes [#3011](https://github.com/mikro-orm/mikro-orm/issues/3011)
* **core:** hydrate nullable embedded properties as `null` ([e8490f6](https://github.com/mikro-orm/mikro-orm/commit/e8490f68dae699de99b93616c9a10ba2bf0417f4)), closes [#3063](https://github.com/mikro-orm/mikro-orm/issues/3063)
* **core:** respect mapToPk when expanding properties ([#3031](https://github.com/mikro-orm/mikro-orm/issues/3031)) ([757801e](https://github.com/mikro-orm/mikro-orm/commit/757801e9260b4cc89577b89ddbeec7a428fdb9a0))
* **mongo:** fix ensuring indexes with polymorphic embeddables ([aa5e4d2](https://github.com/mikro-orm/mikro-orm/commit/aa5e4d230f1cf9541d14f1c5a7c5a8b69d1a0dfd)), closes [#3013](https://github.com/mikro-orm/mikro-orm/issues/3013)
* **postgres:** allow using special characters in string arrays ([366da5f](https://github.com/mikro-orm/mikro-orm/commit/366da5f420f2487fbc7d79fb662ec7db0931afc0)), closes [#3037](https://github.com/mikro-orm/mikro-orm/issues/3037)
* **postgres:** ensure schema exists before creating migrations table ([f211813](https://github.com/mikro-orm/mikro-orm/commit/f21181377fd9ff9885e3b0610394d0c7002614bf)), closes [#3039](https://github.com/mikro-orm/mikro-orm/issues/3039)
* **schema:** fix diffing of indexes with too long inferred name ([01ba9ed](https://github.com/mikro-orm/mikro-orm/commit/01ba9edef9b202f324f6e580b0f55161ca927801)), closes [#2932](https://github.com/mikro-orm/mikro-orm/issues/2932)
* **schema:** remove FKs first when trying to `dropSchema` without disabled FKs ([b1b5f55](https://github.com/mikro-orm/mikro-orm/commit/b1b5f553d3710893cdfdcc842e6e367f0b34a621)), closes [#3004](https://github.com/mikro-orm/mikro-orm/issues/3004)
* **seeder:** explicitly flush forks when calling `Seeder.call()` ([c8ece7c](https://github.com/mikro-orm/mikro-orm/commit/c8ece7cd2b1c5b3972e0375d7c941196e6b57031)), closes [#2998](https://github.com/mikro-orm/mikro-orm/issues/2998)
* **seeder:** fix type of Factory methods ([#3064](https://github.com/mikro-orm/mikro-orm/issues/3064)) ([06e88e7](https://github.com/mikro-orm/mikro-orm/commit/06e88e72d3a4393190fe46c8de9578c7f3ff2812))
* **sqlite:** fix reflection of tables with FKs ([389bc0d](https://github.com/mikro-orm/mikro-orm/commit/389bc0ddc69cf9d58c9fecc1440a6bcdfe62af7f)), closes [#2959](https://github.com/mikro-orm/mikro-orm/issues/2959)
* **sqlite:** upgrade knex to v2 + switch back to sqlite3 ([f3e4b9d](https://github.com/mikro-orm/mikro-orm/commit/f3e4b9dd8a29e44510e5549b773205d52475cb72)), closes [#3046](https://github.com/mikro-orm/mikro-orm/issues/3046)


### Features

* **core:** try to fix FK order automatically for custom pivot entities ([cc9e427](https://github.com/mikro-orm/mikro-orm/commit/cc9e4277ac348b16de72eddbf339d2494e1533fb)), closes [#3040](https://github.com/mikro-orm/mikro-orm/issues/3040)
* **core:** validate decorator parameters are used properly ([cb3e1dd](https://github.com/mikro-orm/mikro-orm/commit/cb3e1ddf45b8d8196ca1f61afef223eca06ac0b7)), closes [#3040](https://github.com/mikro-orm/mikro-orm/issues/3040)
* **seeder:** created shared context when calling other seeders ([6fa04ae](https://github.com/mikro-orm/mikro-orm/commit/6fa04ae4d98756544d9215cd62863707158193ba)), closes [#3022](https://github.com/mikro-orm/mikro-orm/issues/3022)


### Performance Improvements

* **core:** do not use contextual EM where we know we are in a fork already ([ba16532](https://github.com/mikro-orm/mikro-orm/commit/ba165328055454ae971fe5c6016e83883566cbc0))





## [5.1.2](https://github.com/mikro-orm/mikro-orm/compare/v5.1.1...v5.1.2) (2022-04-10)


### Bug Fixes

* **core:** allow converting custom types via `em.nativeInsert()` ([#2979](https://github.com/mikro-orm/mikro-orm/issues/2979)) ([8d76852](https://github.com/mikro-orm/mikro-orm/commit/8d7685224eaf6f111807a61e4a1ba3ce39453717))
* **core:** do not clean up UoW before each "flush step" ([3ae732d](https://github.com/mikro-orm/mikro-orm/commit/3ae732d3d27ef842bfa16470fbf2b04860259af2)), closes [#2934](https://github.com/mikro-orm/mikro-orm/issues/2934)
* **core:** do not quote knex.raw() instances returned from custom types ([8a4c836](https://github.com/mikro-orm/mikro-orm/commit/8a4c8367a8af032ff3e4ab00825f5fc5aa605ae8)), closes [#1841](https://github.com/mikro-orm/mikro-orm/issues/1841)
* **core:** fix eager loading of nested embeddable m:1 properties ([4867db9](https://github.com/mikro-orm/mikro-orm/commit/4867db9f60ff25b35503b229845fb06eb02621ee)), closes [#2975](https://github.com/mikro-orm/mikro-orm/issues/2975)
* **core:** fix eager loading when multiple relations target same entity ([21922ce](https://github.com/mikro-orm/mikro-orm/commit/21922ce175cbe0ceb73b9765087976dac159294b)), closes [#2990](https://github.com/mikro-orm/mikro-orm/issues/2990)
* **core:** fix mapping of inserted PKs with custom field names from batch insert ([080d8e0](https://github.com/mikro-orm/mikro-orm/commit/080d8e0249391e437abc371a375ce62e5de0ba93)), closes [#2977](https://github.com/mikro-orm/mikro-orm/issues/2977)
* **core:** never reassign the same entity via `em.assign()` ([cdfbabd](https://github.com/mikro-orm/mikro-orm/commit/cdfbabd5d30d40df061a75b79cc1fc52a6cf6b39)), closes [#2974](https://github.com/mikro-orm/mikro-orm/issues/2974)
* **core:** propagate entity removal in `em.transactional()` to upper context ([6e5166b](https://github.com/mikro-orm/mikro-orm/commit/6e5166b5eb8b89d6c0448c32b7deb46e310d0c58)), closes [#2973](https://github.com/mikro-orm/mikro-orm/issues/2973)
* **core:** respect `connectionType` in populate queries ([fe40a9f](https://github.com/mikro-orm/mikro-orm/commit/fe40a9f5663d5a886e975ca049f41a67da60f569)), closes [#2994](https://github.com/mikro-orm/mikro-orm/issues/2994)
* **core:** support `PopulateHint.INFER` with pagination and joined strategy ([56f8737](https://github.com/mikro-orm/mikro-orm/commit/56f873706132678c0129148a114fa94503f734a8)), closes [#2985](https://github.com/mikro-orm/mikro-orm/issues/2985)
* **core:** use correct path for relations inside embeddables with populate: true ([4735dba](https://github.com/mikro-orm/mikro-orm/commit/4735dba93f2b7f89a6232aa2b27297fa3aa9418a)), closes [#2948](https://github.com/mikro-orm/mikro-orm/issues/2948)
* **postgres:** do not ignore custom PK constraint names ([#2931](https://github.com/mikro-orm/mikro-orm/issues/2931)) ([24bf10e](https://github.com/mikro-orm/mikro-orm/commit/24bf10e668dd2d3b4b6cc4c52ed215fbffcc9d45))
* **postgres:** drop enum constraints only when the column was an enum ([76fef39](https://github.com/mikro-orm/mikro-orm/commit/76fef399ac01ffd22f5b652701e0769ae5161838))
* **postgres:** ensure correct column order in compound index/uniques ([321be79](https://github.com/mikro-orm/mikro-orm/commit/321be7992dd7007425fcf5277f09171639db0e28)), closes [#2932](https://github.com/mikro-orm/mikro-orm/issues/2932)
* **postgres:** fix pagination with order by bool column ([d5476cd](https://github.com/mikro-orm/mikro-orm/commit/d5476cd04b0eca4fb7c98d790013e6532fdd57fc)), closes [#2910](https://github.com/mikro-orm/mikro-orm/issues/2910)
* **postgres:** fix schema diffing on enums with case-sensitive names ([050875b](https://github.com/mikro-orm/mikro-orm/commit/050875b2f3582499440b14cda1cb04dd2883c6b8)), closes [#2938](https://github.com/mikro-orm/mikro-orm/issues/2938) [#2932](https://github.com/mikro-orm/mikro-orm/issues/2932)
* **schema:** do not create FK index for 1:1 properties (they are unique already) ([473795c](https://github.com/mikro-orm/mikro-orm/commit/473795c26f0b54b3997ce4c839a2834ff43290d8)), closes [#2942](https://github.com/mikro-orm/mikro-orm/issues/2942)


### Features

* **mariadb:** implement check constraint support + fix json column diffing ([b513b16](https://github.com/mikro-orm/mikro-orm/commit/b513b1636964a9185f5abfc19b5762a57c5c9006)), closes [#2151](https://github.com/mikro-orm/mikro-orm/issues/2151)
* **schema:** support mysql 8 ([#2961](https://github.com/mikro-orm/mikro-orm/issues/2961)) ([acc960e](https://github.com/mikro-orm/mikro-orm/commit/acc960ebc694c61a959f48e89a9fee5513f6bdfa))





## [5.1.1](https://github.com/mikro-orm/mikro-orm/compare/v5.1.0...v5.1.1) (2022-03-20)


### Bug Fixes

* **core:** fix custom pivot table entities for unidirectional relations ([01bdbf6](https://github.com/mikro-orm/mikro-orm/commit/01bdbf65836b6db1c7353d4dd14032645df3a978))
* **knex:** `order by` with a formula field should not include `as` for sub-queries ([#2929](https://github.com/mikro-orm/mikro-orm/issues/2929)) ([74751fb](https://github.com/mikro-orm/mikro-orm/commit/74751fbb2a14f2b6029df5f07fac99310df75f31))
* **postgres:** allow explicit schema name in `prop.pivotTable` ([1860ff5](https://github.com/mikro-orm/mikro-orm/commit/1860ff5e335b4142e4d7917ac5c4d1c18ba4044d)), closes [#2919](https://github.com/mikro-orm/mikro-orm/issues/2919)
* **postgres:** fix pagination with order by UUID PK ([042626c](https://github.com/mikro-orm/mikro-orm/commit/042626c6aa1c1538ce65fb12db435b088e11e518)), closes [#2910](https://github.com/mikro-orm/mikro-orm/issues/2910)
* **postgres:** respect known schema when loading wild card entity relations ([61d1e85](https://github.com/mikro-orm/mikro-orm/commit/61d1e853db610d46c23d56b0bc9fe03383da005d)), closes [#2909](https://github.com/mikro-orm/mikro-orm/issues/2909)
* **schema:** respect `disableForeignKeys` in schema generator ([f1b8e46](https://github.com/mikro-orm/mikro-orm/commit/f1b8e46af0f9b01c9c2fc1372c588dce98313656)), closes [#2912](https://github.com/mikro-orm/mikro-orm/issues/2912)


### Features

* **core:** validate `em.begin` was called when using `em.commit/rollback` ([67fa076](https://github.com/mikro-orm/mikro-orm/commit/67fa076df1753e9dc433dbc79657b4f240949d8d)), closes [#2918](https://github.com/mikro-orm/mikro-orm/issues/2918)





## [5.1.0](https://github.com/mikro-orm/mikro-orm/compare/v5.0.5...v5.1.0) (2022-03-13)


### Bug Fixes

* **core:** do not alias JSON conditions on update/delete queries ([5c0674e](https://github.com/mikro-orm/mikro-orm/commit/5c0674e61d97f9b143b48ae5314e5e7d1eeb4529)), closes [#2839](https://github.com/mikro-orm/mikro-orm/issues/2839)
* **core:** ensure all entities from inner context are merged to the upper one ([7b3a6b4](https://github.com/mikro-orm/mikro-orm/commit/7b3a6b4fb2ea2850959160cb9462c1992f1bd7bd)), closes [#2882](https://github.com/mikro-orm/mikro-orm/issues/2882)
* **core:** fix object key utilities for null prototype objects ([#2847](https://github.com/mikro-orm/mikro-orm/issues/2847)) ([b2cf01e](https://github.com/mikro-orm/mikro-orm/commit/b2cf01ee8b3f00273a8a8af88f56e7af97f02cc8)), closes [#2846](https://github.com/mikro-orm/mikro-orm/issues/2846)
* **core:** fix ordering by complex composite PKs ([dde11d3](https://github.com/mikro-orm/mikro-orm/commit/dde11d3b2fdd62df28f57c6410e47e14a087ecf3)), closes [#2886](https://github.com/mikro-orm/mikro-orm/issues/2886)
* **core:** fix strict type for `orderBy` when entity has `length` property ([ef45871](https://github.com/mikro-orm/mikro-orm/commit/ef4587143d614d71c16f7576c04ed6d74b77fa80)), closes [#2829](https://github.com/mikro-orm/mikro-orm/issues/2829)
* **core:** type global `entityRepository` option weakly ([3faf8bc](https://github.com/mikro-orm/mikro-orm/commit/3faf8bcea57a7e32886ce67cae94321e873b1f9a))
* **knex:** `order by` with a formula field should not include `as` ([#2848](https://github.com/mikro-orm/mikro-orm/issues/2848)) ([09e8bfa](https://github.com/mikro-orm/mikro-orm/commit/09e8bfa036962af13449d5e164ce6a983aa48094))
* **knex:** fully qualify sub-query order-by fields ([#2835](https://github.com/mikro-orm/mikro-orm/issues/2835)) ([f74dc73](https://github.com/mikro-orm/mikro-orm/commit/f74dc73ef8aa0c256b30811aeb3c2269a8a94aa1))
* **mysql:** mark FK columns as unsigned for mixed composite PKs ([67806cb](https://github.com/mikro-orm/mikro-orm/commit/67806cb8ff79ae312295e615533ebec399823579)), closes [#2844](https://github.com/mikro-orm/mikro-orm/issues/2844)
* **postgres:** respect schema name in migration storage ([fbf9bfa](https://github.com/mikro-orm/mikro-orm/commit/fbf9bfa3aad21a4175dea91cd1a6c9742541cbc6)), closes [#2828](https://github.com/mikro-orm/mikro-orm/issues/2828)


### Features

* **core:** allow better control over connection type when using read-replicas ([#2896](https://github.com/mikro-orm/mikro-orm/issues/2896)) ([e40ae2d](https://github.com/mikro-orm/mikro-orm/commit/e40ae2d65abe3d49435356cf79068de5c3d73bd1))
* **core:** allow specifying custom pivot table entity ([#2901](https://github.com/mikro-orm/mikro-orm/issues/2901)) ([8237d16](https://github.com/mikro-orm/mikro-orm/commit/8237d168479c5a61af28cf1a51fcd52f23079179))
* **core:** allow using hooks for interface entities ([#2895](https://github.com/mikro-orm/mikro-orm/issues/2895)) ([aee99b1](https://github.com/mikro-orm/mikro-orm/commit/aee99b1a7ecf392ed4233c2ac5bbc365dfd278c1))
* **core:** enable `QueryFlag.PAGINATE` automatically for `em.find()` ([ccb4223](https://github.com/mikro-orm/mikro-orm/commit/ccb4223c2a6ea39103fa9b82ccee8f0b3a9e4f1e)), closes [#2867](https://github.com/mikro-orm/mikro-orm/issues/2867)
* **core:** map check constraint failures to specific error type ([ebcbdff](https://github.com/mikro-orm/mikro-orm/commit/ebcbdfff43cdc4069fc1c70de516493782619123)), closes [#2836](https://github.com/mikro-orm/mikro-orm/issues/2836)





## [5.0.5](https://github.com/mikro-orm/mikro-orm/compare/v5.0.4...v5.0.5) (2022-02-27)


### Bug Fixes

* **core:** fix auto-joining multiple 1:1 properties ([0566e74](https://github.com/mikro-orm/mikro-orm/commit/0566e74b9587f28318bfbef384cb7ead8203aed9)), closes [#2821](https://github.com/mikro-orm/mikro-orm/issues/2821)
* **core:** respect `orphanRemoval` in 1:1 relations ([#2816](https://github.com/mikro-orm/mikro-orm/issues/2816)) ([55ff07b](https://github.com/mikro-orm/mikro-orm/commit/55ff07be3f781d2c6a788a463d26dec38570509c))
* **knex:** respect explicit transaction in `em.count()` ([#2818](https://github.com/mikro-orm/mikro-orm/issues/2818)) ([2d26a63](https://github.com/mikro-orm/mikro-orm/commit/2d26a631ebcc2bb1d1315f40f95594dca0abe9fc))
* **migrations:** ensure executedAt is a `Date` when listing executed migrations ([c8753ee](https://github.com/mikro-orm/mikro-orm/commit/c8753eec7b1130bf084d04ce32f9fe23aced7e21)), closes [#2817](https://github.com/mikro-orm/mikro-orm/issues/2817)
* **query-builder:** use paginate flag automatically based on to-many joins ([db9963f](https://github.com/mikro-orm/mikro-orm/commit/db9963fff8ceb980354b328f2d59353b9177aef3)), closes [#2823](https://github.com/mikro-orm/mikro-orm/issues/2823)





## [5.0.4](https://github.com/mikro-orm/mikro-orm/compare/v5.0.3...v5.0.4) (2022-02-22)


### Bug Fixes

* **core:** always create new entities as initialized ([bbb30c5](https://github.com/mikro-orm/mikro-orm/commit/bbb30c5bfb5fbda0b0d7464abd64b07d4166c58d))
* **core:** fix mapping default values of relation properties ([bc57ed0](https://github.com/mikro-orm/mikro-orm/commit/bc57ed0e2d0e5a2f92e4ddaa5cdd77ff88195a85))
* **core:** fix propagation of FK as PK with not flushed entity ([25be857](https://github.com/mikro-orm/mikro-orm/commit/25be857354999626abdf17c386a95559d37b3b56)), closes [#2810](https://github.com/mikro-orm/mikro-orm/issues/2810)
* **core:** fix unsetting identity of orphans (1:1 with orphan removal) ([91e7315](https://github.com/mikro-orm/mikro-orm/commit/91e7315f86f6e31f7ff30589dac82882a9f09783)), closes [#2806](https://github.com/mikro-orm/mikro-orm/issues/2806)
* **core:** respect schema from config when adding new entities to context ([7a6b6e2](https://github.com/mikro-orm/mikro-orm/commit/7a6b6e2f130527909887643765c0c051f57a052a))
* **core:** respect load strategy specified in property definition ([1a6b4b2](https://github.com/mikro-orm/mikro-orm/commit/1a6b4b2c7cc902c32aeff2d99a5dd666b221089e)), closes [#2803](https://github.com/mikro-orm/mikro-orm/issues/2803)
* **entity-generator:** fix property names for columns with dashes ([#2813](https://github.com/mikro-orm/mikro-orm/issues/2813)) ([c920d5f](https://github.com/mikro-orm/mikro-orm/commit/c920d5f1e025d1602d04f6d339f2e3f697049035))
* **schema:** escape table/column comments ([fff1581](https://github.com/mikro-orm/mikro-orm/commit/fff1581d7ff8f2ab5014e57d14c3938e120eb272)), closes [#2805](https://github.com/mikro-orm/mikro-orm/issues/2805)





## [5.0.3](https://github.com/mikro-orm/mikro-orm/compare/v5.0.2...v5.0.3) (2022-02-20)


### Bug Fixes

* **core:** do not trigger global context validation from repositories ([f651865](https://github.com/mikro-orm/mikro-orm/commit/f651865a3adab17a3025e76dc094b04b1f004181)), closes [#2778](https://github.com/mikro-orm/mikro-orm/issues/2778)
* **core:** fix processing of `onUpdate` properties ([9cf454e](https://github.com/mikro-orm/mikro-orm/commit/9cf454ef8a91239e00fad27d41d00b18c8f18263)), closes [#2781](https://github.com/mikro-orm/mikro-orm/issues/2781)
* **core:** fix processing of multiple `onUpdate` properties on one entity ([4f0e4cc](https://github.com/mikro-orm/mikro-orm/commit/4f0e4cc959269a8485684d18e156795372a9bd37)), closes [#2784](https://github.com/mikro-orm/mikro-orm/issues/2784)
* **core:** hydrate not-null embeddable prop even with all null values ([09aee05](https://github.com/mikro-orm/mikro-orm/commit/09aee05105c2da231a18afaf639285e74da62a3a)), closes [#2774](https://github.com/mikro-orm/mikro-orm/issues/2774)
* **core:** register entity to identity map as early as possible ([d8f3613](https://github.com/mikro-orm/mikro-orm/commit/d8f3613402ca51d02f74a3f8af4dae63ffdfcd60)), closes [#2777](https://github.com/mikro-orm/mikro-orm/issues/2777)
* **core:** respect `onDelete: cascade` when propagating removal ([f1e8578](https://github.com/mikro-orm/mikro-orm/commit/f1e85787703a93d33ff47bdd155afc8f0b3f6777)), closes [#2703](https://github.com/mikro-orm/mikro-orm/issues/2703)
* **core:** revert to `require()` when getting ORM version to fix webpack support ([6cfb526](https://github.com/mikro-orm/mikro-orm/commit/6cfb5269696a9c0991198b238667c40f0dae2250)), closes [#2799](https://github.com/mikro-orm/mikro-orm/issues/2799)
* **migrations:** generate snapshot too when using `--initial` ([4857be7](https://github.com/mikro-orm/mikro-orm/commit/4857be73d5f21b7152dcf2e1acd31327d600d37f)), closes [#2800](https://github.com/mikro-orm/mikro-orm/issues/2800)
* **postgres:** consider int8 as numeric when inferring autoincrement value ([64bc99d](https://github.com/mikro-orm/mikro-orm/commit/64bc99d3ddb2293dbf4a3cb70aa22e16ac813b2d)), closes [#2791](https://github.com/mikro-orm/mikro-orm/issues/2791)
* **sqlite:** respect `autoincrement: false` in schema diffing ([b39b6ad](https://github.com/mikro-orm/mikro-orm/commit/b39b6ada0e276a21c3089558a996092174b546fc)), closes [#2800](https://github.com/mikro-orm/mikro-orm/issues/2800)
* **typing:** fix populate hints on collections where both type args are provided ([e39ef5b](https://github.com/mikro-orm/mikro-orm/commit/e39ef5b9acdb5f052d9e4f0d3d6c04af5f43eefb)), closes [#2771](https://github.com/mikro-orm/mikro-orm/issues/2771)


### Features

* add better-sqlite driver ([#2792](https://github.com/mikro-orm/mikro-orm/issues/2792)) ([1b39d66](https://github.com/mikro-orm/mikro-orm/commit/1b39d6687fc2db64e85a45f6a964cf1776a374aa))
* **core:** add `connect` config option ([8aaad33](https://github.com/mikro-orm/mikro-orm/commit/8aaad33a6ea8008450ccb8847237510400e00b94))
* **core:** add `SchemaGenerator.clearDatabase()` ([ecad9c6](https://github.com/mikro-orm/mikro-orm/commit/ecad9c68e8013350bef75b402d6f3c526389765b)), closes [#2220](https://github.com/mikro-orm/mikro-orm/issues/2220)
* **core:** add populate option to `Reference.load` and `Collection.loadItems` ([1527c1a](https://github.com/mikro-orm/mikro-orm/commit/1527c1a1c2ec7034f6deabf4f37134562aa59a3c)), closes [#2796](https://github.com/mikro-orm/mikro-orm/issues/2796)





## [5.0.2](https://github.com/mikro-orm/mikro-orm/compare/v5.0.1...v5.0.2) (2022-02-16)


### Bug Fixes

* **core:** allow passing entity instance in `repo.nativeInsert()` ([791c009](https://github.com/mikro-orm/mikro-orm/commit/791c009e4dadc99137b6337c22d00a73d52087f9))
* **core:** do not ignore schema name from config in `em.getReference()` ([58680fc](https://github.com/mikro-orm/mikro-orm/commit/58680fc28a672abdfeff2636bfbecbfdef500e7d))
* **core:** do not ignore schema name in batch queries ([b47393e](https://github.com/mikro-orm/mikro-orm/commit/b47393e30eb495b81d124c523b00cb4620593ff0))
* **core:** do not ignore schema name in collection updates ([d688dc1](https://github.com/mikro-orm/mikro-orm/commit/d688dc19270277370f129f67e4347f2139a9313e))
* **core:** do not ignore value from database even if we only have a getter ([35103b3](https://github.com/mikro-orm/mikro-orm/commit/35103b335727a19bc12f95b3cc5918058917722f)), closes [#2760](https://github.com/mikro-orm/mikro-orm/issues/2760)
* **core:** respect global schema ([b569686](https://github.com/mikro-orm/mikro-orm/commit/b569686af7746551bd8779d694fa11035b80a736))
* **postgres:** do not ignore custom PK constraint names ([3201ef7](https://github.com/mikro-orm/mikro-orm/commit/3201ef7b2b2f4ea745f946da0966da9f94fd2cc8)), closes [#2762](https://github.com/mikro-orm/mikro-orm/issues/2762)
* **seeder:** declare missing dependency on globby ([0599032](https://github.com/mikro-orm/mikro-orm/commit/05990328ccad8b0e8a37b0eb323a89d1df876976))
* **typing:** remove overloads for `em.nativeInsert()` ([e21d470](https://github.com/mikro-orm/mikro-orm/commit/e21d47013b2ece6768caebc813c869e1cf2a35f2))





## [5.0.1](https://github.com/mikro-orm/mikro-orm/compare/v5.0.0...v5.0.1) (2022-02-13)


### Bug Fixes

* **core:** allow cloning QB with raw conditions ([04d9d88](https://github.com/mikro-orm/mikro-orm/commit/04d9d885492e845bb25c33a3c9ff3a2b9d448d38)), closes [#2748](https://github.com/mikro-orm/mikro-orm/issues/2748)
* **core:** allow using 0 as PK ([a2e423c](https://github.com/mikro-orm/mikro-orm/commit/a2e423c5e7006f4869e87b842f646f502ab3846b)), closes [#2729](https://github.com/mikro-orm/mikro-orm/issues/2729)
* **core:** do not propagate removal to FK as PK ([a0a19c2](https://github.com/mikro-orm/mikro-orm/commit/a0a19c22604586c1f3256aba7759c3204e1f02b0)), closes [#2723](https://github.com/mikro-orm/mikro-orm/issues/2723)
* **core:** fix support for complex composite (nested) PKs ([a7fc7a1](https://github.com/mikro-orm/mikro-orm/commit/a7fc7a19125e43a8cc9edca8cb8e50e5d54b58b1)), closes [#2647](https://github.com/mikro-orm/mikro-orm/issues/2647)
* **core:** ignore ORM packages where we failed to extract version ([b1627c5](https://github.com/mikro-orm/mikro-orm/commit/b1627c502949ef73530dd0c20a829f0bdc5de2fc)), closes [#2732](https://github.com/mikro-orm/mikro-orm/issues/2732)
* **core:** respect `null` in `Loaded` type ([72385b3](https://github.com/mikro-orm/mikro-orm/commit/72385b3d752e07a7c17ba4f329018de2b16fbfbf)), closes [#2750](https://github.com/mikro-orm/mikro-orm/issues/2750)
* **core:** return entity type from `em.create()` instead of `New<T>` ([8ff277d](https://github.com/mikro-orm/mikro-orm/commit/8ff277dbf5ea5919445c318bbb74c2c823b53fc4)), closes [#2727](https://github.com/mikro-orm/mikro-orm/issues/2727)
* **core:** support special characters in `clientUrl` ([43e28b8](https://github.com/mikro-orm/mikro-orm/commit/43e28b8739f4e60814328d99129943c8a3975082)), closes [#2730](https://github.com/mikro-orm/mikro-orm/issues/2730)
* **core:** use `createRequire` instead of dynamic import for JSON files ([f567d2d](https://github.com/mikro-orm/mikro-orm/commit/f567d2d073854163e6de8bddbf8e1a256a6fcaed)), closes [#2738](https://github.com/mikro-orm/mikro-orm/issues/2738)
* **embeddables:** fix loading inline embeddables with joined strategy ([adaa5c6](https://github.com/mikro-orm/mikro-orm/commit/adaa5c648f5f7466aa149a7cee02f0d83abe032e)), closes [#2717](https://github.com/mikro-orm/mikro-orm/issues/2717)
* **esm:** fix getting ORM version on windows with ESM ([eb3a1be](https://github.com/mikro-orm/mikro-orm/commit/eb3a1be5d777252685e401c978a28c86a60c8bde))
* **mongo:** fix caching populated results in mongo ([42ea5be](https://github.com/mikro-orm/mikro-orm/commit/42ea5be05677c85315ea65ac2e47f82d9de03754)), closes [#2754](https://github.com/mikro-orm/mikro-orm/issues/2754)
* **query-builder:** respect explicit entity schema ([717aa5e](https://github.com/mikro-orm/mikro-orm/commit/717aa5e823e02c4d0ee6d7ab7afc8afa28887433)), closes [#2740](https://github.com/mikro-orm/mikro-orm/issues/2740)
* **schema:** fix explicit schema name support ([#2752](https://github.com/mikro-orm/mikro-orm/issues/2752)) ([68631ea](https://github.com/mikro-orm/mikro-orm/commit/68631ea786e40aecd8ffc31baead9a23699874b7))
* **seeder:** fix Factory type for entity with constructor params ([#2745](https://github.com/mikro-orm/mikro-orm/issues/2745)) ([8b7b977](https://github.com/mikro-orm/mikro-orm/commit/8b7b97729935d9fe35f8b57cd9e64dddc8fa86e6))
* **typing:** exclude symbols and functions from `FilterQuery` ([1d24eb8](https://github.com/mikro-orm/mikro-orm/commit/1d24eb87b2e833cd9ab86f2859fc7fee0db3e378)), closes [#2742](https://github.com/mikro-orm/mikro-orm/issues/2742)


### Features

* **core:** add `getContext` parameter to `@UseRequestContext()` ([9516b48](https://github.com/mikro-orm/mikro-orm/commit/9516b48525929d3bbef1794b25fa862048c589f7)), closes [#2721](https://github.com/mikro-orm/mikro-orm/issues/2721)
* **query-builder:** allow autocomplete on `qb.orderBy()` ([fdf03c3](https://github.com/mikro-orm/mikro-orm/commit/fdf03c38322f79e0b41181b834db903d5138124d)), closes [#2747](https://github.com/mikro-orm/mikro-orm/issues/2747)
* **schema:** ensure database when calling `refreshDatabase()` ([7ce12d6](https://github.com/mikro-orm/mikro-orm/commit/7ce12d6f54845d169c769084d90ec82a1ab15c35))
* **seeder:** refactor seeder to support running compiled files ([#2751](https://github.com/mikro-orm/mikro-orm/issues/2751)) ([8d9c4c0](https://github.com/mikro-orm/mikro-orm/commit/8d9c4c0454d06920cd59647f1f2ea4070ea2bd5a)), closes [#2728](https://github.com/mikro-orm/mikro-orm/issues/2728)





## [5.0.0](https://github.com/mikro-orm/mikro-orm/compare/v4.5.10...v5.0.0) (2022-02-06)

### Bug Fixes

* **assign:** do not convert FK to entity when assigning to `mapToPK` property ([b14c8fb](https://github.com/mikro-orm/mikro-orm/commit/b14c8fbacfb3cf9e6b1991f268b73cd193890190)), closes [#2337](https://github.com/mikro-orm/mikro-orm/issues/2337)
* **cli:** validate configuration in CLI cache commands ([#2146](https://github.com/mikro-orm/mikro-orm/issues/2146)) ([544583b](https://github.com/mikro-orm/mikro-orm/commit/544583b3158ff408eab3982b63585adc9a637b5a)), closes [#2145](https://github.com/mikro-orm/mikro-orm/issues/2145)
* **core**: allow calling `em.create()` with reference wrapper ([c069960](https://github.com/mikro-orm/mikro-orm/commit/c069960))
* **core**: allow empty strings in postgres arrays ([#2680](https://github.com/mikro-orm/mikro-orm/issues/2680)) ([5a33722](https://github.com/mikro-orm/mikro-orm/commit/5a33722))
* **core**: allow using MongoNamingStrategy with SQL drivers ([c38c66c](https://github.com/mikro-orm/mikro-orm/commit/c38c66c))
* **core**: fix pivot tables for wild card schema entities ([623dc91](https://github.com/mikro-orm/mikro-orm/commit/623dc91))
* **core**: fix populating entities with wildcard schema ([98d0bfb](https://github.com/mikro-orm/mikro-orm/commit/98d0bfb))
* **core**: fix support for nested composite PKs ([14dcff8](https://github.com/mikro-orm/mikro-orm/commit/14dcff8))
* **core**: handle `file://` urls in normalizePath ([#2697](https://github.com/mikro-orm/mikro-orm/issues/2697)) ([127b0ae](https://github.com/mikro-orm/mikro-orm/commit/127b0ae))
* **core**: respect request context when creating QB ([a2b7b84](https://github.com/mikro-orm/mikro-orm/commit/a2b7b84))
* **core**: respect specified schema when populating (select-in) ([#2676](https://github.com/mikro-orm/mikro-orm/issues/2676)) ([21a1be0](https://github.com/mikro-orm/mikro-orm/commit/21a1be0))
* **core:** allow non-standard property names (hyphens, spaces, ...) ([cc68230](https://github.com/mikro-orm/mikro-orm/commit/cc682305b44bd4ef886e7a744f8f4b1d69d090ff)), closes [#1958](https://github.com/mikro-orm/mikro-orm/issues/1958)
* **core:** allow propagation to multiple matching inverse sides ([cf7d538](https://github.com/mikro-orm/mikro-orm/commit/cf7d5387a26016b78c11a54d96686eea7ae7b73f)), closes [#2371](https://github.com/mikro-orm/mikro-orm/issues/2371)
* **core:** consider objects without prototype as POJO ([b49807f](https://github.com/mikro-orm/mikro-orm/commit/b49807f181365367ecdb25c85bddabe8e2ca3c5a)), closes [#2274](https://github.com/mikro-orm/mikro-orm/issues/2274)
* **core:** declare peer dependencies on driver packages ([1873e8c](https://github.com/mikro-orm/mikro-orm/commit/1873e8c4b9b5b9cb5979604f529ddd0cc6717042)), closes [#2110](https://github.com/mikro-orm/mikro-orm/issues/2110)
* **core:** detect ts-jest usage ([94acc18](https://github.com/mikro-orm/mikro-orm/commit/94acc187b01950124ce8a54eadd3e8cee144e35a))
* **core:** do not check stack trace when detecting ts-node ([06cca85](https://github.com/mikro-orm/mikro-orm/commit/06cca8542677691eaf35f8b037151050c93d2bbc))
* **core:** do not override existing values via `prop.onCreate` ([fb67ea6](https://github.com/mikro-orm/mikro-orm/commit/fb67ea6c984302273df9915811aff7dcba795ff7))
* **core:** do not propagate `mapToPk` properties ([b93c59e](https://github.com/mikro-orm/mikro-orm/commit/b93c59ec8224ceb9f5070e3fa722a1b32fb39577))
* **core:** fix conversion of custom type PKs in some cases ([28e83ef](https://github.com/mikro-orm/mikro-orm/commit/28e83ef9364293fa450877b79401aac18ade6ed7)), closes [#1263](https://github.com/mikro-orm/mikro-orm/issues/1263)
* **core:** fix nested query with fk as pk ([#2650](https://github.com/mikro-orm/mikro-orm/issues/2650)) ([cc54ff9](https://github.com/mikro-orm/mikro-orm/commit/cc54ff94e6c3bc79fd6fb67b169df7489cd1405c)), closes [#2648](https://github.com/mikro-orm/mikro-orm/issues/2648)
* **core:** fix ordering by pivot table with explicit schema name ([eb1f9bb](https://github.com/mikro-orm/mikro-orm/commit/eb1f9bb1b10beedfbd5bf4b27aabe485e68e1dc9)), closes [#2621](https://github.com/mikro-orm/mikro-orm/issues/2621)
* **core:** fix propagation of locking option with select-in population ([f3990d0](https://github.com/mikro-orm/mikro-orm/commit/f3990d0e6eabd40434bbf8d5259519a99423e514)), closes [#1670](https://github.com/mikro-orm/mikro-orm/issues/1670)
* **core:** improve partial loading of 1:m relations ([3ddde1e](https://github.com/mikro-orm/mikro-orm/commit/3ddde1e9a5e31c245da44ebaa96332ee61ef0c61)), closes [#2651](https://github.com/mikro-orm/mikro-orm/issues/2651)
* **core:** issue early delete queries for recreating unique properties ([decfd10](https://github.com/mikro-orm/mikro-orm/commit/decfd10721958db51752e59c1827c6ad2e29ab55)), closes [#2273](https://github.com/mikro-orm/mikro-orm/issues/2273)
* **core:** propagate `em.remove()` to 1:m collections ([c23c39c](https://github.com/mikro-orm/mikro-orm/commit/c23c39cf70a3f417a6537a2941db87b89b6d78db)), closes [#2395](https://github.com/mikro-orm/mikro-orm/issues/2395)
* **core:** propagate `em.remove()` to m:1 properties of 1:m relations ([e6fa2f7](https://github.com/mikro-orm/mikro-orm/commit/e6fa2f7841b4508406d3a36caec31f63b2aaa4bf)), closes [#2636](https://github.com/mikro-orm/mikro-orm/issues/2636)
* **core:** reload default values after flush in mysql/sqlite ([d57a6a9](https://github.com/mikro-orm/mikro-orm/commit/d57a6a9a4583c4771777bd60ad914647cad8cdb0)), closes [#2581](https://github.com/mikro-orm/mikro-orm/issues/2581)
* **core:** respect read replica options ([#2152](https://github.com/mikro-orm/mikro-orm/issues/2152)) ([9ec668d](https://github.com/mikro-orm/mikro-orm/commit/9ec668d201d9017359812d8bebcfc063aac60f55)), closes [#1963](https://github.com/mikro-orm/mikro-orm/issues/1963)
* **core:** rework orphan removal and cascading ([#2532](https://github.com/mikro-orm/mikro-orm/issues/2532)) ([eb3ea4a](https://github.com/mikro-orm/mikro-orm/commit/eb3ea4a5c187706ea745cb160d2078d57a975e53))
* **core:** save collection snapshots recursively after flush ([3f5ba2f](https://github.com/mikro-orm/mikro-orm/commit/3f5ba2fb27695da6731d6f79937c849aa0137b8d)), closes [#2410](https://github.com/mikro-orm/mikro-orm/issues/2410) [#2411](https://github.com/mikro-orm/mikro-orm/issues/2411)
* **core:** schedule orphan removal on 1:1 inverse sides when relation nulled ([a904fe8](https://github.com/mikro-orm/mikro-orm/commit/a904fe841f15334ed79fdb41d63af0036c7e628d)), closes [#2273](https://github.com/mikro-orm/mikro-orm/issues/2273)
* **core:** support loading lazy scalar properties via `em.populate()` ([c20fe88](https://github.com/mikro-orm/mikro-orm/commit/c20fe883268ecd844d31818dd59cf0cf24b16d2b)), closes [#1479](https://github.com/mikro-orm/mikro-orm/issues/1479)
* **core:** sync `MigrateOptions` type in core with migrations package ([#2259](https://github.com/mikro-orm/mikro-orm/issues/2259)) ([d4b8c2c](https://github.com/mikro-orm/mikro-orm/commit/d4b8c2ca07fda96c0935b595fabd7c19ceed904f))
* **core:** truly load the whole entity graph when `populate: true` ([3c21663](https://github.com/mikro-orm/mikro-orm/commit/3c216638f2f472bffd90a41dea69e1db2ecfe23d)), closes [#1134](https://github.com/mikro-orm/mikro-orm/issues/1134)
* **core:** use clean internal identity map with `disableIdentityMap` ([0677d74](https://github.com/mikro-orm/mikro-orm/commit/0677d74664e975c0b16afb1b90da260e9d7df1a3)), closes [#1307](https://github.com/mikro-orm/mikro-orm/issues/1307)
* **embeddables:** order of discovery of embeddables should not matter ([d955b29](https://github.com/mikro-orm/mikro-orm/commit/d955b29913906a23ecc767c41c42292271fe7a8d)), closes [#2149](https://github.com/mikro-orm/mikro-orm/issues/2149)
* **knex:** quote version column ([#2402](https://github.com/mikro-orm/mikro-orm/issues/2402)) ([5bbbd15](https://github.com/mikro-orm/mikro-orm/commit/5bbbd159375c273743e2e3d6bc5233d2eb8b8f1c)), closes [#2401](https://github.com/mikro-orm/mikro-orm/issues/2401)
* **migrations**: clear the migrations table in `migration:fresh` ([63eb4e6](https://github.com/mikro-orm/mikro-orm/commit/63eb4e6))
* **migrations**: respect `baseDir` and allow absolute paths for sqlite `dbName` ([36a3ae5](https://github.com/mikro-orm/mikro-orm/commit/36a3ae5))
* **postgres:** allow type casting in nested conditions ([bbd0eb4](https://github.com/mikro-orm/mikro-orm/commit/bbd0eb42f530105d27752c7b713a1fdf7b505ae7)), closes [#2227](https://github.com/mikro-orm/mikro-orm/issues/2227)
* **postgres:** fix runtime support for native pg enum arrays ([#2584](https://github.com/mikro-orm/mikro-orm/issues/2584)) ([fcdb9b0](https://github.com/mikro-orm/mikro-orm/commit/fcdb9b02b2d2f85f858ec64d8590e8d984a85f08))
* **postgres:** limit index names to 64 characters ([48c105a](https://github.com/mikro-orm/mikro-orm/commit/48c105a1d5705a0ec42b3a017790ab8537ec6114)), closes [#1915](https://github.com/mikro-orm/mikro-orm/issues/1915)
* **postgres:** support comparing array columns via `$eq` ([6eb320e](https://github.com/mikro-orm/mikro-orm/commit/6eb320e233633af7c9b26219393e2caa816fd59f)), closes [#2462](https://github.com/mikro-orm/mikro-orm/issues/2462)
* **query-builder**: fix mapping of formula properties ([2607266](https://github.com/mikro-orm/mikro-orm/commit/2607266))
* **query-builder**: respect `0` as limit ([#2700](https://github.com/mikro-orm/mikro-orm/issues/2700)) ([3f284ed](https://github.com/mikro-orm/mikro-orm/commit/3f284ed))
* **query-builder:** fix nested ordered pagination ([#2351](https://github.com/mikro-orm/mikro-orm/issues/2351)) ([c5a5c6b](https://github.com/mikro-orm/mikro-orm/commit/c5a5c6b1a49bae334d6e061ae06ffd8c5496b161))
* **query-builder:** support joining same property multiple times ([b62fb05](https://github.com/mikro-orm/mikro-orm/commit/b62fb0533d8e845d3b8db31bafde8ad44c51f2dc)), closes [#2602](https://github.com/mikro-orm/mikro-orm/issues/2602)
* **query-builder:** translate field names in `qb.merge()` ([5aead23](https://github.com/mikro-orm/mikro-orm/commit/5aead23e547027bf97f91b2111f5345aa8590135)), closes [#2177](https://github.com/mikro-orm/mikro-orm/issues/2177)
* **query-builder:** validate missing `onConflict` calls ([30392bc](https://github.com/mikro-orm/mikro-orm/commit/30392bcdce9d2d5b585fd7aa2d01f87a2d25d4a2)), closes [#1803](https://github.com/mikro-orm/mikro-orm/issues/1803)
* **schema**: do not ignore entity level indexes with just expression ([0ee9c4d](https://github.com/mikro-orm/mikro-orm/commit/0ee9c4d))
* **schema:** improve diffing of default values for strings and dates ([d4ac638](https://github.com/mikro-orm/mikro-orm/commit/d4ac6385aa84208732f144e6bd9f68e8cf5c6697)), closes [#2385](https://github.com/mikro-orm/mikro-orm/issues/2385)
* **seeder**: fork EM in the seeder manager so we don't use global context ([022a1cc](https://github.com/mikro-orm/mikro-orm/commit/022a1cc))
* **sql**: split `$and` branches when auto joining to-many relations ([70c795a](https://github.com/mikro-orm/mikro-orm/commit/70c795a))
* **sti:** allow m:n relations between two STI entities ([6c797e9](https://github.com/mikro-orm/mikro-orm/commit/6c797e9e8f578bbcd77bdd1220e7b07e3d4d46e8)), closes [#2246](https://github.com/mikro-orm/mikro-orm/issues/2246)
* **ts-morph:** fix validation of embedded polymorphic arrays ([b6a068a](https://github.com/mikro-orm/mikro-orm/commit/b6a068ae16c5bb9355c7544b7480e89923fa6560))
* **types**: fix populate type hints for nullable properties ([bc1bf76](https://github.com/mikro-orm/mikro-orm/commit/bc1bf76))
* **validation:** throw when calling `qb.update/delete()` after `qb.where()` ([96893e0](https://github.com/mikro-orm/mikro-orm/commit/96893e01d0f7044f878e8dbe3d355ba11132eafe)), closes [#2390](https://github.com/mikro-orm/mikro-orm/issues/2390)


### Features

* **cli**: validate CLI package is installed locally ([8952149](https://github.com/mikro-orm/mikro-orm/commit/8952149))
* **cli:** add `database:create` command ([#1778](https://github.com/mikro-orm/mikro-orm/issues/1778)) ([7e9d97d](https://github.com/mikro-orm/mikro-orm/commit/7e9d97d06c7f07db93a3b033909bda21594e7ac6)), closes [#1757](https://github.com/mikro-orm/mikro-orm/issues/1757)
* **cli:** allow exporting async functions from CLI config ([912728d](https://github.com/mikro-orm/mikro-orm/commit/912728d491be22aee7e893bbd854d0722b9e9f7b))
* **cli:** improve loading of CLI settings from package.json ([03f9ddd](https://github.com/mikro-orm/mikro-orm/commit/03f9dddcc748ee322adcf2886a05ef0605b36d95)), closes [#545](https://github.com/mikro-orm/mikro-orm/issues/545)
* **cli:** only warn with `useTsNode: true` without ts-node available ([5aff134](https://github.com/mikro-orm/mikro-orm/commit/5aff134d6c2a2be7093a465de68a33b41829cc0a)), closes [#1957](https://github.com/mikro-orm/mikro-orm/issues/1957)
* **core**: add `em.clearCache(key)` method ([1ccfad8](https://github.com/mikro-orm/mikro-orm/commit/1ccfad8))
* **core**: add `persistOnCreate` option and enable it for seeder ([f0fec1b](https://github.com/mikro-orm/mikro-orm/commit/f0fec1b))
* **core**: add custom table check constraint support for postgres ([#2688](https://github.com/mikro-orm/mikro-orm/issues/2688)) ([89aca5f](https://github.com/mikro-orm/mikro-orm/commit/89aca5f))
* **core**: allow defining check constraints via callback ([965f740](https://github.com/mikro-orm/mikro-orm/commit/965f740))
* **core**: expose `referencedColumnNames` on m:1/1:1 decorators ([2f5a5e1](https://github.com/mikro-orm/mikro-orm/commit/2f5a5e1))
* **core**: make `em.create()` respect required properties ([2385f1d](https://github.com/mikro-orm/mikro-orm/commit/2385f1d))
* **core**: validate required properties before flushing new entities ([9eec3a9](https://github.com/mikro-orm/mikro-orm/commit/9eec3a9))
* **core**: validate version mismatch in ORM packages ([cf70219](https://github.com/mikro-orm/mikro-orm/commit/cf70219))
* **core:** add `EventType.onLoad` that fires after entity is fully loaded ([14c2fa9](https://github.com/mikro-orm/mikro-orm/commit/14c2fa9763d9bbabc43e2b513d9285ed52df3de2))
* **core:** add `freshEventManager` to `em.fork()` options ([a0f3fd0](https://github.com/mikro-orm/mikro-orm/commit/a0f3fd09a7818ad9bebf6074b44c09ecced23858)), closes [#1741](https://github.com/mikro-orm/mikro-orm/issues/1741)
* **core:** add `populateWhere` option ([#2660](https://github.com/mikro-orm/mikro-orm/pull/2660)) ([16c5e91](https://github.com/mikro-orm/mikro-orm/commit/16c5e91545b11057b9e78c3f6d910cc409f7f8c1))
* **core:** add `QueryFlag.AUTO_JOIN_ONE_TO_ONE_OWNER` ([be9d9e1](https://github.com/mikro-orm/mikro-orm/commit/be9d9e16d59991fe2ea7a20db56602557845d813)), closes [#1660](https://github.com/mikro-orm/mikro-orm/issues/1660)
* **core:** add `Reference.createFromPK()` helper method ([2217154](https://github.com/mikro-orm/mikro-orm/commit/2217154f15f1f2263bbe7c8c81b789c95eb7f6bb))
* **core:** add callback parameter to `Collection.remove()` ([0b37654](https://github.com/mikro-orm/mikro-orm/commit/0b376544d4dd6ff551e4b65bede225b110e0e4b4)), closes [#2398](https://github.com/mikro-orm/mikro-orm/issues/2398)
* **core:** add index/key name to naming strategy ([a842e3e](https://github.com/mikro-orm/mikro-orm/commit/a842e3eea80349777ccdf7b8840b3c1860e9607f))
* **core:** add PlainObject class that DTO's can extend to treat class as POJO ([#1837](https://github.com/mikro-orm/mikro-orm/issues/1837)) ([645b27a](https://github.com/mikro-orm/mikro-orm/commit/645b27a4d00a8d607e1d18303be8896a5c87a25b))
* **core:** add support for advanced locking ([0cbed9c](https://github.com/mikro-orm/mikro-orm/commit/0cbed9ccead86cda46cb5d1715fd0b2382d5da18)), closes [#1786](https://github.com/mikro-orm/mikro-orm/issues/1786)
* **core:** add support for concurrency checks ([#2437](https://github.com/mikro-orm/mikro-orm/issues/2437)) ([acd43fe](https://github.com/mikro-orm/mikro-orm/commit/acd43feb0f391ec96f82916d94422c8d9b1341b0))
* **core:** add support for custom property ordering ([#2444](https://github.com/mikro-orm/mikro-orm/issues/2444)) ([40ae4d6](https://github.com/mikro-orm/mikro-orm/commit/40ae4d6b96fbc68ac8ff99edc3cd5209e0968527))
* **core:** add support for ESM via `gen-esm-wrapper` ([aa71065](https://github.com/mikro-orm/mikro-orm/commit/aa71065d0727920db7da9bfdecdb33e6b8165cb5)), closes [#1010](https://github.com/mikro-orm/mikro-orm/issues/1010)
* **core:** add support for multiple schemas (including UoW) ([#2296](https://github.com/mikro-orm/mikro-orm/issues/2296)) ([d64d100](https://github.com/mikro-orm/mikro-orm/commit/d64d100b0ef6fd3335d234aeac1ffa9b34b8f7ea)), closes [#2074](https://github.com/mikro-orm/mikro-orm/issues/2074)
* **core:** add support for polymorphic embeddables ([#2426](https://github.com/mikro-orm/mikro-orm/issues/2426)) ([7b7c3a2](https://github.com/mikro-orm/mikro-orm/commit/7b7c3a22fe517e13a1a610f142c59e758acd3c3f)), closes [#1165](https://github.com/mikro-orm/mikro-orm/issues/1165)
* **core:** allow configuring aliasing naming strategy ([#2419](https://github.com/mikro-orm/mikro-orm/issues/2419)) ([89d63b3](https://github.com/mikro-orm/mikro-orm/commit/89d63b399e66cc61a7ba9294b39dacb9a9bf8cd1))
* **core:** allow passing arrays in `orderBy` parameter ([#2211](https://github.com/mikro-orm/mikro-orm/issues/2211)) ([0ec22ed](https://github.com/mikro-orm/mikro-orm/commit/0ec22ed3c88ea0e8c749dc164bb5c1d23ac7b9dc)), closes [#2010](https://github.com/mikro-orm/mikro-orm/issues/2010)
* **core:** allow providing custom `Logger` instance ([#2443](https://github.com/mikro-orm/mikro-orm/issues/2443)) ([c7a75e0](https://github.com/mikro-orm/mikro-orm/commit/c7a75e00de01b85ece282cd64429a57a49e5842d))
* **core:** allow using short lived tokens in config ([4499838](https://github.com/mikro-orm/mikro-orm/commit/44998383b21a3aef943a922a3e75426369178f35)), closes [#1818](https://github.com/mikro-orm/mikro-orm/issues/1818)
* **core:** automatically infer `populate` hint based on `fields` ([0097539](https://github.com/mikro-orm/mikro-orm/commit/0097539c762c7c79e703bf02cffb24321f11a2b0)), closes [#2468](https://github.com/mikro-orm/mikro-orm/issues/2468)
* **core:** conditionally support folder based discovery of ESM ([8c8f0d0](https://github.com/mikro-orm/mikro-orm/commit/8c8f0d0a472c29ddd0696ccdd145ac138a9a8f69)), closes [#2631](https://github.com/mikro-orm/mikro-orm/issues/2631)
* **core:** implement auto-flush mode ([#2491](https://github.com/mikro-orm/mikro-orm/issues/2491)) ([f1d8bf1](https://github.com/mikro-orm/mikro-orm/commit/f1d8bf1dcdc769d4db2d79c7fb022b8d11007ce5)), closes [#2359](https://github.com/mikro-orm/mikro-orm/issues/2359)
* **core:** implement auto-refreshing of loaded entities ([#2263](https://github.com/mikro-orm/mikro-orm/issues/2263)) ([9dce38c](https://github.com/mikro-orm/mikro-orm/commit/9dce38cd69667907e1eba5cef609ac4ddf6a2945)), closes [#2292](https://github.com/mikro-orm/mikro-orm/issues/2292)
* **core:** implement partial loading support for joined loading strategy ([2bebb5e](https://github.com/mikro-orm/mikro-orm/commit/2bebb5e75595ae3369887ee8bed7be48efc45173)), closes [#1707](https://github.com/mikro-orm/mikro-orm/issues/1707)
* **core:** keep collection state of dirty collections after initializing ([49ed651](https://github.com/mikro-orm/mikro-orm/commit/49ed65149c6cf02ef6afb533c697a8e0ae281a3a)), closes [#2408](https://github.com/mikro-orm/mikro-orm/issues/2408)
* **core:** make `FindOptions.fields` strictly typed (dot notation) ([fd43099](https://github.com/mikro-orm/mikro-orm/commit/fd43099a63cae31ba32f833bed1b75c13f2dd43c))
* **core:** make `populate` parameter strictly typed with dot notation ([3372f02](https://github.com/mikro-orm/mikro-orm/commit/3372f0243f1af34e22a16be2cecba6dc5c04dd0d))
* **core:** move `@UseRequestContext()` decorator to `core` package ([253216d](https://github.com/mikro-orm/mikro-orm/commit/253216d25ef49b32f14958e8892adb00b5d46482))
* **core:** rework deep assigning of entities and enable it by default ([#1978](https://github.com/mikro-orm/mikro-orm/issues/1978)) ([8f455ad](https://github.com/mikro-orm/mikro-orm/commit/8f455ad7dfe37d75f5abb3a83ac4610be74d43a7))
* **core:** support column names with spaces ([00b54b4](https://github.com/mikro-orm/mikro-orm/commit/00b54b46f627cf820d40e0f68eaadcea86236801)), closes [#1617](https://github.com/mikro-orm/mikro-orm/issues/1617)
* **core:** use `AsyncLocalStorage` instead of `domain` API ([be27bf7](https://github.com/mikro-orm/mikro-orm/commit/be27bf7329675e0f4371f9d47800ea8fcbe6ca3f))
* **core:** validate populate hint on runtime for joined strategy too ([94877e3](https://github.com/mikro-orm/mikro-orm/commit/94877e3d7800c325cfe7e4b75380df8d8e224718)), closes [#2527](https://github.com/mikro-orm/mikro-orm/issues/2527)
* **core:** validate usage of global context ([#2381](https://github.com/mikro-orm/mikro-orm/issues/2381)) ([f0cbcc2](https://github.com/mikro-orm/mikro-orm/commit/f0cbcc2d977ffb8b867a21ee2ac857ef26986d73))
* **embeddables:** allow using m:1 properties inside embeddables ([#1948](https://github.com/mikro-orm/mikro-orm/issues/1948)) ([ffca73e](https://github.com/mikro-orm/mikro-orm/commit/ffca73ecf3ecf405dee3042ad0ab60848721ab7b))
* **embeddables:** support `onCreate` and `onUpdate` ([288899d](https://github.com/mikro-orm/mikro-orm/commit/288899d34966775133321ef1f06d20a914955dfe)), closes [#2283](https://github.com/mikro-orm/mikro-orm/issues/2283) [#2391](https://github.com/mikro-orm/mikro-orm/issues/2391)
* **entity-generator**: add support for generating M:N properties ([c0628c5](https://github.com/mikro-orm/mikro-orm/commit/c0628c5))
* **entity-generator:** add enum generation support ([#2608](https://github.com/mikro-orm/mikro-orm/issues/2608)) ([1e0b411](https://github.com/mikro-orm/mikro-orm/commit/1e0b411dad3cb0ebb456b34e1bcac9a71f059c48))
* **entity-generator:** allow specifying schema ([beb2993](https://github.com/mikro-orm/mikro-orm/commit/beb299383c647f9f2d7431e177659d299fb0f041)), closes [#1301](https://github.com/mikro-orm/mikro-orm/issues/1301)
* **filters:** add `em` parameter to the filter callback parameters ([6858986](https://github.com/mikro-orm/mikro-orm/commit/6858986060e10e6170186094469df6e354a7413e)), closes [#2214](https://github.com/mikro-orm/mikro-orm/issues/2214)
* **knex:** export also global `knex` function ([383bc24](https://github.com/mikro-orm/mikro-orm/commit/383bc24143d11f1034b6025bd73389f046ae172b))
* **migrations:** allow providing custom `MigrationGenerator` ([3cc366b](https://github.com/mikro-orm/mikro-orm/commit/3cc366b7a7e269a2c527edc324695620e8025163)), closes [#1913](https://github.com/mikro-orm/mikro-orm/issues/1913)
* **migrations:** allow using migrations with ES modules ([072f23f](https://github.com/mikro-orm/mikro-orm/commit/072f23fe873c969f77a519ef5b997c30e3246093)), closes [#2631](https://github.com/mikro-orm/mikro-orm/issues/2631)
* **migrations:** ensure the database exists when using migrator ([02dd67c](https://github.com/mikro-orm/mikro-orm/commit/02dd67cc0048aa0d9469e62ccb566b56db8e05a0)), closes [#1757](https://github.com/mikro-orm/mikro-orm/issues/1757)
* **migrations:** store migrations without extensions ([4036716](https://github.com/mikro-orm/mikro-orm/commit/40367166f9e74a042e2f6314f31877f27a15a14d)), closes [#2239](https://github.com/mikro-orm/mikro-orm/issues/2239)
* **migrations:** use snapshots for generating diffs in new migrations ([#1815](https://github.com/mikro-orm/mikro-orm/issues/1815)) ([9c37f61](https://github.com/mikro-orm/mikro-orm/commit/9c37f6141d8723d6c472dfd3557a1d749d344455))
* **mongo:** add `SchemaGenerator` support for mongo ([#2658](https://github.com/mikro-orm/mikro-orm/issues/2658)) ([cc11859](https://github.com/mikro-orm/mikro-orm/commit/cc1185971d1ee5780b183623a8afb455b3f79d3a))
* **mongo:** upgrade node-mongodb to v4 ([#2425](https://github.com/mikro-orm/mikro-orm/issues/2425)) ([2e4c135](https://github.com/mikro-orm/mikro-orm/commit/2e4c1350be693dbdde4ce99f720cf23202ae6f76))
* **query-builder:** add `qb.getCount()` method ([f773736](https://github.com/mikro-orm/mikro-orm/commit/f773736a8a1db7d2d441d8879b27c1bd8e1aa90a)), closes [#2066](https://github.com/mikro-orm/mikro-orm/issues/2066)
* **query-builder:** allow awaiting the `QueryBuilder` instance ([#2446](https://github.com/mikro-orm/mikro-orm/issues/2446)) ([c1c4d51](https://github.com/mikro-orm/mikro-orm/commit/c1c4d51650950c7d9dcf1500cf26ccf8bfb16057))
* **query-builder:** improve typing of `qb.execute()` ([c4cfedb](https://github.com/mikro-orm/mikro-orm/commit/c4cfedbc71032de229d7d5a3c669a1edf306cadf)), closes [#2396](https://github.com/mikro-orm/mikro-orm/issues/2396)
* **schema:** add support for timestamp columns in mysql ([a224ec9](https://github.com/mikro-orm/mikro-orm/commit/a224ec9137afe035bd0ed8d6e77376bc076a0f45)), closes [#2386](https://github.com/mikro-orm/mikro-orm/issues/2386)
* **schema:** allow disabling foreign key constraints ([fcdb236](https://github.com/mikro-orm/mikro-orm/commit/fcdb236eb8112ebaed3450892f51fd469902ac62)), closes [#2548](https://github.com/mikro-orm/mikro-orm/issues/2548)
* **schema:** rework schema diffing ([#1641](https://github.com/mikro-orm/mikro-orm/issues/1641)) ([05f15a3](https://github.com/mikro-orm/mikro-orm/commit/05f15a37db178271a88dfa743be8ac01cd97db8e)), closes [#1486](https://github.com/mikro-orm/mikro-orm/issues/1486) [#1518](https://github.com/mikro-orm/mikro-orm/issues/1518) [#579](https://github.com/mikro-orm/mikro-orm/issues/579) [#1559](https://github.com/mikro-orm/mikro-orm/issues/1559) [#1602](https://github.com/mikro-orm/mikro-orm/issues/1602) [#1480](https://github.com/mikro-orm/mikro-orm/issues/1480) [#1687](https://github.com/mikro-orm/mikro-orm/issues/1687)
* **seeder**: use community driven faker fork and reexport it ([3c9f8e9](https://github.com/mikro-orm/mikro-orm/commit/3c9f8e9))
* **seeder:** add seeder package ([#929](https://github.com/mikro-orm/mikro-orm/issues/929)) ([2b86e22](https://github.com/mikro-orm/mikro-orm/commit/2b86e22eb061060ee2c67a85741b99c1ddcac9c0)), closes [#251](https://github.com/mikro-orm/mikro-orm/issues/251)
* **sql:** add `qb.indexHint()` method that appends to the from clause ([ce89e1f](https://github.com/mikro-orm/mikro-orm/commit/ce89e1fdca7622ca8343568b14ac8687f947dc6a)), closes [#1663](https://github.com/mikro-orm/mikro-orm/issues/1663)
* **sql:** add callback signature to `expr()` with alias parameter ([48702c7](https://github.com/mikro-orm/mikro-orm/commit/48702c7576f63f0a19dd81612ffae339b2988e62)), closes [#2405](https://github.com/mikro-orm/mikro-orm/issues/2405)
* **sql:** allow setting transaction isolation level ([6ae5fbf](https://github.com/mikro-orm/mikro-orm/commit/6ae5fbf70dd87fe2380b74d83bc8a04bb8f447fe)), closes [#819](https://github.com/mikro-orm/mikro-orm/issues/819)
* **sql:** allow tuple comparison via `expr` helper ([90777a7](https://github.com/mikro-orm/mikro-orm/commit/90777a7f5ac3619d2ef902eb9dc69ed6d762ca33)), closes [#2399](https://github.com/mikro-orm/mikro-orm/issues/2399)
* **sql:** generate down migrations automatically ([#2139](https://github.com/mikro-orm/mikro-orm/issues/2139)) ([7d78d0c](https://github.com/mikro-orm/mikro-orm/commit/7d78d0cb853250b20a8d79bf5036885256f19848))
* **typings:** make `em.create()` and other methods strict ([#1718](https://github.com/mikro-orm/mikro-orm/issues/1718)) ([e8b7119](https://github.com/mikro-orm/mikro-orm/commit/e8b7119eca0df7d686a7d3d91bfc17b74baaeea1)), closes [#1456](https://github.com/mikro-orm/mikro-orm/issues/1456)
* **typings:** make `toObject()` and similar strict ([#1719](https://github.com/mikro-orm/mikro-orm/issues/1719)) ([c202396](https://github.com/mikro-orm/mikro-orm/commit/c202396a205b710b8afcd68f6a7ccc5a0ab64769))
* support flushing via `Promise.all()` ([f788773](https://github.com/mikro-orm/mikro-orm/commit/f788773de2b6cbefbff6cc72600017eae1f4df22)), closes [#2412](https://github.com/mikro-orm/mikro-orm/issues/2412)


### Performance Improvements

* **core:** do not update entity state on forking EM ([de3191c](https://github.com/mikro-orm/mikro-orm/commit/de3191c55b58aeba33704c085755bec170db7f07))


### BREAKING CHANGES

Please see the [upgrading guide](https://mikro-orm.io/docs/upgrading-v4-to-v5).



## [4.5.10](https://github.com/mikro-orm/mikro-orm/compare/v4.5.9...v4.5.10) (2021-12-26)


### Bug Fixes

* **core:** allow putting not managed entities to remove stack ([7a47151](https://github.com/mikro-orm/mikro-orm/commit/7a47151d363ba162a51edade0125dbe34aa44adb)), closes [#2395](https://github.com/mikro-orm/mikro-orm/issues/2395)
* **core:** defer cascading of persist operation ([6abb3b0](https://github.com/mikro-orm/mikro-orm/commit/6abb3b07e4a2209f64cc9a16f6ba8bc322c184ac)), closes [#2161](https://github.com/mikro-orm/mikro-orm/issues/2161)
* **core:** do not override internal EM instance when forking EM ([8139174](https://github.com/mikro-orm/mikro-orm/commit/813917404f65f74265d6b9f31d5ff060fa8b6ead)), closes [#2342](https://github.com/mikro-orm/mikro-orm/issues/2342)
* **core:** do not save entity state in `merge` when it's not initialized ([4141539](https://github.com/mikro-orm/mikro-orm/commit/41415397a751c238e7b9746ff89b16ce865e224e)), closes [#1927](https://github.com/mikro-orm/mikro-orm/issues/1927)
* **core:** fix assigning to object property without value ([90165ab](https://github.com/mikro-orm/mikro-orm/commit/90165ab589627e43199c66fc2373562872ec4ba5)), closes [#2492](https://github.com/mikro-orm/mikro-orm/issues/2492)
* **core:** fix collection state when `forceEntityConstructor` is used ([674abbb](https://github.com/mikro-orm/mikro-orm/commit/674abbb28d9c5d5caf0cea441a447af7c987cdb0)), closes [#2406](https://github.com/mikro-orm/mikro-orm/issues/2406) [#2409](https://github.com/mikro-orm/mikro-orm/issues/2409)
* **core:** fix reflection of enums in babel ([a5b8ee9](https://github.com/mikro-orm/mikro-orm/commit/a5b8ee9f20b6aceff6871765feff41b016fc6acc)), closes [#2198](https://github.com/mikro-orm/mikro-orm/issues/2198)
* **core:** fix serialization of self referencing collections ([79c2a10](https://github.com/mikro-orm/mikro-orm/commit/79c2a10ba077c29c4d233abe22da8f8b389efdb1)), closes [#2059](https://github.com/mikro-orm/mikro-orm/issues/2059)
* **core:** rehydrate custom types when using metadata cache ([3bcb9a5](https://github.com/mikro-orm/mikro-orm/commit/3bcb9a52d1bcfd2596826603f2e090b7c8baddf9)), closes [#2489](https://github.com/mikro-orm/mikro-orm/issues/2489)
* **core:** remove entity from its bidirectional relations after delete ([7e40b5c](https://github.com/mikro-orm/mikro-orm/commit/7e40b5cb664cb8f3fef5623308f0a6849392f80e)), closes [#2238](https://github.com/mikro-orm/mikro-orm/issues/2238)
* **embeddables:** add missing serialization options to `@Embedded()` ([9f91578](https://github.com/mikro-orm/mikro-orm/commit/9f91578ce55a5d80e908c8bef2c7cbac3d6eb73b)), closes [#2464](https://github.com/mikro-orm/mikro-orm/issues/2464)
* **embeddables:** ensure order of discovery does not matter for embeddables ([b095d9e](https://github.com/mikro-orm/mikro-orm/commit/b095d9e70770e478b85d5ca644fa0f8e42365e2a)), closes [#2242](https://github.com/mikro-orm/mikro-orm/issues/2242)
* **embeddables:** fix validating nullable object embeddables ([8ab2941](https://github.com/mikro-orm/mikro-orm/commit/8ab2941d819b839cf588a04630fa69c5a9072f83)), closes [#2233](https://github.com/mikro-orm/mikro-orm/issues/2233)
* **mongo:** allow using `pool.min/max` options in mongo driver ([9223055](https://github.com/mikro-orm/mikro-orm/commit/9223055e4661400bd662fb989d55fcc75244f61b)), closes [#2228](https://github.com/mikro-orm/mikro-orm/issues/2228)
* **mongo:** do not use separate update queries for M:N collections if not needed ([e57984d](https://github.com/mikro-orm/mikro-orm/commit/e57984d0d3048637c75b1f3f5ff46d0ed5528e92)), closes [#2483](https://github.com/mikro-orm/mikro-orm/issues/2483)
* **postgres:** add extra array operators ([#2467](https://github.com/mikro-orm/mikro-orm/issues/2467)) ([576117e](https://github.com/mikro-orm/mikro-orm/commit/576117e23699c5ce5ab954c9fbec8b6297e6b359))
* **reflection:** relative paths not stripped completely ([#2164](https://github.com/mikro-orm/mikro-orm/issues/2164)) ([ab3f1c6](https://github.com/mikro-orm/mikro-orm/commit/ab3f1c648d8d1210230f1c0068673bc6563114fe))
* **sqlite:** patch dialect only once ([ea6a764](https://github.com/mikro-orm/mikro-orm/commit/ea6a764d74eebf070be8d24efc1664f5dace940f)), closes [#2422](https://github.com/mikro-orm/mikro-orm/issues/2422)
* **sti:** fix prototype of child entity after it gets loaded ([a0827f5](https://github.com/mikro-orm/mikro-orm/commit/a0827f53c3dd28233406cc912ab772b97c3ad697)), closes [#2493](https://github.com/mikro-orm/mikro-orm/issues/2493) [#2364](https://github.com/mikro-orm/mikro-orm/issues/2364)
* **sti:** respect custom table names ([42a9522](https://github.com/mikro-orm/mikro-orm/commit/42a952213f4a33cab3f1e49bd215ebac9693aadd)), closes [#2356](https://github.com/mikro-orm/mikro-orm/issues/2356)
* **validation:** validate missing 1:m mappedBy key in factory ([e75fcff](https://github.com/mikro-orm/mikro-orm/commit/e75fcff68e2e2f9f66a84887ecd8aa4166d8bb2c)), closes [#2393](https://github.com/mikro-orm/mikro-orm/issues/2393)


### Performance Improvements

* **core:** define `Reference` properties on prototype ([4ef2623](https://github.com/mikro-orm/mikro-orm/commit/4ef2623680734403453961559c13383a979c8ae6))
* **core:** do not redefine `Collection` properties as non-enumerable ([523addd](https://github.com/mikro-orm/mikro-orm/commit/523addd05b4e79021a4c63490ae3afb2a9789d66)), closes [#2543](https://github.com/mikro-orm/mikro-orm/issues/2543)
* **core:** reuse EntityComparator on fork() ([#2496](https://github.com/mikro-orm/mikro-orm/issues/2496)) ([bd2ccfd](https://github.com/mikro-orm/mikro-orm/commit/bd2ccfda950d4fce6dc33b35c35b833d70837a2c))
* **core:** use shared memory for cycles when computing change sets ([c12ff4b](https://github.com/mikro-orm/mikro-orm/commit/c12ff4bb126185e08ea9f86c9b166fcc3fa67082)), closes [#2379](https://github.com/mikro-orm/mikro-orm/issues/2379)
* **core:** various small performance improvements in UoW ([d8ea1c2](https://github.com/mikro-orm/mikro-orm/commit/d8ea1c2053f4cf201e4aa621c42fc33e0ac09012))





## [4.5.9](https://github.com/mikro-orm/mikro-orm/compare/v4.5.8...v4.5.9) (2021-08-24)

**Note:** Version bump only for package @mikro-orm/core





## [4.5.8](https://github.com/mikro-orm/mikro-orm/compare/v4.5.7...v4.5.8) (2021-08-24)


### Bug Fixes

* **core:** detect ts-jest usage ([d54ccc2](https://github.com/mikro-orm/mikro-orm/commit/d54ccc2406829e86aae04400c562e9b489c9eae6))
* **core:** do not apply limit/offset to populate pivot table queries ([1f2d430](https://github.com/mikro-orm/mikro-orm/commit/1f2d43059673f59de1b48230f32d54cd40374d10)), closes [#2121](https://github.com/mikro-orm/mikro-orm/issues/2121)
* **core:** do not propagate mapToPk properties ([c37f42e](https://github.com/mikro-orm/mikro-orm/commit/c37f42ee6b6f96ea6d0eebb1ff99a36549492be5))
* **query-builder:** do not wipe previously defined conditions with `qb.delete()` ([380fe3d](https://github.com/mikro-orm/mikro-orm/commit/380fe3d561a11db29dc44410b984e90f1a6284ef)), closes [#2136](https://github.com/mikro-orm/mikro-orm/issues/2136)
* **reflection:** support virtual method properties ([3a8c344](https://github.com/mikro-orm/mikro-orm/commit/3a8c3445c6ab14ed61e25d204e13bb69a2431b1b))





## [4.5.7](https://github.com/mikro-orm/mikro-orm/compare/v4.5.6...v4.5.7) (2021-06-30)


### Bug Fixes

* **core:** fix clearing 1:m collections ([29cd17b](https://github.com/mikro-orm/mikro-orm/commit/29cd17b62cac23a9eea69219de27fd987f2f0ca6)), closes [#1914](https://github.com/mikro-orm/mikro-orm/issues/1914)
* **core:** fix M:N relations with custom type PKs ([ed399b1](https://github.com/mikro-orm/mikro-orm/commit/ed399b19ad08ba8df8effbc632bdf7bd943cf972)), closes [#1930](https://github.com/mikro-orm/mikro-orm/issues/1930)
* **core:** fix removing of m:n items when one is composite ([8084845](https://github.com/mikro-orm/mikro-orm/commit/808484559c2dc30aca729a9e5a5ab7256b48427a)), closes [#1961](https://github.com/mikro-orm/mikro-orm/issues/1961)
* **core:** fix transaction context in nested transactions ([d88dd8b](https://github.com/mikro-orm/mikro-orm/commit/d88dd8bbc7dc3fad623a7ee37031cf534a955112)), closes [#1910](https://github.com/mikro-orm/mikro-orm/issues/1910)
* **core:** make entity helper property non-enumerable ([ce99eb2](https://github.com/mikro-orm/mikro-orm/commit/ce99eb2707466db14c121b6b039119d3f2ff2dd6))
* **core:** respect filters defined on base entities ([4657d05](https://github.com/mikro-orm/mikro-orm/commit/4657d0553d44e8530bdab0000183e4f48456f026)), closes [#1979](https://github.com/mikro-orm/mikro-orm/issues/1979)
* **embeddables:** allow using more than 10 embedded arrays ([ab8e706](https://github.com/mikro-orm/mikro-orm/commit/ab8e7063a42f45ed6c872913abafdce733d06edc)), closes [#1912](https://github.com/mikro-orm/mikro-orm/issues/1912)
* **entity-generator:** fix boolean default values ([219fc0c](https://github.com/mikro-orm/mikro-orm/commit/219fc0c9376b32928bcc5a6d73053d2d2384eb44)), closes [#1917](https://github.com/mikro-orm/mikro-orm/issues/1917)
* **mysql:** use current schema when reading enum definitions ([c769871](https://github.com/mikro-orm/mikro-orm/commit/c769871867a5307b74dce6746f14fb89af38e856)), closes [#1923](https://github.com/mikro-orm/mikro-orm/issues/1923) [#1866](https://github.com/mikro-orm/mikro-orm/issues/1866)
* **postgres:** fix propagation of PKs with custom names ([9ce0c37](https://github.com/mikro-orm/mikro-orm/commit/9ce0c37223b75461bab040f0b98e4fd932b3a457)), closes [#1990](https://github.com/mikro-orm/mikro-orm/issues/1990)


### Features

* **cli:** only warn with `useTsNode: true` without ts-node available ([3aa3a6c](https://github.com/mikro-orm/mikro-orm/commit/3aa3a6ca5525abe1a5a122fbd3673cf2e39d2bee)), closes [#1957](https://github.com/mikro-orm/mikro-orm/issues/1957)





## [4.5.6](https://github.com/mikro-orm/mikro-orm/compare/v4.5.5...v4.5.6) (2021-06-06)


### Bug Fixes

* **core:** fix extraction of child condition when populating 2 ([f22eec1](https://github.com/mikro-orm/mikro-orm/commit/f22eec18789bfa98f191b7162f0b89967a60fc94)), closes [#1882](https://github.com/mikro-orm/mikro-orm/issues/1882)
* **core:** fix hydrating of inlined embeddables via `em.create()` ([34391cd](https://github.com/mikro-orm/mikro-orm/commit/34391cd4b092ee5d19376b79b1468c7667c7016b)), closes [#1840](https://github.com/mikro-orm/mikro-orm/issues/1840)
* **core:** fix joined strategy with FK as PK ([adaa59b](https://github.com/mikro-orm/mikro-orm/commit/adaa59bbbc1e41a4194eb00f63a2d341bca2bfb3)), closes [#1902](https://github.com/mikro-orm/mikro-orm/issues/1902)
* **core:** mark entity generator and migrations as peer deps of knex ([4ad80af](https://github.com/mikro-orm/mikro-orm/commit/4ad80afc89414ed64f44dbd954c121bd99e0cbf3)), closes [#1879](https://github.com/mikro-orm/mikro-orm/issues/1879)
* **core:** propagate unsetting of 1:1 from inverse side ([903d484](https://github.com/mikro-orm/mikro-orm/commit/903d4847aa138388c95235c650b71601c5f2fe3c)), closes [#1872](https://github.com/mikro-orm/mikro-orm/issues/1872)
* **core:** reset current transaction before running `afterFlush` event ([539311e](https://github.com/mikro-orm/mikro-orm/commit/539311efe4d450c48fb0be2aff372bd5b64dd483)), closes [#1824](https://github.com/mikro-orm/mikro-orm/issues/1824)
* **core:** support getters in `EntitySchema` property types ([0b831d0](https://github.com/mikro-orm/mikro-orm/commit/0b831d09c03b36df8150235826c22a3a7d717a26)), closes [#1867](https://github.com/mikro-orm/mikro-orm/issues/1867)
* **core:** use tsconfig-paths loadConfig function ([#1854](https://github.com/mikro-orm/mikro-orm/issues/1854)) ([fbfb148](https://github.com/mikro-orm/mikro-orm/commit/fbfb14873002ae14bcadf2a7aa2f7e1ffb4acbdf)), closes [#1849](https://github.com/mikro-orm/mikro-orm/issues/1849)
* **entity-generator:** do not infer `cascade` value based on update/delete rules ([dca4f21](https://github.com/mikro-orm/mikro-orm/commit/dca4f21ca210ec34f60017860ddd1bb95b4dc333)), closes [#1857](https://github.com/mikro-orm/mikro-orm/issues/1857)
* **mongo:** fix extraction of child condition when populating ([3cf30e1](https://github.com/mikro-orm/mikro-orm/commit/3cf30e1d93f2a225952c390daa7a2d05a5fcda7c)), closes [#1891](https://github.com/mikro-orm/mikro-orm/issues/1891)


### Features

* **core:** add PlainObject class that DTO's can extend to treat class as POJO ([#1837](https://github.com/mikro-orm/mikro-orm/issues/1837)) ([2e9c361](https://github.com/mikro-orm/mikro-orm/commit/2e9c36101f79b98898f43ba4f9149a78fafe37b6))





## [4.5.5](https://github.com/mikro-orm/mikro-orm/compare/v4.5.4...v4.5.5) (2021-05-17)


### Bug Fixes

* **core:** allow using `updateNestedEntities` flag with collections ([db77e8b](https://github.com/mikro-orm/mikro-orm/commit/db77e8b9b9e7b3c29120333142f517b98b915755)), closes [#1717](https://github.com/mikro-orm/mikro-orm/issues/1717)
* **core:** convert custom types for `onCreate` & `onUpdate` ([34c1aa5](https://github.com/mikro-orm/mikro-orm/commit/34c1aa54bd8a79e1cf2c962fc1382c345aef6561)), closes [#1751](https://github.com/mikro-orm/mikro-orm/issues/1751)
* **core:** convert custom types for collection items in joined strategy ([bea37e0](https://github.com/mikro-orm/mikro-orm/commit/bea37e0e96db151ab054be600b03cc5c1f73789b)), closes [#1754](https://github.com/mikro-orm/mikro-orm/issues/1754)
* **core:** convert custom types on PKs in update and delete queries ([1b5270d](https://github.com/mikro-orm/mikro-orm/commit/1b5270d0328afc254e8fc908628e71719c3686fe)), closes [#1798](https://github.com/mikro-orm/mikro-orm/issues/1798)
* **core:** do not ignore `qb.onConflict(...).merge()` without params ([68b570e](https://github.com/mikro-orm/mikro-orm/commit/68b570ecf79705ed661a2f9be2ea23fece2752ef)), closes [#1774](https://github.com/mikro-orm/mikro-orm/issues/1774)
* **core:** ensure correct aliasing when auto-joining PKs in group conditions ([ec971b6](https://github.com/mikro-orm/mikro-orm/commit/ec971b68d8955df40dafcc81eb221fbd94b9cb1c)), closes [#1734](https://github.com/mikro-orm/mikro-orm/issues/1734)
* **core:** ensure correct casting in deep JSON queries with operators ([0441967](https://github.com/mikro-orm/mikro-orm/commit/04419671dfc3088e8f70fc65f76a5edd8b798656)), closes [#1734](https://github.com/mikro-orm/mikro-orm/issues/1734)
* **core:** fix `findAndCount` with populate ([61bc7cf](https://github.com/mikro-orm/mikro-orm/commit/61bc7cfd2621bd91fa4b3f21d7c6b78509903262)), closes [#1736](https://github.com/mikro-orm/mikro-orm/issues/1736)
* **core:** fix ordering by json properties ([53bef71](https://github.com/mikro-orm/mikro-orm/commit/53bef7184f19c1a7598180e85369e2b2c6042e12))
* **core:** issue delete queries after extra/collection updates ([fc48890](https://github.com/mikro-orm/mikro-orm/commit/fc4889012808cb80e702d68d2c5bbc47e8e26ff9))
* **core:** support extending in `tsconfig.json` ([#1804](https://github.com/mikro-orm/mikro-orm/issues/1804)) ([6597552](https://github.com/mikro-orm/mikro-orm/commit/6597552db8cc8c8cf329fe5329bef719395f0293)), closes [#1792](https://github.com/mikro-orm/mikro-orm/issues/1792)
* **core:** use `$and` for merging of multiple filter conditions ([19f3f1d](https://github.com/mikro-orm/mikro-orm/commit/19f3f1d89cee416566e0f1e44350edfbcd3f34eb)), closes [#1776](https://github.com/mikro-orm/mikro-orm/issues/1776)
* **mongo:** validate usage of migrator and entity generator ([e41d1c5](https://github.com/mikro-orm/mikro-orm/commit/e41d1c5c77c4e80111cfd528ceab64e6cccf91cd)), closes [#1801](https://github.com/mikro-orm/mikro-orm/issues/1801)
* **query-builder:** allow passing array of keys to `qb.onConflict().merge()` ([fc3cf01](https://github.com/mikro-orm/mikro-orm/commit/fc3cf013accc3fbe3b7b59595a1007cb5a74f022)), closes [#1774](https://github.com/mikro-orm/mikro-orm/issues/1774)
* **query-builder:** validate missing `onConflict` calls ([d9ae997](https://github.com/mikro-orm/mikro-orm/commit/d9ae997a3963b96545b70fc8ea177a8231d0ee85)), closes [#1803](https://github.com/mikro-orm/mikro-orm/issues/1803)





## [4.5.4](https://github.com/mikro-orm/mikro-orm/compare/v4.5.3...v4.5.4) (2021-04-26)


### Bug Fixes

* **core:** consider non-plain objects as PKs ([82387ad](https://github.com/mikro-orm/mikro-orm/commit/82387adb31b76b204cfa902058eeb71431fd56a8)), closes [#1721](https://github.com/mikro-orm/mikro-orm/issues/1721)
* **core:** fix `QueryFlag.PAGINATE` with joined loading strategy ([11aa0a3](https://github.com/mikro-orm/mikro-orm/commit/11aa0a34b75844efb405b14bf098e79a64f5be00))
* **core:** fix assigning embedded arrays ([9ee8f5c](https://github.com/mikro-orm/mikro-orm/commit/9ee8f5c6fd5da41bab2b75d5ab0164e92f8edb54)), closes [#1699](https://github.com/mikro-orm/mikro-orm/issues/1699)
* **core:** fix persisting complex composite keys in m:1 relations ([a932366](https://github.com/mikro-orm/mikro-orm/commit/a9323663f6cb52765e80c5933173c57758c2fc87)), closes [#1687](https://github.com/mikro-orm/mikro-orm/issues/1687)
* **core:** fix querying by complex composite keys via entity instance ([b1b7894](https://github.com/mikro-orm/mikro-orm/commit/b1b78947283db4f863b897d34e4ee692f019e3ba)), closes [#1695](https://github.com/mikro-orm/mikro-orm/issues/1695)
* **core:** fix querying by JSON properties ([bc5e1a9](https://github.com/mikro-orm/mikro-orm/commit/bc5e1a91e0c9da4c969f4a47e811ec19ef54fcf4)), closes [#1673](https://github.com/mikro-orm/mikro-orm/issues/1673)
* **core:** fix state of entities from result cached ([8d0f076](https://github.com/mikro-orm/mikro-orm/commit/8d0f0762bd4521fdc960f0c7609265feb4f72d42)), closes [#1704](https://github.com/mikro-orm/mikro-orm/issues/1704)
* **core:** initialize empty collections when fetch joining ([6fb9560](https://github.com/mikro-orm/mikro-orm/commit/6fb956049d3febdc5acb322416f086db66e6d9c5))
* **core:** update version values in batch updates ([f5c8ed8](https://github.com/mikro-orm/mikro-orm/commit/f5c8ed8cf3af6fff07c83367628ac2908e428b7d)), closes [#1703](https://github.com/mikro-orm/mikro-orm/issues/1703)


### Features

* **core:** add `QueryFlag.AUTO_JOIN_ONE_TO_ONE_OWNER` ([378e468](https://github.com/mikro-orm/mikro-orm/commit/378e4684441880977c565c1267f7c5aafd630ca8)), closes [#1660](https://github.com/mikro-orm/mikro-orm/issues/1660)





## [4.5.3](https://github.com/mikro-orm/mikro-orm/compare/v4.5.2...v4.5.3) (2021-04-09)


### Bug Fixes

* **core:** do not auto-join composite relations when not needed ([b1420a6](https://github.com/mikro-orm/mikro-orm/commit/b1420a668ca410b3f65b94343fa1e5bb44f56fb0)), closes [#1658](https://github.com/mikro-orm/mikro-orm/issues/1658)
* **core:** ensure eager loaded relations are actually loaded ([897c7bd](https://github.com/mikro-orm/mikro-orm/commit/897c7bdafe745dc3370f5abc1f41e7128d030572)), closes [#1657](https://github.com/mikro-orm/mikro-orm/issues/1657)
* **core:** fix aliasing of embeddables in update query ([#1650](https://github.com/mikro-orm/mikro-orm/issues/1650)) ([6cb5f62](https://github.com/mikro-orm/mikro-orm/commit/6cb5f62db0b160bee70ff55093cec68658677a76))
* **discovery:** fix metadata validation of nested embeddables ([1d7c123](https://github.com/mikro-orm/mikro-orm/commit/1d7c123140709aa5fc1c870e62d57261924a72e0)), closes [#1616](https://github.com/mikro-orm/mikro-orm/issues/1616)
* **knex:** find by custom types with object subconditions ([#1656](https://github.com/mikro-orm/mikro-orm/issues/1656)) ([d8c328a](https://github.com/mikro-orm/mikro-orm/commit/d8c328a1658dfce2a967148568002142607d5e75))
* **postgres:** improve extra updates logic for batch updates ([84b40bc](https://github.com/mikro-orm/mikro-orm/commit/84b40bcabae214274fd634065992ca8bd172272c)), closes [#1664](https://github.com/mikro-orm/mikro-orm/issues/1664)


### Features

* **postgres:** fix batch inserts with PKs with custom field name ([4500ca7](https://github.com/mikro-orm/mikro-orm/commit/4500ca79e884ddfb2ae53418a0c629343c66e17a)), closes [#1595](https://github.com/mikro-orm/mikro-orm/issues/1595)
* **query-builder:** allow passing raw query bindings via `qb.raw()` ([aa423a5](https://github.com/mikro-orm/mikro-orm/commit/aa423a5876935c76e5e22d2c32bbe06071ec9e8a)), closes [#1654](https://github.com/mikro-orm/mikro-orm/issues/1654)





## [4.5.2](https://github.com/mikro-orm/mikro-orm/compare/v4.5.1...v4.5.2) (2021-04-06)


### Bug Fixes

* **core:** fix mapping of complex composite keys ([c0c658e](https://github.com/mikro-orm/mikro-orm/commit/c0c658eb125695bd1aed760aa95f2eadc1da8d43)), closes [#1624](https://github.com/mikro-orm/mikro-orm/issues/1624)
* **core:** fix querying embeddables over cast fields ([#1639](https://github.com/mikro-orm/mikro-orm/issues/1639)) ([cb5b25c](https://github.com/mikro-orm/mikro-orm/commit/cb5b25cdf84dfe237ce35871c87fa5028762286e))
* **core:** support advanced custom types in batch queries ([88cc71e](https://github.com/mikro-orm/mikro-orm/commit/88cc71e933d99416fa6a6e24759db281194e97c1)), closes [#1625](https://github.com/mikro-orm/mikro-orm/issues/1625)
* **core:** support native bigint as primary key ([#1626](https://github.com/mikro-orm/mikro-orm/issues/1626)) ([bce7afe](https://github.com/mikro-orm/mikro-orm/commit/bce7afe539f9c866d6672bb8aeabd18425ea2a7a))
* **knex:** find entity by advanced custom types ([#1630](https://github.com/mikro-orm/mikro-orm/issues/1630)) ([ef945d5](https://github.com/mikro-orm/mikro-orm/commit/ef945d5c4730997cd6daaefe84fc0eb77ed4693f))





## [4.5.1](https://github.com/mikro-orm/mikro-orm/compare/v4.5.0...v4.5.1) (2021-03-27)


### Bug Fixes

* **core:** create child entities that use Reference wrapper as new ([b14cdcb](https://github.com/mikro-orm/mikro-orm/commit/b14cdcbf1a5e6459c00a43b1066b56a0f3fb96eb)), closes [#1592](https://github.com/mikro-orm/mikro-orm/issues/1592)
* **core:** support `Collection.loadCount` for unidirectional M:N ([27e4dd2](https://github.com/mikro-orm/mikro-orm/commit/27e4dd2d93006f632e332e0e689a22ba61835acd)), closes [#1608](https://github.com/mikro-orm/mikro-orm/issues/1608)
* **core:** support nested embeddables inside embedded arrays ([088c65d](https://github.com/mikro-orm/mikro-orm/commit/088c65d816e7b6d2f76b0fbba737db91b1830c21)), closes [#1585](https://github.com/mikro-orm/mikro-orm/issues/1585)
* **core:** support sql fragments in custom types with joined strategy ([527579d](https://github.com/mikro-orm/mikro-orm/commit/527579d314dfafa880b2c3de465c085f74e92fb4)), closes [#1594](https://github.com/mikro-orm/mikro-orm/issues/1594)





## [4.5.0](https://github.com/mikro-orm/mikro-orm/compare/v4.4.4...v4.5.0) (2021-03-21)


### Bug Fixes

* **core:** apply filters when populating M:N relations ([cd8330a](https://github.com/mikro-orm/mikro-orm/commit/cd8330a7a71caadf8fed1e97e7d1db28a1a17b27)), closes [#1232](https://github.com/mikro-orm/mikro-orm/issues/1232)
* **core:** do not process knex.ref() via custom types ([ba2ee70](https://github.com/mikro-orm/mikro-orm/commit/ba2ee70bc7e1a74102fd5e1a00c3f48bb0dcee58)), closes [#1538](https://github.com/mikro-orm/mikro-orm/issues/1538)
* **core:** do not update entity state when cascade merging ([6c74109](https://github.com/mikro-orm/mikro-orm/commit/6c741092ca33aea92fe8cdee4f948f3deaae5ef4)), closes [#1523](https://github.com/mikro-orm/mikro-orm/issues/1523)
* **core:** expose filters in some repository methods ([a1e1553](https://github.com/mikro-orm/mikro-orm/commit/a1e1553fa96188c0ec7e2e841611cbdfa2f9b01c)), closes [#1236](https://github.com/mikro-orm/mikro-orm/issues/1236)
* **core:** fix auto-joining with `$not` operator ([8071fd0](https://github.com/mikro-orm/mikro-orm/commit/8071fd07282685e20702cfcb1ec5e7c82fd47e34)), closes [#1537](https://github.com/mikro-orm/mikro-orm/issues/1537)
* **core:** support operators in json property queries ([cb5e715](https://github.com/mikro-orm/mikro-orm/commit/cb5e7155b9b0cf52bc567ebce4dd501ea7273e47)), closes [#1487](https://github.com/mikro-orm/mikro-orm/issues/1487)
* **sqlite:** ensure booleans are hydrated as booleans ([4e36df2](https://github.com/mikro-orm/mikro-orm/commit/4e36df284bca80ecade04dbc720939f1788102f0)), closes [#1553](https://github.com/mikro-orm/mikro-orm/issues/1553)
* **sqlite:** fix calling `em.find()` from hooks ([fec3285](https://github.com/mikro-orm/mikro-orm/commit/fec3285ba7224847617da2249e53d85bd2035b22)), closes [#1503](https://github.com/mikro-orm/mikro-orm/issues/1503)


### Features

* **cli:** allow mikro-orm config to return Promise ([#1495](https://github.com/mikro-orm/mikro-orm/issues/1495)) ([629aae9](https://github.com/mikro-orm/mikro-orm/commit/629aae9e9036e3045e9d33a9ce42bef4c87a2aa6))
* **core:** add `Collection.matching()` method to allow pagination ([#1502](https://github.com/mikro-orm/mikro-orm/issues/1502)) ([1ad3448](https://github.com/mikro-orm/mikro-orm/commit/1ad34488b6ac0c51a75aea9ff505598ea776960e)), closes [#334](https://github.com/mikro-orm/mikro-orm/issues/334)
* **core:** add close method to `CacheAdapter` interface ([2795b5a](https://github.com/mikro-orm/mikro-orm/commit/2795b5ab13fa16b5d865fe9dd4f20273cba4a110)), closes [#1509](https://github.com/mikro-orm/mikro-orm/issues/1509)
* **core:** allow updating nested 1:1 and m:1 references with EntityAssigner ([#1535](https://github.com/mikro-orm/mikro-orm/issues/1535)) ([c1dd048](https://github.com/mikro-orm/mikro-orm/commit/c1dd048dea8fc4bec112092fb88bd10eddb52f55))
* **core:** infer configuration from environment variables ([#1498](https://github.com/mikro-orm/mikro-orm/issues/1498)) ([1ff07a7](https://github.com/mikro-orm/mikro-orm/commit/1ff07a76b2a5e6c9c958586e4bb7a6a2c270e1ab)), closes [#1472](https://github.com/mikro-orm/mikro-orm/issues/1472)
* **core:** support custom types in embeddables ([53305d3](https://github.com/mikro-orm/mikro-orm/commit/53305d3d649f90dbd0d0338e10dfb8e7f8d9c89e)), closes [#1519](https://github.com/mikro-orm/mikro-orm/issues/1519)
* **core:** support embeddable arrays ([#1496](https://github.com/mikro-orm/mikro-orm/issues/1496)) ([57b605c](https://github.com/mikro-orm/mikro-orm/commit/57b605ccef8c8104db73270effa62d85fd1ed223)), closes [#1369](https://github.com/mikro-orm/mikro-orm/issues/1369)
* **reflection:** support enum arrays and custom types ([dc65527](https://github.com/mikro-orm/mikro-orm/commit/dc65527913acd16ce4588c05deffaf3782782d83)), closes [#1497](https://github.com/mikro-orm/mikro-orm/issues/1497)
* **validation:** validate correct reference types ([381b5b9](https://github.com/mikro-orm/mikro-orm/commit/381b5b9617ef1a4320a7e122b1e5498a3d5af7ad)), closes [#1568](https://github.com/mikro-orm/mikro-orm/issues/1568)





## [4.4.4](https://github.com/mikro-orm/mikro-orm/compare/v4.4.3...v4.4.4) (2021-02-21)


### Bug Fixes

* **cli:** fix debug command with file globs ([5ec60e2](https://github.com/mikro-orm/mikro-orm/commit/5ec60e20db8d13ed44d1b3f129fd48f3362cb893)), closes [#1465](https://github.com/mikro-orm/mikro-orm/issues/1465)
* **core:** allow extending existing custom types ([cc34d7e](https://github.com/mikro-orm/mikro-orm/commit/cc34d7e1eef10902f82b913bb1a271b2281f25c7)), closes [#1442](https://github.com/mikro-orm/mikro-orm/issues/1442)
* **core:** do not define dynamic id property if not needed ([e13188f](https://github.com/mikro-orm/mikro-orm/commit/e13188fc8aa62498e69dfa24fe3787f2ba9d2eab)), closes [#1444](https://github.com/mikro-orm/mikro-orm/issues/1444)
* **core:** improve quoting of advanced custom types ([cda3638](https://github.com/mikro-orm/mikro-orm/commit/cda3638e4c07fa8247afa7f1f5c80bb28240c066))


### Performance Improvements

* **core:** improve processing of 1:m relations ([#1450](https://github.com/mikro-orm/mikro-orm/issues/1450)) ([f5c1818](https://github.com/mikro-orm/mikro-orm/commit/f5c18183ea03d7360d298a95e5848aa698c25e1b))





## [4.4.3](https://github.com/mikro-orm/mikro-orm/compare/v4.4.2...v4.4.3) (2021-02-14)


### Bug Fixes

* **core:** handle `convertToJSValueSQL` at QB level too ([fbb2825](https://github.com/mikro-orm/mikro-orm/commit/fbb28252d0d27256dd10c4f8ddcf37c942152a83)), closes [#1432](https://github.com/mikro-orm/mikro-orm/issues/1432)
* **core:** ignore falsy values in `Collection.remove()` ([3447039](https://github.com/mikro-orm/mikro-orm/commit/3447039572956004472cf5ea31b695df28916dc1)), closes [#1408](https://github.com/mikro-orm/mikro-orm/issues/1408)
* **core:** propagate custom join columns to inverse side (m:n) ([3f0a7b2](https://github.com/mikro-orm/mikro-orm/commit/3f0a7b2ecbd00630d2bad0d8c3d1a734ed260d1c)), closes [#1429](https://github.com/mikro-orm/mikro-orm/issues/1429)
* **core:** quote custom type aliases ([#1415](https://github.com/mikro-orm/mikro-orm/issues/1415)) ([6f6d1ec](https://github.com/mikro-orm/mikro-orm/commit/6f6d1ec886b7d2b9968d61d082777236e024b337))
* **core:** respect `mergeObjects` only for POJOs in assign helper ([c5bbcee](https://github.com/mikro-orm/mikro-orm/commit/c5bbcee3aaccd4a76763a23f86d9d9367aabc4bd)), closes [#1406](https://github.com/mikro-orm/mikro-orm/issues/1406)
* **core:** use generic comparison for object properties ([e9073cf](https://github.com/mikro-orm/mikro-orm/commit/e9073cfed9c13fc362017f0913b46d7e461c9c4b)), closes [#1395](https://github.com/mikro-orm/mikro-orm/issues/1395)





## [4.4.2](https://github.com/mikro-orm/mikro-orm/compare/v4.4.1...v4.4.2) (2021-02-04)


### Features

* **core:** allow querying by JSON properties ([#1384](https://github.com/mikro-orm/mikro-orm/issues/1384)) ([69c2493](https://github.com/mikro-orm/mikro-orm/commit/69c24934db478eb07d9c88541527b7be40a26483)), closes [#1359](https://github.com/mikro-orm/mikro-orm/issues/1359) [#1261](https://github.com/mikro-orm/mikro-orm/issues/1261)
* **core:** allow using SQL expressions with custom types ([#1389](https://github.com/mikro-orm/mikro-orm/issues/1389)) ([83fe6ea](https://github.com/mikro-orm/mikro-orm/commit/83fe6ea11810e045f5f793ad0f084e3fdf64812a)), closes [#735](https://github.com/mikro-orm/mikro-orm/issues/735)





## [4.4.1](https://github.com/mikro-orm/mikro-orm/compare/v4.4.0...v4.4.1) (2021-02-01)


### Bug Fixes

* **core:** alias pivot fields when loading m:n relations ([56682be](https://github.com/mikro-orm/mikro-orm/commit/56682bec4d3a3144ac26d592cd7c5d603ad9ad54)), closes [#1346](https://github.com/mikro-orm/mikro-orm/issues/1346) [#1349](https://github.com/mikro-orm/mikro-orm/issues/1349)
* **core:** allow assigning null to embeddable property ([#1356](https://github.com/mikro-orm/mikro-orm/issues/1356)) ([f3a091e](https://github.com/mikro-orm/mikro-orm/commit/f3a091ec1afcd9e9f058f59839778171fac73169))
* **core:** fix `eager` relations with joined loading strategy ([ba94e28](https://github.com/mikro-orm/mikro-orm/commit/ba94e2884fa4d99882980db144d6fd4c07bd6754)), closes [#1352](https://github.com/mikro-orm/mikro-orm/issues/1352)
* **migrations:** fix generation of empty migrations ([#1362](https://github.com/mikro-orm/mikro-orm/issues/1362)) ([7ec9f30](https://github.com/mikro-orm/mikro-orm/commit/7ec9f3068709be0664966d18bc6d3ba88ae48b33))
* **sti:** respect child types when querying for STI entity ([df298a1](https://github.com/mikro-orm/mikro-orm/commit/df298a12c52675d0b3a0a5040ae3e16cd2ceedd4)), closes [#1252](https://github.com/mikro-orm/mikro-orm/issues/1252)
* **typing:** improve handling of array properties ([9d82ffb](https://github.com/mikro-orm/mikro-orm/commit/9d82ffb77f13163a80e9b87c552a5640837fdb92)), closes [#1077](https://github.com/mikro-orm/mikro-orm/issues/1077)





## [4.4.0](https://github.com/mikro-orm/mikro-orm/compare/v4.3.4...v4.4.0) (2021-01-24)


### Bug Fixes

* **core:** `em.create()` should not mutate the input object ([b83b211](https://github.com/mikro-orm/mikro-orm/commit/b83b21132fe8c7188cb881e11c80b5ad966421ef)), closes [#1294](https://github.com/mikro-orm/mikro-orm/issues/1294)
* **core:** allow using `lazy` flag with formulas ([4b2b5ce](https://github.com/mikro-orm/mikro-orm/commit/4b2b5ce9ea4587703fea04e6047e03814b3c65b4)), closes [#1229](https://github.com/mikro-orm/mikro-orm/issues/1229)
* **core:** always make new entity snapshot ([1dacf1e](https://github.com/mikro-orm/mikro-orm/commit/1dacf1edecced98e20e97c2bef271537c6a3cebf)), closes [#1334](https://github.com/mikro-orm/mikro-orm/issues/1334)
* **core:** apply discriminator condition when loading STI entities ([9c62370](https://github.com/mikro-orm/mikro-orm/commit/9c623706695c21ef035799c00edd2c1aa2b12170)), closes [#1252](https://github.com/mikro-orm/mikro-orm/issues/1252)
* **core:** clear inverse references to removed entities ([3a1d927](https://github.com/mikro-orm/mikro-orm/commit/3a1d927b51185407e33ae78ca6026b70234ad1b4)), closes [#1278](https://github.com/mikro-orm/mikro-orm/issues/1278)
* **core:** fix creating entity graph from deeply nested structures ([833d246](https://github.com/mikro-orm/mikro-orm/commit/833d2463132a52d6ebd60c72a8a941f1db552dcb)), closes [#1326](https://github.com/mikro-orm/mikro-orm/issues/1326)
* **core:** fix custom types with joined loading strategy ([f64e657](https://github.com/mikro-orm/mikro-orm/commit/f64e6571b037e46487ed33f9b4e9326ebfaab998)), closes [#1237](https://github.com/mikro-orm/mikro-orm/issues/1237)
* **core:** fix nullable embeddables in object mode ([bb8dbce](https://github.com/mikro-orm/mikro-orm/commit/bb8dbcee75428678ce363ae8f0d4ad4516f14c61)), closes [#1296](https://github.com/mikro-orm/mikro-orm/issues/1296)
* **core:** fix pessimistic locking via `em.findOne()` ([a0419a4](https://github.com/mikro-orm/mikro-orm/commit/a0419a409fbebf0e1db88bfd7ed0c78fc970b4a5)), closes [#1291](https://github.com/mikro-orm/mikro-orm/issues/1291)
* **core:** improve custom sql expression detection ([cf8c5cd](https://github.com/mikro-orm/mikro-orm/commit/cf8c5cd3653600e90034e82c8095828e78dd9270)), closes [#1261](https://github.com/mikro-orm/mikro-orm/issues/1261)
* **core:** make PK property of `Reference` required ([5e1cf23](https://github.com/mikro-orm/mikro-orm/commit/5e1cf23c5d630359d48005e71719c1c013524bb5))
* **core:** respect context when working with filter params ([97ed314](https://github.com/mikro-orm/mikro-orm/commit/97ed3148c827d99c405b0a9500fd7dd696d1a493)), closes [#1312](https://github.com/mikro-orm/mikro-orm/issues/1312)
* **core:** support FK as PK in `Collection.getIdentifiers()` ([#1225](https://github.com/mikro-orm/mikro-orm/issues/1225)) ([f8024c9](https://github.com/mikro-orm/mikro-orm/commit/f8024c9fc2315efddb398e34f3e358cdf0fd04a6)), closes [#1224](https://github.com/mikro-orm/mikro-orm/issues/1224)
* **entity-generator:** emit collection name in decorator ([#1338](https://github.com/mikro-orm/mikro-orm/issues/1338)) ([33574e8](https://github.com/mikro-orm/mikro-orm/commit/33574e8b46235637128f516ce83d290c57e2a7ba)), closes [#1328](https://github.com/mikro-orm/mikro-orm/issues/1328)
* **mongo:** fix using custom field name on relations ([44becca](https://github.com/mikro-orm/mikro-orm/commit/44becca5359bc8ff89c04c44a208b79f4fa2411a)), closes [#1279](https://github.com/mikro-orm/mikro-orm/issues/1279)
* **mysql:** enforce 64 character limit for identifier names in SQL ([#1297](https://github.com/mikro-orm/mikro-orm/issues/1297)) ([9c83b6d](https://github.com/mikro-orm/mikro-orm/commit/9c83b6d4b64c7fd618f309919967249b33e4ea64)), closes [#1271](https://github.com/mikro-orm/mikro-orm/issues/1271)
* **schema:** fix index name with explicit schema ([b62d9ec](https://github.com/mikro-orm/mikro-orm/commit/b62d9ec0f9121db5ad5e4b50010c4a3dc5255796)), closes [#1215](https://github.com/mikro-orm/mikro-orm/issues/1215)
* **schema:** fix renaming of multiple columns at the same time ([677a2b7](https://github.com/mikro-orm/mikro-orm/commit/677a2b705a679dc972ade64a82399ef50d0b76cc)), closes [#1262](https://github.com/mikro-orm/mikro-orm/issues/1262)
* **sql:** sort fetch-joined properties on their orderBy ([#1336](https://github.com/mikro-orm/mikro-orm/issues/1336)) ([f18cd88](https://github.com/mikro-orm/mikro-orm/commit/f18cd88cea50fda66261de5adaf2d267604e3170)), closes [#1331](https://github.com/mikro-orm/mikro-orm/issues/1331)


### Features

* **core:** add support for nested embedddables ([#1311](https://github.com/mikro-orm/mikro-orm/issues/1311)) ([aee2abd](https://github.com/mikro-orm/mikro-orm/commit/aee2abd4cdb9f8ded0920f2786fd80a32cef41f7)), closes [#1017](https://github.com/mikro-orm/mikro-orm/issues/1017)
* **core:** add support for nested partial loading ([#1306](https://github.com/mikro-orm/mikro-orm/issues/1306)) ([3878e6b](https://github.com/mikro-orm/mikro-orm/commit/3878e6b672f02d533e15d0b576cac4ea45a4d74a)), closes [#221](https://github.com/mikro-orm/mikro-orm/issues/221)
* **core:** allow disabling identity map and change set tracking ([#1307](https://github.com/mikro-orm/mikro-orm/issues/1307)) ([03da184](https://github.com/mikro-orm/mikro-orm/commit/03da1845aab53b07a3d2cc008945158163d3107a)), closes [#1267](https://github.com/mikro-orm/mikro-orm/issues/1267)
* **core:** allow using native private properties ([fc35c22](https://github.com/mikro-orm/mikro-orm/commit/fc35c22094f4b6f5301beb72fe73feff25291905)), closes [#1226](https://github.com/mikro-orm/mikro-orm/issues/1226)
* **core:** implement transaction lifecycle hooks ([#1213](https://github.com/mikro-orm/mikro-orm/issues/1213)) ([0f81ff1](https://github.com/mikro-orm/mikro-orm/commit/0f81ff12d316cec3fcd8e6de623232458799a4f6)), closes [#1175](https://github.com/mikro-orm/mikro-orm/issues/1175)
* **core:** support handling `Set` as array-like input ([#1277](https://github.com/mikro-orm/mikro-orm/issues/1277)) ([2945b8c](https://github.com/mikro-orm/mikro-orm/commit/2945b8cc9345deb7af748cf61378e16a8483b973))
* **mysql:** allow specifying collation globally ([cd95572](https://github.com/mikro-orm/mikro-orm/commit/cd95572675997fba40e2141258528fc0b19cd1f5)), closes [#1012](https://github.com/mikro-orm/mikro-orm/issues/1012)
* **query-builder:** add support for `onConflict()` ([b97ecb5](https://github.com/mikro-orm/mikro-orm/commit/b97ecb547282a5563b47e2c624ceb9d2833bbb38)), closes [#1240](https://github.com/mikro-orm/mikro-orm/issues/1240)


### Performance Improvements

* **core:** make `IdentityMap` iterable ([e13757a](https://github.com/mikro-orm/mikro-orm/commit/e13757a0510d576561b124f1072c314c864ae443))



## [4.3.4](https://github.com/mikro-orm/mikro-orm/compare/v4.3.3...v4.3.4) (2020-12-11)


### Bug Fixes

* **core:** hydrate embeddable scalar properties ([#1192](https://github.com/mikro-orm/mikro-orm/issues/1192)) ([eb73093](https://github.com/mikro-orm/mikro-orm/commit/eb73093fe2df2f2c3d9cd6c7d23b648d67de0683))
* **core:** validate overridden properties by embeddables ([#1172](https://github.com/mikro-orm/mikro-orm/issues/1172)) ([6629a08](https://github.com/mikro-orm/mikro-orm/commit/6629a0829a921efd249707766a47a472a8f8f4d7)), closes [#1169](https://github.com/mikro-orm/mikro-orm/issues/1169)
* **knex:** reject in `commit()` method if commit statement fails ([#1177](https://github.com/mikro-orm/mikro-orm/issues/1177)) ([f3beb7f](https://github.com/mikro-orm/mikro-orm/commit/f3beb7f8ceb943309ed35075e1a021627cf7634e)), closes [#1176](https://github.com/mikro-orm/mikro-orm/issues/1176)
* **mariadb:** fix transforming of raw results in `run` mode ([417a4c9](https://github.com/mikro-orm/mikro-orm/commit/417a4c9451cc6b0d4e7a0bf545e2db4996a35da3))
* **sql:** ensure correct order of results when fetch joining ([7453816](https://github.com/mikro-orm/mikro-orm/commit/74538166c4cd9ff9fcd77689f946a0e1cb2f1f04)), closes [#1171](https://github.com/mikro-orm/mikro-orm/issues/1171)
* **sql:** use `__` when aliasing fetch-joined properties ([1479366](https://github.com/mikro-orm/mikro-orm/commit/1479366aab9754a3d3e168962c1143876fead43a)), closes [#1171](https://github.com/mikro-orm/mikro-orm/issues/1171)


### Features

* **core:** auto-discover base entities ([33bda07](https://github.com/mikro-orm/mikro-orm/commit/33bda07082787d996719535c08fa569d052e0158))





## [4.3.3](https://github.com/mikro-orm/mikro-orm/compare/v4.3.2...v4.3.3) (2020-12-04)


### Bug Fixes

* **cli:** print both `entities` and `entitiesTs` in debug command ([90b85e4](https://github.com/mikro-orm/mikro-orm/commit/90b85e4a540bf0a385ba34c4ca7ff0859039abcf)), closes [#1139](https://github.com/mikro-orm/mikro-orm/issues/1139)
* **core:** fix em.create() with nested relations ([dde119f](https://github.com/mikro-orm/mikro-orm/commit/dde119f7483971d32a9def2bf10dce4e25806fd3)), closes [#1150](https://github.com/mikro-orm/mikro-orm/issues/1150)
* **core:** fix populating 1:m where the owner uses `mapToPk` ([85a7c9d](https://github.com/mikro-orm/mikro-orm/commit/85a7c9dbcfd17922efcececd7619ddcc58aed87f)), closes [#1128](https://github.com/mikro-orm/mikro-orm/issues/1128)
* **core:** fix propagating of changes to 1:m with `mapToPk` ([b38df3e](https://github.com/mikro-orm/mikro-orm/commit/b38df3e2a1fb2470365569557a0a9ac953dcf11d)), closes [#1128](https://github.com/mikro-orm/mikro-orm/issues/1128)
* **core:** fix snapshotting of composite properties ([b5f19f2](https://github.com/mikro-orm/mikro-orm/commit/b5f19f2fff9d31138e23c12dc430249ca2854026)), closes [#1079](https://github.com/mikro-orm/mikro-orm/issues/1079)
* **schema:** allow using const enums ([e02ffea](https://github.com/mikro-orm/mikro-orm/commit/e02ffea5669ac50245a6616b930e7d6532f28486)), closes [#1096](https://github.com/mikro-orm/mikro-orm/issues/1096)
* **schema:** fix diffing tables in other than default schema ([429d832](https://github.com/mikro-orm/mikro-orm/commit/429d8321d4c9962082af7cf4b2284204342a285b)), closes [#1142](https://github.com/mikro-orm/mikro-orm/issues/1142) [#1143](https://github.com/mikro-orm/mikro-orm/issues/1143)
* **sql:** allow no results in `em.count()` ([bc3cdf6](https://github.com/mikro-orm/mikro-orm/commit/bc3cdf6ae39a809b9507d888f2d190ccde1ece75)), closes [#1135](https://github.com/mikro-orm/mikro-orm/issues/1135)
* **sqlite:** fix querying by 1:1 relation with composite PK ([0da6347](https://github.com/mikro-orm/mikro-orm/commit/0da63476f4d0226d0d4bcee793ef143f6ecf475b)), closes [#1157](https://github.com/mikro-orm/mikro-orm/issues/1157)





## [4.3.2](https://github.com/mikro-orm/mikro-orm/compare/v4.3.1...v4.3.2) (2020-11-24)


### Bug Fixes

* **core:** disable propagation when `mapToPk` is used ([6f6a204](https://github.com/mikro-orm/mikro-orm/commit/6f6a204b6a73a6bbfea65f5511c5fe1f29a9a199)), closes [#1124](https://github.com/mikro-orm/mikro-orm/issues/1124)
* **core:** do not use custom toJSON when storing result cache ([86ec3b3](https://github.com/mikro-orm/mikro-orm/commit/86ec3b3a543a1091d5ec500287e9ee870ddde186))
* **core:** fix comparison of object properties and bigints ([2119a65](https://github.com/mikro-orm/mikro-orm/commit/2119a65f29dcb583a3a28e8dadb3c68240634632)), closes [#1117](https://github.com/mikro-orm/mikro-orm/issues/1117)
* **core:** fix computing changesets with reference as PK ([5504436](https://github.com/mikro-orm/mikro-orm/commit/55044366242f6592565f85ad035e059ec3081ee0)), closes [#1111](https://github.com/mikro-orm/mikro-orm/issues/1111)
* **core:** fix serialization of properties with same name ([d4d9c48](https://github.com/mikro-orm/mikro-orm/commit/d4d9c48bd17ad2cca5b9c134c2ca433040bf32ee)), closes [#1115](https://github.com/mikro-orm/mikro-orm/issues/1115)
* **sql:** allow using raw value for JSON prop with custom type ([2a17c59](https://github.com/mikro-orm/mikro-orm/commit/2a17c59cf2db4c6c211ca80ad9c82d64c94289df)), closes [#1112](https://github.com/mikro-orm/mikro-orm/issues/1112)





## [4.3.1](https://github.com/mikro-orm/mikro-orm/compare/v4.3.0...v4.3.1) (2020-11-20)


### Bug Fixes

* **core:** assign embedded properties from class objects ([#1087](https://github.com/mikro-orm/mikro-orm/issues/1087)) ([c2b4972](https://github.com/mikro-orm/mikro-orm/commit/c2b49726ad601516c36e8c289c1ef6a358d54780)), closes [#1083](https://github.com/mikro-orm/mikro-orm/issues/1083)
* **core:** do not interpolate escaped question marks ([c54c2a2](https://github.com/mikro-orm/mikro-orm/commit/c54c2a25314f7c086d590aa0574f713f44363463))
* **core:** rework unique property extra updates ([bd19d03](https://github.com/mikro-orm/mikro-orm/commit/bd19d038879e6c95768703e78ed9f4236deea48a)), closes [#1025](https://github.com/mikro-orm/mikro-orm/issues/1025) [#1084](https://github.com/mikro-orm/mikro-orm/issues/1084)
* **postgres:** use `->>` to search in object embeddables ([78c9373](https://github.com/mikro-orm/mikro-orm/commit/78c93738ba875eb7195460fe6503da784db038a1)), closes [#1091](https://github.com/mikro-orm/mikro-orm/issues/1091)
* **ts-morph:** fix discovery of `IdentifiedReference` with ts-morph ([d94bd91](https://github.com/mikro-orm/mikro-orm/commit/d94bd9106948d2ca583aaff9125486987ffc5243)), closes [#1088](https://github.com/mikro-orm/mikro-orm/issues/1088)





## [4.3.0](https://github.com/mikro-orm/mikro-orm/compare/v4.2.3...v4.3.0) (2020-11-13)


### Bug Fixes

* **cli:** add missing peer dependencies ([#1057](https://github.com/mikro-orm/mikro-orm/issues/1057)) ([83bd6b3](https://github.com/mikro-orm/mikro-orm/commit/83bd6b3ce0fe47cb0d1052ec200ecc49fe3728b5))
* **core:** always check remove stack when cascade persisting ([a9a1bee](https://github.com/mikro-orm/mikro-orm/commit/a9a1bee55dcdaa3b0804a95643e44660b0a62a83)), closes [#1003](https://github.com/mikro-orm/mikro-orm/issues/1003)
* **core:** do not override child class properties ([#1000](https://github.com/mikro-orm/mikro-orm/issues/1000)) ([6d91f1f](https://github.com/mikro-orm/mikro-orm/commit/6d91f1f4dfb61694511b1e65b8b0e8da8e70291d))
* **core:** ensure correct grouping and commit order for STI ([8b77525](https://github.com/mikro-orm/mikro-orm/commit/8b7752545654b5a60cbc6eaf4f12e0b91e4d5cea)), closes [#845](https://github.com/mikro-orm/mikro-orm/issues/845)
* **core:** ensure correct handling of empty arrays ([c9afabb](https://github.com/mikro-orm/mikro-orm/commit/c9afabb5819a05006d0c13ed3de51b43d2052abc))
* **core:** ensure correct handling of empty arrays ([1c4ba75](https://github.com/mikro-orm/mikro-orm/commit/1c4ba75bd7167a71d986c3794eea12dd8c162fb3))
* **core:** ensure we store the right value for bigint PKs ([7d7a1c9](https://github.com/mikro-orm/mikro-orm/commit/7d7a1c9881125930e08c096601f2816db50fab6e)), closes [#1038](https://github.com/mikro-orm/mikro-orm/issues/1038)
* **core:** fix cascading when assigning collections ([d40fcfa](https://github.com/mikro-orm/mikro-orm/commit/d40fcfa772efa9f84484293a3b24da1cbd085add)), closes [#1048](https://github.com/mikro-orm/mikro-orm/issues/1048)
* **core:** pin dependencies ([0f3a8e5](https://github.com/mikro-orm/mikro-orm/commit/0f3a8e51e4bcd5386c517b95a437721fbdda7e66)), closes [#961](https://github.com/mikro-orm/mikro-orm/issues/961)
* **deps:** update dependency @docusaurus/core to v2.0.0-alpha.66 ([#978](https://github.com/mikro-orm/mikro-orm/issues/978)) ([475d3b0](https://github.com/mikro-orm/mikro-orm/commit/475d3b0758c8e1e96f17bf8ca58b7e6c2379bf0d))
* **deps:** update dependency @types/mongodb to v3.5.33 ([#1045](https://github.com/mikro-orm/mikro-orm/issues/1045)) ([81514d8](https://github.com/mikro-orm/mikro-orm/commit/81514d8bf6a691bd015d198a44ea01f5b4b0eb66))
* **discovery:** allow using absolute paths in `entities` ([584854c](https://github.com/mikro-orm/mikro-orm/commit/584854cca4b0a0bf96902524f8c6d171317e7d98)), closes [#1073](https://github.com/mikro-orm/mikro-orm/issues/1073)
* **mongo:** do not create collections for embeddables ([a0cc877](https://github.com/mikro-orm/mikro-orm/commit/a0cc87791f8a503ad13b3fd34e72d68e758b3d39)), closes [#1040](https://github.com/mikro-orm/mikro-orm/issues/1040)
* **schema:** do not add unique constraint to PKs ([a7da03d](https://github.com/mikro-orm/mikro-orm/commit/a7da03d2a2a937a1a2642cb34f7583a333fd50da)), closes [#1064](https://github.com/mikro-orm/mikro-orm/issues/1064)
* **schema:** ensure we do not ignore some columns ([5d7dfc1](https://github.com/mikro-orm/mikro-orm/commit/5d7dfc14212a4371611e058c377293e05d00c034)), closes [#1009](https://github.com/mikro-orm/mikro-orm/issues/1009)
* **schema:** fix diffing FKs in MySQL 8 ([#1030](https://github.com/mikro-orm/mikro-orm/issues/1030)) ([b6f31a5](https://github.com/mikro-orm/mikro-orm/commit/b6f31a5db38d2b803a7efc1d0e476afd331d4a50))
* **schema:** pass entity name to `joinKeyColumnName()` ([fe4b7bd](https://github.com/mikro-orm/mikro-orm/commit/fe4b7bd30eebeb8b94be9648b4583b1047a62b55)), closes [#1026](https://github.com/mikro-orm/mikro-orm/issues/1026)
* **sql:** allow using dot inside custom order by expression ([11e8c56](https://github.com/mikro-orm/mikro-orm/commit/11e8c56f5998eadcb5d81d31a4d30470ea8cf02e)), closes [#1067](https://github.com/mikro-orm/mikro-orm/issues/1067)
* **sql:** convert custom types at query builder level ([83d3ab2](https://github.com/mikro-orm/mikro-orm/commit/83d3ab27f63216aab385500ab73639fa39dcfe90))
* **sql:** do not batch update unique properties ([87b722a](https://github.com/mikro-orm/mikro-orm/commit/87b722a792e8a49c4ffa52e5b21444748c48b224)), closes [#1025](https://github.com/mikro-orm/mikro-orm/issues/1025)
* **sql:** fix populating M:N via joined strategy with conditions ([7113827](https://github.com/mikro-orm/mikro-orm/commit/7113827500079efb844df7bddf0b7443ab098185)), closes [#1043](https://github.com/mikro-orm/mikro-orm/issues/1043)
* **sql:** implement diffing of simple scalar indexes ([dc81ef0](https://github.com/mikro-orm/mikro-orm/commit/dc81ef098bcbfbc0e7215b539dbe7d24fce03bf6)), closes [#957](https://github.com/mikro-orm/mikro-orm/issues/957)
* **sql:** inline array parameters when formatting queries ([a21735f](https://github.com/mikro-orm/mikro-orm/commit/a21735f85f3a9de533212151bee8df55810b25b1)), closes [#1021](https://github.com/mikro-orm/mikro-orm/issues/1021)
* **sql:** interpolate `??` as identifier ([a3d4c09](https://github.com/mikro-orm/mikro-orm/commit/a3d4c09b393e2ca7e2bc2ad7c98b9f403559f4bd)), closes [#983](https://github.com/mikro-orm/mikro-orm/issues/983)
* **sql:** take snapshots of collections populated via joined strategy ([5f3288a](https://github.com/mikro-orm/mikro-orm/commit/5f3288af5761f1cba12098a26532ce602c241af1)), closes [#1041](https://github.com/mikro-orm/mikro-orm/issues/1041)
* **validation:** don't validate inherited STI props ([#998](https://github.com/mikro-orm/mikro-orm/issues/998)) ([63d1f57](https://github.com/mikro-orm/mikro-orm/commit/63d1f57f467f9d5c6d12b1c0fa212a922d0f6907)), closes [#997](https://github.com/mikro-orm/mikro-orm/issues/997)


### Features

* **core:** allow calling `Collection.set()` on not initialized collections ([1d0bb85](https://github.com/mikro-orm/mikro-orm/commit/1d0bb85598536d3e11e39a9f6cc5c6c919c8aa22)), closes [#1048](https://github.com/mikro-orm/mikro-orm/issues/1048)
* **core:** allow extending embeddables ([#1051](https://github.com/mikro-orm/mikro-orm/issues/1051)) ([89d3250](https://github.com/mikro-orm/mikro-orm/commit/89d325061aaa600e479009ac2bc59304ca46aa4b)), closes [#1049](https://github.com/mikro-orm/mikro-orm/issues/1049)
* **core:** allow mapping `null` to `undefined` optionally ([55de84e](https://github.com/mikro-orm/mikro-orm/commit/55de84ecabc5e3916f8c8c178f56834f7ec75b2f)), closes [#1019](https://github.com/mikro-orm/mikro-orm/issues/1019)
* **core:** allow using multiple ORM instances with RequestContext ([e11040d](https://github.com/mikro-orm/mikro-orm/commit/e11040d2b11ab97f2264f002908ea3dfcf514773)), closes [#872](https://github.com/mikro-orm/mikro-orm/issues/872)
* **core:** maintain transaction context automatically ([#959](https://github.com/mikro-orm/mikro-orm/issues/959)) ([e0064e4](https://github.com/mikro-orm/mikro-orm/commit/e0064e44acb05eb559dcbd47ffff8dafb814149f))
* **count:** initial implementation of loadCount ([#955](https://github.com/mikro-orm/mikro-orm/issues/955)) ([3371415](https://github.com/mikro-orm/mikro-orm/commit/3371415f7af82ce2996954d623e0bd377c81b41b)), closes [#949](https://github.com/mikro-orm/mikro-orm/issues/949)
* **query-builder:** allow mapping of complex joined results ([#988](https://github.com/mikro-orm/mikro-orm/issues/988)) ([60dd2d8](https://github.com/mikro-orm/mikro-orm/commit/60dd2d8e951dd94946888765a5e81f4f16c3e7c1)), closes [#932](https://github.com/mikro-orm/mikro-orm/issues/932)
* **release:** add automatic nightly releases ([7f8a10c](https://github.com/mikro-orm/mikro-orm/commit/7f8a10cbb063ed93531b2276e426508ffaa9ad6a)), closes [#339](https://github.com/mikro-orm/mikro-orm/issues/339)





## [4.2.3](https://github.com/mikro-orm/mikro-orm/compare/v4.2.2...v4.2.3) (2020-10-24)


### Bug Fixes

* **core:** ensure `qb.getFormattedQuery()` works with postgres ([63b2521](https://github.com/mikro-orm/mikro-orm/commit/63b2521b38ddba2ba5853ee56d28ea7300064f61))
* **core:** ensure global filters are enabled by default ([#952](https://github.com/mikro-orm/mikro-orm/issues/952)) ([28124fb](https://github.com/mikro-orm/mikro-orm/commit/28124fb43be9dc4c2f4d1d6b88406dbce33375a9))
* **core:** rework access to target entity metadata from collections ([10ca335](https://github.com/mikro-orm/mikro-orm/commit/10ca335fc220699e3aa7ced828cd7d6fb1bc821f)), closes [#956](https://github.com/mikro-orm/mikro-orm/issues/956)





## [4.2.2](https://github.com/mikro-orm/mikro-orm/compare/v4.2.1...v4.2.2) (2020-10-22)


### Bug Fixes

* **core:** fix mapping of params with custom types ([e5049b1](https://github.com/mikro-orm/mikro-orm/commit/e5049b192d13ea41747e1340715e288084a0015d)), closes [#940](https://github.com/mikro-orm/mikro-orm/issues/940)
* **schema:** make sure we do not create FK columns twice in sqlite ([1eb6374](https://github.com/mikro-orm/mikro-orm/commit/1eb6374092caaae35acde46197d506ddf68a9ed9)), closes [#942](https://github.com/mikro-orm/mikro-orm/issues/942)
* only create migrations folder if migrationsList is not used ([#941](https://github.com/mikro-orm/mikro-orm/issues/941)) ([1e5c5e8](https://github.com/mikro-orm/mikro-orm/commit/1e5c5e83013894d9546c894e83c5965c5bafd4e5)), closes [#907](https://github.com/mikro-orm/mikro-orm/issues/907)
* **core:** fix wrongly inferred 1:m metadata ([82f7f0a](https://github.com/mikro-orm/mikro-orm/commit/82f7f0a7e003e81255ccb74e435e9ac920db8cca)), closes [#936](https://github.com/mikro-orm/mikro-orm/issues/936)


### Features

* **core:** add MetadataStorage.clear() to clear the global storage ([c6fa0f4](https://github.com/mikro-orm/mikro-orm/commit/c6fa0f49acebd452368700d2c9ff813f221da530)), closes [#936](https://github.com/mikro-orm/mikro-orm/issues/936)





## [4.2.1](https://github.com/mikro-orm/mikro-orm/compare/v4.2.0...v4.2.1) (2020-10-20)


### Bug Fixes

* **core:** make sure refreshing of loaded entities works ([45f3f42](https://github.com/mikro-orm/mikro-orm/commit/45f3f42bfa010a9691cbc50b0a957e4b8ec3b0f2))
* **core:** validate object embeddable values on flush ([cd38e17](https://github.com/mikro-orm/mikro-orm/commit/cd38e17e993e763fba3fed68cdc4ecedd9960e1c)), closes [#466](https://github.com/mikro-orm/mikro-orm/issues/466)
* **core:** validate the object passed to `em.persist()` ([90678c2](https://github.com/mikro-orm/mikro-orm/commit/90678c2a2a4896608e7bee727c262212f9c92693))





## [4.2.0](https://github.com/mikro-orm/mikro-orm/compare/v4.1.1...v4.2.0) (2020-10-18)


### Bug Fixes

* **core:** fix propagation of conditions with operators ([05acd34](https://github.com/mikro-orm/mikro-orm/commit/05acd34b89bdce50d4e759a21400c913f5e4c383))
* **core:** reset the working state of UoW after failures ([6423cf7](https://github.com/mikro-orm/mikro-orm/commit/6423cf7fc705ed4d6f3f00eca9c8f2e73602ae9a))
* **core:** update umzug types to 2.3 ([4668e78](https://github.com/mikro-orm/mikro-orm/commit/4668e78d1c900d1718625364b603dda1b707dd82)), closes [#926](https://github.com/mikro-orm/mikro-orm/issues/926)
* **core:** use entity ctors also when all PKs are provided in `em.create()` ([b45b60b](https://github.com/mikro-orm/mikro-orm/commit/b45b60b328821950d4198fa12813bea26e0b6f2f)), closes [#924](https://github.com/mikro-orm/mikro-orm/issues/924)
* **schema:** fix automatic discriminator map values in STI ([7cd3c6f](https://github.com/mikro-orm/mikro-orm/commit/7cd3c6f092afd11089ce72672dfb389dec345fec)), closes [#923](https://github.com/mikro-orm/mikro-orm/issues/923)
* **schema:** improve column type equality check ([#925](https://github.com/mikro-orm/mikro-orm/issues/925)) ([152f399](https://github.com/mikro-orm/mikro-orm/commit/152f3991db57d771869a3f83b102d9bd14400fe9))


### Features

* **core:** add basic (in-memory) result caching ([2f8253d](https://github.com/mikro-orm/mikro-orm/commit/2f8253d9db9ae0c469e2dcf976aa20546f3b9b8c))
* **core:** add native support for enum arrays ([9053450](https://github.com/mikro-orm/mikro-orm/commit/9053450634a606356b609ff64fc2a0da026ab730)), closes [#476](https://github.com/mikro-orm/mikro-orm/issues/476)
* **core:** allow defining multiple entities in single file ([e3ab336](https://github.com/mikro-orm/mikro-orm/commit/e3ab33699b116e25e09a7449589db7955899c8ac)), closes [#922](https://github.com/mikro-orm/mikro-orm/issues/922)
* **core:** allow mapping m:1/1:1 relations to PK ([#921](https://github.com/mikro-orm/mikro-orm/issues/921)) ([894f17e](https://github.com/mikro-orm/mikro-orm/commit/894f17e4fa24ac45d7872bd5e52ae9e9fbf014df)), closes [#750](https://github.com/mikro-orm/mikro-orm/issues/750)
* **core:** allow storing embeddables as objects ([#927](https://github.com/mikro-orm/mikro-orm/issues/927)) ([ba881e6](https://github.com/mikro-orm/mikro-orm/commit/ba881e6257dd5d72bb10ca402b0322f7dbbda69c)), closes [#906](https://github.com/mikro-orm/mikro-orm/issues/906)
* **serialization:** rework handling of cycles ([1a2d026](https://github.com/mikro-orm/mikro-orm/commit/1a2d026c13be8a62c77bbae4ec6e3519b1c7209f))





## [4.1.1](https://github.com/mikro-orm/mikro-orm/compare/v4.1.0...v4.1.1) (2020-10-14)


### Bug Fixes

* **postgres:** escape question marks in parameters ([813e3cd](https://github.com/mikro-orm/mikro-orm/commit/813e3cd3fad2f1975c0158bf7265e7f58d1437b5)), closes [#920](https://github.com/mikro-orm/mikro-orm/issues/920)





## [4.1.0](https://github.com/mikro-orm/mikro-orm/compare/v4.0.7...v4.1.0) (2020-10-12)


### Bug Fixes

* **core:** allow defining PKs inside `@BeforeCreate()` ([0a2299f](https://github.com/mikro-orm/mikro-orm/commit/0a2299f78eea99c5a2af400f4e93938467925e3e)), closes [#893](https://github.com/mikro-orm/mikro-orm/issues/893) [#892](https://github.com/mikro-orm/mikro-orm/issues/892)
* **core:** do not cascade remove FK primary keys ([37415ce](https://github.com/mikro-orm/mikro-orm/commit/37415ce7c0d519b3145122045acfb7d1c85a65f4)), closes [#915](https://github.com/mikro-orm/mikro-orm/issues/915)
* **core:** do not fire onInit event twice ([9485f48](https://github.com/mikro-orm/mikro-orm/commit/9485f48978e630126125e411ebfb83dedae2963e)), closes [#900](https://github.com/mikro-orm/mikro-orm/issues/900)
* **core:** ensure custom types are comparable ([3714a51](https://github.com/mikro-orm/mikro-orm/commit/3714a51cd3aac94726194255ec8dc9128c145cdb)), closes [#864](https://github.com/mikro-orm/mikro-orm/issues/864)
* **core:** fix detection of custom type PKs with object value ([61095ce](https://github.com/mikro-orm/mikro-orm/commit/61095ce957f2d8b39ed83dbee14e4db289d0baac)), closes [#910](https://github.com/mikro-orm/mikro-orm/issues/910)
* **core:** fix mapping of returning zero values in embeddables ([e42ae4a](https://github.com/mikro-orm/mikro-orm/commit/e42ae4ad5ae3ca7a6895a7debac6ac4ce7752a19)), closes [#905](https://github.com/mikro-orm/mikro-orm/issues/905)
* **core:** skip index initialization for abstract entities ([#881](https://github.com/mikro-orm/mikro-orm/issues/881)) ([a2d381f](https://github.com/mikro-orm/mikro-orm/commit/a2d381fe03353dad40e8fe78bd443fc6e23de02c))
* **migrations:** always ensure the migrations folder exists ([a1e0703](https://github.com/mikro-orm/mikro-orm/commit/a1e0703dbf1572e95bf11b353f2872742fdecaef)), closes [#907](https://github.com/mikro-orm/mikro-orm/issues/907)
* **migrations:** respect custom file names when running by name ([80e5b58](https://github.com/mikro-orm/mikro-orm/commit/80e5b584594da89a11b61d1ac2fecdb61dd4106a)), closes [#883](https://github.com/mikro-orm/mikro-orm/issues/883)
* **mongo:** filter by serialized PK inside group condition ([a492a64](https://github.com/mikro-orm/mikro-orm/commit/a492a64e08fc4fac5b447d0928bbc6d7b453e29f)), closes [#908](https://github.com/mikro-orm/mikro-orm/issues/908)
* **postgres:** do not convert date type columns to Date js objects ([2cfb145](https://github.com/mikro-orm/mikro-orm/commit/2cfb14594608f9de89a68464afc838d0925eb68d)), closes [#864](https://github.com/mikro-orm/mikro-orm/issues/864)
* **schema:** allow using non-abstract root entity in STI ([9dd3aed](https://github.com/mikro-orm/mikro-orm/commit/9dd3aede0484b5e31e10e9ce0ce92f4e0f5d6f55)), closes [#874](https://github.com/mikro-orm/mikro-orm/issues/874)
* **schema:** make STI metadata discovery order independent ([f477a48](https://github.com/mikro-orm/mikro-orm/commit/f477a48562d09373a2e78dea6bc72f21e2c6d64d)), closes [#909](https://github.com/mikro-orm/mikro-orm/issues/909)
* **sqlite:** rework schema support for composite keys in sqlite ([82e2efd](https://github.com/mikro-orm/mikro-orm/commit/82e2efd2d285c507c9205bffced4a9afa920f259)), closes [#887](https://github.com/mikro-orm/mikro-orm/issues/887)
* **typings:** improve inference of the entity type ([67f8015](https://github.com/mikro-orm/mikro-orm/commit/67f80157ae013479b6fc47ae1c08a5cd31a6c32d)), closes [#876](https://github.com/mikro-orm/mikro-orm/issues/876)


### Features

* **core:** add EntityRepository.merge() method ([f459334](https://github.com/mikro-orm/mikro-orm/commit/f45933476177fe0503f0679cf7e947db224a450f)), closes [#868](https://github.com/mikro-orm/mikro-orm/issues/868)


### Performance Improvements

* **core:** implement bulk updates in mongo driver ([5f347c1](https://github.com/mikro-orm/mikro-orm/commit/5f347c1de4e5dd6f30305275c86d333611edc27c)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** implement bulk updates in sql drivers ([b005353](https://github.com/mikro-orm/mikro-orm/commit/b00535349368ba18a5e0a5452ae7e2b567e12952)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** improve hydration performance ([3cafbf3](https://github.com/mikro-orm/mikro-orm/commit/3cafbf39c52e02d3bd2bfc3686d3ffdeb7614586)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** interpolate query parameters at ORM level ([742b813](https://github.com/mikro-orm/mikro-orm/commit/742b8131ba7d0acec2cca3f289237fd0e757baa5)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** optimize entity hydration ([6c56a05](https://github.com/mikro-orm/mikro-orm/commit/6c56a05a86b78fc9c3ebc6ddceb75072289e6b48)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use batching in uow deletes ([8cbb22a](https://github.com/mikro-orm/mikro-orm/commit/8cbb22a841035debda5bafa6100c1a4075954d3d)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use bulk inserts in all drivers ([10f2e55](https://github.com/mikro-orm/mikro-orm/commit/10f2e55f6710822c9fca272b01c278ff80065096)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use dedicated identity maps for each entity ([84667f9](https://github.com/mikro-orm/mikro-orm/commit/84667f9e97323e4b054db2c0c70939ab0ca86c86)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use faster way to check number of object keys ([82f3ee4](https://github.com/mikro-orm/mikro-orm/commit/82f3ee4d4169def8ce8fe31764171193e8b8b5dc)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use JIT compilation for diffing entities ([60f10a4](https://github.com/mikro-orm/mikro-orm/commit/60f10a4cf5fcdbe397c8d7410ece9ffc7a272d6c)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use JIT compilation for snapshotting entities ([5612759](https://github.com/mikro-orm/mikro-orm/commit/561275918c0da27e612084c1c0a7b8bd473ef081)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use JIT compilation in hydrator ([1f06a52](https://github.com/mikro-orm/mikro-orm/commit/1f06a52392114a9c478b83ff98a1616acb44400a)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use JIT compiled PK getters/serializers ([0ec99dc](https://github.com/mikro-orm/mikro-orm/commit/0ec99dc75690bf15df3897b4da0fc3b2ab709cdd)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use raw sql for batch updates ([1089c57](https://github.com/mikro-orm/mikro-orm/commit/1089c57b4cea71b1319b913026e8b198985258e7)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)





## [4.0.7](https://github.com/mikro-orm/mikro-orm/compare/v4.0.6...v4.0.7) (2020-09-24)


### Bug Fixes

* **core:** do not store original data for references ([0a9ef65](https://github.com/mikro-orm/mikro-orm/commit/0a9ef6591befe593af2c707eea36398f866bc133)), closes [#864](https://github.com/mikro-orm/mikro-orm/issues/864)


### Features

* **core:** add groupBy, having and schema to `CountOptions` ([d3c3858](https://github.com/mikro-orm/mikro-orm/commit/d3c38584c38e11002460a6556405e136aabefa93))


### Performance Improvements

* **core:** use batch inserts in UoW (postgres & mongodb) ([#865](https://github.com/mikro-orm/mikro-orm/issues/865)) ([54ad928](https://github.com/mikro-orm/mikro-orm/commit/54ad928aab44d0c42e3f7b306eef0c07ed65dfc1)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)





## [4.0.6](https://github.com/mikro-orm/mikro-orm/compare/v4.0.5...v4.0.6) (2020-09-22)


### Bug Fixes

* **deps:** update dependency escaya to ^0.0.49 ([#854](https://github.com/mikro-orm/mikro-orm/issues/854)) ([d4737b6](https://github.com/mikro-orm/mikro-orm/commit/d4737b646fe52c5bf4797312835cc974f4fe7b7c))
* **migrations:** migrate only one version down with explicit tx ([50567dd](https://github.com/mikro-orm/mikro-orm/commit/50567ddd384ac2b53512925cade28e8debbb9f3b)), closes [#855](https://github.com/mikro-orm/mikro-orm/issues/855)
* **query-builder:** do not select 1:1 owner when auto-joining ([86c3032](https://github.com/mikro-orm/mikro-orm/commit/86c303229c2ac7b77d245000f64562c0cc529320)), closes [#858](https://github.com/mikro-orm/mikro-orm/issues/858)
* **query-builder:** fix auto-joining of 1:m PKs ([920995f](https://github.com/mikro-orm/mikro-orm/commit/920995f94070ff242b297d2837d83c7d9a9cb776)), closes [#857](https://github.com/mikro-orm/mikro-orm/issues/857)
* **query-builder:** fix count query with auto-joining of 1:1 ([9b8056c](https://github.com/mikro-orm/mikro-orm/commit/9b8056c7440b836d22c8175ba90adf70fc3b052e)), closes [#858](https://github.com/mikro-orm/mikro-orm/issues/858)
* **query-builder:** wrap nested array conditions with `$in` operator ([939989a](https://github.com/mikro-orm/mikro-orm/commit/939989add4f670deefe44f5a7faedb9b64155ba5)), closes [#860](https://github.com/mikro-orm/mikro-orm/issues/860)





## [4.0.5](https://github.com/mikro-orm/mikro-orm/compare/v4.0.4...v4.0.5) (2020-09-21)


### Bug Fixes

* **core:** fix merging results from QB to existing entity ([218098a](https://github.com/mikro-orm/mikro-orm/commit/218098ababb47dc3ad3e441d631cab5615251a0e))
* **schema:** defer creating of composite indexes + implement diffing ([f57b457](https://github.com/mikro-orm/mikro-orm/commit/f57b4571feb2aea7c955c5f7eb7470530133271e)), closes [#850](https://github.com/mikro-orm/mikro-orm/issues/850)


### Features

* **mapping:** make `@Unique` and `@Index` (optionally) typesafe ([afe6801](https://github.com/mikro-orm/mikro-orm/commit/afe68015765478d40fbab6701c11661d74e2cf77)), closes [#850](https://github.com/mikro-orm/mikro-orm/issues/850)





## [4.0.4](https://github.com/mikro-orm/mikro-orm/compare/v4.0.3...v4.0.4) (2020-09-19)


### Bug Fixes

* **core:** allow filter condition callbacks without arguments ([5b3401f](https://github.com/mikro-orm/mikro-orm/commit/5b3401f28cbfcc4e78707fb8110be418a695932a)), closes [#847](https://github.com/mikro-orm/mikro-orm/issues/847)
* **core:** allow filter condition callbacks without arguments ([da8fbfc](https://github.com/mikro-orm/mikro-orm/commit/da8fbfc5aa7c2a4a3b58325b4874125d2f67d2c1)), closes [#847](https://github.com/mikro-orm/mikro-orm/issues/847)
* **core:** allow querying `ArrayType` with a value ([e505358](https://github.com/mikro-orm/mikro-orm/commit/e50535816f318ff0c0c5edf68270920ff2cef520)), closes [#844](https://github.com/mikro-orm/mikro-orm/issues/844)
* **core:** improve metadata validation of STI relations ([0b97af8](https://github.com/mikro-orm/mikro-orm/commit/0b97af8404fd557836f8afae9cce255aca083873)), closes [#845](https://github.com/mikro-orm/mikro-orm/issues/845)
* **core:** update filter typing to allow async condition ([#848](https://github.com/mikro-orm/mikro-orm/issues/848)) ([2188f62](https://github.com/mikro-orm/mikro-orm/commit/2188f621163bebe9bbb74d1b693871fe22017d38))
* **deps:** update dependency escaya to ^0.0.44 ([#839](https://github.com/mikro-orm/mikro-orm/issues/839)) ([fedb41c](https://github.com/mikro-orm/mikro-orm/commit/fedb41cc53eeafb3e3e1540c46acc5f8f58f43b2))
* **deps:** update dependency escaya to ^0.0.45 ([#842](https://github.com/mikro-orm/mikro-orm/issues/842)) ([d9f9f05](https://github.com/mikro-orm/mikro-orm/commit/d9f9f0572a1bb1d5a5567a46b835fa1877cb3806))
* **query-builder:** fix mapping of 1:1 inverse sides ([a46281e](https://github.com/mikro-orm/mikro-orm/commit/a46281e0d8de6385e2c49fd250d284293421f2dc)), closes [#849](https://github.com/mikro-orm/mikro-orm/issues/849)
* **query-builder:** fix mapping of nested 1:1 properties ([9799e70](https://github.com/mikro-orm/mikro-orm/commit/9799e70bd7235695f4f1e55b25fe61bbc158eb38))


### Features

* **core:** allow setting loading strategy globally ([e4378ee](https://github.com/mikro-orm/mikro-orm/commit/e4378ee6dca5607a82e2bff3450e18f0a6668354)), closes [#834](https://github.com/mikro-orm/mikro-orm/issues/834)
* **migrations:** allow providing transaction context ([1089c86](https://github.com/mikro-orm/mikro-orm/commit/1089c861afcb31703a0dbdc82edf9674b2dd1576)), closes [#851](https://github.com/mikro-orm/mikro-orm/issues/851)


### Performance Improvements

* move reference to metadata to entity prototype + more improvements ([#843](https://github.com/mikro-orm/mikro-orm/issues/843)) ([f71e4c2](https://github.com/mikro-orm/mikro-orm/commit/f71e4c2b8dd0bbfb0658dc8a366444ec1a49c187)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)


### Reverts

* Revert "refactor: return `target` from decorator definition" ([e021617](https://github.com/mikro-orm/mikro-orm/commit/e02161774a904748cfa13e683fb2ce93d66403ca))





## [4.0.3](https://github.com/mikro-orm/mikro-orm/compare/v4.0.2...v4.0.3) (2020-09-15)


### Bug Fixes

* **core:** make a copy of custom type values to allow array diffing ([6ae72ae](https://github.com/mikro-orm/mikro-orm/commit/6ae72ae03054df16717a52041d5574a6f4a0d66d))


### Features

* **core:** allow using `AsyncLocalStorage` for request context ([47cd9a5](https://github.com/mikro-orm/mikro-orm/commit/47cd9a5798a70d57cfb9ac3ec7f2254a77aafdfb)), closes [#575](https://github.com/mikro-orm/mikro-orm/issues/575)


### Performance Improvements

* **core:** create the helper instance early ([f4f90eb](https://github.com/mikro-orm/mikro-orm/commit/f4f90ebe7d540164c2959c554a5245dda712b612))
* **core:** do not generate internal entity uuid ([9f46aa4](https://github.com/mikro-orm/mikro-orm/commit/9f46aa4a79c0ead726af3b2001f7edb257ecd676))
* **core:** do not use `em.merge()` internally ([6a1a6d6](https://github.com/mikro-orm/mikro-orm/commit/6a1a6d68b65a20b8f1a78bf644844427f3b2dd1a))
* **core:** remove WrappedEntity.__internal map ([2228fcb](https://github.com/mikro-orm/mikro-orm/commit/2228fcbd2eb7e19b2067b78f7b8fd2d2a5ce0916))
* **core:** skip processing of hooks when there are no hooks ([425784b](https://github.com/mikro-orm/mikro-orm/commit/425784bda59bee84a3663e133f9c451e45587226))
* **core:** store entity identifier on entity helper ([403acca](https://github.com/mikro-orm/mikro-orm/commit/403acca1973279e7509f2707cfb0240b8c6f92ae))
* **core:** store original entity data on entity helper ([6a91b01](https://github.com/mikro-orm/mikro-orm/commit/6a91b0101553de397667c048f1f8deb0ff94370d))





## [4.0.2](https://github.com/mikro-orm/mikro-orm/compare/v4.0.1...v4.0.2) (2020-09-11)


### Bug Fixes

* **core:** simplify `Collection` type args ([1fb6cec](https://github.com/mikro-orm/mikro-orm/commit/1fb6cecb29c95de9307c89518a99bbb35620b867))


### Features

* **entity-generator:** do not use ts-morph ([478a7bb](https://github.com/mikro-orm/mikro-orm/commit/478a7bb7f9ea80062caaef666b8308086842a44b))
* **migrations:** do not use ts-morph in migrations ([9800dc1](https://github.com/mikro-orm/mikro-orm/commit/9800dc114ae32d31bb3621fc771a8eb5324ae044))





## [4.0.1](https://github.com/mikro-orm/mikro-orm/compare/v4.0.0...v4.0.1) (2020-09-10)


### Bug Fixes

* **core:** hydrate user defined discriminator columns ([#831](https://github.com/mikro-orm/mikro-orm/issues/831)) ([8671440](https://github.com/mikro-orm/mikro-orm/commit/867144005f18ab7780b60803c40ed448e0b31a8c)), closes [#827](https://github.com/mikro-orm/mikro-orm/issues/827)
* **core:** refactor internals to reduce number of cycles ([#830](https://github.com/mikro-orm/mikro-orm/issues/830)) ([3994767](https://github.com/mikro-orm/mikro-orm/commit/3994767d93ef119d229bedffa77eb2ea3af5c775))



## [4.0.0](https://github.com/mikro-orm/mikro-orm/compare/v3.6.15...v4.0.0) (2020-09-08)

### Bug Fixes

* **cli:** custom tsconfig gets wrong path ([#597](https://github.com/mikro-orm/mikro-orm/issues/597)) ([3cdb5dd](https://github.com/mikro-orm/mikro-orm/commit/3cdb5ddab076c0d33008023c1a987e701c3b164f))
* **core:** add `RequestContext.createAsync()` for Koa ([ae3bc0f](https://github.com/mikro-orm/mikro-orm/commit/ae3bc0fa39404b879a215f575751fb591d40d01c)), closes [#709](https://github.com/mikro-orm/mikro-orm/issues/709)
* **core:** allow date to be used as primary key ([#609](https://github.com/mikro-orm/mikro-orm/issues/609)) ([d421be8](https://github.com/mikro-orm/mikro-orm/commit/d421be8dc463d36b94687477c999289fe31c5e59))
* **core:** allow having same property name as entity name ([6b9d4cd](https://github.com/mikro-orm/mikro-orm/commit/6b9d4cd6f66769d49ad2b16a570a888c27859396)), closes [#655](https://github.com/mikro-orm/mikro-orm/issues/655)
* **core:** allow hiding PKs in `toObject()` ([0a920dd](https://github.com/mikro-orm/mikro-orm/commit/0a920ddabfb98dc72061361d8630b9e64a16d8ea)), closes [#644](https://github.com/mikro-orm/mikro-orm/issues/644)
* **core:** allow populating FK as PK in `toJSON()` ([e05d780](https://github.com/mikro-orm/mikro-orm/commit/e05d780e8d1cb5a6506aaf12f4c7faec559dbff6))
* **core:** do not cascade merge new entities ([2b0f208](https://github.com/mikro-orm/mikro-orm/commit/2b0f208b3915cde1f7135b26539f7e57da465a4f))
* **core:** do not lookup in identity map with non-PK conditions ([4fb0e52](https://github.com/mikro-orm/mikro-orm/commit/4fb0e52534fd065897e9da794ba39ad05dd3d5d8)), closes [#625](https://github.com/mikro-orm/mikro-orm/issues/625)
* **core:** do not merge entity instances in `em.create()` ([50aaef8](https://github.com/mikro-orm/mikro-orm/commit/50aaef8ba2fb9d774c67f5568935b1f989bae625))
* **core:** fix `em.create()` with deeply nested data ([#683](https://github.com/mikro-orm/mikro-orm/issues/683)) ([a302473](https://github.com/mikro-orm/mikro-orm/commit/a302473164961e682c1d41ae27c9b5cc4d937204)), closes [#678](https://github.com/mikro-orm/mikro-orm/issues/678)
* **core:** fix default value for `cache.enabled` ([9be725f](https://github.com/mikro-orm/mikro-orm/commit/9be725fa3906323d4bc9788f54eccf74109d632b))
* **core:** fix extracting PK out of reference wrapper ([db037dc](https://github.com/mikro-orm/mikro-orm/commit/db037dc23e3343486266ecb84347c9148bd3747e)), closes [#589](https://github.com/mikro-orm/mikro-orm/issues/589)
* **core:** map values from returning clause via hydrator ([c5384b4](https://github.com/mikro-orm/mikro-orm/commit/c5384b4a61b8638d8a2b6aa9ffc3f1219930b83b)), closes [#725](https://github.com/mikro-orm/mikro-orm/issues/725)
* **core:** mark all properties as populated for new entities ([5f7fb8f](https://github.com/mikro-orm/mikro-orm/commit/5f7fb8f0cf17b9325e7f282eb969eaa4f1f0141b)), closes [#784](https://github.com/mikro-orm/mikro-orm/issues/784)
* **core:** reset collections when assigning to those not initialized ([e19a6b4](https://github.com/mikro-orm/mikro-orm/commit/e19a6b4b6b3b0ef12f1945d214794715f353dabd))
* **core:** support comments in tsconfig.json ([6506695](https://github.com/mikro-orm/mikro-orm/commit/6506695e1fe3e15ac4709bdb7eca46523c683ae6)), closes [#730](https://github.com/mikro-orm/mikro-orm/issues/730)
* **core:** support nullable bigints ([3bb2a2d](https://github.com/mikro-orm/mikro-orm/commit/3bb2a2d46e647309d7167fdfbf1e5e9dbc25cc9e)), closes [#631](https://github.com/mikro-orm/mikro-orm/issues/631)
* **core:** support self referencing with Reference wrapper ([fd1e158](https://github.com/mikro-orm/mikro-orm/commit/fd1e158d32ff4a911800d459f24246ad9409ee0d)), closes [#610](https://github.com/mikro-orm/mikro-orm/issues/610)
* **core:** throw when trying to call `em.remove(..., null)` ([77c52dd](https://github.com/mikro-orm/mikro-orm/commit/77c52dd191c9d5bbcc0e668ba3ea045344516a8f))
* **mapping:** support mixed M:N with composite PK on one side only ([a951918](https://github.com/mikro-orm/mikro-orm/commit/a95191831ce4e406cbbf43cc6ee27b1eecd3c31d))
* **mariadb:** enable `bigNumberStrings` toggle ([ee90c64](https://github.com/mikro-orm/mikro-orm/commit/ee90c64120460bcc2fa3af0f55213166411ed54a)), closes [#578](https://github.com/mikro-orm/mikro-orm/issues/578)
* **mongo:** add support for `$re` operator in mongo ([13fe6e5](https://github.com/mikro-orm/mikro-orm/commit/13fe6e5ce208fba6d7da23a2365b6e62bf5f88f8)), closes [#613](https://github.com/mikro-orm/mikro-orm/issues/613)
* **postgres:** time column type should be a string ([#774](https://github.com/mikro-orm/mikro-orm/issues/774)) ([237ddbf](https://github.com/mikro-orm/mikro-orm/commit/237ddbf24efe76a0457b92848e23a82defd0912e))
* **query-builder:** make sure `$or` and `$and` combined works correctly ([c8d3a34](https://github.com/mikro-orm/mikro-orm/commit/c8d3a3495861e497921fa5108c58497428247511)), closes [#792](https://github.com/mikro-orm/mikro-orm/issues/792)
* **query-builder:** make sure we use the right alias in complex `$and` queries ([522787e](https://github.com/mikro-orm/mikro-orm/commit/522787e6005555feece6e934f2badcb9a762fc35)), closes [#786](https://github.com/mikro-orm/mikro-orm/issues/786)
* **query-builder:** use correct operators in complex and/or conditions ([#803](https://github.com/mikro-orm/mikro-orm/issues/803)) ([aca0e10](https://github.com/mikro-orm/mikro-orm/commit/aca0e1053f3ab811b7af289d8f6d9f95f65daf7e))
* **schema:** do not create indexes for each composite PK ([91b38cb](https://github.com/mikro-orm/mikro-orm/commit/91b38cb2a93007862496ec9e7a8fff4a399af1ca)), closes [#760](https://github.com/mikro-orm/mikro-orm/issues/760)
* **postgres:** keep `bigint`/`numeric` types as string ([014f3b5](https://github.com/mikro-orm/mikro-orm/commit/014f3b5510d441b3cebbf511c679e77e661021d2)), closes [#324](https://github.com/mikro-orm/mikro-orm/issues/324)
* **sql:** pivot joining of m:n when no target entity needed directly ([2b0bb72](https://github.com/mikro-orm/mikro-orm/commit/2b0bb72a5c2819de96008ccdd597787d4ccc0625)), closes [#549](https://github.com/mikro-orm/mikro-orm/issues/549)
* **sql:** pivot joining of m:n when target entity is null ([3b05a59](https://github.com/mikro-orm/mikro-orm/commit/3b05a5918f490037b0c618e76b139dc8f57a1343)), closes [#548](https://github.com/mikro-orm/mikro-orm/issues/548)
* **sql:** rework implicit m:n pivot joining ([7928c50](https://github.com/mikro-orm/mikro-orm/commit/7928c50a6f5a2fea9c593c3ef4d70a73942a6dba))
* **sql:** support composite keys in `EntityCaseNamingStrategy` ([8d07727](https://github.com/mikro-orm/mikro-orm/commit/8d077272e0d69b9eec52fd4efa8f29f7a0f01cfa))
* **sql:** use composite FKs instead in schema generator ([f5c2302](https://github.com/mikro-orm/mikro-orm/commit/f5c2302041bd52e7e746655dc70e38055a3a161c))
* **utils:** ts-node check now runs in a webpack environment ([#657](https://github.com/mikro-orm/mikro-orm/issues/657)) ([4384019](https://github.com/mikro-orm/mikro-orm/commit/438401935ce2a36e46cebaba7911b33d0cc11657))


### Features

* **core:** add `driver.nativeInsertMany()` method ([#688](https://github.com/mikro-orm/mikro-orm/issues/688)) ([78b2341](https://github.com/mikro-orm/mikro-orm/commit/78b2341bb08214858d53c80594d47e7fe8d10edd)), closes [#442](https://github.com/mikro-orm/mikro-orm/issues/442)
* **core:** add `em.begin/commit/rollback` methods ([#717](https://github.com/mikro-orm/mikro-orm/issues/717)) ([5414c52](https://github.com/mikro-orm/mikro-orm/commit/5414c5224cf018f5ac38aac9b56c42eb2b5df324))
* **core:** add `EntityRepositoryType` symbol ([#698](https://github.com/mikro-orm/mikro-orm/issues/698)) ([ffae0a8](https://github.com/mikro-orm/mikro-orm/commit/ffae0a827025060963bf7599f0ed8d17633eadd2)), closes [#696](https://github.com/mikro-orm/mikro-orm/issues/696)
* **core:** add `expr` helper to allow custom expressions in EM API ([39ced1b](https://github.com/mikro-orm/mikro-orm/commit/39ced1b8e4f088e2806721247ac56349c15f1ef8)), closes [#802](https://github.com/mikro-orm/mikro-orm/issues/802)
* **core:** add property serializers ([3d94b93](https://github.com/mikro-orm/mikro-orm/commit/3d94b936bc7d1ca2fe0b355c272c22413b6dcfd1)), closes [#809](https://github.com/mikro-orm/mikro-orm/issues/809)
* **core:** add support for entity and property comment ([#668](https://github.com/mikro-orm/mikro-orm/issues/668)) ([c01b338](https://github.com/mikro-orm/mikro-orm/commit/c01b3386f8592fbbde204e02b38889ae3d80b0c0))
* **core:** add support for filters/scopes ([#663](https://github.com/mikro-orm/mikro-orm/issues/663)) ([c1025b9](https://github.com/mikro-orm/mikro-orm/commit/c1025b9de77d59f43e4786cbc56a792134bf8696)), closes [#385](https://github.com/mikro-orm/mikro-orm/issues/385)
* **core:** add support for flush events ([#642](https://github.com/mikro-orm/mikro-orm/issues/642)) ([1f12aff](https://github.com/mikro-orm/mikro-orm/commit/1f12affaf532e86cb75abc66e7e04f1f2a5ac0c7)), closes [#637](https://github.com/mikro-orm/mikro-orm/issues/637)
* **core:** add support for ordering by NULLS ([#677](https://github.com/mikro-orm/mikro-orm/issues/677)) ([74ee0cb](https://github.com/mikro-orm/mikro-orm/commit/74ee0cb1ccaac26fb4742d2ed6ae9f7c184ddf8c)), closes [#675](https://github.com/mikro-orm/mikro-orm/issues/675)
* **core:** allow persisting 1:m collections ([#686](https://github.com/mikro-orm/mikro-orm/issues/686)) ([379b289](https://github.com/mikro-orm/mikro-orm/commit/379b2891a1a71467db3ad0fb50ba328a09913a7b)), closes [#467](https://github.com/mikro-orm/mikro-orm/issues/467)
* **core:** allow using `knex.raw` in query params ([e6b9f0e](https://github.com/mikro-orm/mikro-orm/commit/e6b9f0ef696b0c13693222cbb6a843930f525812)), closes [#802](https://github.com/mikro-orm/mikro-orm/issues/802)
* **core:** allow using destructing assignments in entity ctors ([06a5490](https://github.com/mikro-orm/mikro-orm/commit/06a54908db89b9f438d8ce9308045a6c383b8120)), closes [#781](https://github.com/mikro-orm/mikro-orm/issues/781)
* **core:** execute hooks via `EventManager` ([#623](https://github.com/mikro-orm/mikro-orm/issues/623)) ([6a7f627](https://github.com/mikro-orm/mikro-orm/commit/6a7f6278a955ad4ace6dc398487db25a7c58d70e)), closes [#622](https://github.com/mikro-orm/mikro-orm/issues/622)
* **core:** expose populate parameter in `wrap(e).init()` ([d33432a](https://github.com/mikro-orm/mikro-orm/commit/d33432abdbf92060d4946f1a408f94eb51bfab87)), closes [#814](https://github.com/mikro-orm/mikro-orm/issues/814)
* **core:** readonly entity ([#738](https://github.com/mikro-orm/mikro-orm/issues/738)) ([7581592](https://github.com/mikro-orm/mikro-orm/commit/7581592644ac2c3be2fc98fdc3eb89afc67112f2))
* **core:** refactor internal dependencies to support Yarn PnP ([#645](https://github.com/mikro-orm/mikro-orm/issues/645)) ([7e21bb8](https://github.com/mikro-orm/mikro-orm/commit/7e21bb8ac64c235083708a522fdca60d458aaeb6))
* **core:** refactor merging to allow querying by custom type ([#800](https://github.com/mikro-orm/mikro-orm/issues/800)) ([bfbc5f8](https://github.com/mikro-orm/mikro-orm/commit/bfbc5f8df4c6b541983dfefb75467be5dc3b8901)), closes [#739](https://github.com/mikro-orm/mikro-orm/issues/739)
* **core:** support globs in `entities` ([#618](https://github.com/mikro-orm/mikro-orm/issues/618)) ([ee81b61](https://github.com/mikro-orm/mikro-orm/commit/ee81b618cc8dc53fc026be2533843f92a8353b3b)), closes [#605](https://github.com/mikro-orm/mikro-orm/issues/605)
* **core:** type safe references ([#691](https://github.com/mikro-orm/mikro-orm/issues/691)) ([77d64ba](https://github.com/mikro-orm/mikro-orm/commit/77d64ba4a137b14dd665a1e1b7cc400cbb6aa399)), closes [#214](https://github.com/mikro-orm/mikro-orm/issues/214)
* **core:** use custom errors for failHandler and metadata ([6db22af](https://github.com/mikro-orm/mikro-orm/commit/6db22af044aa1181050675ff04184ccb37d38bb5)), closes [#611](https://github.com/mikro-orm/mikro-orm/issues/611)
* **migrations:** add `Migration.execute()` method ([5c1f60a](https://github.com/mikro-orm/mikro-orm/commit/5c1f60aeeb128c2dfedfa08cc9b98d05c1582434)), closes [#770](https://github.com/mikro-orm/mikro-orm/issues/770)
* **migrations:** add support for initial migrations ([#818](https://github.com/mikro-orm/mikro-orm/issues/818)) ([26b2228](https://github.com/mikro-orm/mikro-orm/commit/26b2228740b1b47a73e3e037f210ebe0b64fefd9)), closes [#772](https://github.com/mikro-orm/mikro-orm/issues/772)
* **migrations:** allow specifying list of migrations ([#741](https://github.com/mikro-orm/mikro-orm/issues/741)) ([5a0f2a6](https://github.com/mikro-orm/mikro-orm/commit/5a0f2a6caebff1d40b47fcb49adb15d87413b4b8)), closes [#705](https://github.com/mikro-orm/mikro-orm/issues/705)
* **migrations:** allow using knex in migrations ([fc2fbaa](https://github.com/mikro-orm/mikro-orm/commit/fc2fbaac425ec608b0108c3128d23f9115707f99)), closes [#799](https://github.com/mikro-orm/mikro-orm/issues/799)
* **postgres:** add `$ilike`, `$overlap`, `$contains`, `$contained` ([3c59885](https://github.com/mikro-orm/mikro-orm/commit/3c59885a7bf8fc87f69f9bbb2c46012094b08f70)), closes [#641](https://github.com/mikro-orm/mikro-orm/issues/641)
* **query-builder:** allow ordering by custom expressions ([e4674c7](https://github.com/mikro-orm/mikro-orm/commit/e4674c7cfed8642d10e80ef75afed32b006f7faa)), closes [#707](https://github.com/mikro-orm/mikro-orm/issues/707)
* **query-builder:** make sure we do not prefix virtual props ([fd0766c](https://github.com/mikro-orm/mikro-orm/commit/fd0766c0b202f27c3379f7bbfc5322cd648cbfc6)), closes [#734](https://github.com/mikro-orm/mikro-orm/issues/734)
* **cli:** allow the use of TS path mapping ([#554](https://github.com/mikro-orm/mikro-orm/issues/554)) ([2444192](https://github.com/mikro-orm/mikro-orm/commit/2444192907374e984ff972e5754df667860da3f5))
* **core:** accept references in collection `add/remove/set` methods ([26d132f](https://github.com/mikro-orm/mikro-orm/commit/26d132faa9ec7cfea5e7dd0bf2585bd90bb56d59))
* **core:** add `connect: boolean` param to `MikroORM.init()` ([43a9ce9](https://github.com/mikro-orm/mikro-orm/commit/43a9ce9c108945b1b48677919113e4a2c1c3886e))
* **core:** add `having` to `FindOptions` ([952fd2f](https://github.com/mikro-orm/mikro-orm/commit/952fd2fe7ba619a0906133694e4888f57ad8cecc))
* **core:** add custom types for array, blob and json ([#559](https://github.com/mikro-orm/mikro-orm/issues/559)) ([7703cc5](https://github.com/mikro-orm/mikro-orm/commit/7703cc5fa5fa88fce8b589d0a51c8601211cc9f5)), closes [#476](https://github.com/mikro-orm/mikro-orm/issues/476)
* **core:** add pagination support (`QueryFlag.PAGINATE`) ([#544](https://github.com/mikro-orm/mikro-orm/issues/544)) ([d43241e](https://github.com/mikro-orm/mikro-orm/commit/d43241e4c5d36c38b3698bd586462d1d1c6126c7))
* **core:** add support for alternative loading strategies ([#556](https://github.com/mikro-orm/mikro-orm/issues/556)) ([0b89d4a](https://github.com/mikro-orm/mikro-orm/commit/0b89d4af61e3baf9d6be0b8ab1c16be7d337b8a5)), closes [#440](https://github.com/mikro-orm/mikro-orm/issues/440)
* **core:** add support for event subscribers ([#614](https://github.com/mikro-orm/mikro-orm/issues/614)) ([1281356](https://github.com/mikro-orm/mikro-orm/commit/1281356e94bcd93f3bb265bca784a0a25bd70cb5)), closes [#516](https://github.com/mikro-orm/mikro-orm/issues/516)
* **core:** add support for lazy scalar properties ([#585](https://github.com/mikro-orm/mikro-orm/issues/585)) ([cd8c683](https://github.com/mikro-orm/mikro-orm/commit/cd8c6833964d3cddf5b8d645a65839ee98bd1e8c)), closes [#427](https://github.com/mikro-orm/mikro-orm/issues/427)
* **core:** add support for Node.js 14 ([#522](https://github.com/mikro-orm/mikro-orm/issues/522)) ([2093af8](https://github.com/mikro-orm/mikro-orm/commit/2093af80e9973b998477cb67a235060e417cb8cd))
* **core:** add support for single table inheritance ([#503](https://github.com/mikro-orm/mikro-orm/issues/503)) ([8c45339](https://github.com/mikro-orm/mikro-orm/commit/8c453390457df6d915d11dcaaf26b83f6f549254)), closes [#33](https://github.com/mikro-orm/mikro-orm/issues/33)
* **core:** allow adding items to not initialized collections ([#489](https://github.com/mikro-orm/mikro-orm/issues/489)) ([8be8a4d](https://github.com/mikro-orm/mikro-orm/commit/8be8a4d5664005c137e1293c7907aa233e874324))
* **core:** allow adding items to not initialized collections ([#489](https://github.com/mikro-orm/mikro-orm/issues/489)) ([ca5eb64](https://github.com/mikro-orm/mikro-orm/commit/ca5eb64e16138a8f9cb5f72d69c4da165c8d2a13))
* **core:** do not cache metadata for other than ts-morph provider ([#569](https://github.com/mikro-orm/mikro-orm/issues/569)) ([49fb4eb](https://github.com/mikro-orm/mikro-orm/commit/49fb4eb42e72d73efe42532283359bb3a351f635))
* **core:** pass entity as parameter in `onCreate` and `onUpdate` ([#564](https://github.com/mikro-orm/mikro-orm/issues/564)) ([3044a19](https://github.com/mikro-orm/mikro-orm/commit/3044a1919607ee4e27fe0fc57135e9cc1b919ff0))
* **core:** split project into multiple packages ([#475](https://github.com/mikro-orm/mikro-orm/issues/475)) ([636e861](https://github.com/mikro-orm/mikro-orm/commit/636e8610573bd0f0c69da6331d048213794114e3))
* **core:** use custom exceptions for driver related errors ([#539](https://github.com/mikro-orm/mikro-orm/issues/539)) ([2c30679](https://github.com/mikro-orm/mikro-orm/commit/2c30679dffcfa195f6d88f885885b975c3b6dfdf))
* **discovery:** use both entity name and path as key in Metadat… ([#488](https://github.com/mikro-orm/mikro-orm/issues/488)) ([72f0aca](https://github.com/mikro-orm/mikro-orm/commit/72f0acaac2b6451b319af3f00bbcc7721ad89821))
* **mapping:** add support for embeddables ([#514](https://github.com/mikro-orm/mikro-orm/issues/514)) ([0fa06b1](https://github.com/mikro-orm/mikro-orm/commit/0fa06b1490894b395de1987fa414a7ac00f97307))
* **migrations:** support custom migration names ([8ea71b6](https://github.com/mikro-orm/mikro-orm/commit/8ea71b6e53d3683f695646ce2813d8285e5a3687)), closes [#449](https://github.com/mikro-orm/mikro-orm/issues/449)
* **mongo:** add `getCollection()` method to `MongoEntityManager` ([79a9a7d](https://github.com/mikro-orm/mikro-orm/commit/79a9a7d2e83afc74ff1e3b0abdf41124134e542f))
* **mongo:** allow creating any kind of index in mongo ([8fbe48a](https://github.com/mikro-orm/mikro-orm/commit/8fbe48a8485595fbb3363a5c2e8725be9bc23957))
* **mongo:** allow using different primary key types than ObjectId ([#568](https://github.com/mikro-orm/mikro-orm/issues/568)) ([e523794](https://github.com/mikro-orm/mikro-orm/commit/e523794126ffec7b541bc3bf79d02d26f5afcc9e)), closes [#349](https://github.com/mikro-orm/mikro-orm/issues/349)
* **postgres:** use `jsonb` column type by default ([b6c0578](https://github.com/mikro-orm/mikro-orm/commit/b6c057800234531d1ee8323d31d3649a7abd4853))
* **sql:** add `execute()` method to `SqlEntityManager` ([e389d40](https://github.com/mikro-orm/mikro-orm/commit/e389d4015c580ec3cdc81836ae910899aa901552))
* **sql:** add `groupBy` to `FindOptions` ([2f6687a](https://github.com/mikro-orm/mikro-orm/commit/2f6687ababadde684f9ca1e6dfb2912bd658a95e))
* **sql:** add `qb.raw()` to allow using raw snippets in QB ([c09a5b6](https://github.com/mikro-orm/mikro-orm/commit/c09a5b661d4b06c94017a78acce1ccee8479417e)), closes [#598](https://github.com/mikro-orm/mikro-orm/issues/598)
* **sql:** add support for computed properties via `@Formula()` ([#553](https://github.com/mikro-orm/mikro-orm/issues/553)) ([68b9336](https://github.com/mikro-orm/mikro-orm/commit/68b9336aed3f098dea9c91fc3a060fb87449f0e0))
* **sql:** add support for sub-queries ([#525](https://github.com/mikro-orm/mikro-orm/issues/525)) ([e07f8ad](https://github.com/mikro-orm/mikro-orm/commit/e07f8ad2d474a3fe3d0084e1b24750d3bd2d5b0a))
* **sql:** allow delete queries with auto-joining via sub-queries ([#538](https://github.com/mikro-orm/mikro-orm/issues/538)) ([e44bc56](https://github.com/mikro-orm/mikro-orm/commit/e44bc56997fef12bd2d5f4e849e931694b1dc5d0)), closes [#492](https://github.com/mikro-orm/mikro-orm/issues/492)
* **sql:** allow update queries with auto-joining via sub-queries ([#537](https://github.com/mikro-orm/mikro-orm/issues/537)) ([cff9a3a](https://github.com/mikro-orm/mikro-orm/commit/cff9a3a1e758856a43fb188c5a5cb2e511f532dc)), closes [#319](https://github.com/mikro-orm/mikro-orm/issues/319)
* **sql:** ensure correct table order in schema generator ([#617](https://github.com/mikro-orm/mikro-orm/issues/617)) ([b3949cf](https://github.com/mikro-orm/mikro-orm/commit/b3949cf06c413cebbda4dabc5fdb91952b35bb36))
* **sql:** initialize query builder in select mode ([#565](https://github.com/mikro-orm/mikro-orm/issues/565)) ([3e3abe7](https://github.com/mikro-orm/mikro-orm/commit/3e3abe7eb2d76711dd7fe0490f4557ea0fa1fbf2))
* **ts-morph:** add ORM version to cache invalidation logic ([f28119a](https://github.com/mikro-orm/mikro-orm/commit/f28119a8271c3037053924d39816d74880687865))
* **ts-morph:** infer nullability from property types ([4c45e00](https://github.com/mikro-orm/mikro-orm/commit/4c45e00373b2110896660ffc24f37cf8f6b28f82))
* **ts-morph:** use `.d.ts` files for ts-morph discovery ([#616](https://github.com/mikro-orm/mikro-orm/issues/616)) ([54ce064](https://github.com/mikro-orm/mikro-orm/commit/54ce064a7c9d90432d1eaeca3619abd252da345c))


### Performance Improvements

* **cli:** transpile only when using ts-node in CLI ([f739f39](https://github.com/mikro-orm/mikro-orm/commit/f739f397affa89b3bfed7ff5aad14246f79ebb60))
* **core:** do not generate sql when logging disabled ([f232bb3](https://github.com/mikro-orm/mikro-orm/commit/f232bb32c35880a716571dc12c4162e0b963b436)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** implement bulk deletes ([#757](https://github.com/mikro-orm/mikro-orm/issues/757)) ([d83f648](https://github.com/mikro-orm/mikro-orm/commit/d83f648f2c0bb45667de737ca34a34ea292100b1)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** improve performance of QB a bit ([efc044f](https://github.com/mikro-orm/mikro-orm/commit/efc044fe2ca69d5cadb9579adaf1f34d57762605)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** improve speed of inserting new items ([bfeb2e3](https://github.com/mikro-orm/mikro-orm/commit/bfeb2e3ed80e546c4e4b96f768881ca931351201)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** optimize QB for simple cases ([99cfca7](https://github.com/mikro-orm/mikro-orm/commit/99cfca7f53ce7247cd32d5aea027b66a7a2ae5d5)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** reduce usage of `wrap` helper internally ([66ffc3b](https://github.com/mikro-orm/mikro-orm/commit/66ffc3be4e0a6ac02657131d8d81c2188c3389fb)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** simplify `MetadataStorage.find()` method ([9abbe03](https://github.com/mikro-orm/mikro-orm/commit/9abbe03b957e48dfb80ebf61c4268149bab3f72c)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use actual Map for identity maps ([3645a20](https://github.com/mikro-orm/mikro-orm/commit/3645a200afc064160d696288aa33a212d51da456)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use `Set` instead of array for cycle lookups ([dff0c9d](https://github.com/mikro-orm/mikro-orm/commit/dff0c9dc43baf13ca79fa0b30a044a91257996d6)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)
* **core:** use `Set` instead of array for stacks in UoW ([12ba811](https://github.com/mikro-orm/mikro-orm/commit/12ba8111d1e0a282fcb2bc5c0d3f2dd5ab2fa532)), closes [#732](https://github.com/mikro-orm/mikro-orm/issues/732)


### BREAKING CHANGES

Please see the [upgrading guide](https://mikro-orm.io/docs/upgrading-v3-to-v4).
