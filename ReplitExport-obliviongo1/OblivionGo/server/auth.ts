import bcrypt from "bcrypt";
import { z } from "zod";
import { storage } from "./storage";
import type { Express, RequestHandler } from "express";
import session from "express-session";
import connectPg from "connect-pg-simple";

// Validation schemas
export const registerSchema = z.object({
  email: z.string().email("Email invalid"),
  phoneNumber: z.string().min(8, "Numărul de telefon trebuie să aibă cel puțin 8 cifre"),
  password: z.string().min(6, "Parola trebuie să aibă cel puțin 6 caractere"),
  firstName: z.string().min(2, "Prenumele este necesar"),
  lastName: z.string().min(2, "Numele de familie este necesar"),
  // Role is always 'client' for public registration - admin/driver roles require admin approval
});

export const loginSchema = z.object({
  emailOrPhone: z.string().min(1, "Email sau telefon necesar"),
  password: z.string().min(1, "Parola este necesară"),
});

export type RegisterData = z.infer<typeof registerSchema>;
export type LoginData = z.infer<typeof loginSchema>;

// Session configuration
export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  
  let sessionStore;
  if (process.env.DATABASE_URL) {
    const pgStore = connectPg(session);
    sessionStore = new pgStore({
      conString: process.env.DATABASE_URL,
      createTableIfMissing: true,
      ttl: sessionTtl,
      tableName: "sessions",
    });
    console.log('[Auth] Using PostgreSQL session store');
  } else {
    sessionStore = new session.MemoryStore();
    console.log('[Auth] Using MemoryStore (development fallback)');
  }
  
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: sessionTtl,
    },
  });
}

// Password utilities
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
}

export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return await bcrypt.compare(password, hashedPassword);
}

// Auth middleware
export const isAuthenticated: RequestHandler = (req: any, res, next) => {
  if (req.session?.user) {
    return next();
  }
  res.status(401).json({ message: "Unauthorized" });
};

// Authentication functions
export async function registerUser(data: RegisterData) {
  try {
    // Check if user exists
    const existingUser = await storage.getUserByEmailOrPhone(data.email, data.phoneNumber);
    if (existingUser) {
      throw new Error("Un utilizator cu acest email sau telefon există deja");
    }

    // Hash password
    const passwordHash = await hashPassword(data.password);

    // Create user
    const user = await storage.createUser({
      email: data.email,
      phoneNumber: data.phoneNumber,
      passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      role: 'client', // Force all public registrations to be clients
    });

    console.log(`[Auth] User registered: ${user.id} (${user.email})`);
    return user;
  } catch (error) {
    console.error('[Auth] Registration error:', error);
    throw error;
  }
}

export async function loginUser(data: LoginData) {
  try {
    // Find user by email or phone
    const user = await storage.getUserByEmailOrPhone(data.emailOrPhone, data.emailOrPhone);
    if (!user) {
      throw new Error("Credențiale invalide");
    }

    // For existing OIDC users without password, generate error
    if (!user.passwordHash) {
      throw new Error("Cont creat cu OIDC - vă rugăm să vă resetați parola");
    }

    // Verify password
    const isValidPassword = await verifyPassword(data.password, user.passwordHash);
    if (!isValidPassword) {
      throw new Error("Credențiale invalide");
    }

    console.log(`[Auth] User logged in: ${user.id} (${user.email}) - Role: ${user.role}`);
    return user;
  } catch (error) {
    console.error('[Auth] Login error:', error);
    throw error;
  }
}

// Setup auth routes
export function setupAuth(app: Express) {
  // Register endpoint
  app.post('/api/auth/register', async (req, res) => {
    try {
      const data = registerSchema.parse(req.body);
      const user = await registerUser(data);
      
      // Regenerate session ID to prevent fixation attacks
      (req as any).session.regenerate((regenerateErr: any) => {
        if (regenerateErr) {
          console.error('Session regeneration error:', regenerateErr);
          return res.status(500).json({ message: 'Eroare de sesiune' });
        }
        
        // Set session
        (req as any).session.user = {
          id: user.id,
          email: user.email,
          role: user.role,
        };
        
        res.json({ 
          success: true, 
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
          }
        });
      });
    } catch (error: any) {
      console.error("Registration error:", error);
      res.status(400).json({ message: error.message || "Eroare la înregistrare" });
    }
  });

  // Login endpoint  
  app.post('/api/auth/login', async (req, res) => {
    try {
      const data = loginSchema.parse(req.body);
      const user = await loginUser(data);
      
      // Regenerate session ID to prevent fixation attacks
      (req as any).session.regenerate((regenerateErr: any) => {
        if (regenerateErr) {
          console.error('Session regeneration error:', regenerateErr);
          return res.status(500).json({ message: 'Eroare de sesiune' });
        }
        
        // Set session
        (req as any).session.user = {
          id: user.id,
          email: user.email,
          role: user.role,
        };
        
        res.json({ 
          success: true, 
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
          }
        });
      });
    } catch (error: any) {
      console.error("Login error:", error);
      res.status(400).json({ message: error.message || "Eroare la autentificare" });
    }
  });

  // Logout endpoint
  app.post('/api/auth/logout', (req: any, res) => {
    req.session.destroy((err: any) => {
      if (err) {
        console.error('Logout error:', err);
        return res.status(500).json({ message: "Eroare la deconectare" });
      }
      res.json({ success: true });
    });
  });

  // Get current user
  app.get('/api/auth/user', (req: any, res) => {
    if (req.session?.user) {
      res.json(req.session.user);
    } else {
      res.status(401).json({ message: "Unauthorized" });
    }
  });
}