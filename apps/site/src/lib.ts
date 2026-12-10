const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/** URL of a docs page by its content id ("index" is the start page). */
export const docHref = (id: string) => (id === "index" ? `${base}/` : `${base}/${id}/`);
