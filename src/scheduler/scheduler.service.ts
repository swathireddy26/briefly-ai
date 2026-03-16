import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NewsFetcherService } from '../news-fetcher/news-fetcher.service';
import { NewsSummarizerService } from '../news-summarizer/news-summarizer.service';
import { ArticlesService } from '../articles/articles.service';
import { TopicsService } from '../topics/topics.service';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly newsFetcherService: NewsFetcherService,
    private readonly newsSummarizerService: NewsSummarizerService,
    private readonly articlesService: ArticlesService,
    private readonly topicsService: TopicsService,
  ) {}

  // Runs every hour at minute 0
  @Cron('*/3 * * * *')
  async fetchAndSummarize(): Promise<void> {
    const topics = this.topicsService.listAvailableTopics();
    this.logger.log(`Starting news fetch for ${topics.length} topics`);

    for (const topic of topics) {
      try {
        const rawArticles = await this.newsFetcherService.fetchByTopic(topic);

        const items: Parameters<typeof this.articlesService.upsertMany>[0] = [];
        for (const article of rawArticles) {
          const summary = await this.newsSummarizerService.summarize(
            article.title,
            article.rawContent,
          );
          items.push({
            ...article,
            topic,
            summary,
            summarizedAt: summary ? new Date() : null,
          });
        }

        await this.articlesService.upsertMany(items);
      } catch (err) {
        this.logger.error(`Failed to process topic "${topic}"`, err);
        // Continue with remaining topics
      }
    }

    this.logger.log('News fetch and summarization complete');
  }
}
