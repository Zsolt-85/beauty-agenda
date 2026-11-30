import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, isLocale } from "./lib/i18n/messages";

/**
 * App Router layouts do not receive `searchParams`, but `<html lang>` must be
 * server-rendered from `?locale=`. Expose the validated locale to the root
 * layout as a request header; no client script rewrites the document.
 */
export function middleware(request: NextRequest) {
  const requested = request.nextUrl.searchParams.get("locale");
  const headers = new Headers(request.headers);
  headers.set("x-ui-locale", isLocale(requested) ? requested : DEFAULT_LOCALE);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|images|favicon.ico).*)"],
};
