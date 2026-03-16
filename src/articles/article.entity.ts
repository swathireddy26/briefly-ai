import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'news_articles' })
@Index(['topic', 'publishedAt'])
export class NewsArticle {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'source_name', type: 'varchar', length: 255, nullable: true })
  sourceName!: string | null;

  @Column({ type: 'varchar', length: 512 })
  title!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 1024 })
  url!: string;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;

  @Index()
  @Column({ type: 'varchar', length: 255 })
  topic!: string;

  @Column({ name: 'raw_content', type: 'text', nullable: true })
  rawContent!: string | null;

  @Column({ type: 'text', nullable: true })
  summary!: string | null;

  @Column({ name: 'summarized_at', type: 'timestamptz', nullable: true })
  summarizedAt!: Date | null;
}
