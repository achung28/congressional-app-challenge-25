// Shared by the header, the footer and PublicOnly (a plain module, so server components can import it).
// Pages shown to signed-out visitors. Signed-in pages already have their own top and bottom bars.
export const PUBLIC_PATHS = ['/', '/sign-in', '/sign-up', '/about', '/privacy'];

export const linkClass = 'inline-flex min-h-11 items-center px-3 rounded-md text-sm font-medium hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-blue-600';
