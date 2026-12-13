/** The name shown in the top bar and at the end of every page title. */
export const siteName = "Marginalia";

export const pageTitle = (title?: string) => (title ? `${title} | ${siteName}` : siteName);

/** Where the source lives; notes link to their own files there. */
export const repository = "https://github.com/k0michi/marginalia";

export const sourceUrl = (file: string) => `${repository}/blob/main/${file}`;
