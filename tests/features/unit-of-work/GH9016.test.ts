import { Entity, PrimaryKey, Property, Unique } from "@mikro-orm/decorators/legacy";
import { MikroORM } from "@mikro-orm/sqlite";

@Entity()
class User {
  @PrimaryKey({ type: "number" })
  id!: number;

  @Unique()
  @Property({ type: "string" })
  email!: string;
}

test("queued flush settles after a failed flush (GH 9016)", async () => {
  const orm = await MikroORM.init({ entities: [User], dbName: ":memory:" });
  await orm.schema.create();
  orm.em.create(User, { email: "a@example.com" });
  await orm.em.flush();
  orm.em.create(User, { email: "a@example.com" });
  const first = orm.em.flush();
  const second = orm.em.flush();
  await expect(first).rejects.toThrow();
  await expect(second).resolves.toBeUndefined();
  await orm.close(true);
});
