import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * An ingredient on a dish. `essential` means the dish genuinely cannot be made
 * without it — this is what lets the model tell "no chicken, so no karahi"
 * apart from "no coriander, fine, skip the garnish".
 */
export type Ingredient = {
  name: string;
  essential: boolean;
};

export type Effort = "quick" | "medium" | "project";
export type Cuisine = "pakistani" | "western";
export type DishSource = "seed" | "family" | "surprise_saved";

export const dishes = pgTable("dishes", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  cuisine: text("cuisine").$type<Cuisine>().notNull().default("pakistani"),
  ingredients: jsonb("ingredients").$type<Ingredient[]>().notNull().default([]),
  prepMinutes: integer("prep_minutes").notNull(),
  effort: text("effort").$type<Effort>().notNull().default("medium"),
  moodTags: jsonb("mood_tags").$type<string[]>().notNull().default([]),
  notes: text("notes"),
  method: jsonb("method").$type<string[]>().notNull().default([]),
  source: text("source").$type<DishSource>().notNull().default("family"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Things that live in the kitchen permanently. Mom edits this rarely. */
export const staples = pgTable("staples", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  inStock: boolean("in_stock").notNull().default(true),
});

export type GrocerySource = "ticktick" | "screenshot" | "manual";

/** This week's perishables. Wholesale-replaced on each import. */
export const groceries = pgTable("groceries", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  bought: boolean("bought").notNull().default(false),
  weekOf: date("week_of").notNull(),
  source: text("source").$type<GrocerySource>().notNull().default("manual"),
  importedAt: timestamp("imported_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * `dishName` is denormalised on purpose: a Surprise Me dish can be logged as
 * cooked without ever being saved to the catalogue.
 */
export const cookedLog = pgTable("cooked_log", {
  id: serial("id").primaryKey(),
  dishId: integer("dish_id").references(() => dishes.id, {
    onDelete: "set null",
  }),
  dishName: text("dish_name").notNull(),
  cookedAt: timestamp("cooked_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  rating: smallint("rating"),
});

/** Single-row table holding the TickTick OAuth tokens. */
export const tokens = pgTable("tokens", {
  provider: text("provider").primaryKey(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Free-text health constraints, plus anything else app-wide. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Dish = typeof dishes.$inferSelect;
export type NewDish = typeof dishes.$inferInsert;
export type Staple = typeof staples.$inferSelect;
export type Grocery = typeof groceries.$inferSelect;
export type CookedEntry = typeof cookedLog.$inferSelect;
