import { currentUser } from "@clerk/nextjs/server";
import clientPromise, { DB_NAME } from "@/lib/mongodb";
import { ADMIN_EMAIL } from "@/proxy";
import { getAvailableRoutes, getFreeRoutes } from "@/lib/routes";
import { COLLECTIONS } from "@/lib/mongodb";

const COLLECTION_NAME = COLLECTIONS.SOFTWARE_ACCESS;

// Get routes from /lib/routes.ts (single source of truth)
export const AVAILABLE_ROUTES = getAvailableRoutes();
export const FREE_ROUTES = getFreeRoutes();

export type RouteAccess = typeof AVAILABLE_ROUTES[number];

export interface UserAccess {
  _id?: string;
  email: string;
  routes: RouteAccess[];
  createdAt?: Date;
  updatedAt?: Date;
}

/** Get user's accessible routes from database */
export async function getUserAccess(email: string): Promise<RouteAccess[]> {
  try {
    const client = await clientPromise;
    
    if (!DB_NAME) {
      return [];
    }
    
    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);

    const access = await collection.findOne<UserAccess>({ email: email.toLowerCase().trim() });
    return access?.routes || [];
  } catch (error) {
    console.error("Error fetching user access:", error);
    return [];
  }
}

/**
 * Check if user has access to a specific route
 */
export async function hasRouteAccess(
  email: string,
  route: string
): Promise<boolean> {
  // Normalize email for comparison
  const normalizedEmail = email?.toLowerCase().trim();
  
  // Admin email always has full access
  if (normalizedEmail === ADMIN_EMAIL.toLowerCase()) {
    return true;
  }

  // Free routes are always accessible
  if (FREE_ROUTES.includes(route as any)) {
    return true;
  }

  // Check if route is in available routes
  if (!AVAILABLE_ROUTES.includes(route as any)) {
    // If route is not in available routes, allow access (for routes like /, /settings, etc.)
    return true;
  }

  // Check user's granted routes
  const userRoutes = await getUserAccess(email);
  return userRoutes.includes(route as RouteAccess);
}

/**
 * Get current user's email from Clerk
 */
export async function getCurrentUserEmail(): Promise<string | null> {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return null;
    }
    return user.emailAddresses[0].emailAddress;
  } catch (error) {
    console.error("Error getting current user email:", error);
    return null;
  }
}

/**
 * Check if current user has access to a route
 */
export async function checkCurrentUserAccess(route: string): Promise<boolean> {
  const email = await getCurrentUserEmail();
  if (!email) {
    return false;
  }
  return hasRouteAccess(email, route);
}

