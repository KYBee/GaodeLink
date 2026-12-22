// D1 에서 쓰는 만큼만 적은 타입. 시험에서는 Node 의 SQLite 를 같은 모양으로 감싸 쓴다.

export interface Statement {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}

export interface Db {
  prepare(sql: string): Statement;
  /** 한 묶음으로 실행한다. 하나라도 실패하면 모두 되돌린다. */
  batch(statements: Statement[]): Promise<unknown[]>;
}
