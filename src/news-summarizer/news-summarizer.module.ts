import { Module } from '@nestjs/common';
import { NewsSummarizerService } from './news-summarizer.service';

@Module({
  providers: [NewsSummarizerService],
  exports: [NewsSummarizerService],
})
export class NewsSummarizerModule {}
