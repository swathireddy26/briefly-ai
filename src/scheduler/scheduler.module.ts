import { Module } from '@nestjs/common';
import { NewsFetcherModule } from '../news-fetcher/news-fetcher.module';
import { NewsSummarizerModule } from '../news-summarizer/news-summarizer.module';
import { ArticlesModule } from '../articles/articles.module';
import { TopicsModule } from '../topics/topics.module';
import { SchedulerService } from './scheduler.service';

@Module({
  imports: [NewsFetcherModule, NewsSummarizerModule, ArticlesModule, TopicsModule],
  providers: [SchedulerService],
})
export class SchedulerModule {}
