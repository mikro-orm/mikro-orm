# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [7.2.17](https://github.com/mikro-orm/mikro-orm/compare/v7.2.16...v7.2.17) (2026-12-29)

**Note:** Version bump only for package @mikro-orm/mssql





## [7.2.16](https://github.com/mikro-orm/mikro-orm/compare/v7.2.15...v7.2.16) (2026-12-18)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.2.15](https://github.com/mikro-orm/mikro-orm/compare/v7.2.14...v7.2.15) (2026-12-16)

### Bug Fixes

- **mssql:** respect `encrypt` and `trustServerCertificate` parameters in `clientUrl` ([#8930](https://github.com/mikro-orm/mikro-orm/issues/8930)) ([1908669](https://github.com/mikro-orm/mikro-orm/commit/1908669ee54ba246e51e8304a5d085ca3755cd43)), closes [#8836](https://github.com/mikro-orm/mikro-orm/issues/8836)

## [7.2.14](https://github.com/mikro-orm/mikro-orm/compare/v7.2.13...v7.2.14) (2026-12-12)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.2.13](https://github.com/mikro-orm/mikro-orm/compare/v7.2.12...v7.2.13) (2026-11-27)

### Bug Fixes

- **schema:** quote introspected routine, view and dotted table names correctly ([#8850](https://github.com/mikro-orm/mikro-orm/issues/8850)) ([e9fd363](https://github.com/mikro-orm/mikro-orm/commit/e9fd363f19545f31dd753f6b15e3fcff5ba61ac1))

## [7.2.12](https://github.com/mikro-orm/mikro-orm/compare/v7.2.11...v7.2.12) (2026-11-25)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.2.11](https://github.com/mikro-orm/mikro-orm/compare/v7.2.10...v7.2.11) (2026-11-20)

### Bug Fixes

- **mssql:** quote schema, table and column names in schema helper queries ([#8784](https://github.com/mikro-orm/mikro-orm/issues/8784)) ([bd0e282](https://github.com/mikro-orm/mikro-orm/commit/bd0e282e3448f52e3cc3a1aeacae01e555a1acd3))
- **sql:** keep question marks in identifiers and inlined values out of placeholder matching ([#8769](https://github.com/mikro-orm/mikro-orm/issues/8769)) ([84b4ac6](https://github.com/mikro-orm/mikro-orm/commit/84b4ac643256e235da9f0e6b55482085421c57f8))
- **sql:** quote every part of dotted identifiers ([#8765](https://github.com/mikro-orm/mikro-orm/issues/8765)) ([527a554](https://github.com/mikro-orm/mikro-orm/commit/527a55475a7f293b6253bc9dc00f3996e41c7d05)), closes [#8760](https://github.com/mikro-orm/mikro-orm/issues/8760)

## [7.2.10](https://github.com/mikro-orm/mikro-orm/compare/v7.2.9...v7.2.10) (2026-11-16)

### Bug Fixes

- **mssql:** do not mark string properties with a custom column type as dirty after load ([#8747](https://github.com/mikro-orm/mikro-orm/issues/8747)) ([b5adf83](https://github.com/mikro-orm/mikro-orm/commit/b5adf839c0d1a1c67198c0b2d3bf78ca17fc2076)), closes [#8740](https://github.com/mikro-orm/mikro-orm/issues/8740)
- **mssql:** validate pooled connections without a query ([#8743](https://github.com/mikro-orm/mikro-orm/issues/8743)) ([5ca2b66](https://github.com/mikro-orm/mikro-orm/commit/5ca2b66f66770aa6534f2f32478450948206d2b1)), closes [#8741](https://github.com/mikro-orm/mikro-orm/issues/8741)

## [7.2.9](https://github.com/mikro-orm/mikro-orm/compare/v7.2.8...v7.2.9) (2026-11-12)

### Bug Fixes

- **mssql:** raise the default request timeout to 60s ([#8647](https://github.com/mikro-orm/mikro-orm/issues/8647)) ([7ac45dc](https://github.com/mikro-orm/mikro-orm/commit/7ac45dce633e68bbaa0b35db4f1c62e149387313))

## [7.2.8](https://github.com/mikro-orm/mikro-orm/compare/v7.2.7...v7.2.8) (2026-11-06)

### Bug Fixes

- **sql:** quote index names in `using` hints and validate `using` on `em.count()` ([#8613](https://github.com/mikro-orm/mikro-orm/issues/8613)) ([35fe690](https://github.com/mikro-orm/mikro-orm/commit/35fe690bf45ce72c4b86acb15d6de06fdbd09e8a))

## [7.2.7](https://github.com/mikro-orm/mikro-orm/compare/v7.2.6...v7.2.7) (2026-11-04)

### Bug Fixes

- **sql:** return one primary key per row from em.insertMany ([#8582](https://github.com/mikro-orm/mikro-orm/issues/8582)) ([0d3333a](https://github.com/mikro-orm/mikro-orm/commit/0d3333ab11b019a0c6461676838933f7ad92d806)), closes [#8575](https://github.com/mikro-orm/mikro-orm/issues/8575)

## [7.2.6](https://github.com/mikro-orm/mikro-orm/compare/v7.2.5...v7.2.6) (2026-10-31)

### Bug Fixes

- **core:** escape backslashes in string default values on the MySQL family ([#8554](https://github.com/mikro-orm/mikro-orm/issues/8554)) ([a69516e](https://github.com/mikro-orm/mikro-orm/commit/a69516ea21476b1b30cace5b62798ee20bdd15d8)), closes [#8553](https://github.com/mikro-orm/mikro-orm/issues/8553) [#8553](https://github.com/mikro-orm/mikro-orm/issues/8553)
- **core:** map MSSQL date results to strings so loaded entities are not dirty ([d16b6ab](https://github.com/mikro-orm/mikro-orm/commit/d16b6abb6947d83310cafed6d29dddacd46cc9f1)), closes [#8539](https://github.com/mikro-orm/mikro-orm/issues/8539)
- **mssql:** keep composite foreign key columns paired when introspecting ([#8449](https://github.com/mikro-orm/mikro-orm/issues/8449)) ([690e734](https://github.com/mikro-orm/mikro-orm/commit/690e7344dd92efb44ef7cbd1d7a51cb896c92ad3))
- **mssql:** write JSON values as Unicode literals ([#8542](https://github.com/mikro-orm/mikro-orm/issues/8542)) ([0316a53](https://github.com/mikro-orm/mikro-orm/commit/0316a53fc07a22dea7b8b4f0a67e3b51fbb6b2ce)), closes [#8541](https://github.com/mikro-orm/mikro-orm/issues/8541)
- **schema:** align introspected string defaults with the doubled-quote form ([#8553](https://github.com/mikro-orm/mikro-orm/issues/8553)) ([70946fb](https://github.com/mikro-orm/mikro-orm/commit/70946fbe1865e1f9b5503035faedadace2f67c49)), closes [#8517](https://github.com/mikro-orm/mikro-orm/issues/8517)
- **sql:** refuse to commit when rolling back to a savepoint failed ([#8462](https://github.com/mikro-orm/mikro-orm/issues/8462)) ([1610b60](https://github.com/mikro-orm/mikro-orm/commit/1610b6005b9ea0e41d7c2808c33bb8603b1d041b)), closes [#8458](https://github.com/mikro-orm/mikro-orm/issues/8458)

## [7.2.5](https://github.com/mikro-orm/mikro-orm/compare/v7.2.4...v7.2.5) (2026-10-09)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.2.4](https://github.com/mikro-orm/mikro-orm/compare/v7.2.3...v7.2.4) (2026-10-06)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.2.3](https://github.com/mikro-orm/mikro-orm/compare/v7.2.2...v7.2.3) (2026-09-30)

### Bug Fixes

- **mssql:** skip TPT child tables when reseeding identities in `clear()` ([#8358](https://github.com/mikro-orm/mikro-orm/issues/8358)) ([7a3614e](https://github.com/mikro-orm/mikro-orm/commit/7a3614e37a2503f99e426c6d59eaf0038b34e6b6))
- **sql:** restore a missing primary key in the schema diff ([#8355](https://github.com/mikro-orm/mikro-orm/issues/8355)) ([a0e4c75](https://github.com/mikro-orm/mikro-orm/commit/a0e4c75abd06d4a95860de3078f4e0c7988b7111))

## [7.2.2](https://github.com/mikro-orm/mikro-orm/compare/v7.2.1...v7.2.2) (2026-09-28)

### Bug Fixes

- **mssql:** handle OUTPUT results on tables with triggers ([#8295](https://github.com/mikro-orm/mikro-orm/issues/8295)) ([22a1b66](https://github.com/mikro-orm/mikro-orm/commit/22a1b661d64c03a22e53b46c69867cb18d35b589))
- **mssql:** preserve columns from heterogeneous upsert inputs ([#8296](https://github.com/mikro-orm/mikro-orm/issues/8296)) ([ed463e5](https://github.com/mikro-orm/mikro-orm/commit/ed463e5751c65fc229062bd044786f0f1251a6d4))
- **mssql:** restrict TPT identity inserts to the owning table ([#8297](https://github.com/mikro-orm/mikro-orm/issues/8297)) ([b07d131](https://github.com/mikro-orm/mikro-orm/commit/b07d13197339d1566754487b3fdcfa22b82e285f))
- **sql:** respect property returning hints on updates and upserts ([#8299](https://github.com/mikro-orm/mikro-orm/issues/8299)) ([4cb1ce3](https://github.com/mikro-orm/mikro-orm/commit/4cb1ce31f60f7a225b5462edf9db9975a8ca356a))

## [7.2.1](https://github.com/mikro-orm/mikro-orm/compare/v7.2.0...v7.2.1) (2026-09-19)

### Bug Fixes

- **mssql:** map legacy `ntext` and `image` column types ([#8288](https://github.com/mikro-orm/mikro-orm/issues/8288)) ([e46eddf](https://github.com/mikro-orm/mikro-orm/commit/e46eddf66a03e09b8736aa8ec27298de6ae2370a)), closes [#8287](https://github.com/mikro-orm/mikro-orm/issues/8287)

# [7.2.0](https://github.com/mikro-orm/mikro-orm/compare/v7.1.15...v7.2.0) (2026-09-07)

### Bug Fixes

- **core:** follow the platform's own null ordering in cursor pagination ([7d1b174](https://github.com/mikro-orm/mikro-orm/commit/7d1b174d01f4c76710c46b2e075f12b6c3290151))

### Features

- **core:** add `getNativeClient()` to access the underlying database client ([#8148](https://github.com/mikro-orm/mikro-orm/issues/8148)) ([27634ad](https://github.com/mikro-orm/mikro-orm/commit/27634adcf8c826c1bea3eb60cc62829567e23322)), closes [#8146](https://github.com/mikro-orm/mikro-orm/issues/8146)

## [7.1.15](https://github.com/mikro-orm/mikro-orm/compare/v7.1.14...v7.1.15) (2026-09-03)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.1.14](https://github.com/mikro-orm/mikro-orm/compare/v7.1.13...v7.1.14) (2026-08-26)

### Bug Fixes

- **core:** respect explicit join alias in JSON property conditions ([#8195](https://github.com/mikro-orm/mikro-orm/issues/8195)) ([16a147c](https://github.com/mikro-orm/mikro-orm/commit/16a147c16c86727ff36470c96086a443aa0e3e70)), closes [#8192](https://github.com/mikro-orm/mikro-orm/issues/8192)

## [7.1.13](https://github.com/mikro-orm/mikro-orm/compare/v7.1.12...v7.1.13) (2026-08-20)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.1.12](https://github.com/mikro-orm/mikro-orm/compare/v7.1.11...v7.1.12) (2026-08-17)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.1.11](https://github.com/mikro-orm/mikro-orm/compare/v7.1.10...v7.1.11) (2026-08-06)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.1.10](https://github.com/mikro-orm/mikro-orm/compare/v7.1.9...v7.1.10) (2026-08-04)

### Bug Fixes

- **mssql:** support predictable primary key names ([#8095](https://github.com/mikro-orm/mikro-orm/issues/8095)) ([b16daec](https://github.com/mikro-orm/mikro-orm/commit/b16daec207a72e4a922d511d13fecb172dfdd957))

## [7.1.9](https://github.com/mikro-orm/mikro-orm/compare/v7.1.8...v7.1.9) (2026-07-30)

### Bug Fixes

- **mssql:** execute `create trigger` in its own query batch ([#8072](https://github.com/mikro-orm/mikro-orm/issues/8072)) ([5d0420e](https://github.com/mikro-orm/mikro-orm/commit/5d0420edebc27454c09bba22ea7baf637d7c70e0))
- **mssql:** manage table and column comments via extended properties ([#8076](https://github.com/mikro-orm/mikro-orm/issues/8076)) ([d579f04](https://github.com/mikro-orm/mikro-orm/commit/d579f04aaf969c876d4630aab1369e369ad1807e))
- **sql:** normalize trigger bodies when generating DDL ([#8063](https://github.com/mikro-orm/mikro-orm/issues/8063)) ([32da92f](https://github.com/mikro-orm/mikro-orm/commit/32da92ff4f0d1af47db62a30e82cc4a0d6117839)), closes [#8061](https://github.com/mikro-orm/mikro-orm/issues/8061)

## [7.1.8](https://github.com/mikro-orm/mikro-orm/compare/v7.1.7...v7.1.8) (2026-07-28)

### Bug Fixes

- **sql:** order introspection queries so generated schema diffs are stable ([#8031](https://github.com/mikro-orm/mikro-orm/issues/8031)) ([25d956b](https://github.com/mikro-orm/mikro-orm/commit/25d956b3284ff40e3d7c5fd2bf527f5521f5d2ae))

## [7.1.7](https://github.com/mikro-orm/mikro-orm/compare/v7.1.6...v7.1.7) (2026-07-17)

### Bug Fixes

- **mssql:** map FK, CHECK, PK/unique, deadlock and lock-timeout errors to driver exceptions ([#7959](https://github.com/mikro-orm/mikro-orm/issues/7959)) ([adc52fc](https://github.com/mikro-orm/mikro-orm/commit/adc52fced854c89b6f6496b4c356f1910379d0c3))
- **mssql:** retry create database when the model database is locked ([#7985](https://github.com/mikro-orm/mikro-orm/issues/7985)) ([f528107](https://github.com/mikro-orm/mikro-orm/commit/f52810710c9fdea1d3e10cfcc80f9c12257edeb0))
- **sql:** validate order by direction against known values ([#7996](https://github.com/mikro-orm/mikro-orm/issues/7996)) ([3aba926](https://github.com/mikro-orm/mikro-orm/commit/3aba926fd07156f5e1ebf06294fd77ee1215bad5))

## [7.1.6](https://github.com/mikro-orm/mikro-orm/compare/v7.1.5...v7.1.6) (2026-07-13)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.1.5](https://github.com/mikro-orm/mikro-orm/compare/v7.1.4...v7.1.5) (2026-06-26)

### Bug Fixes

- **core:** skip view entities in schema.clear() ([#7880](https://github.com/mikro-orm/mikro-orm/issues/7880)) ([3b762fe](https://github.com/mikro-orm/mikro-orm/commit/3b762fe0bb82d45f1838355e17c3d553ea7c19d4)), closes [#7874](https://github.com/mikro-orm/mikro-orm/issues/7874)
- **mssql:** return result sets from callRoutine without OUT params ([#7879](https://github.com/mikro-orm/mikro-orm/issues/7879)) ([fbe7fd3](https://github.com/mikro-orm/mikro-orm/commit/fbe7fd317285c82786ab484a53b0c8fb2b3c0a34)), closes [#7872](https://github.com/mikro-orm/mikro-orm/issues/7872)

## [7.1.4](https://github.com/mikro-orm/mikro-orm/compare/v7.1.3...v7.1.4) (2026-06-06)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.1.3](https://github.com/mikro-orm/mikro-orm/compare/v7.1.2...v7.1.3) (2026-05-31)

### Features

- **core:** support onReserveConnection across SQL drivers ([#7815](https://github.com/mikro-orm/mikro-orm/issues/7815)) ([166c966](https://github.com/mikro-orm/mikro-orm/commit/166c9669c4668374d0a726e03a57390e3897000c)), closes [/github.com/mikro-orm/mikro-orm/discussions/6137#discussioncomment-16625910](https://github.com//github.com/mikro-orm/mikro-orm/discussions/6137/issues/discussioncomment-16625910)

## [7.1.2](https://github.com/mikro-orm/mikro-orm/compare/v7.1.1...v7.1.2) (2026-05-29)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.1.1](https://github.com/mikro-orm/mikro-orm/compare/v7.1.0...v7.1.1) (2026-05-22)

**Note:** Version bump only for package @mikro-orm/mssql

# [7.1.0](https://github.com/mikro-orm/mikro-orm/compare/v7.0.17...v7.1.0) (2026-05-20)

### Features

- **cli:** add `discovery:export` command ([#7335](https://github.com/mikro-orm/mikro-orm/issues/7335)) ([e38f5c4](https://github.com/mikro-orm/mikro-orm/commit/e38f5c4a10c8bef488a5236e8061c50605f97ad3)), closes [#7323](https://github.com/mikro-orm/mikro-orm/issues/7323) [#7323](https://github.com/mikro-orm/mikro-orm/issues/7323)
- **cli:** emit typed `EntityManager` alias from `discovery:export` ([#7756](https://github.com/mikro-orm/mikro-orm/issues/7756)) ([fd06439](https://github.com/mikro-orm/mikro-orm/commit/fd064396bd6e6b941204a0a62133cbe6b9f9bbfe))
- **core:** add `where` option for partial indexes and unique constraints ([#7593](https://github.com/mikro-orm/mikro-orm/issues/7593)) ([78d00e3](https://github.com/mikro-orm/mikro-orm/commit/78d00e3530d68001b875d3bf1be62a0d70bc822d))
- **core:** add column-level `collation` support for SQL drivers ([#7615](https://github.com/mikro-orm/mikro-orm/issues/7615)) ([12e3a73](https://github.com/mikro-orm/mikro-orm/commit/12e3a7321085ca974244d1c847f6f71e075c8ad8)), closes [#4286](https://github.com/mikro-orm/mikro-orm/issues/4286)
- **core:** add type-safe `using` option for index hints ([#7375](https://github.com/mikro-orm/mikro-orm/issues/7375)) ([3337b58](https://github.com/mikro-orm/mikro-orm/commit/3337b5812ee49841edb69b5c331ec06345fb440d)), closes [#7175](https://github.com/mikro-orm/mikro-orm/issues/7175)
- **core:** support stored procedures and functions ([#7693](https://github.com/mikro-orm/mikro-orm/issues/7693)) ([9bbbb8b](https://github.com/mikro-orm/mikro-orm/commit/9bbbb8b3f9e0bbcd9e1da9150fb9565f012ea210)), closes [#5253](https://github.com/mikro-orm/mikro-orm/issues/5253)
- **postgresql:** add support for table partitioning ([#7497](https://github.com/mikro-orm/mikro-orm/issues/7497)) ([63d0977](https://github.com/mikro-orm/mikro-orm/commit/63d0977edd86726b51e75ac74899457d1aa7bd92)), closes [#6944](https://github.com/mikro-orm/mikro-orm/issues/6944) [#6944](https://github.com/mikro-orm/mikro-orm/issues/6944)
- **schema:** add database trigger support ([#7379](https://github.com/mikro-orm/mikro-orm/issues/7379)) ([da4010d](https://github.com/mikro-orm/mikro-orm/commit/da4010d290f3aa3cc2bf0aa2fba31a694d53f38c)), closes [#5053](https://github.com/mikro-orm/mikro-orm/issues/5053)

## [7.0.17](https://github.com/mikro-orm/mikro-orm/compare/v7.0.16...v7.0.17) (2026-05-17)

### Bug Fixes

- **core:** merge index `columns` overrides with the full property list ([#7733](https://github.com/mikro-orm/mikro-orm/issues/7733)) ([7aad84b](https://github.com/mikro-orm/mikro-orm/commit/7aad84b99c6c018424eadb9ba0923b5f49e6f4bc))

## [7.0.16](https://github.com/mikro-orm/mikro-orm/compare/v7.0.15...v7.0.16) (2026-05-14)

### Bug Fixes

- **schema:** centralize identifier-length truncation across platforms ([#7706](https://github.com/mikro-orm/mikro-orm/issues/7706)) ([1987833](https://github.com/mikro-orm/mikro-orm/commit/1987833d79285c9d9b5623e0c0a388b790bd39ff))

## [7.0.15](https://github.com/mikro-orm/mikro-orm/compare/v7.0.14...v7.0.15) (2026-05-09)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.14](https://github.com/mikro-orm/mikro-orm/compare/v7.0.13...v7.0.14) (2026-05-04)

### Bug Fixes

- **core:** escape embedded quote characters in quoteIdentifier ([#7653](https://github.com/mikro-orm/mikro-orm/issues/7653)) ([3fadd28](https://github.com/mikro-orm/mikro-orm/commit/3fadd2873e5c0a8bd3a6fd750a48192e03e56405))
- **core:** escape JSON path keys in getSearchJsonPropertyKey ([#7656](https://github.com/mikro-orm/mikro-orm/issues/7656)) ([556d339](https://github.com/mikro-orm/mikro-orm/commit/556d3396b977705cec05d051ceef8c570c6e7d71))

### Features

- **sql:** add `MikroORM` and `defineConfig` variants in `@mikro-orm/sql` ([#7647](https://github.com/mikro-orm/mikro-orm/issues/7647)) ([ce31ff4](https://github.com/mikro-orm/mikro-orm/commit/ce31ff449901fe84274ee8e1eaa32c71ad99c93d))

## [7.0.13](https://github.com/mikro-orm/mikro-orm/compare/v7.0.12...v7.0.13) (2026-04-27)

### Bug Fixes

- **mssql:** clean up `.mdf/.ldf` files on drop ([#7621](https://github.com/mikro-orm/mikro-orm/issues/7621)) ([5d6ed58](https://github.com/mikro-orm/mikro-orm/commit/5d6ed583b5ec3e8b34e6e5133e071c17473b8085))
- **mssql:** use `set offline` instead of `set single_user` to drop databases ([#7620](https://github.com/mikro-orm/mikro-orm/issues/7620)) ([921cd81](https://github.com/mikro-orm/mikro-orm/commit/921cd81e2abaeb3dfe34ef02d2f012641e0f0601))

## [7.0.12](https://github.com/mikro-orm/mikro-orm/compare/v7.0.11...v7.0.12) (2026-04-23)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.11](https://github.com/mikro-orm/mikro-orm/compare/v7.0.10...v7.0.11) (2026-04-16)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.10](https://github.com/mikro-orm/mikro-orm/compare/v7.0.9...v7.0.10) (2026-04-10)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.9](https://github.com/mikro-orm/mikro-orm/compare/v7.0.8...v7.0.9) (2026-04-06)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.8](https://github.com/mikro-orm/mikro-orm/compare/v7.0.7...v7.0.8) (2026-04-01)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.7](https://github.com/mikro-orm/mikro-orm/compare/v7.0.6...v7.0.7) (2026-03-31)

### Bug Fixes

- **sql:** pass transaction context through schema introspection to avoid deadlock ([#7426](https://github.com/mikro-orm/mikro-orm/issues/7426)) ([2a1bc05](https://github.com/mikro-orm/mikro-orm/commit/2a1bc05452cd34361bcef8d8f0a1cc110bd6cf72)), closes [#7424](https://github.com/mikro-orm/mikro-orm/issues/7424)

## [7.0.6](https://github.com/mikro-orm/mikro-orm/compare/v7.0.5...v7.0.6) (2026-03-26)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.5](https://github.com/mikro-orm/mikro-orm/compare/v7.0.4...v7.0.5) (2026-03-23)

### Bug Fixes

- **mssql:** force-disconnect sessions before dropping database ([bdc45e4](https://github.com/mikro-orm/mikro-orm/commit/bdc45e49798cdb06515995fc98945ff9796ba224))

## [7.0.4](https://github.com/mikro-orm/mikro-orm/compare/v7.0.3...v7.0.4) (2026-03-20)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.3](https://github.com/mikro-orm/mikro-orm/compare/v7.0.2...v7.0.3) (2026-03-18)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.2](https://github.com/mikro-orm/mikro-orm/compare/v7.0.1...v7.0.2) (2026-03-14)

**Note:** Version bump only for package @mikro-orm/mssql

## [7.0.1](https://github.com/mikro-orm/mikro-orm/compare/v7.0.0...v7.0.1) (2026-03-11)

### Bug Fixes

- update peer dependency constraints to v7 and pin on release ([fbeace5](https://github.com/mikro-orm/mikro-orm/commit/fbeace54db9e8b0565fbd841a72cd5f5dee69bb7))

## [7.0.0](https://github.com/mikro-orm/mikro-orm/compare/v6.6.9...v7.0.0) (2026-03-11)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.6.8](https://github.com/mikro-orm/mikro-orm/compare/v6.6.7...v6.6.8) (2026-03-01)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.6.7](https://github.com/mikro-orm/mikro-orm/compare/v6.6.6...v6.6.7) (2026-02-15)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.6.6](https://github.com/mikro-orm/mikro-orm/compare/v6.6.5...v6.6.6) (2026-01-30)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.6.5](https://github.com/mikro-orm/mikro-orm/compare/v6.6.4...v6.6.5) (2026-01-21)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.6.4](https://github.com/mikro-orm/mikro-orm/compare/v6.6.3...v6.6.4) (2026-01-14)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.6.3](https://github.com/mikro-orm/mikro-orm/compare/v6.6.2...v6.6.3) (2026-01-04)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.6.2](https://github.com/mikro-orm/mikro-orm/compare/v6.6.1...v6.6.2) (2025-12-07)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.6.1](https://github.com/mikro-orm/mikro-orm/compare/v6.6.0...v6.6.1) (2025-11-25)

**Note:** Version bump only for package @mikro-orm/mssql

# [6.6.0](https://github.com/mikro-orm/mikro-orm/compare/v6.5.9...v6.6.0) (2025-11-11)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.5.9](https://github.com/mikro-orm/mikro-orm/compare/v6.5.8...v6.5.9) (2025-10-23)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.5.8](https://github.com/mikro-orm/mikro-orm/compare/v6.5.7...v6.5.8) (2025-10-13)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.5.7](https://github.com/mikro-orm/mikro-orm/compare/v6.5.6...v6.5.7) (2025-10-06)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.5.6](https://github.com/mikro-orm/mikro-orm/compare/v6.5.5...v6.5.6) (2025-09-25)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.5.5](https://github.com/mikro-orm/mikro-orm/compare/v6.5.4...v6.5.5) (2025-09-21)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.5.4](https://github.com/mikro-orm/mikro-orm/compare/v6.5.3...v6.5.4) (2025-09-17)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.5.3](https://github.com/mikro-orm/mikro-orm/compare/v6.5.2...v6.5.3) (2025-09-13)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.5.2](https://github.com/mikro-orm/mikro-orm/compare/v6.5.1...v6.5.2) (2025-09-02)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.5.1](https://github.com/mikro-orm/mikro-orm/compare/v6.5.0...v6.5.1) (2025-08-27)

**Note:** Version bump only for package @mikro-orm/mssql

# [6.5.0](https://github.com/mikro-orm/mikro-orm/compare/v6.4.16...v6.5.0) (2025-08-27)

### Bug Fixes

- **core:** respect logger context in queries from `flush` and others ([#6777](https://github.com/mikro-orm/mikro-orm/issues/6777)) ([083a1ee](https://github.com/mikro-orm/mikro-orm/commit/083a1eec70c065c49023d10363d976662e1daf4a)), closes [#6776](https://github.com/mikro-orm/mikro-orm/issues/6776)

### Features

- **schema:** allow wilcard-schema friendly index expression ([#6706](https://github.com/mikro-orm/mikro-orm/issues/6706)) ([688043a](https://github.com/mikro-orm/mikro-orm/commit/688043acdc306b7d898fed55e70571a044ac8a4f)), closes [#6446](https://github.com/mikro-orm/mikro-orm/issues/6446)

## [6.4.16](https://github.com/mikro-orm/mikro-orm/compare/v6.4.15...v6.4.16) (2025-05-30)

### Features

- **mssql:** allow inserting when triggers are present in mssql tables ([#6662](https://github.com/mikro-orm/mikro-orm/issues/6662)) ([efafb9b](https://github.com/mikro-orm/mikro-orm/commit/efafb9b1f8683ce7b25527f7b18644942d737b84))

## [6.4.15](https://github.com/mikro-orm/mikro-orm/compare/v6.4.14...v6.4.15) (2025-05-09)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.14](https://github.com/mikro-orm/mikro-orm/compare/v6.4.13...v6.4.14) (2025-05-05)

### Bug Fixes

- **mssql:** handle mapping for order by expressions with nulls first/last ([#6618](https://github.com/mikro-orm/mikro-orm/issues/6618)) ([2cae74b](https://github.com/mikro-orm/mikro-orm/commit/2cae74b36c6930a3af4b187760384a75523815d4))

## [6.4.13](https://github.com/mikro-orm/mikro-orm/compare/v6.4.12...v6.4.13) (2025-04-12)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.12](https://github.com/mikro-orm/mikro-orm/compare/v6.4.11...v6.4.12) (2025-04-06)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.11](https://github.com/mikro-orm/mikro-orm/compare/v6.4.10...v6.4.11) (2025-03-21)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.10](https://github.com/mikro-orm/mikro-orm/compare/v6.4.9...v6.4.10) (2025-03-16)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.9](https://github.com/mikro-orm/mikro-orm/compare/v6.4.8...v6.4.9) (2025-03-07)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.8](https://github.com/mikro-orm/mikro-orm/compare/v6.4.7...v6.4.8) (2025-03-06)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.7](https://github.com/mikro-orm/mikro-orm/compare/v6.4.6...v6.4.7) (2025-02-22)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.6](https://github.com/mikro-orm/mikro-orm/compare/v6.4.5...v6.4.6) (2025-02-12)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.5](https://github.com/mikro-orm/mikro-orm/compare/v6.4.4...v6.4.5) (2025-01-30)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.4](https://github.com/mikro-orm/mikro-orm/compare/v6.4.3...v6.4.4) (2025-01-23)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.3](https://github.com/mikro-orm/mikro-orm/compare/v6.4.2...v6.4.3) (2025-01-08)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.4.2](https://github.com/mikro-orm/mikro-orm/compare/v6.4.1...v6.4.2) (2024-12-22)

### Bug Fixes

- **entity-generator:** support multi-line comments ([#6290](https://github.com/mikro-orm/mikro-orm/issues/6290)) ([4fdb169](https://github.com/mikro-orm/mikro-orm/commit/4fdb1696b5527842fa2c1975a7961b478e71dfe3)), closes [#6286](https://github.com/mikro-orm/mikro-orm/issues/6286)

## [6.4.1](https://github.com/mikro-orm/mikro-orm/compare/v6.4.0...v6.4.1) (2024-12-08)

**Note:** Version bump only for package @mikro-orm/mssql

# [6.4.0](https://github.com/mikro-orm/mikro-orm/compare/v6.3.13...v6.4.0) (2024-11-11)

### Features

- **mssql:** add support for smalldatetime type ([#6128](https://github.com/mikro-orm/mikro-orm/issues/6128)) ([998509b](https://github.com/mikro-orm/mikro-orm/commit/998509bf22dcd85f87e2506323ca4e3ceee052f6)), closes [#5904](https://github.com/mikro-orm/mikro-orm/issues/5904)

## [6.3.13](https://github.com/mikro-orm/mikro-orm/compare/v6.3.12...v6.3.13) (2024-10-06)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.3.12](https://github.com/mikro-orm/mikro-orm/compare/v6.3.11...v6.3.12) (2024-10-01)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.3.11](https://github.com/mikro-orm/mikro-orm/compare/v6.3.10...v6.3.11) (2024-09-26)

### Bug Fixes

- **core:** support atomic updates on properties with custom types ([951284b](https://github.com/mikro-orm/mikro-orm/commit/951284bd66457a74ae7c2eca5a87f7918a0ecd13)), closes [#6030](https://github.com/mikro-orm/mikro-orm/issues/6030)

## [6.3.10](https://github.com/mikro-orm/mikro-orm/compare/v6.3.9...v6.3.10) (2024-09-15)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.3.9](https://github.com/mikro-orm/mikro-orm/compare/v6.3.8...v6.3.9) (2024-09-09)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.3.8](https://github.com/mikro-orm/mikro-orm/compare/v6.3.7...v6.3.8) (2024-09-04)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.3.7](https://github.com/mikro-orm/mikro-orm/compare/v6.3.6...v6.3.7) (2024-08-28)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.3.6](https://github.com/mikro-orm/mikro-orm/compare/v6.3.5...v6.3.6) (2024-08-14)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.3.5](https://github.com/mikro-orm/mikro-orm/compare/v6.3.4...v6.3.5) (2024-08-11)

### Bug Fixes

- **entity-generator:** ensure `columnType` is emitted correctly and when necessary ([#5930](https://github.com/mikro-orm/mikro-orm/issues/5930)) ([72333ad](https://github.com/mikro-orm/mikro-orm/commit/72333ad506129834185f39d44457fdfb947df35c)), closes [#5928](https://github.com/mikro-orm/mikro-orm/issues/5928)
- **postgres:** respect `timezone` option and interpret `timestamp` columns in UTC by default ([#5916](https://github.com/mikro-orm/mikro-orm/issues/5916)) ([1da0722](https://github.com/mikro-orm/mikro-orm/commit/1da07220ea5ac3f70b9244605b5e6367cf8f8d0c)), closes [#5591](https://github.com/mikro-orm/mikro-orm/issues/5591)

## [6.3.4](https://github.com/mikro-orm/mikro-orm/compare/v6.3.3...v6.3.4) (2024-08-06)

### Bug Fixes

- **mssql:** convert tuple comparison queries to simple `and/or` conditions ([#5906](https://github.com/mikro-orm/mikro-orm/issues/5906)) ([c3c3519](https://github.com/mikro-orm/mikro-orm/commit/c3c3519db72ab15810fcb65d764541ab1fcc0130))

## [6.3.3](https://github.com/mikro-orm/mikro-orm/compare/v6.3.2...v6.3.3) (2024-08-03)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.3.2](https://github.com/mikro-orm/mikro-orm/compare/v6.3.1...v6.3.2) (2024-08-01)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.3.1](https://github.com/mikro-orm/mikro-orm/compare/v6.3.0...v6.3.1) (2024-07-25)

### Bug Fixes

- **mssql:** do not escape charecters that don't need escaping ([#5860](https://github.com/mikro-orm/mikro-orm/issues/5860)) ([6730978](https://github.com/mikro-orm/mikro-orm/commit/6730978b6c7003e45ed97f9d2d7c5c0bc9262e26)), closes [mikro-orm#5811](https://github.com/mikro-orm/issues/5811)
- **mssql:** do not escape new line character ([97919ce](https://github.com/mikro-orm/mikro-orm/commit/97919ce479fc5e2e00a3bf24a511ec29a2279d1b)), closes [#5811](https://github.com/mikro-orm/mikro-orm/issues/5811)

# [6.3.0](https://github.com/mikro-orm/mikro-orm/compare/v6.2.9...v6.3.0) (2024-07-18)

### Bug Fixes

- **core:** improve handling of JSON properties to support numeric strings in all drivers ([#5780](https://github.com/mikro-orm/mikro-orm/issues/5780)) ([fc50c5f](https://github.com/mikro-orm/mikro-orm/commit/fc50c5f5f28f0764115631900edac24bc734afa4)), closes [#5773](https://github.com/mikro-orm/mikro-orm/issues/5773)
- **mssql:** add proper support for MSSQL's native "varchar" type ([#5685](https://github.com/mikro-orm/mikro-orm/issues/5685)) ([0b514ce](https://github.com/mikro-orm/mikro-orm/commit/0b514ce7378df21ef414027f993267f2ecbe681a))
- **mssql:** fix handling of non-UTC timezones ([e78696c](https://github.com/mikro-orm/mikro-orm/commit/e78696c548e14be3e00ba5595697816db4c9dd52)), closes [#5695](https://github.com/mikro-orm/mikro-orm/issues/5695)
- **mssql:** only escape strings and unicode strings when necessary ([#5786](https://github.com/mikro-orm/mikro-orm/issues/5786)) ([b4e0914](https://github.com/mikro-orm/mikro-orm/commit/b4e0914772356285bcbb9362a4df2044438b4cd7)), closes [#5811](https://github.com/mikro-orm/mikro-orm/issues/5811)

### Features

- **core:** addz `Platform.getDefaultVarcharLength` and optional `Type.getDefaultLength` ([#5749](https://github.com/mikro-orm/mikro-orm/issues/5749)) ([29dcdeb](https://github.com/mikro-orm/mikro-orm/commit/29dcdeb5e4c3f84e43c154fe3eb81a113c6d1470))
- **core:** implement "character" type (DB type "char") ([#5684](https://github.com/mikro-orm/mikro-orm/issues/5684)) ([9fa5fad](https://github.com/mikro-orm/mikro-orm/commit/9fa5fad5e3955cdcdee89aa12c8b3dd4841b2045))
- **query-builder:** infer `Loaded` hint based on `joinAndSelect` calls ([#5482](https://github.com/mikro-orm/mikro-orm/issues/5482)) ([d18da6b](https://github.com/mikro-orm/mikro-orm/commit/d18da6b8cfce84ffaf480a27b869b79efbc70fb6))

## [6.2.9](https://github.com/mikro-orm/mikro-orm/compare/v6.2.8...v6.2.9) (2024-05-31)

### Bug Fixes

- **mssql:** account for quotes in table names ([#5637](https://github.com/mikro-orm/mikro-orm/issues/5637)) ([0343609](https://github.com/mikro-orm/mikro-orm/commit/0343609c3e99d1fe5e4024a7afe0aaa2b2d6d980))
- **mssql:** fix creating migrations due to a missing helper method ([#5644](https://github.com/mikro-orm/mikro-orm/issues/5644)) ([90e27c2](https://github.com/mikro-orm/mikro-orm/commit/90e27c275d7db46269ee721e049dcfe09b274abe)), closes [#5633](https://github.com/mikro-orm/mikro-orm/issues/5633)
- **mssql:** fix ensuring the database exists on older SQL Server versions ([f0a5790](https://github.com/mikro-orm/mikro-orm/commit/f0a5790de0b08978983a3af82122e0f5045531dc)), closes [#5638](https://github.com/mikro-orm/mikro-orm/issues/5638)

## [6.2.8](https://github.com/mikro-orm/mikro-orm/compare/v6.2.7...v6.2.8) (2024-05-21)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.2.7](https://github.com/mikro-orm/mikro-orm/compare/v6.2.6...v6.2.7) (2024-05-18)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.2.6](https://github.com/mikro-orm/mikro-orm/compare/v6.2.5...v6.2.6) (2024-05-14)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.2.5](https://github.com/mikro-orm/mikro-orm/compare/v6.2.4...v6.2.5) (2024-05-05)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.2.4](https://github.com/mikro-orm/mikro-orm/compare/v6.2.3...v6.2.4) (2024-05-02)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.2.3](https://github.com/mikro-orm/mikro-orm/compare/v6.2.2...v6.2.3) (2024-04-24)

**Note:** Version bump only for package @mikro-orm/mssql

## [6.2.2](https://github.com/mikro-orm/mikro-orm/compare/v6.2.1...v6.2.2) (2024-04-20)

### Bug Fixes

- **mssql:** declare `import` types explicitly ([02494bf](https://github.com/mikro-orm/mikro-orm/commit/02494bf129e15261ba17218288a840120fedb089)), closes [#5462](https://github.com/mikro-orm/mikro-orm/issues/5462)

## [6.2.1](https://github.com/mikro-orm/mikro-orm/compare/v6.2.0...v6.2.1) (2024-04-12)

### Bug Fixes

- **mssql:** support instance names in `host` ([dc7dc4c](https://github.com/mikro-orm/mikro-orm/commit/dc7dc4cecfc8e3c426ce8c679365c8efa7705370)), closes [#5441](https://github.com/mikro-orm/mikro-orm/issues/5441)

# [6.2.0](https://github.com/mikro-orm/mikro-orm/compare/v6.1.12...v6.2.0) (2024-04-09)

### Features

- **mssql:** add MS SQL Server driver ([#1375](https://github.com/mikro-orm/mikro-orm/issues/1375)) ([eeaad45](https://github.com/mikro-orm/mikro-orm/commit/eeaad45a60b3ef4732d5ba9eafc8719998e52181)), closes [#771](https://github.com/mikro-orm/mikro-orm/issues/771)
