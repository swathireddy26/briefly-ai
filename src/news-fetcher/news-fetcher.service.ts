import { Injectable, Logger } from '@nestjs/common';
import { CONFIG } from '../config';

export interface RawArticle {
  sourceName: string | null;
  title: string;
  url: string;
  publishedAt: Date | null;
  rawContent: string | null;
}

interface NewsApiArticle {
  source: { name: string | null };
  title: string;
  description: string | null;
  url: string;
  publishedAt: string;
  content: string | null;
}

interface NewsApiResponse {
  status: string;
  articles: NewsApiArticle[];
}

@Injectable()
export class NewsFetcherService {
  private readonly logger = new Logger(NewsFetcherService.name);
  private readonly baseUrl = 'https://newsapi.org/v2/everything';

  async fetchByTopic(topic: string, pageSize = 1): Promise<RawArticle[]> {
    const url = new URL(this.baseUrl);
    url.searchParams.set('q', topic);
    url.searchParams.set('language', 'en');
    url.searchParams.set('sortBy', 'publishedAt');
    url.searchParams.set('pageSize', String(pageSize));

    const response = await fetch(url.toString(), {
      headers: { 'x-api-key': CONFIG.NEWS_API_KEY },
    });
    if (!response.ok) {
      throw new Error(
        `NewsAPI error: ${response.status} ${response.statusText}`,
      );
    }

    const data = (await response.json()) as NewsApiResponse;
    if (data.status !== 'ok') {
      throw new Error(`NewsAPI returned status: ${data.status}`);
    }

    this.logger.log(
      `Fetched ${data.articles.length} articles for topic "${topic}"`,
    );

    return data.articles
      .filter((a) => a.url && a.title)
      .map((a) => ({
        sourceName: a.source.name ?? null,
        title: a.title,
        url: a.url,
        publishedAt: a.publishedAt ? new Date(a.publishedAt) : null,
        // Combine description + content for richer summarization context
        rawContent:
          [a.description, a.content].filter(Boolean).join('\n\n') || null,
      }));
  }
}
