import { prisma } from "@voyage/database";

interface InsightQuery {
  keywords?: string[];
  limit?: number;
}

export async function fetchRedditInsights({ keywords = [], limit = 5 }: InsightQuery = {}) {
  const filters = keywords
    .filter(Boolean)
    .map((keyword) => keyword.trim())
    .filter((keyword) => keyword.length > 0);

  return prisma.redditInsight.findMany({
    where:
      filters.length > 0
        ? {
            OR: filters.flatMap((keyword) => [
              { title: { contains: keyword, mode: "insensitive" } },
              { summary: { contains: keyword, mode: "insensitive" } }
            ])
          }
        : undefined,
    orderBy: [{ postedAt: "desc" }, { score: "desc" }],
    take: limit
  });
}
