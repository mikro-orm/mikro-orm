import { CommitOrderCalculator } from '@mikro-orm/core';

describe('CommitOrderCalculator', () => {
  const calc = new CommitOrderCalculator();

  test('Commit ordering 1', async () => {
    calc.addNode(1);
    calc.addNode(2);
    calc.addNode(3);
    calc.addNode(4);
    calc.addNode(5);

    calc.addDependency(1, 2, 1);
    calc.addDependency(2, 3, 1);
    calc.addDependency(3, 4, 1);
    calc.addDependency(5, 1, 1);

    const sorted = calc.sort();
    const correctOrder = [5, 1, 2, 3, 4];
    expect(sorted).toEqual(correctOrder);
  });

  test('Commit ordering 2', async () => {
    calc.addNode(1);
    calc.addNode(2);

    calc.addDependency(1, 2, 0);
    calc.addDependency(2, 1, 1);

    const sorted = calc.sort();
    const correctOrder = [2, 1];
    expect(sorted).toEqual(correctOrder);
  });

  test('Commit ordering 3', async () => {
    calc.addNode(1);
    calc.addNode(2);
    calc.addNode(3);
    calc.addNode(4);

    calc.addDependency(4, 1, 1);
    calc.addDependency(1, 2, 1);
    calc.addDependency(4, 3, 1);
    calc.addDependency(1, 4, 0);

    // There are multiple valid ordering for this constellation, but
    // the class4, class1, class2 ordering is important to break the cycle
    // on the nullable link.
    const correctOrders = [
      [4, 1, 2, 3],
      [4, 1, 3, 2],
      [4, 3, 1, 2],
    ];
    const sorted = calc.sort();
    expect(correctOrders).toContainEqual(sorted);
  });

  test('Commit ordering 4', async () => {
    calc.addNode(1);
    calc.addNode(2);
    calc.addNode(3);
    calc.addNode(4);
    calc.addNode(5);

    calc.addDependency(1, 2, 0.5);
    calc.addDependency(1, 3, 0.5);
    calc.addDependency(1, 4, 0);
    calc.addDependency(2, 3, 0.5);
    calc.addDependency(3, 1, 1);
    calc.addDependency(4, 5, 1);
    calc.addDependency(5, 3, 1);

    const sorted = calc.sort();
    const correctOrder = [4, 5, 3, 1, 2];
    expect(sorted).toEqual(correctOrder);
  });

  test.each([
    [1, 2, 3],
    [1, 3, 2],
    [2, 1, 3],
    [2, 3, 1],
    [3, 1, 2],
    [3, 2, 1],
  ])('weak edge is ignored when it closes a longer cycle (visiting %i, %i, %i)', (...nodes) => {
    nodes.forEach(node => calc.addNode(node));

    calc.addDependency(1, 2, 1);
    calc.addDependency(2, 3, 1);
    calc.addDependency(3, 1, 0);

    expect(calc.sort()).toEqual([1, 2, 3]);
  });

  test('node shared by several cycles is returned only once', () => {
    [1, 2, 3].forEach(node => calc.addNode(node));

    calc.addDependency(1, 3, 0);
    calc.addDependency(2, 1, 1);
    calc.addDependency(1, 2, 0);
    calc.addDependency(3, 1, 1);

    expect(calc.sort()).toEqual([3, 2, 1]);
  });

  test.each([
    [0, 1],
    [1, 0],
  ])('repeated edge keeps the highest weight (%i, %i)', (...weights) => {
    [1, 2].forEach(node => calc.addNode(node));

    weights.forEach(weight => calc.addDependency(2, 1, weight));
    calc.addDependency(1, 2, 0);

    expect(calc.sort()).toEqual([2, 1]);
  });
});
