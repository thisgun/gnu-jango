import type { G5ThemeConfig } from "@/lib/theme-types";

export const themeConfig = {
  apiVersion: 1,
  name: "circuit",
  label: "Circuit",
  site: {
    name: "그누보드5",
    description: "상품 정보와 커뮤니티 이야기를 한곳에서 둘러보세요.",
    logoText: "그누보드5",
    logoMark: "G",
    themeColor: "#245b46",
    homeTitle: "고르고, 묻고, 나누는 곳",
    homeDescription: "상품 정보와 커뮤니티 이야기를 한 화면에서 만나보세요.",
    footerDescription: "상품과 게시판을 함께 둘러보는 공간입니다.",
    customerCenterTitle: "",
    customerCenterLines: [],
    copyrightName: "그누보드5",
  },
} satisfies G5ThemeConfig;
