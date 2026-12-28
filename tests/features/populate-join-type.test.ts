import { Collection, Entity, LoadStrategy, ManyToOne, MikroORM, OneToMany, PrimaryKey, Property } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers';

@Entity()
class Author {

  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @OneToMany(() => Book, b => b.author)
  books = new Collection<Book>(this);

}

@Entity()
class Book {

  @PrimaryKey()
  id!: number;

  @Property()
  title!: string;

  @ManyToOne(() => Author)
  author!: Author;

}

describe('populate hint joinType', () => {

  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({
      entities: [Author, Book],
      dbName: ':memory:',
    });
    await orm.schema.refreshDatabase();

    const author = orm.em.create(Author, { name: 'Albert Camus' });
    orm.em.create(Book, { title: 'The Stranger', author });
    orm.em.create(Book, { title: 'The Plague', author });
    await orm.em.flush();
    orm.em.clear();
  });

  afterAll(() => orm.close(true));

  test.each([['cross join'], ['nested left join'], ['INNER JOIN'], [['inner join']], [1]])('unsupported joinType %j is rejected', async joinType => {
    const mock = mockLogger(orm, ['query']);
    const em = orm.em.fork();
    const message = /^Invalid 'joinType' value .+, expected 'inner join' or 'left join'\.$/;

    const populate = [{ field: 'books', strategy: LoadStrategy.JOINED, joinType }] as any;
    await expect(em.find(Author, {}, { populate })).rejects.toThrow(message);
    await expect(em.findOne(Author, { name: 'Albert Camus' }, { populate })).rejects.toThrow(message);

    const nested = [{ field: 'books', children: [{ field: 'author', joinType }] }] as any;
    await expect(em.find(Author, {}, { populate: nested, strategy: LoadStrategy.JOINED })).rejects.toThrow(message);

    expect(mock).not.toHaveBeenCalled();
  });

  test.each(['inner join', 'left join'])('object populate hint respects %j', async joinType => {
    const mock = mockLogger(orm, ['query']);
    const populate = [{ field: 'books', strategy: LoadStrategy.JOINED, joinType }] as any;
    const authors = await orm.em.fork().find(Author, {}, { populate });
    expect(authors[0].books).toHaveLength(2);
    expect(mock.mock.calls[0][0]).toContain(`${joinType} \`book\``);
  });

});
