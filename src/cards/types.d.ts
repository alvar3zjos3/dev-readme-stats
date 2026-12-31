type ThemeNames = keyof typeof import("../../themes/index.js").themes;
type RankIcon = "default" | "github" | "percentile";

export type CommonOptions = {
  font: "sans" | "serif" | "mono";
  title_color: string;
  icon_color: string;
  text_color: string;
  bg_color: string;
  theme: ThemeNames;
  border_radius: number;
  border_color: string;
  locale: string;
  hide_border: boolean;
  disable_animations: boolean;
};

export type StatCardOptions = CommonOptions & {
  layout: "normal" | "panel" | "portada";
  hide: string[];
  show_icons: boolean;
  hide_title: boolean;
  card_width: number;
  hide_rank: boolean;
  include_all_commits: boolean;
  commits_year: number;
  line_height: number | string;
  custom_title: string;
  number_format: string;
  number_precision: number;
  ring_color: string;
  text_bold: boolean;
  rank_icon: RankIcon;
  icon_style: "line" | "badge";
  order: string[];
  columns: number;
  show: string[];
};

export type RepoCardOptions = CommonOptions & {
  layout: "normal" | "ficha";
  show_owner: boolean;
  description_lines_count: number;
};

export type TopLangOptions = CommonOptions & {
  hide_title: boolean;
  card_width: number;
  hide: string[];
  layout: "compact" | "normal" | "donut" | "donut-vertical" | "pie" | "atlas";
  custom_title: string;
  langs_count: number;
  hide_progress: boolean;
  stats_format: "percentages" | "bytes";
};

export type WakaTimeOptions = CommonOptions & {
  hide_title: boolean;
  hide: string[];
  card_width: number;
  line_height: number | string;
  hide_progress: boolean;
  custom_title: string;
  layout: "compact" | "normal" | "ciclos";
  langs_count: number;
  display_format: "time" | "percent";
};

export type GistCardOptions = CommonOptions & {
  layout: "normal" | "editor";
  show_owner: boolean;
};
