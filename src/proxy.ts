import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/database'

// Prefixes deren top-level Route ODER Sub-Routen Auth verlangen.
const PROTECTED_UI_PREFIXES = [
  '/dashboard', '/companies', '/jobs', '/funnels', '/applicants',
  '/campaigns', '/calls', '/invoices', '/users', '/settings',
  '/sales-dashboard', '/showcase-feedback', '/kromatic-auswertung',
];

// Prefixes bei denen NUR die Sub-Routen Auth verlangen. Top-Level ist public
// (typisch weil dort eine Marketing-Landing lebt, die Sub-Routen aber Operator-
// only sind). Aktuell: `/sales` â€” top-level ist die Marketing-Sales-Landing,
// aber /sales/leads, /sales/programs, /sales/calls sind Operator-only.
const PROTECTED_SUBPATHS_ONLY = ['/sales'];

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname;

  // Kursseite: /casestudy, /Casestudy usw. auf die kanonische Schreibweise /CaseStudy leiten.
  if (pathname !== '/CaseStudy' && pathname.toLowerCase().replace(/\/$/, '') === '/casestudy') {
    const url = request.nextUrl.clone();
    url.pathname = '/CaseStudy';
    return NextResponse.redirect(url, 308);
  }

  const isProtected =
    PROTECTED_UI_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/')) ||
    PROTECTED_SUBPATHS_ONLY.some((p) => pathname.startsWith(p + '/'));

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  if (user && (pathname === '/login' || pathname === '/register')) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return supabaseResponse
}

export const config = {
  // opengraph-image ausgenommen: sonst leitet z.B. /sales/opengraph-image
  // (Sub-Route von /sales) Link-Crawler auf /login um → keine Vorschau.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
