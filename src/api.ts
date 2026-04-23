import { Hono } from "hono";
import * as v from "valibot";
import { sValidator } from "@hono/standard-validator";
import { search } from "./search";

const normalizeQuery = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}]/gu, "") // remove invisible/control
    .replace(/\s+/g, " ")
    .trim();

const searchSchema = v.object({
  query: v.pipe(
    v.string(),
    v.minLength(3),
    v.maxLength(100),
    v.transform(normalizeQuery),
    v.regex(/^[\p{L}\p{N}\p{M}\s\-_.?,]+$/u),
  ),
  min_results: v.pipe(v.number(), v.minValue(1), v.maxValue(50)),
});

export const app = new Hono().post(
  "/search",
  sValidator("json", searchSchema),
  async (c) => {
    const input = c.req.valid("json");
    const results = await search({
      query: input.query,
      min_results: input.min_results,
    });
    return c.json({ results: results });
  },
);
