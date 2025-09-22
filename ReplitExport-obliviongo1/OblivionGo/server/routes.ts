import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth, isAuthenticated, getSession } from "./auth";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { ObjectPermission } from "./objectAcl";
import { insertRideSchema, insertDriverDocumentSchema, insertChatMessageSchema, insertRideRatingSchema } from "@shared/schema";
import { z } from "zod";
import * as cookie from "cookie";
import { promisify } from "util";
// WebSocket session validation function  
async function validateWebSocketSession(req: any, sessionMiddleware: any): Promise<string | null> {
  try {
    // Parse cookies from WebSocket request
    const cookies = req.headers.cookie ? cookie.parse(req.headers.cookie) : {};
    const sessionId = cookies['connect.sid'];
    
    if (!sessionId) {
      console.log('[WebSocket] No session cookie found');
      return null;
    }

    // Create a proper mock request/response to use with session middleware
    const mockReq = {
      headers: { cookie: req.headers.cookie },
      connection: req.connection,
      url: '/ws',
      method: 'GET',
      sessionID: sessionId,
      // Required for passport
      login: () => {},
      logout: () => {},
      logIn: () => {},
      logOut: () => {},
      isAuthenticated: function() { return !!this.user; },
      isUnauthenticated: function() { return !this.user; },
    } as any;

    const mockRes = {
      getHeader: () => {},
      setHeader: () => {},
      removeHeader: () => {},
      headersSent: false,
      locals: {},
    } as any;

    return new Promise((resolve) => {
      // First, run session middleware
      sessionMiddleware(mockReq, mockRes, (sessionErr: any) => {
        if (sessionErr) {
          console.log('[WebSocket] Session middleware error:', sessionErr);
          resolve(null);
          return;
        }

        // Check if session has authenticated user (no passport needed anymore)
        const sessionUser = mockReq.session?.user;
        if (sessionUser && sessionUser.id) {
          console.log(`[WebSocket] Session validated for user: ${sessionUser.id}`);
          resolve(sessionUser.id);
        } else {
          console.log('[WebSocket] No authenticated user in session');
          resolve(null);
        }
      });
    });
  } catch (error) {
    console.error('[WebSocket] Session validation error:', error);
    return null;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Session middleware
  app.use(getSession());
  
  // Auth routes
  setupAuth(app);

  // Initialize pricing config
  await initializePricingConfig();

  // Legacy auth/user endpoint is now handled by ./auth setupAuth()

  // Client routes
  app.post('/api/rides', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'client') {
        return res.status(403).json({ message: "Access denied" });
      }

      const rideData = insertRideSchema.parse({
        ...req.body,
        clientId: userId,
      });

      const ride = await storage.createRide(rideData);
      
      // Broadcast new ride to available drivers via WebSocket
      broadcastToDrivers('new_ride', ride);
      
      res.json(ride);
    } catch (error) {
      console.error("Error creating ride:", error);
      res.status(500).json({ message: "Failed to create ride" });
    }
  });

  app.get('/api/rides/client', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const rides = await storage.getRidesByClient(userId);
      res.json(rides);
    } catch (error) {
      console.error("Error fetching client rides:", error);
      res.status(500).json({ message: "Failed to fetch rides" });
    }
  });

  // Get nearby drivers for map display
  app.get('/api/drivers/nearby', isAuthenticated, async (req: any, res) => {
    try {
      const { lat, lng, radius } = req.query;
      const nearbyDrivers = await storage.getNearbyDrivers(
        lat ? parseFloat(lat as string) : undefined,
        lng ? parseFloat(lng as string) : undefined,
        radius ? parseFloat(radius as string) : 10
      );
      res.json(nearbyDrivers);
    } catch (error) {
      console.error("Error fetching nearby drivers:", error);
      res.status(500).json({ message: "Failed to fetch nearby drivers" });
    }
  });

  // Driver registration (PUBLIC - Anyone can register, but requires admin approval)
  app.post('/api/drivers/register', async (req: any, res) => {
    try {
      const userData = {
        ...req.body,
        role: 'driver' as const,
        isApproved: false,  // New drivers start inactive
        isActive: false,    // Cannot receive rides until approved
      };
      
      const driver = await storage.createDriver(userData);
      console.log(`[Public] New driver registered: ${driver.id} - pending admin approval`);
      res.json({ 
        success: true,
        message: "Înregistrare reușită. Contul necesită aprobarea administratorului.",
        driver: {
          id: driver.id,
          email: driver.email,
          firstName: driver.firstName,
          lastName: driver.lastName,
          isApproved: driver.isApproved
        }
      });
    } catch (error) {
      console.error("Error creating driver:", error);
      res.status(500).json({ message: "Failed to create driver" });
    }
  });

  app.post('/api/drivers/documents', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'driver') {
        return res.status(403).json({ message: "Access denied" });
      }

      const documentData = insertDriverDocumentSchema.parse({
        ...req.body,
        driverId: userId,
      });

      const document = await storage.createDriverDocument(documentData);
      res.json(document);
    } catch (error) {
      console.error("Error creating driver document:", error);
      res.status(500).json({ message: "Failed to create document" });
    }
  });

  app.get('/api/rides/driver', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'driver') {
        return res.status(403).json({ message: "Access denied" });
      }

      // Get both pending rides (available to accept) and driver's assigned rides
      const [pendingRides, assignedRides] = await Promise.all([
        storage.getActiveRides(), // Pending rides available for all drivers
        storage.getRidesByDriver(userId) // Driver's own accepted rides
      ]);
      
      // Combine and sort by created date (newest first)
      const allRides = [...pendingRides, ...assignedRides]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      res.json(allRides);
    } catch (error) {
      console.error("Error fetching driver rides:", error);
      res.status(500).json({ message: "Failed to fetch rides" });
    }
  });

  app.post('/api/rides/:rideId/accept', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'driver') {
        return res.status(403).json({ message: "Access denied" });
      }

      // Check if driver is approved and approval hasn't expired
      if (!user.isApproved) {
        return res.status(403).json({ 
          message: "Contul de șofer nu este încă aprobat de administrator." 
        });
      }

      if (user.activeUntil && new Date() > new Date(user.activeUntil)) {
        return res.status(403).json({ 
          message: "Aprobarea șoferului a expirat. Contactați administratorul." 
        });
      }

      const { rideId } = req.params;
      await storage.updateRideStatus(rideId, 'accepted', userId);
      
      const ride = await storage.getRide(rideId);
      broadcastToUser(ride?.clientId, 'ride_accepted', { rideId, driverId: userId });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error accepting ride:", error);
      res.status(500).json({ message: "Failed to accept ride" });
    }
  });

  app.put('/api/drivers/status', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'driver') {
        return res.status(403).json({ message: "Access denied" });
      }

      const { isOnline } = req.body;
      await storage.updateDriverStatus(userId, true, isOnline);
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating driver status:", error);
      res.status(500).json({ message: "Failed to update status" });
    }
  });

  // Update driver location
  app.put('/api/drivers/location', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'driver') {
        return res.status(403).json({ message: "Access denied" });
      }

      const { lat, lng } = req.body;
      if (typeof lat !== 'number' || typeof lng !== 'number') {
        return res.status(400).json({ message: "Invalid coordinates" });
      }

      await storage.updateDriverLocation(userId, lat, lng);
      
      // Broadcast location update to clients in real-time
      const updatedDriver = await storage.getUser(userId);
      broadcastToClients('driver_location_update', {
        driverId: userId,
        lat,
        lng,
        firstName: updatedDriver?.firstName,
        timestamp: new Date().toISOString()
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating driver location:", error);
      res.status(500).json({ message: "Failed to update location" });
    }
  });

  // Address autocomplete endpoint
  app.get('/api/addresses/search', async (req, res) => {
    try {
      const { query } = req.query;
      if (!query || typeof query !== 'string' || query.length < 2) {
        return res.json([]);
      }

      // For now, return mock data with common Moldovan addresses
      // In production, this would search a proper address database
      const mockAddresses = [
        // Chișinău streets
        'Strada Stefan cel Mare, Chișinău',
        'Strada Puskin, Chișinău', 
        'Strada Mitropolit Gavriil Bănulescu-Bodoni, Chișinău',
        'Strada Constantin Negruzzi, Chișinău',
        'Strada Alexandru cel Bun, Chișinău',
        'Strada 31 August 1989, Chișinău',
        'Strada Ismail, Chișinău',
        'Strada Vasile Alecsandri, Chișinău',
        'Strada Columna, Chișinău',
        'Strada Kiev, Chișinău',
        
        // Other cities
        'Strada Centrală, Bălți',
        'Strada Independenței, Bălți', 
        'Strada Alexandru Ioan Cuza, Cahul',
        'Strada Ștefan cel Mare, Orhei',
        'Strada Păcii, Soroca',
        'Strada Prietenia, Comrat',
        
        // Villages
        'Strada Primăriei, Cricova',
        'Strada Centrală, Codru',
        'Strada Tineretului, Stăuceni',
        'Strada Florilor, Băcioi',
        'Strada Livezilor, Tohatin',
      ];

      const filteredAddresses = mockAddresses
        .filter(addr => addr.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 10) // Limit to 10 results
        .map(address => ({
          id: address.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase(),
          address,
          type: 'street'
        }));

      res.json(filteredAddresses);
    } catch (error) {
      console.error("Error searching addresses:", error);
      res.status(500).json({ message: "Failed to search addresses" });
    }
  });

  // Admin routes
  app.get('/api/admin/drivers', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const drivers = await storage.getDrivers();
      res.json(drivers);
    } catch (error) {
      console.error("Error fetching drivers:", error);
      res.status(500).json({ message: "Failed to fetch drivers" });
    }
  });

  app.get('/api/admin/clients', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const clients = await storage.getClients();
      res.json(clients);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ message: "Failed to fetch clients" });
    }
  });

  app.post('/api/admin/drivers', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const driverData = {
        ...req.body,
        role: 'driver' as const,
      };
      
      const driver = await storage.createDriver(driverData);
      res.json(driver);
    } catch (error) {
      console.error("Error creating driver:", error);
      res.status(500).json({ message: "Failed to create driver" });
    }
  });

  app.put('/api/admin/drivers/:driverId/status', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const { driverId } = req.params;
      const { isActive, isOnline } = req.body;
      
      await storage.updateDriverStatus(driverId, isActive, isOnline);
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating driver status:", error);
      res.status(500).json({ message: "Failed to update driver status" });
    }
  });

  app.get('/api/admin/documents/pending', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const documents = await storage.getPendingDocuments();
      res.json(documents);
    } catch (error) {
      console.error("Error fetching pending documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.put('/api/admin/documents/:documentId/review', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const { documentId } = req.params;
      const { status } = req.body;
      
      await storage.updateDocumentStatus(documentId, status, userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error reviewing document:", error);
      res.status(500).json({ message: "Failed to review document" });
    }
  });

  // Get pending (unapproved) drivers
  app.get('/api/admin/drivers/pending', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const pendingDrivers = await storage.getPendingDrivers();
      res.json(pendingDrivers);
    } catch (error) {
      console.error("Error fetching pending drivers:", error);
      res.status(500).json({ message: "Failed to fetch pending drivers" });
    }
  });

  // Approve driver with active duration (1h-720h)
  app.put('/api/admin/drivers/:driverId/approve', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const { driverId } = req.params;
      const { activeDuration } = req.body; // Hours (1-720)
      
      // Validate duration range
      if (!activeDuration || activeDuration < 1 || activeDuration > 720) {
        return res.status(400).json({ 
          message: "Duration must be between 1 and 720 hours" 
        });
      }

      await storage.approveDriver(driverId, userId, activeDuration);
      console.log(`[Admin] Driver ${driverId} approved by admin ${userId} for ${activeDuration}h`);
      res.json({ success: true });
    } catch (error) {
      console.error("Error approving driver:", error);
      res.status(500).json({ message: "Failed to approve driver" });
    }
  });

  // Pricing routes
  app.get('/api/pricing', async (req, res) => {
    try {
      const pricing = await storage.getPricingConfig();
      res.json(pricing);
    } catch (error) {
      console.error("Error fetching pricing:", error);
      res.status(500).json({ message: "Failed to fetch pricing" });
    }
  });

  app.put('/api/admin/pricing', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const pricing = await storage.updatePricingConfig(req.body);
      res.json(pricing);
    } catch (error) {
      console.error("Error updating pricing:", error);
      res.status(500).json({ message: "Failed to update pricing" });
    }
  });

  // Chat routes
  app.get('/api/rides/:rideId/messages', isAuthenticated, async (req: any, res) => {
    try {
      const { rideId } = req.params;
      const messages = await storage.getChatMessages(rideId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  app.post('/api/rides/:rideId/messages', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const { rideId } = req.params;
      
      const messageData = insertChatMessageSchema.parse({
        rideId,
        senderId: userId,
        message: req.body.message,
      });

      const message = await storage.createChatMessage(messageData);
      
      // Broadcast message to ride participants
      const ride = await storage.getRide(rideId);
      if (ride) {
        const recipientId = userId === ride.clientId ? ride.driverId : ride.clientId;
        if (recipientId) {
          broadcastToUser(recipientId, 'new_message', message);
        }
      }
      
      res.json(message);
    } catch (error) {
      console.error("Error sending message:", error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  // Rating endpoints
  app.post('/api/rides/:rideId/rate', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.session.user.id;
      const { rideId } = req.params;
      const { rating, comment } = req.body;
      
      // Get ride details to determine who can rate whom
      const ride = await storage.getRide(rideId);
      if (!ride) {
        return res.status(404).json({ message: "Ride not found" });
      }
      
      // Only allow rating for completed rides
      if (ride.status !== 'completed') {
        return res.status(400).json({ message: "Can only rate completed rides" });
      }
      
      // Check if user is part of this ride
      if (userId !== ride.clientId && userId !== ride.driverId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Determine who is being rated (the other party)
      const rateeId = userId === ride.clientId ? ride.driverId : ride.clientId;
      if (!rateeId) {
        return res.status(400).json({ message: "Invalid ride data" });
      }
      
      // Check if already rated
      const existingRating = await storage.getRideRating(rideId, userId);
      if (existingRating) {
        return res.status(400).json({ message: "You have already rated this ride" });
      }
      
      const ratingData = insertRideRatingSchema.parse({
        rideId,
        raterId: userId,
        rateeId,
        rating,
        comment: comment || null,
      });
      
      const newRating = await storage.createRideRating(ratingData);
      
      res.json(newRating);
    } catch (error) {
      console.error("Error creating rating:", error);
      res.status(500).json({ message: "Failed to create rating" });
    }
  });
  
  app.get('/api/users/:userId/ratings', isAuthenticated, async (req: any, res) => {
    try {
      const { userId } = req.params;
      
      // Get user ratings and statistics
      const [ratings, stats] = await Promise.all([
        storage.getUserRatings(userId),
        storage.calculateUserRating(userId)
      ]);
      
      res.json({ ratings, stats });
    } catch (error) {
      console.error("Error fetching user ratings:", error);
      res.status(500).json({ message: "Failed to fetch ratings" });
    }
  });

  // Object storage routes for document upload
  app.get("/objects/:objectPath(*)", isAuthenticated, async (req: any, res) => {
    const userId = req.user?.claims?.sub;
    const objectStorageService = new ObjectStorageService();
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(req.path);
      const canAccess = await objectStorageService.canAccessObjectEntity({
        objectFile,
        userId: userId,
        requestedPermission: ObjectPermission.READ,
      });
      if (!canAccess) {
        return res.sendStatus(401);
      }
      objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error checking object access:", error);
      if (error instanceof ObjectNotFoundError) {
        return res.sendStatus(404);
      }
      return res.sendStatus(500);
    }
  });

  app.post("/api/objects/upload", isAuthenticated, async (req, res) => {
    const objectStorageService = new ObjectStorageService();
    const uploadURL = await objectStorageService.getObjectEntityUploadURL();
    res.json({ uploadURL });
  });

  app.put("/api/documents", isAuthenticated, async (req: any, res) => {
    if (!req.body.documentURL) {
      return res.status(400).json({ error: "documentURL is required" });
    }

    const userId = req.user?.claims?.sub;

    try {
      const objectStorageService = new ObjectStorageService();
      const objectPath = await objectStorageService.trySetObjectEntityAclPolicy(
        req.body.documentURL,
        {
          owner: userId,
          visibility: "private",
        },
      );

      res.status(200).json({
        objectPath: objectPath,
      });
    } catch (error) {
      console.error("Error setting document:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  const httpServer = createServer(app);

  // Get session middleware for WebSocket validation
  const sessionMiddleware = getSession();

  // WebSocket server setup
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const connections = new Map<string, WebSocket>();

  wss.on('connection', async (ws, req) => {
    // Validate session immediately on connection
    const userId = await validateWebSocketSession(req, sessionMiddleware);
    
    if (!userId) {
      console.log('[WebSocket] Connection rejected - no valid session');
      ws.close(1008, 'Authentication required');
      return;
    }
    
    // Register connection immediately after successful authentication
    connections.set(userId, ws);
    console.log(`[WebSocket] Connection registered for user: ${userId}`);

    // Send connection confirmation to client
    ws.send(JSON.stringify({ 
      type: 'connection_established', 
      data: { userId, timestamp: new Date().toISOString() } 
    }));

    // Handle WebSocket close
    ws.on('close', () => {
      connections.delete(userId);
      console.log(`[WebSocket] Connection removed for user: ${userId}`);
    });

    // Handle WebSocket errors
    ws.on('error', (error) => {
      console.error(`[WebSocket] Error for user ${userId}:`, error);
      connections.delete(userId);
    });

    // Optional: Handle ping/pong for connection health
    ws.on('ping', () => {
      ws.pong();
    });
  });

  // Helper functions for WebSocket broadcasting
  function broadcastToUser(userId: string | undefined, type: string, data: any) {
    if (!userId) {
      console.log('[WebSocket] Broadcast skipped - no userId provided');
      return;
    }

    const connection = connections.get(userId);
    if (!connection) {
      console.log(`[WebSocket] User ${userId} not connected - message not sent`);
      return;
    }

    if (connection.readyState !== WebSocket.OPEN) {
      console.log(`[WebSocket] Connection for user ${userId} not ready - removing connection`);
      connections.delete(userId);
      return;
    }

    try {
      connection.send(JSON.stringify({ type, data, timestamp: new Date().toISOString() }));
      console.log(`[WebSocket] Message sent to user ${userId}: ${type}`);
    } catch (error) {
      console.error(`[WebSocket] Error sending message to user ${userId}:`, error);
      connections.delete(userId);
    }
  }

  async function broadcastToDrivers(type: string, data: any) {
    let driverCount = 0;
    let sentCount = 0;

    for (const [userId, connection] of connections.entries()) {
      try {
        // Check if user is a driver
        const user = await storage.getUser(userId);
        if (!user || user.role !== 'driver') {
          continue;
        }

        driverCount++;

        if (connection.readyState !== WebSocket.OPEN) {
          console.log(`[WebSocket] Driver ${userId} connection not ready - removing`);
          connections.delete(userId);
          continue;
        }

        connection.send(JSON.stringify({ type, data, timestamp: new Date().toISOString() }));
        sentCount++;
      } catch (error) {
        console.error(`[WebSocket] Error sending message to driver ${userId}:`, error);
        connections.delete(userId);
      }
    }

    console.log(`[WebSocket] Broadcast to drivers: ${sentCount}/${driverCount} messages sent (${type})`);
  }

  async function broadcastToClients(type: string, data: any) {
    let clientCount = 0;
    let sentCount = 0;

    for (const [userId, connection] of connections.entries()) {
      try {
        // Check if user is a client
        const user = await storage.getUser(userId);
        if (!user || user.role !== 'client') {
          continue;
        }

        clientCount++;

        if (connection.readyState !== WebSocket.OPEN) {
          console.log(`[WebSocket] Client ${userId} connection not ready - removing`);
          connections.delete(userId);
          continue;
        }

        connection.send(JSON.stringify({ type, data, timestamp: new Date().toISOString() }));
        sentCount++;
      } catch (error) {
        console.error(`[WebSocket] Error sending message to client ${userId}:`, error);
        connections.delete(userId);
      }
    }

    console.log(`[WebSocket] Broadcast to clients: ${sentCount}/${clientCount} messages sent (${type})`);
  }

  return httpServer;
}

async function initializePricingConfig() {
  try {
    const existingConfig = await storage.getPricingConfig();
    if (existingConfig.length === 0) {
      // Initialize default pricing
      await storage.updatePricingConfig({
        vehicleType: 'econom',
        baseFare: '30.00',
        perKmRate: '4.00',
        perMinuteWait: '2.00',
        dynamicMultiplier: '1.0',
        isActive: true,
      });
      
      await storage.updatePricingConfig({
        vehicleType: 'confort',
        baseFare: '45.00',
        perKmRate: '5.00',
        perMinuteWait: '3.00',
        dynamicMultiplier: '1.0',
        isActive: true,
      });
      
      await storage.updatePricingConfig({
        vehicleType: 'confort_plus',
        baseFare: '60.00',
        perKmRate: '5.00',
        perMinuteWait: '3.00',
        dynamicMultiplier: '1.0',
        isActive: true,
      });
    }
  } catch (error) {
    console.error('Error initializing pricing config:', error);
  }
}
