import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";

export const runtime = "edge";

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const file = form.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    const res = await put(file.name, file, {
      access: "public",
      addRandomSuffix: true,
    });
    // res contains url and pathname
    return NextResponse.json({ url: res.url, pathname: res.pathname });
  } catch (e: any) {
    console.error("Blob upload error:", e);
    return NextResponse.json(
      {
        error: "Upload failed",
        details: e?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
