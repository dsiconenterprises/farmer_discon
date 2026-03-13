import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { hasRouteAccess } from "@/lib/access-control";
import { clerkClient } from "@clerk/nextjs/server";
import { getAvailableRoutes } from "@/lib/routes";

export const ADMIN_EMAIL = "realnikhileshrana@gmail.com";

const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/leads(.*)",
  "/api/hr/access(.*)", // Allow access to access API
  "/hr/jobs/apply(.*)", // Public job application route
  "/api/hr/jobs/:id/apply(.*)", // Public API for job applications
  "/api/hr/jobs/:id/public(.*)", // Public API to get job details
  "/api/hr/employees",
]);

// Admin routes - only accessible by ADMIN_EMAIL
const isAdminRoute = createRouteMatcher(["/admin(.*)"]);

// Get protected routes from app-sidebar (single source of truth)
const protectedRoutes = getAvailableRoutes();
const protectedRoutePatterns = protectedRoutes.map((route) => {
  return route;
});

// Protected routes that require access check
const isProtectedRoute = createRouteMatcher(protectedRoutePatterns);

export default clerkMiddleware(async (auth, req) => {
  // Protect all non-public routes
  if (!isPublicRoute(req)) {
    await auth.protect();
  }

  // Check admin routes first - only ADMIN_EMAIL can access
  if (isAdminRoute(req)) {
    try {
      const authResult = await auth();
      const sessionClaims = authResult.sessionClaims;
      const userId = authResult.userId;

      // Try different possible email properties in session claims
      let userEmail =
        (sessionClaims?.email_addresses as any)?.[0]?.email_address ||
        (sessionClaims?.email as string) ||
        (sessionClaims?.primary_email_address as string);

      // If email not in session claims, fetch user from Clerk API
      if (!userEmail && userId) {
        try {
          const client = await clerkClient();
          const user = await client.users.getUser(userId);
          userEmail = user.emailAddresses?.[0]?.emailAddress;
        } catch (fetchError) {
          console.error("Error fetching user from Clerk:", fetchError);
        }
      }

      // If we still can't get email, deny access
      if (!userEmail) {
        console.error(
          "Could not get user email from session claims or Clerk API"
        );
        return NextResponse.redirect(new URL("/not-found", req.url));
      }

      const normalizedEmail = userEmail.toLowerCase().trim();

      // Only ADMIN_EMAIL can access admin routes
      if (normalizedEmail !== ADMIN_EMAIL.toLowerCase()) {
        return NextResponse.redirect(new URL("/not-found", req.url));
      }

      // Admin email has access, allow request to continue
      return;
    } catch (error) {
      console.error("Error checking admin route access:", error);
      return NextResponse.redirect(new URL("/not-found", req.url));
    }
  }

  // Check access for protected routes
  if (isProtectedRoute(req)) {
    try {
      // Get user info from auth session claims
      const authResult = await auth();
      const sessionClaims = authResult.sessionClaims;
      const userId = authResult.userId;

      // Try different possible email properties in session claims
      let userEmail =
        (sessionClaims?.email_addresses as any)?.[0]?.email_address ||
        (sessionClaims?.email as string) ||
        (sessionClaims?.primary_email_address as string);

      // If email not in session claims, fetch user from Clerk API
      if (!userEmail && userId) {
        try {
          const client = await clerkClient();
          const user = await client.users.getUser(userId);
          userEmail = user.emailAddresses?.[0]?.emailAddress;
        } catch (fetchError) {
          console.error("Error fetching user from Clerk:", fetchError);
        }
      }

      // If we still can't get email, deny access
      if (!userEmail) {
        console.error(
          "Could not get user email from session claims or Clerk API"
        );
        return NextResponse.redirect(new URL("/not-found", req.url));
      }

      const normalizedEmail = userEmail.toLowerCase().trim();
      const pathname = req.nextUrl.pathname;

      // Admin email always has full access - check this first and allow through
      if (normalizedEmail === ADMIN_EMAIL.toLowerCase()) {
        // Don't return anything to allow the request to continue
        return;
      }

      // Check if user has access to this route
      const hasAccess = await hasRouteAccess(normalizedEmail, pathname);

      if (!hasAccess) {
        // Redirect to 404 page
        return NextResponse.redirect(new URL("/not-found", req.url));
      }
    } catch (error) {
      console.error("Error checking route access:", error);
      // On error, deny access to be safe
      return NextResponse.redirect(new URL("/not-found", req.url));
    }
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
