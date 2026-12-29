export const STAT_ICON_NAMES = [
  "Trophy",
  "Heart",
  "Briefcase",
  "Award",
  "Coffee",
  "Users",
  "Star",
  "Code2",
] as const;

export type StatIconName = (typeof STAT_ICON_NAMES)[number];

export type SiteStat = {
  label: string;
  labelEn: string | null;
  value: string;
  iconName: string;
};

export const DEFAULT_STATS: readonly SiteStat[] = [
  { label: "Tách Trà", labelEn: "Cup of Tea", value: "1200", iconName: "Trophy" },
  { label: "Khách Hàng Hài Lòng", labelEn: "Happy Client", value: "1080", iconName: "Heart" },
  { label: "Dự Án Hoàn Thành", labelEn: "Project Complete", value: "1170", iconName: "Briefcase" },
  { label: "Giải Thưởng Đạt Được", labelEn: "Awards Win", value: "750", iconName: "Award" },
];

export function displayStats(saved: readonly SiteStat[]): SiteStat[] {
  return DEFAULT_STATS.map((fallback, index) => {
    const stat = saved[index];
    if (!stat) return { ...fallback };
    return {
      ...stat,
      iconName: STAT_ICON_NAMES.some((name) => name === stat.iconName)
        ? stat.iconName
        : fallback.iconName,
    };
  });
}
