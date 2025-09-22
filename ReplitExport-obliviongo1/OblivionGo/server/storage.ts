import {
  users,
  rides,
  driverDocuments,
  pricingConfig,
  chatMessages,
  rideRatings,
  type User,
  type UpsertUser,
  type AuthUpsertUser,
  type Ride,
  type InsertRide,
  type DriverDocument,
  type InsertDriverDocument,
  type PricingConfig,
  type InsertPricingConfig,
  type ChatMessage,
  type InsertChatMessage,
  type RideRating,
  type InsertRideRating,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, desc, asc, avg, count } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  getUserByEmailOrPhone(email: string, phone: string): Promise<User | undefined>;
  createUser(user: {
    email: string;
    phoneNumber: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    role: 'client' | 'driver' | 'admin';
  }): Promise<User>;
  upsertUser(user: UpsertUser): Promise<User>;
  upsertAuthUser(user: AuthUpsertUser): Promise<User>;
  
  // Driver operations
  createDriver(userData: UpsertUser): Promise<User>;
  updateDriverStatus(driverId: string, isActive: boolean, isOnline?: boolean): Promise<void>;
  updateDriverLocation(driverId: string, lat: number, lng: number): Promise<void>;
  getNearbyDrivers(lat?: number, lng?: number, radiusKm?: number): Promise<User[]>;
  getDrivers(): Promise<User[]>;
  getClients(): Promise<User[]>;
  
  // Driver documents
  createDriverDocument(document: InsertDriverDocument): Promise<DriverDocument>;
  getDriverDocuments(driverId: string): Promise<DriverDocument | undefined>;
  updateDocumentStatus(documentId: string, status: 'approved' | 'rejected', reviewedBy: string): Promise<void>;
  getPendingDocuments(): Promise<DriverDocument[]>;
  
  // Rides
  createRide(ride: InsertRide): Promise<Ride>;
  getRide(id: string): Promise<Ride | undefined>;
  getRidesByClient(clientId: string): Promise<Ride[]>;
  getRidesByDriver(driverId: string): Promise<Ride[]>;
  updateRideStatus(rideId: string, status: string, driverId?: string): Promise<void>;
  getActiveRides(): Promise<Ride[]>;
  
  // Pricing
  getPricingConfig(): Promise<PricingConfig[]>;
  updatePricingConfig(config: InsertPricingConfig): Promise<PricingConfig>;
  
  // Chat
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  getChatMessages(rideId: string): Promise<ChatMessage[]>;
  
  // Ratings
  createRideRating(rating: InsertRideRating): Promise<RideRating>;
  getRideRating(rideId: string, raterId: string): Promise<RideRating | undefined>;
  getUserRatings(userId: string): Promise<RideRating[]>;
  calculateUserRating(userId: string): Promise<{ averageRating: number; totalRatings: number }>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmailOrPhone(email: string, phone: string): Promise<User | undefined> {
    const [user] = await db.select().from(users)
      .where(
        or(eq(users.email, email), eq(users.phoneNumber, phone))
      )
      .limit(1);
    return user;
  }

  async createUser(userData: {
    email: string;
    phoneNumber: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    role: 'client' | 'driver' | 'admin';
  }): Promise<User> {
    const [user] = await db.insert(users).values({
      email: userData.email,
      phoneNumber: userData.phoneNumber,
      passwordHash: userData.passwordHash,
      firstName: userData.firstName,
      lastName: userData.lastName,
      role: userData.role,
    }).returning();
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.email,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async upsertAuthUser(userData: AuthUpsertUser): Promise<User> {
    try {
      // First, try to find existing user by OIDC ID (sub)
      const existingUserById = await db
        .select()
        .from(users)
        .where(eq(users.id, userData.id))
        .limit(1);

      if (existingUserById.length > 0) {
        // Update existing user by ID, preserving role and active status
        const [user] = await db
          .update(users)
          .set({
            email: userData.email,
            firstName: userData.firstName,
            lastName: userData.lastName,
            profileImageUrl: userData.profileImageUrl,
            updatedAt: new Date(),
          })
          .where(eq(users.id, userData.id))
          .returning();
        console.log(`[Auth] Updated existing user by ID: ${user.id} (${user.email})`);
        return user;
      }

      // Check if user exists by email (for migration of existing users)
      const existingUserByEmail = await db
        .select()
        .from(users)
        .where(eq(users.email, userData.email))
        .limit(1);

      if (existingUserByEmail.length > 0) {
        // Update existing user's ID to match OIDC sub and update profile
        const [user] = await db
          .update(users)
          .set({
            id: userData.id, // Update to OIDC ID
            firstName: userData.firstName,
            lastName: userData.lastName,
            profileImageUrl: userData.profileImageUrl,
            updatedAt: new Date(),
          })
          .where(eq(users.email, userData.email))
          .returning();
        console.log(`[Auth] Migrated existing user to OIDC ID: ${user.id} (${user.email})`);
        return user;
      }

      // Create new user with OIDC ID
      const [user] = await db
        .insert(users)
        .values({
          id: userData.id,
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          role: 'client', // Default role for new OIDC users
        })
        .returning();
      console.log(`[Auth] Created new user: ${user.id} (${user.email})`);
      return user;
    } catch (error) {
      console.error('[Auth] Error in upsertAuthUser:', error);
      throw error;
    }
  }

  // Driver operations
  async createDriver(userData: UpsertUser): Promise<User> {
    const driverData = { ...userData, role: 'driver' as const };
    const [driver] = await db.insert(users).values(driverData).returning();
    return driver;
  }

  async updateDriverStatus(driverId: string, isActive: boolean, isOnline?: boolean): Promise<void> {
    const updateData: any = { isActive, updatedAt: new Date() };
    if (isOnline !== undefined) {
      updateData.isOnline = isOnline;
    }
    
    await db
      .update(users)
      .set(updateData)
      .where(and(eq(users.id, driverId), eq(users.role, 'driver')));
  }

  async updateDriverLocation(driverId: string, lat: number, lng: number): Promise<void> {
    await db
      .update(users)
      .set({
        currentLat: lat.toString(),
        currentLng: lng.toString(),
        locationUpdatedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, driverId), eq(users.role, 'driver')));
  }

  async getNearbyDrivers(lat?: number, lng?: number, radiusKm: number = 10): Promise<User[]> {
    // For now, return all online, active, and approved drivers. In production, this would use spatial queries
    // to find drivers within the specified radius
    const now = new Date();
    const drivers = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.role, 'driver'),
          eq(users.isOnline, true),
          eq(users.isActive, true),
          eq(users.isApproved, true)
        )
      );
    
    // Filter out drivers whose approval has expired
    return drivers.filter(driver => 
      !driver.activeUntil || new Date(driver.activeUntil) > now
    );
  }

  async getDrivers(): Promise<User[]> {
    return await db.select({
      id: users.id,
      email: users.email,
      phoneNumber: users.phoneNumber,
      firstName: users.firstName,
      lastName: users.lastName,
      profileImageUrl: users.profileImageUrl,
      role: users.role,
      isActive: users.isActive,
      isOnline: users.isOnline,
      isApproved: users.isApproved,
      approvedAt: users.approvedAt,
      approvedBy: users.approvedBy,
      activeUntil: users.activeUntil,
      activeDuration: users.activeDuration,
      currentLat: users.currentLat,
      currentLng: users.currentLng,
      locationUpdatedAt: users.locationUpdatedAt,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    }).from(users).where(eq(users.role, 'driver'));
  }

  // Get pending (unapproved) drivers
  async getPendingDrivers(): Promise<User[]> {
    return await db.select({
      id: users.id,
      email: users.email,
      phoneNumber: users.phoneNumber,
      firstName: users.firstName,
      lastName: users.lastName,
      profileImageUrl: users.profileImageUrl,
      role: users.role,
      isActive: users.isActive,
      isOnline: users.isOnline,
      isApproved: users.isApproved,
      approvedAt: users.approvedAt,
      approvedBy: users.approvedBy,
      activeUntil: users.activeUntil,
      activeDuration: users.activeDuration,
      currentLat: users.currentLat,
      currentLng: users.currentLng,
      locationUpdatedAt: users.locationUpdatedAt,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    }).from(users).where(
      and(
        eq(users.role, 'driver'),
        eq(users.isApproved, false)
      )
    );
  }

  // Approve driver with active duration
  async approveDriver(driverId: string, adminId: string, activeDurationHours: number): Promise<void> {
    const now = new Date();
    const activeUntil = new Date(now.getTime() + activeDurationHours * 60 * 60 * 1000);

    await db
      .update(users)
      .set({
        isApproved: true,
        isActive: true,  // Make driver active when approved
        approvedAt: now,
        approvedBy: adminId,
        activeUntil: activeUntil,
        activeDuration: activeDurationHours,
        updatedAt: now,
      })
      .where(and(eq(users.id, driverId), eq(users.role, 'driver')));
  }

  async getClients(): Promise<User[]> {
    return await db.select({
      id: users.id,
      email: users.email,
      phoneNumber: users.phoneNumber,
      firstName: users.firstName,
      lastName: users.lastName,
      profileImageUrl: users.profileImageUrl,
      role: users.role,
      isActive: users.isActive,
      isOnline: users.isOnline,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    }).from(users).where(eq(users.role, 'client'));
  }

  // Driver documents
  async createDriverDocument(document: InsertDriverDocument): Promise<DriverDocument> {
    const [doc] = await db.insert(driverDocuments).values(document).returning();
    return doc;
  }

  async getDriverDocuments(driverId: string): Promise<DriverDocument | undefined> {
    const [doc] = await db
      .select()
      .from(driverDocuments)
      .where(eq(driverDocuments.driverId, driverId))
      .orderBy(desc(driverDocuments.createdAt));
    return doc;
  }

  async updateDocumentStatus(documentId: string, status: 'approved' | 'rejected', reviewedBy: string): Promise<void> {
    await db
      .update(driverDocuments)
      .set({
        status,
        reviewedBy,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(driverDocuments.id, documentId));
  }

  async getPendingDocuments(): Promise<DriverDocument[]> {
    return await db
      .select()
      .from(driverDocuments)
      .where(eq(driverDocuments.status, 'pending'))
      .orderBy(asc(driverDocuments.createdAt));
  }

  // Rides
  async createRide(ride: InsertRide): Promise<Ride> {
    const [newRide] = await db.insert(rides).values(ride).returning();
    return newRide;
  }

  async getRide(id: string): Promise<Ride | undefined> {
    const [ride] = await db.select().from(rides).where(eq(rides.id, id));
    return ride;
  }

  async getRidesByClient(clientId: string): Promise<Ride[]> {
    return await db
      .select()
      .from(rides)
      .where(eq(rides.clientId, clientId))
      .orderBy(desc(rides.createdAt));
  }

  async getRidesByDriver(driverId: string): Promise<Ride[]> {
    return await db
      .select()
      .from(rides)
      .where(eq(rides.driverId, driverId))
      .orderBy(desc(rides.createdAt));
  }

  async updateRideStatus(rideId: string, status: string, driverId?: string): Promise<void> {
    const updateData: any = { status, updatedAt: new Date() };
    
    if (status === 'accepted' && driverId) {
      updateData.driverId = driverId;
      updateData.acceptedAt = new Date();
      console.log(`🚗 Setting driverId=${driverId} for ride ${rideId}`);
    } else if (status === 'in_progress') {
      updateData.startedAt = new Date();
    } else if (status === 'completed') {
      updateData.completedAt = new Date();
    } else if (status === 'cancelled') {
      updateData.cancelledAt = new Date();
    }

    console.log(`📋 Updating ride ${rideId} with data:`, updateData);
    const result = await db.update(rides).set(updateData).where(eq(rides.id, rideId));
    console.log(`✅ Update result:`, result);
  }

  async getActiveRides(): Promise<Ride[]> {
    return await db
      .select()
      .from(rides)
      .where(eq(rides.status, 'pending'))
      .orderBy(asc(rides.requestedAt));
  }

  // Pricing
  async getPricingConfig(): Promise<PricingConfig[]> {
    return await db
      .select()
      .from(pricingConfig)
      .where(eq(pricingConfig.isActive, true));
  }

  async updatePricingConfig(config: InsertPricingConfig): Promise<PricingConfig> {
    const [updated] = await db
      .insert(pricingConfig)
      .values(config)
      .onConflictDoUpdate({
        target: [pricingConfig.vehicleType],
        set: {
          ...config,
          updatedAt: new Date(),
        },
      })
      .returning();
    return updated;
  }

  // Chat
  async createChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const [msg] = await db.insert(chatMessages).values(message).returning();
    return msg;
  }

  async getChatMessages(rideId: string): Promise<ChatMessage[]> {
    return await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.rideId, rideId))
      .orderBy(asc(chatMessages.createdAt));
  }

  // Ratings
  async createRideRating(rating: InsertRideRating): Promise<RideRating> {
    const [newRating] = await db.insert(rideRatings).values(rating).returning();
    return newRating;
  }

  async getRideRating(rideId: string, raterId: string): Promise<RideRating | undefined> {
    const [rating] = await db
      .select()
      .from(rideRatings)
      .where(and(eq(rideRatings.rideId, rideId), eq(rideRatings.raterId, raterId)));
    return rating;
  }

  async getUserRatings(userId: string): Promise<RideRating[]> {
    return await db
      .select()
      .from(rideRatings)
      .where(eq(rideRatings.rateeId, userId))
      .orderBy(desc(rideRatings.createdAt));
  }

  async calculateUserRating(userId: string): Promise<{ averageRating: number; totalRatings: number }> {
    const result = await db
      .select({
        averageRating: avg(rideRatings.rating),
        totalRatings: count(rideRatings.id),
      })
      .from(rideRatings)
      .where(eq(rideRatings.rateeId, userId));
    
    return {
      averageRating: parseFloat(result[0]?.averageRating || '0'),
      totalRatings: parseInt(result[0]?.totalRatings.toString() || '0'),
    };
  }
}

export const storage = new DatabaseStorage();
