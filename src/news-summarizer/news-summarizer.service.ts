import { Injectable, Logger } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { CONFIG } from '../config';

@Injectable()
export class NewsSummarizerService {
  private readonly logger = new Logger(NewsSummarizerService.name);
  private readonly client = new Anthropic({ apiKey: CONFIG.ANTHROPIC_API_KEY });

  async summarize(
    title: string,
    rawContent: string | null,
  ): Promise<string | null> {
    const content = rawContent?.trim();
    if (!content) return null;

    try {
      const message = await this.client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 150,
        messages: [
          {
            role: 'user',
            content: `Summarize the following news article in 2-3 concise sentences. Return only the summary, no preamble.

Title: ${title}
Content: ${content}`,
          },
        ],
      });

      const block = message.content[0];
      return block.type === 'text' ? block.text.trim() : null;
    } catch (err) {
      this.logger.error(`Summarization failed for "${title}"`, err);
      return null;
    }
  }
}
