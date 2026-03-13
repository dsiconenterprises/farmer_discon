import { NextRequest, NextResponse } from 'next/server'
import { del } from '@vercel/blob'

export const runtime = 'edge'

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json()
    if (!url) {
      return NextResponse.json({ error: 'url is required' }, { status: 400 })
    }
    await del(url)
    return NextResponse.json({ success: true })
  } catch (e) {
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 })
  }
}


