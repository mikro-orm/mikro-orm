import { MikroORM, defineEntity, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers.js';

const Person = defineEntity({
  name: 'Person',
  properties: {
    id: p.integer().primary(),
    // goes first, so the cycle gets back to the root before its other relations are loaded
    friends: () => p.manyToMany(Person).inversedBy('friendOf'),
    friendOf: () => p.manyToMany(Person).mappedBy('friends'),
    mentor: () => p.manyToOne(Person).nullable(),
    students: () => p.oneToMany(Person).mappedBy('mentor'),
    buddy: () => p.oneToOne(Person).inversedBy('buddyOf').owner().nullable(),
    buddyOf: () => p.oneToOne(Person).mappedBy('buddy').nullable(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ dbName: ':memory:', entities: [Person] });
  await orm.schema.create();
  const em = orm.em.fork();
  await em.insertMany(Person, [{ id: 1 }, { id: 2 }, { id: 3 }]);

  // every relation forms a cycle: 1 -> 2 -> 3 -> 1
  for (const [id, next] of [
    [1, 2],
    [2, 3],
    [3, 1],
  ]) {
    const person = await em.findOneOrFail(Person, id, { populate: ['friends'] });
    person.friends.add(em.getReference(Person, next));
    person.buddy = em.getReference(Person, next);
    em.getReference(Person, next).mentor = person;
  }

  await em.flush();
});

afterAll(() => orm.close(true));

test.each([false, true])('`populate: *` ends on cyclic data (refresh: %s)', async refresh => {
  const mock = mockLogger(orm);
  mock.mockImplementation(() => {
    // an endless loop would never yield to the test timeout
    if (mock.mock.calls.length > 200) {
      throw new Error('Too many queries');
    }
  });
  const person = await orm.em.fork().findOneOrFail(Person, 1, { populate: ['*'], refresh });
  let current = person;

  for (const next of [2, 3, 1]) {
    expect(current.friends.getIdentifiers()).toEqual([next]);
    expect(current.buddy!.id).toBe(next);
    expect(current.buddy!.buddyOf!.id).toBe(current.id);
    expect(current.friends[0].friendOf.getIdentifiers()).toEqual([current.id]);
    expect(current.students.getIdentifiers()).toEqual([next]);
    current = current.students[0];
  }

  expect(current).toBe(person);
});
