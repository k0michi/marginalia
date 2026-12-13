/** The name shown in the top bar and at the end of every page title. */
export const siteName = "Marginalia";

export const pageTitle = (title?: string) => (title ? `${title} | ${siteName}` : siteName);
