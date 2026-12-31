import type { G5ThemeConfig } from "@/lib/theme-types";

// 그누보드5 PHP 테마 ipsae-gotgan(잎새곳간)의 gt.config.php 에서 옮긴 문구.
export const themeConfig = {
  apiVersion: 1,
  name: "ipsae-gotgan",
  label: "잎새곳간",
  site: {
    name: "잎새곳간",
    description: "집에서 식물 키우는 사람들의 모임이자 가게예요.",
    // 비우면 관리자 환경설정의 홈페이지 제목을 쓴다.
    logoText: "잎새곳간",
    logoMark: "잎",
    themeColor: "#2b6541",
    // " / " 는 늘, " | " 는 넓은 화면에서만 줄을 바꾼다.
    homeTitle: "새잎이 나면 | 제일 먼저 / 자랑하러 오는 곳",
    homeDescription: "집에서 식물 키우는 사람들이 묻고, 답하고, 남는 모종을 나눠요.",
    footerDescription: "집에서 식물 키우는 사람들의 모임이자 가게예요.",
    customerCenterTitle: "",
    customerCenterLines: [],
    copyrightName: "잎새곳간",
  },
} satisfies G5ThemeConfig;
