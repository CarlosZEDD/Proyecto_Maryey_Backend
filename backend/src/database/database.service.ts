import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient, types } from 'pg';
// El frontend y los DTO usan identificadores numéricos.
types.setTypeParser(20, (value) => {
  const id = Number(value);
  if (!Number.isSafeInteger(id)) throw new RangeError('BIGINT fuera de rango');
  return id;
});

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly pool = new Pool({
    options: '-c timezone=America/La_Paz',
    connectionString: process.env.DATABASE_URL,
  });

  async query(sql: string, values: unknown[] = []) {
    return this.pool.query(sql, values);
  }

  // Transacciones: todas las operaciones se confirman o se revierten juntas.
  async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
