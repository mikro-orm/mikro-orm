import { type Collection, EntitySchema, MikroORM } from '@mikro-orm/postgresql';
import { mockLogger, randomDbName } from '../../helpers.js';

interface Author {
  id: number;
  books: Collection<Book>;
  tags: Collection<Tag>;
}

interface Book {
  id: number;
  author?: Author;
}

interface Tag {
  id: number;
  authors: Collection<Author>;
}

const Author: EntitySchema<Author> = new EntitySchema<Author>({
  name: 'Author',
  schema: '*',
  properties: {
    id: { type: 'number', primary: true },
    books: { kind: '1:m', entity: () => Book, mappedBy: 'author' },
    tags: { kind: 'm:n', entity: () => Tag, owner: true, inversedBy: 'authors' },
  },
});
const Book: EntitySchema<Book> = new EntitySchema<Book>({
  name: 'Book',
  schema: '*',
  properties: {
    id: { type: 'number', primary: true },
    author: { kind: 'm:1', entity: () => Author, nullable: true },
  },
});
const Tag: EntitySchema<Tag> = new EntitySchema<Tag>({
  name: 'Tag',
  schema: 'shared',
  properties: {
    id: { type: 'number', primary: true },
    authors: { kind: 'm:n', entity: () => Author, mappedBy: 'tags' },
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Book, Tag], dbName: randomDbName(), colors: false });
  await orm.schema.ensureDatabase();
  await orm.schema.update(); // ignores the wildcard schema

  for (const schema of ['n1', 'n2']) {
    await orm.schema.update({ schema });
  }

  await orm.em.fork().insertMany(Tag, [{ id: 1 }, { id: 2 }, { id: 3 }]);

  for (const [schema, tags] of [
    ['n1', [1, 2]],
    ['n2', [3]],
  ] as const) {
    const em = orm.em.fork({ schema });
    em.create(Author, { id: 1, books: [{ id: tags[0] * 10 }], tags: tags.map(id => em.getReference(Tag, id)) });
    em.create(Book, { id: 100 });
    await em.flush();
  }
});

afterAll(async () => {
  await orm.schema.dropDatabase();
  await orm.close(true);
});

test.each([
  ['n1', [1, 2], [10]],
  ['n2', [3], [30]],
])('wildcard schema of the owner is used for the sub-query [%s]', async (schema, tags, books) => {
  const ids = (rows: { id: number }[]) => rows.map(r => r.id).sort();
  const author = await orm.em.fork().findOneOrFail(Author, 1, { schema });
  const mock = mockLogger(orm);
  expect(ids(await orm.em.fork().find(Tag, { id: author.tags }))).toEqual(tags);
  expect(mock.mock.calls[0][0]).toMatch(
    `from "shared"."tag" as "t0" where "t0"."id" in (select "a0"."tag_id" from "${schema}"."author_tags" as "a0" where "a0"."author_id" = 1)`,
  );
  expect(ids(await orm.em.fork().find(Book, { id: author.books }, { schema }))).toEqual(books);
  expect(ids(await orm.em.fork().find(Book, { id: { $nin: author.books } }, { schema }))).toEqual([100]);
  expect(mock.mock.calls[2][0]).toMatch(`not in (select "b0"."id" from "${schema}"."book" as "b0"`);

  const loaded = await orm.em.fork().findOneOrFail(Author, 1, { schema, populate: ['*'] });
  expect(ids(await orm.em.fork().find(Tag, { id: loaded.tags }))).toEqual(tags);
});
