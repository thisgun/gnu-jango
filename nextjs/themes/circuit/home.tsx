import type { G5ThemeComponentProps } from "@/lib/theme-types";
import type { Board, WritePost } from "@/lib/types";
import { getBoardPosts, getBoards } from "@/services/boards";
import { getShopHomeData } from "@/services/shop-home";
import { CircuitHomeContent } from "./home-content";

export type CircuitBoardPanel = { board: Board; posts: WritePost[] };

export async function CircuitHomePage({ config }: G5ThemeComponentProps) {
  const [shopData, boards] = await Promise.all([
    getShopHomeData().catch(() => null),
    getBoards({ revalidate: 60 }).catch(() => []),
  ]);
  const panels = await Promise.all(
    boards.slice(0, 2).map(async (board): Promise<CircuitBoardPanel> => {
      const result = await getBoardPosts({ boTable: board.bo_table, page: 1, perPage: 4, revalidate: 60 });
      return { board, posts: result.list };
    })
  );

  return <CircuitHomeContent config={config} initialShopData={shopData} initialPanels={panels} />;
}
