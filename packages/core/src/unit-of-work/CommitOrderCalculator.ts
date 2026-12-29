import type { EntityProperty } from '../typings.js';
import { ReferenceKind } from '../enums.js';

export const enum NodeState {
  NOT_VISITED = 0,
  IN_PROGRESS = 1,
  VISITED = 2,
}

type Hash = number;

export interface Node {
  hash: Hash;
  state: NodeState;
  dependencies: Map<Hash, Edge>;
}

export interface Edge {
  from: Hash;
  to: Hash;
  weight: number;
}

/**
 * CommitOrderCalculator implements topological sorting, which is an ordering
 * algorithm for directed graphs (DG) and/or directed acyclic graphs (DAG) by
 * using a depth-first searching (DFS) to traverse the graph built in memory.
 * This algorithm have a linear running time based on nodes (V) and dependency
 * between the nodes (E), resulting in a computational complexity of O(V + E).
 *
 * Based on https://github.com/doctrine/orm/blob/master/lib/Doctrine/ORM/Internal/CommitOrderCalculator.php
 * @internal
 */
export class CommitOrderCalculator {
  /** Matrix of nodes, keys are provided hashes and values are the node definition objects. */
  #nodes = new Map<Hash, Node>();

  /** Volatile variable holding calculated nodes during sorting process. */
  #sortedNodeList: Hash[] = [];

  /**
   * Checks for node existence in graph.
   */
  hasNode(hash: Hash): boolean {
    return this.#nodes.has(hash);
  }

  /**
   * Adds a new node to the graph, assigning its hash.
   */
  addNode(hash: Hash): void {
    this.#nodes.set(hash, { hash, state: NodeState.NOT_VISITED, dependencies: new Map() });
  }

  /**
   * Adds a new dependency (edge) to the graph using their hashes. The highest weight wins for repeated edges.
   */
  addDependency(from: Hash, to: Hash, weight: number): void {
    const { dependencies } = this.#nodes.get(from)!;
    dependencies.set(to, { from, to, weight: Math.max(weight, dependencies.get(to)?.weight ?? 0) });
  }

  discoverProperty(prop: EntityProperty, entityName: Hash): void {
    const toOneOwner =
      (prop.kind === ReferenceKind.ONE_TO_ONE && prop.owner) || prop.kind === ReferenceKind.MANY_TO_ONE;
    const toManyOwner = prop.kind === ReferenceKind.MANY_TO_MANY && prop.owner && !prop.pivotEntity;

    if (!toOneOwner && !toManyOwner) {
      return;
    }

    // TPT tables are separate nodes and the FK references the target's own table, not the root
    const propertyType = (prop.targetMeta?.inheritanceType === 'tpt' ? prop.targetMeta : prop.targetMeta?.root)?._id;

    if (propertyType == null || !this.hasNode(propertyType)) {
      return;
    }

    this.addDependency(propertyType, entityName, prop.nullable || prop.persist === false ? 0 : 1);
  }

  /**
   * Return a valid order list of all current nodes.
   * The desired topological sorting is the reverse post order of these searches.
   *
   * @internal Highly performance-sensitive method.
   */
  sort(): Hash[] {
    for (const vertex of this.#nodes.values()) {
      if (vertex.state !== NodeState.NOT_VISITED) {
        continue;
      }

      this.visit(vertex);
    }

    const sortedList = this.#sortedNodeList.reverse();
    this.#nodes = new Map();
    this.#sortedNodeList = [];

    return sortedList;
  }

  /**
   * Visit a given node definition for reordering.
   *
   * @internal Highly performance-sensitive method.
   */
  private visit(node: Node): void {
    node.state = NodeState.IN_PROGRESS;

    for (const edge of node.dependencies.values()) {
      const target = this.#nodes.get(edge.to)!;

      switch (target.state) {
        case NodeState.VISITED:
          break; // Do nothing, since node was already visited
        case NodeState.IN_PROGRESS:
          this.visitOpenNode(node, target, edge);
          break;
        case NodeState.NOT_VISITED:
          if (!this.closesLongerCycle(node, target, edge)) {
            this.visit(target);
          }
      }
    }

    if ((node.state as unknown) !== NodeState.VISITED) {
      node.state = NodeState.VISITED;
      this.#sortedNodeList.push(node.hash);
    }
  }

  /**
   * Visits all target's dependencies if in cycle with given node
   */
  private visitOpenNode(node: Node, target: Node, edge: Edge): void {
    if (!target.dependencies.has(node.hash) || target.dependencies.get(node.hash)!.weight >= edge.weight) {
      return;
    }

    for (const edge of target.dependencies.values()) {
      const targetNode = this.#nodes.get(edge.to)!;

      if (targetNode.state === NodeState.NOT_VISITED && !this.closesLongerCycle(target, targetNode, edge)) {
        this.visit(targetNode);
      }
    }

    // can be already resolved via another cycle visited above
    if ((target.state as unknown) !== NodeState.VISITED) {
      target.state = NodeState.VISITED;
      this.#sortedNodeList.push(target.hash);
    }
  }

  /**
   * Checks if a weak edge leads to a node that has to go before one we are still visiting, based on hard edges only.
   * Direct cycles of two nodes are resolved in `visitOpenNode()`.
   */
  private closesLongerCycle(node: Node, target: Node, edge: Edge): boolean {
    if (edge.weight >= 1) {
      return false;
    }

    // a set can be extended while iterating
    const required = new Set([target]);

    for (const current of required) {
      for (const { to, weight } of current.dependencies.values()) {
        const next = this.#nodes.get(to)!;

        if (weight < 1 || next.state === NodeState.VISITED) {
          continue;
        }

        if (next.state === NodeState.IN_PROGRESS && (current !== target || next !== node)) {
          return true;
        }

        required.add(next);
      }
    }

    return false;
  }
}
