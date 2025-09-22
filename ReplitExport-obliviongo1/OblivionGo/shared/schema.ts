import { sql } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  boolean,
  decimal,
  pgEnum,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Enums
export const userRoleEnum = pgEnum('user_role', ['client', 'driver', 'admin']);
export const rideStatusEnum = pgEnum('ride_status', ['pending', 'accepted', 'in_progress', 'completed', 'cancelled']);
export const vehicleTypeEnum = pgEnum('vehicle_type', ['econom', 'confort', 'confort_plus']);
export const documentStatusEnum = pgEnum('document_status', ['pending', 'approved', 'rejected']);

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  phoneNumber: varchar("phone_number").unique(),  // Unique constraint to prevent duplicate phone numbers
  passwordHash: varchar("password_hash"),  // Nullable for existing OIDC users
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: userRoleEnum("role").default('client'),
  isActive: boolean("is_active").default(true),
  isOnline: boolean("is_online").default(false),
  // Driver approval system fields
  isApproved: boolean("is_approved").default(false),  // Driver approval status
  approvedAt: timestamp("approved_at"),  // When driver was approved
  approvedBy: varchar("approved_by").references(() => users.id),  // Admin who approved
  activeUntil: timestamp("active_until"),  // When driver approval expires
  activeDuration: integer("active_duration"),  // Duration in hours (1-720h)
  // Driver location tracking fields
  currentLat: decimal("current_lat", { precision: 10, scale: 8 }),
  currentLng: decimal("current_lng", { precision: 11, scale: 8 }),
  locationUpdatedAt: timestamp("location_updated_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Driver documents table
export const driverDocuments = pgTable("driver_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  driverId: varchar("driver_id").notNull().references(() => users.id),
  licenseImageUrl: varchar("license_image_url"),
  vehicleRegistrationUrl: varchar("vehicle_registration_url"),
  status: documentStatusEnum("status").default('pending'),
  reviewedBy: varchar("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Rides table
export const rides = pgTable("rides", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => users.id),
  driverId: varchar("driver_id").references(() => users.id),
  fromAddress: text("from_address").notNull(),
  toAddress: text("to_address").notNull(),
  fromLat: decimal("from_lat", { precision: 10, scale: 8 }),
  fromLng: decimal("from_lng", { precision: 11, scale: 8 }),
  toLat: decimal("to_lat", { precision: 10, scale: 8 }),
  toLng: decimal("to_lng", { precision: 11, scale: 8 }),
  vehicleType: vehicleTypeEnum("vehicle_type").notNull(),
  status: rideStatusEnum("status").default('pending'),
  estimatedPrice: decimal("estimated_price", { precision: 10, scale: 2 }),
  finalPrice: decimal("final_price", { precision: 10, scale: 2 }),
  distance: decimal("distance", { precision: 10, scale: 2 }),
  duration: integer("duration"), // in minutes
  requestedAt: timestamp("requested_at").defaultNow(),
  acceptedAt: timestamp("accepted_at"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  cancelledAt: timestamp("cancelled_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Pricing configuration table
export const pricingConfig = pgTable("pricing_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleType: vehicleTypeEnum("vehicle_type").notNull().unique(),
  baseFare: decimal("base_fare", { precision: 10, scale: 2 }).notNull(), // MDL
  perKmRate: decimal("per_km_rate", { precision: 10, scale: 2 }).notNull(), // MDL
  perMinuteWait: decimal("per_minute_wait", { precision: 10, scale: 2 }).notNull(), // MDL
  dynamicMultiplier: decimal("dynamic_multiplier", { precision: 4, scale: 2 }).default('1.0'),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Chat messages table
export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rideId: varchar("ride_id").notNull().references(() => rides.id),
  senderId: varchar("sender_id").notNull().references(() => users.id),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Ride ratings table
export const rideRatings = pgTable("ride_ratings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rideId: varchar("ride_id").notNull().references(() => rides.id),
  raterId: varchar("rater_id").notNull().references(() => users.id),
  rateeId: varchar("ratee_id").notNull().references(() => users.id),
  rating: integer("rating").notNull(), // 1-5 stars
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  ridesAsClient: many(rides, { relationName: "client" }),
  ridesAsDriver: many(rides, { relationName: "driver" }),
  driverDocuments: many(driverDocuments),
  sentMessages: many(chatMessages),
  ratingsGiven: many(rideRatings, { relationName: "ratingsGiven" }),
  ratingsReceived: many(rideRatings, { relationName: "ratingsReceived" }),
}));

export const ridesRelations = relations(rides, ({ one, many }) => ({
  client: one(users, {
    fields: [rides.clientId],
    references: [users.id],
    relationName: "client",
  }),
  driver: one(users, {
    fields: [rides.driverId],
    references: [users.id],
    relationName: "driver",
  }),
  messages: many(chatMessages),
  ratings: many(rideRatings),
}));

export const driverDocumentsRelations = relations(driverDocuments, ({ one }) => ({
  driver: one(users, {
    fields: [driverDocuments.driverId],
    references: [users.id],
  }),
  reviewer: one(users, {
    fields: [driverDocuments.reviewedBy],
    references: [users.id],
  }),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  ride: one(rides, {
    fields: [chatMessages.rideId],
    references: [rides.id],
  }),
  sender: one(users, {
    fields: [chatMessages.senderId],
    references: [users.id],
  }),
}));

export const rideRatingsRelations = relations(rideRatings, ({ one }) => ({
  ride: one(rides, {
    fields: [rideRatings.rideId],
    references: [rides.id],
  }),
  rater: one(users, {
    fields: [rideRatings.raterId],
    references: [users.id],
    relationName: "ratingsGiven",
  }),
  ratee: one(users, {
    fields: [rideRatings.rateeId],
    references: [users.id],
    relationName: "ratingsReceived",
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertRideSchema = createInsertSchema(rides).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  requestedAt: true,
});

export const insertDriverDocumentSchema = createInsertSchema(driverDocuments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPricingConfigSchema = createInsertSchema(pricingConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
});

export const insertRideRatingSchema = createInsertSchema(rideRatings).omit({
  id: true,
  createdAt: true,
});

// Types
export type UpsertUser = z.infer<typeof insertUserSchema>;
export type AuthUpsertUser = z.infer<typeof insertUserSchema> & { id: string }; // For authentication with explicit ID
export type User = typeof users.$inferSelect;
export type InsertRide = z.infer<typeof insertRideSchema>;
export type Ride = typeof rides.$inferSelect;
export type DriverDocument = typeof driverDocuments.$inferSelect;
export type InsertDriverDocument = z.infer<typeof insertDriverDocumentSchema>;
export type PricingConfig = typeof pricingConfig.$inferSelect;
export type InsertPricingConfig = z.infer<typeof insertPricingConfigSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type RideRating = typeof rideRatings.$inferSelect;
export type InsertRideRating = z.infer<typeof insertRideRatingSchema>;
