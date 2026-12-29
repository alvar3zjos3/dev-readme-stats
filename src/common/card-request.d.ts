import type {
  GistCardOptions,
  RepoCardOptions,
  StatCardOptions,
  TopLangOptions,
  WakaTimeOptions,
} from "../cards/types.js";

export type CardInputs = {
  stats: StatCardOptions & { exclude_repo: string[] };
  pin: RepoCardOptions & { repo: string };
  gist: GistCardOptions;
  "top-langs": TopLangOptions & {
    exclude_repo: string[];
    size_weight: number;
    count_weight: number;
  };
  wakatime: WakaTimeOptions & { api_domain: string };
};

export type CardName = keyof CardInputs;
export type CardQuery<K extends CardName> = Partial<CardInputs[K]> & {
  username?: string;
  id?: string;
  cache_seconds?: number;
};

export type CardRequest = {
  method?: string;
  headers?: { "if-none-match"?: string };
  query: Record<string, unknown>;
  cardCache?: Map<Function, Map<string, Promise<unknown>>>;
};

export type CardResponse = {
  setHeader(name: string, value: string): unknown;
  statusCode?: number;
  end?(body?: string): unknown;
  send(svg: string): unknown;
};
