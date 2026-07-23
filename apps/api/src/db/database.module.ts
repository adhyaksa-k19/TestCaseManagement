import { Global, Module } from "@nestjs/common";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export const databaseToken = Symbol("database");
export const poolToken = Symbol("pg-pool");

@Global()
@Module({
  providers: [
    {
      provide: poolToken,
      useFactory: () =>
        new Pool({
          connectionString:
            process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/testcase_management"
        })
    },
    {
      provide: databaseToken,
      inject: [poolToken],
      useFactory: (pool: Pool) => drizzle(pool, { schema })
    }
  ],
  exports: [databaseToken, poolToken]
})
export class DatabaseModule {}

export type Database = ReturnType<typeof drizzle<typeof schema>>;
