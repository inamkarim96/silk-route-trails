import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

// Called by the admin dashboard after saving company settings so the public
// layout (navbar/footer) reflects changes immediately instead of waiting for
// the ISR revalidation window.
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ revalidated: false }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ revalidated: false }, { status: 400 });
    }
  }

  revalidateTag("company-settings", { expire: 0 });
  revalidateTag("homepage", { expire: 0 });
  revalidateTag("destinations", { expire: 0 });
  revalidateTag("tour-packages", { expire: 0 });
  revalidateTag("services", { expire: 0 });
  revalidateTag("blog", { expire: 0 });
  revalidateTag("gallery", { expire: 0 });
  revalidateTag("about", { expire: 0 });
  revalidatePath("/", "layout");
  return NextResponse.json({ revalidated: true, now: Date.now() });
}
