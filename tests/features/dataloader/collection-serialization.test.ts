import { MikroORM, defineEntity, p, wrap } from '@mikro-orm/sql-js';
import { onTestFinished } from 'vitest';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    books: () => p.oneToMany(Book).mappedBy('author'),
    picks: () => p.manyToMany(Book),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    author: () => p.manyToOne(Author),
  },
});

test.each([false, true])('newly loaded collections serialize items with dataloader: %s', async dataloader => {
  const orm = await MikroORM.init({ entities: [Author, Book], dbName: ':memory:' });
  onTestFinished(() => orm.close(true));
  await orm.schema.create();
  const author = orm.em.create(Author, { id: 1 });
  const book = orm.em.create(Book, { id: 1, title: 'A Book', author });
  author.picks.add(book);
  await orm.em.flush();
  orm.em.clear();

  const loaded = await orm.em.findOneOrFail(Author, 1);
  await loaded.books.load({ dataloader });
  await loaded.picks.load({ dataloader, populate: false });

  expect(wrap(loaded).toObject()).toMatchObject({
    books: [{ id: 1, title: 'A Book' }],
    picks: [{ id: 1, title: 'A Book' }],
  });

  const refOnly = await orm.em.fork().findOneOrFail(Author, 1);
  await refOnly.picks.load({ dataloader, ref: true });
  expect(wrap(refOnly).toObject().picks).toEqual([1]);
});
