import { Module } from '@nestjs/common';
import { NewsFetcherService } from './news-fetcher.service';

@Module({
  providers: [NewsFetcherService],
  exports: [NewsFetcherService],
})
export class NewsFetcherModule {}
