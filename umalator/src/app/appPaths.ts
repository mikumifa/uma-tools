const pages = ["succession", "race-planner", "intel", "forecast"] as const;
export type AppPage = "simulator" | (typeof pages)[number];

export function initialAppPage(): AppPage {
  if (typeof window === "undefined") return "simulator";
  const path = window.location.pathname.replace(/\/+$/, "");
  return pages.find((page) => path.endsWith(`/${page}`)) ?? "simulator";
}

export function appBasePath() {
  if (typeof window === "undefined") return import.meta.env.BASE_URL;
  const page = initialAppPage();
  if (page === "simulator")
    return new URL(import.meta.env.BASE_URL, window.location.href).pathname;
  const path = window.location.pathname.replace(/\/+$/, "");
  return path.slice(0, -page.length);
}

export function pathForPage(page: AppPage) {
  return appBasePath() + (page === "simulator" ? "" : `${page}/`);
}
