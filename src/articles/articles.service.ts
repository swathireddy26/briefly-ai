import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { NewsArticle } from './article.entity';

export interface ArticleUpsertItem {
  sourceName: string | null;
  title: string;
  url: string;
  publishedAt: Date | null;
  topic: string;
  rawContent: string | null;
  summary: string | null;
  summarizedAt: Date | null;
}

@Injectable()
export class ArticlesService {
  private readonly logger = new Logger(ArticlesService.name);

  constructor(
    @InjectRepository(NewsArticle)
    private readonly articlesRepo: Repository<NewsArticle>,
  ) {}

  async upsertMany(items: ArticleUpsertItem[]): Promise<void> {
    if (!items.length) return;

    await this.articlesRepo
      .createQueryBuilder()
      .insert()
      .into(NewsArticle)
      .values(items)
      .orUpdate(
        ['title', 'source_name', 'published_at', 'raw_content', 'summary', 'summarized_at'],
        ['url'],
      )
      .execute();

    this.logger.log(`Upserted ${items.length} articles`);
  }

  async findByTopics(
    topics: string[],
    limit = 20,
    offset = 0,
  ): Promise<{ articles: NewsArticle[]; total: number }> {
    if (!topics.length) return { articles: [], total: 0 };

    const [articles, total] = await this.articlesRepo.findAndCount({
      where: { topic: In(topics) },
      order: { publishedAt: 'DESC' },
      take: Math.min(limit, 100),
      skip: offset,
    });

    return { articles, total };
  }
}
