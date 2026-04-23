export interface ISearchOptions {
  query: string;
  min_results: number;
}

export interface SearchResult {
  title: string;
  href: string;
  description: string;
  published_at: string;
}

export type ISearchFunc = (options: ISearchOptions) => Promise<SearchResult[]>;
