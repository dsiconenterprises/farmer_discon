import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import clientPromise, {
  DB_NAME,
  COLLECTIONS,
} from "@/lib/mongodb";

const COLLECTION_NAME = COLLECTIONS.ATTENDANCE;

// Helpers
const getLocalDateKey = (date: Date) => {
  // Store by UTC date key for consistency (yyyy-mm-dd)
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

// POST - Mark attendance (check-in or check-out depending on current state)
export async function POST(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
    const userEmail = user.emailAddresses[0].emailAddress;

    const body = await request.json();
    const { latitude, longitude } = body || {};

    if (
      typeof latitude !== "number" ||
      Number.isNaN(latitude) ||
      typeof longitude !== "number" ||
      Number.isNaN(longitude)
    ) {
      return NextResponse.json(
        { error: "Latitude and longitude are required as numbers" },
        { status: 400 }
      );
    }

    // Fetch location details using reverse geocoding
    let locationDetails: {
      countryName?: string;
      principalSubdivision?: string;
      city?: string;
      locality?: string;
    } = {};

    try {
      const geoResponse = await fetch(
        `https://api-bdc.io/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
      );

      if (geoResponse.ok) {
        const geoData = await geoResponse.json();
        locationDetails = {
          countryName: geoData.countryName || undefined,
          principalSubdivision: geoData.principalSubdivision || undefined,
          city: geoData.city || undefined,
          locality: geoData.locality || undefined,
        };
      }
    } catch (error) {
      console.error("Error fetching location details:", error);
      // Continue without location details if API fails
    }

    const now = new Date();
    const dateKey = getLocalDateKey(now);

    // Get user's company database
    const client = await clientPromise;

    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      );
    }

    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);
    const employeesCollection = db.collection(COLLECTIONS.EMPLOYEES);

    // Fetch employee name from employees collection
    let employeeName = null;
    try {
      const employee = await employeesCollection.findOne({
        email: { $regex: new RegExp(`^${userEmail}$`, "i") },
      });
      if (employee && employee.name) {
        employeeName = employee.name;
      }
    } catch (error) {
      console.error("Error fetching employee name:", error);
      // Continue without name if employee not found
    }

    // Find or create today's record
    const existing = await collection.findOne({ userEmail, date: dateKey });

    if (!existing) {
      // Create new record with check-in
      const record = {
        userEmail,
        userName: employeeName,
        date: dateKey,
        checkInAt: now,
        checkInLocation: {
          longitude,
          latitude,
          countryName: locationDetails.countryName,
          principalSubdivision: locationDetails.principalSubdivision,
          city: locationDetails.city,
          locality: locationDetails.locality,
        },
        checkOutAt: null as Date | null,
        checkOutLocation: null as {
          longitude: number;
          latitude: number;
          countryName?: string;
          principalSubdivision?: string;
          city?: string;
          locality?: string;
        } | null,
        createdAt: now,
        updatedAt: now,
      };
      const result = await collection.insertOne(record);
      return NextResponse.json(
        {
          success: true,
          mode: "checkedIn",
          id: result.insertedId.toString(),
          record: { ...record, _id: result.insertedId.toString() },
        },
        { status: 201 }
      );
    }

    // If already checked-in but not checked-out, perform check-out
    if (existing && !existing.checkOutAt) {
      const update: any = {
        $set: {
          checkOutAt: now,
          checkOutLocation: {
            longitude,
            latitude,
            countryName: locationDetails.countryName,
            principalSubdivision: locationDetails.principalSubdivision,
            city: locationDetails.city,
            locality: locationDetails.locality,
          },
          updatedAt: now,
        },
      };
      // Update name if it wasn't set before
      if (employeeName && !existing.userName) {
        update.$set.userName = employeeName;
      }
      await collection.updateOne({ _id: existing._id }, update);
      return NextResponse.json(
        {
          success: true,
          mode: "checkedOut",
        },
        { status: 200 }
      );
    }

    // If already checked-in and checked-out, block multiple marks in the same day
    return NextResponse.json(
      { error: "Attendance already completed for today" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error marking attendance:", error);
    return NextResponse.json(
      { error: "Failed to mark attendance" },
      { status: 500 }
    );
  }
}

// GET - List attendance with filters (date, month, year, range, pagination)
export async function GET(request: NextRequest) {
  try {
    const user = await currentUser();
    if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
    const userEmail = user.emailAddresses[0].emailAddress;

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");

    // Optional filters
    const date = searchParams.get("date"); // yyyy-mm-dd
    const month = searchParams.get("month"); // 1-12
    const year = searchParams.get("year"); // yyyy
    const start = searchParams.get("start"); // yyyy-mm-dd
    const end = searchParams.get("end"); // yyyy-mm-dd
    const moderator = searchParams.get("moderator") === "true"; // allow HR to view all

    // Get user's company database
    const client = await clientPromise;

    if (!DB_NAME) {
      return NextResponse.json(
        { error: "User company database not found" },
        { status: 404 }
      );
    }

    const db = client.db(DB_NAME);
    const collection = db.collection(COLLECTION_NAME);
    const employeesCollection = db.collection(COLLECTIONS.EMPLOYEES);

    const query: any = {};

    // Build base query
    if (!moderator) {
      query.userEmail = userEmail;
    }

    if (date) {
      query.date = date;
    } else if (start || end) {
      query.date = {};
      if (start) query.date.$gte = start;
      if (end) query.date.$lte = end;
    } else if (month || year) {
      // Convert month/year to range if possible
      const y = year ? parseInt(year) : new Date().getUTCFullYear();
      const m = month ? parseInt(month) : undefined;
      const startDate = m
        ? new Date(Date.UTC(y, m - 1, 1))
        : new Date(Date.UTC(y, 0, 1));
      const endDate = m
        ? new Date(Date.UTC(y, m, 0)) // last day of month
        : new Date(Date.UTC(y, 11, 31));
      const startKey = getLocalDateKey(startDate);
      const endKey = getLocalDateKey(endDate);
      query.date = { $gte: startKey, $lte: endKey };
    }

    // Handle search query
    const search = searchParams.get("search");
    if (search) {
      // Combine search with existing filters using $and
      const baseQuery = { ...query };
      query.$and = [
        baseQuery,
        {
          $or: [
            { userEmail: { $regex: search, $options: "i" } },
            { userName: { $regex: search, $options: "i" } },
          ],
        },
      ];
      // Clear the original query properties since they're now in $and
      Object.keys(baseQuery).forEach((key) => {
        delete query[key];
      });
    }

    const skip = (page - 1) * limit;
    const items = await collection
      .find(query)
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    // Fetch employee names for items that don't have userName
    const itemsWithNames = await Promise.all(
      items.map(async (it) => {
        if (it.userName) {
          return it;
        }
        // Fetch name from employees collection if not present
        try {
          const employee = await employeesCollection.findOne({
            email: { $regex: new RegExp(`^${it.userEmail}$`, "i") },
          });
          if (employee && employee.name) {
            // Update the record with the name
            await collection.updateOne(
              { _id: it._id },
              { $set: { userName: employee.name } }
            );
            return { ...it, userName: employee.name };
          }
        } catch (error) {
          console.error("Error fetching employee name:", error);
        }
        return it;
      })
    );

    const total = await collection.countDocuments(query);

    return NextResponse.json({
      attendance: itemsWithNames.map((it) => ({
        ...it,
        _id: it._id.toString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching attendance:", error);
    return NextResponse.json(
      { error: "Failed to fetch attendance" },
      { status: 500 }
    );
  }
}
