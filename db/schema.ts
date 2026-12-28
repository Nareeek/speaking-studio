import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const studios = sqliteTable("studios", {
  userId: text("user_id").primaryKey(),
  revision: integer("revision").notNull(),
  state: text("state").notNull(),
});
