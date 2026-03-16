import { Injectable } from '@nestjs/common';

@Injectable()
export class TopicsService {
  listAvailableTopics() {
    // Starter list; can later be backed by DB + user personalization signals.
    return [
      'technology',
      // 'business',
      // 'science',
      // 'health',
      // 'sports',
      // 'entertainment',
      // 'politics',
      // 'world',
      // 'finance',
      // 'ai',
      // 'startups',
      // 'climate',
    ];
  }
}
