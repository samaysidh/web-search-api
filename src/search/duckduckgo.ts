import type { CheerioAPI } from "cheerio";
import type { ISearchFunc, SearchResult } from "../contracts/search";
import * as cheerio from "cheerio";

interface NextParam {
  name: string;
  value: string;
}

const URL = "https://html.duckduckgo.com/html/";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.5",
  "Content-Type": "application/x-www-form-urlencoded",
  Referer: "https://html.duckduckgo.com/",
};

async function search_api(
  query: string,
  next: NextParam[] = [],
): Promise<string> {
  const params = new URLSearchParams({
    q: query,
    b: "",
    kl: "in-en",
    df: "",
  });

  for (const { name, value } of next) {
    params.set(name, value);
  }

  const res = await fetch(URL, {
    method: "POST",
    headers: HEADERS,
    body: params.toString(),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return await res.text();
}

const parse_search_results = ($: CheerioAPI): SearchResult[] => {
  const section = $("#links");

  if (!section.length) {
    throw new Error(
      "Failed to find #links section that contains search results.",
    );
  }

  const results: SearchResult[] = [];

  section.find(".result").each((_, el) => {
    // Skip if 0 results are found.
    const node = $(el);
    if (node.find(".no-results").length) return false;

    const anchor = node.find(".result__title a").first();
    const href = anchor.attr("href")?.trim() || "";
    const title = anchor.text().trim();

    const published_at =
      node.find(".result__extras__url span").last().text().trim() || "";

    const description = node.find(".result__snippet").text().trim();

    if (href && title) {
      results.push({
        title,
        href,
        description,
        published_at,
      });
    }
  });

  return results;
};

const parse_next_params = ($: CheerioAPI): NextParam[] => {
  const section = $("#links");

  if (!section.length) {
    throw new Error(
      "Failed to find #links section that contains search results.",
    );
  }

  const form = section.find('form[action="/html/"][method="post"]');

  if (!form.length) {
    throw new Error(
      "Failed to find form element that contains next page information",
    );
  }

  const params: NextParam[] = [];

  form.find("input").each((_, el) => {
    const name = $(el).attr("name");
    if (!name) return;

    params.push({
      name: name.trim(),
      value: ($(el).attr("value") || "").trim(),
    });
  });

  return params;
};

export const search: ISearchFunc = async ({ query, min_results }) => {
  const results: SearchResult[] = [];
  let next: NextParam[] = [];

  while (results.length < min_results) {
    const html = await search_api(query, next);

    const $ = cheerio.load(html);
    const parsed = parse_search_results($);

    // Exit if we don't have any search results
    if (parsed.length === 0) break;

    results.push(...parsed);
    next = parse_next_params($);

    await new Promise((r) => setTimeout(r, 1000)); // polite delay
  }

  return results;
};
