/** URL of a docs page by its content id ("index" is the docs start page). */
export const docHref = (id: string) => (id === "index" ? "/docs/" : `/docs/${id}/`);
