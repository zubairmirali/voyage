import { prisma, SearchType } from "@voyage/database";

interface SaveSearchPayload {
  userId: string;
  type: SearchType;
  query: unknown;
  results: unknown;
  insights: unknown;
}

export async function saveSearchHistory({ userId, type, query, results, insights }: SaveSearchPayload) {
  return prisma.savedSearch.create({
    data: {
      userId,
      type,
      query,
      results,
      redditTips: insights
    }
  });
}

export async function getSearchHistory(userId: string, type?: SearchType) {
  return prisma.savedSearch.findMany({
    where: {
      userId,
      type
    },
    orderBy: {
      createdAt: "desc"
    },
    take: 20
  });
}
