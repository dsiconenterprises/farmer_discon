
import { NextRequest, NextResponse } from "next/server";
import clientPromise, {
    COLLECTIONS,
    DB_NAME,
} from "@/lib/mongodb";
import { currentUser } from "@clerk/nextjs/server";

// Using a different collection for employee/HR projects to avoid conflict with main project management
const COLLECTION_NAME = COLLECTIONS.HR_PROJECTS;

export async function GET(request: NextRequest) {
    try {
        const client = await clientPromise;
        const user = await currentUser();

        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const limit = parseInt(searchParams.get('limit') || '1000');

        if (!DB_NAME) {
            return NextResponse.json(
                { error: "Company database not found" },
                { status: 404 }
            );
        }

        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        // Fetch projects, sorted by newest
        const projects = await collection
            .find({})
            .sort({ createdAt: -1 })
            .limit(limit)
            .toArray();

        return NextResponse.json({
            projects: projects.map((proj) => ({
                ...proj,
                _id: proj._id.toString(),
            })),
        });
    } catch (error) {
        console.error("Error fetching projects:", error);
        return NextResponse.json(
            { error: "Failed to fetch projects" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const client = await clientPromise;
        const user = await currentUser();

        if (!user || !user.emailAddresses || user.emailAddresses.length === 0) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const userEmail = user.emailAddresses[0].emailAddress;

        if (!DB_NAME) {
            return NextResponse.json(
                { error: "Company database not found" },
                { status: 404 }
            );
        }

        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        const body = await request.json();
        const { name } = body;

        if (!name) {
            return NextResponse.json(
                { error: "Project name is required" },
                { status: 400 }
            );
        }

        const newProject = {
            name,
            createdBy: userEmail,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        const result = await collection.insertOne(newProject);

        return NextResponse.json({
            success: true,
            project: {
                ...newProject,
                _id: result.insertedId.toString(),
            },
        });
    } catch (error) {
        console.error("Error creating project:", error);
        return NextResponse.json(
            { error: "Failed to create project" },
            { status: 500 }
        );
    }
}
